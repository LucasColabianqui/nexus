/**
 * Simulador do assistente (até existir o modelo de verdade). PURO: lê o estado e o "agora" e devolve a resposta
 * (mensagens e, se for o caso, uma Proposta). Nunca muda dados: toda mudança sai como proposta para o Confirmar.
 *
 * O que ele entende:
 *  - "Monte meu dia" (hoje) e "Monte meu dia de amanhã" / "Planejar amanhã": move o que o pedido ou o Google dizem,
 *    encaixa o atrasado, traz tarefas da semana se o dia está leve, cria um bloco de estudo para a próxima prova
 *    e transforma conflitos de horário em decisões, com opções que caem em horários livres de verdade.
 *  - "A reunião com a Ana passou para quarta às 10h" sozinho: só a mudança (e o conflito, se houver).
 *  - "gastei 45 no mercado" / "recebi 1600 da bolsa": proposta de lançamento (Finanças).
 *  - "quanto gastei no mercado?": com os valores fechados, pergunta antes e libera só nesta conversa.
 *  - Criar evento no Google: explica que a v1 só lê o Google Calendar e oferece uma tarefa no Nexus.
 *  - O resto: resposta útil, sem nunca dizer que mudou algo.
 */
import { alteracoesEfetivas, type Alteracao, type Decisao, type Mensagem, type OpcaoDecisao, type Proposta, type TipoMensagem } from '../dados/assistente'
import { alterarTarefa, criarTarefa } from '../dados/alteracoes'
import type { Evento } from '../dados/agenda'
import { adicionarDias, dataCurta, diaAbrev, diasEntre, dinheiro, duracao, horaMin, isoData, momento, novoId, paraMinutos } from '../dados/formato'
import { envelopeDaCategoria, resumoDoMes, type Lancamento } from '../dados/financas'
import { reduzir, type Estado } from '../dados/loja'
import { marcaDeAtraso, type Tarefa } from '../dados/tarefas'
import { categoriaDaPergunta, lerCategoria, lerCompromisso, lerDia, lerHora, lerValor, normalizar, palavras, type Categoria } from './entender'
import {
  BLOCO_MINIMO,
  diaMontado,
  diaNaAgenda,
  estaLivre,
  hhmm,
  INICIO_DIA,
  intervaloDaTarefa,
  lacunas,
  maiuscula,
  naSuaDia,
  noDia,
  nomeDoDia,
  ocupados,
  planejado,
  planoDoDia,
  textoDoPlano,
  primeiroEncaixe,
  quando,
  sobrepoe,
  type Intervalo,
} from './tempo'

export interface Resposta {
  mensagens: Mensagem[]
  proposta?: Proposta
}

/** Uma proposta nunca passa de 20 alterações, contando a de cada decisão (ESPECIFICACAO-V1, 4.3). */
export const MAXIMO_ALTERACOES = 20
/** Duração do bloco de estudo que o assistente cria. */
const BLOCO_ESTUDO = 45

interface Contexto {
  e: Estado
  texto: string
  /** O que a pessoa escreveu, para a proposta citar (com a IA, `texto` pode ser outro). Padrão: `texto`. */
  pedido?: string
  n: string
  agora: Date
  hoje: string
  em: string
  base: string
  seq: number
}

export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

function juntar(itens: string[]): string {
  if (itens.length <= 1) return itens.join('')
  return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`
}

/**
 * Frase de resumo do cartão, calculada das alterações que valem agora (depois de Editar e das decisões):
 * "3 mudanças na sua terça e na quarta". Propostas que não organizam um dia usam o resumo guardado.
 */
export function fraseDaProposta(p: Proposta): string {
  if (!p.dia) return p.resumo
  const efetivas = alteracoesEfetivas(p)
  if (!efetivas.length) {
    return p.decisoes.length ? `${plural(p.decisoes.length, 'decisão', 'decisões')} ${naSuaDia(p.dia)}` : 'Nenhuma mudança na proposta'
  }
  const dias = [...new Set(efetivas.flatMap((a) => a.dias ?? [p.dia!]))].sort()
  const ordem = dias.includes(p.dia) ? [p.dia, ...dias.filter((d) => d !== p.dia)] : dias
  return `${plural(efetivas.length, 'mudança', 'mudanças')} ${juntar([naSuaDia(ordem[0]), ...ordem.slice(1).map(noDia)])}`
}

function mensagem(c: Contexto, texto: string, tipo: TipoMensagem = 'texto', propostaId?: string): Mensagem {
  c.seq += 1
  return { id: `${c.base}-m${c.seq}`, autor: 'assistente', tipo, texto, propostaId, em: c.em }
}

function so(c: Contexto, texto: string, tipo: TipoMensagem = 'texto'): Resposta {
  return { mensagens: [mensagem(c, texto, tipo)] }
}

function comProposta(c: Contexto, texto: string, p: Omit<Proposta, 'id' | 'numero' | 'estado' | 'removidas' | 'criadaEm' | 'pedido'>): Resposta {
  const id = `${c.base}-p`
  // Ids estáveis (derivados da base): a mesma entrada gera a mesma proposta.
  let k = 0
  const reid = (a: Alteracao): Alteracao => ({ ...a, id: `${id}-a${++k}` })
  const proposta: Proposta = {
    ...p,
    id,
    numero: c.e.assistente.numero + 1,
    pedido: (c.pedido ?? c.texto).trim(),
    estado: 'aberta',
    removidas: [],
    criadaEm: c.em,
    alteracoes: p.alteracoes.map(reid),
    decisoes: p.decisoes.map((d, i) => ({
      ...d,
      id: `${id}-d${i + 1}`,
      opcoes: d.opcoes.map((o, j) => ({ ...o, id: `${id}-d${i + 1}-o${j + 1}`, alteracoes: o.alteracoes.map(reid) })),
    })),
  }
  return { mensagens: [mensagem(c, texto), mensagem(c, '', 'proposta', id)], proposta }
}

/** "Montei pelos dados salvos às 13:10, porque o Google Calendar não respondeu agora." (vazio com a agenda em dia) */
function notaDaSincronizacao(e: Estado, verbo: string): string {
  const s = e.agenda.sincronizacao
  if (s.estado === 'ok') return ''
  const porque = s.estado === 'desconectado' ? 'o Google Calendar está desconectado' : 'o Google Calendar não respondeu agora'
  return `${verbo} pelos dados salvos${s.salvoAs ? ` às ${s.salvoAs}` : ''}, porque ${porque}.`
}

/** Resposta do assistente ao texto, lendo o estado. `base` dá os ids (padrão: um id novo). */
export function responder(e: Estado, texto: string, agora: Date, base: string = novoId('r')): Resposta {
  const c: Contexto = { e, texto, n: normalizar(texto), agora, hoje: isoData(agora), em: momento(agora), base, seq: 0 }
  const n = c.n

  if (/^\s*pode (ver|ler) os valores/.test(n)) return depoisDeLiberar(c)
  if (perguntaValores(n)) return responderValores(c, consultaDaPergunta(texto, e))
  if (/\b(gastei|paguei|comprei|recebi|ganhei)\b/.test(n)) return propostaDinheiro(c)
  if (pedeEvento(n)) return respostaEvento(c)
  if (pedeEspacar(n)) return espacar(c, lerEspacar(texto, c.e, c.hoje))
  if (pedeReplanejar(n)) return replanejar(c, lerReplanejar(texto, c.hoje))
  if (/\bmont\w*\b.*\bdia\b|\bplanej\w*\b.*\b(dia|amanha|hoje|semana)\b|\borganiz\w*\b.*\bdia\b/.test(n)) {
    return montarDia(c, { amanha: /\bamanha\b/.test(n), completo: true })
  }
  if (pedeOPlano(n)) return so(c, textoDoPlano(planoDoDia(e, lerDia(texto, c.hoje) ?? c.hoje, c.hoje), c.hoje, e.config.livreMin))
  if (movimentosDoPedido(c, c.e).length) return montarDia(c, { amanha: false, completo: false })
  if (/\b(obrigad[oa]|valeu)\b/.test(n)) return so(c, 'De nada! Se precisar, é só pedir.')
  if (/^\s*(oi|ola|bom dia|boa tarde|boa noite|e ai|opa)\b/.test(n)) {
    return so(c, `Oi${e.config.nome ? `, ${e.config.nome}` : ''}! Posso montar o seu dia, planejar o de amanhã, registrar um gasto (“gastei 45 no mercado”) ou dizer quanto você gastou. O que você precisa?`)
  }
  return so(
    c,
    'Ainda não sei fazer isso por aqui. Posso montar o seu dia (“Monte meu dia”), replanejar a semana (“reorganize minha semana”), listar o que você tem num dia com as horas (“o que tenho na segunda?”), planejar amanhã, registrar um gasto (“gastei 45 no mercado”) ou dizer quanto você gastou. Não mudei nada.',
  )
}

/**
 * Pedido só de leitura sobre o que há num dia: "o que vou fazer na segunda", "aponte tudo que farei", "liste minhas
 * atividades de hoje", "quantas horas tenho amanhã", "o que está fazendo eu gastar 5h20". Responde com a lista e as
 * contas, sem mudar nada.
 */
function pedeOPlano(n: string): boolean {
  if (/\b(mova|move|mover|passe|passa|coloque|coloca|encaixe|encaixa|marque|marca|adie|adia)\b/.test(n)) return false
  return (
    /\b(o que|quais?|aponte|aponta|liste|lista|listar|mostre|mostra|resum\w*)\b.*\b(fa(rei|zer|co)|tenho|tem|agenda|atividades|tarefas|compromissos|dia|planejad\w*)\b/.test(n) ||
    /\b(quantas horas|contagem das horas|soma das horas|total de horas|horas planejadas|gastar \d)/.test(n)
  )
}

// ---------------------------------------------------------------- entrada direta (IA)

/**
 * O que a IA escolheu, com os argumentos já conferidos (ver ia/cliente.ts). O planejador monta a resposta direto
 * daqui, sem transformar os argumentos numa frase e reler essa frase: palavras de um título ou de uma descrição
 * nunca trocam a ferramenta, e a data vai com o ano.
 */
export type Ferramenta =
  | { tipo: 'montarDia'; amanha: boolean }
  | { tipo: 'mover'; tarefaId: string; dia: string; hora?: string }
  | { tipo: 'lancar'; receita: boolean; centavos: number; descricao: string; data: string }
  | { tipo: 'valores'; consulta: Consulta }
  | { tipo: 'evento'; titulo?: string; dia?: string; hora?: string }
  | ({ tipo: 'replanejar' } & PedidoDeReplanejar)
  | ({ tipo: 'espacar' } & PedidoDeEspacar)
  | { tipo: 'cartoes'; materiaId: string; cartoes: { frente: string; verso: string }[] }

/**
 * A resposta para a ferramenta que a IA chamou. `original` é o que a pessoa escreveu: é o pedido que a proposta
 * cita, e, para montar o dia, o planejador ainda lê nele as mudanças ditas ("a reunião passou para quinta").
 */
export function responderFerramenta(e: Estado, f: Ferramenta, original: string, agora: Date, base: string = novoId('r')): Resposta {
  const c: Contexto = { e, texto: original, pedido: original, n: normalizar(original), agora, hoje: isoData(agora), em: momento(agora), base, seq: 0 }
  switch (f.tipo) {
    case 'montarDia':
      return montarDia(c, { amanha: f.amanha, completo: true })
    case 'mover': {
      const t = e.tarefas.itens.find((x) => x.id === f.tarefaId && ativa(x))
      if (!t) return so(c, 'Não achei essa tarefa entre as abertas. Não mudei nada.')
      const evento = eventoParecido(e, t, f.dia, f.hora)
      const hora = f.hora ?? evento?.inicio ?? t.hora
      if (diaNaAgenda(t, c.hoje) === f.dia && t.hora === hora) {
        // Sem hora nova: oferece os próximos horários livres do dia em que ela cabe (até 3), para a pessoa escolher.
        const livres = horariosLivres(c, t, f.dia)
        const opcoes = livres.length ? ` Horários livres ${f.dia === c.hoje ? 'hoje' : noDia(f.dia)} em que ela cabe: ${juntar(livres)}.` : ''
        const exemplo = livres[0] ?? '10:00'
        return so(c, `“${t.titulo}” já está ${quando(f.dia, hora)}.${opcoes} Me diga o novo horário (ex.: “passe ${t.titulo} para as ${exemplo}”) ou peça para espaçar as tarefas do dia. Não mudei nada.`)
      }
      return montarDia(c, { amanha: false, completo: false }, [{ tarefa: t, dia: f.dia, hora, evento, motivo: 'pedido' }])
    }
    case 'lancar':
      return propostaLancamento(c, { receita: f.receita, centavos: f.centavos, cat: categoriaDoLancamento(f.descricao, f.receita), data: f.data })
    case 'valores':
      return responderValores(c, f.consulta)
    case 'evento':
      return respostaEvento(c, f)
    case 'replanejar':
      return replanejar(c, f)
    case 'espacar':
      return espacar(c, f)
    case 'cartoes':
      return propostaCartoes(c, f.materiaId, f.cartoes)
  }
}

// ---------------------------------------------------------------- flashcards

/** Os flashcards que a IA escreveu, um por alteração (dá para tirar algum em Editar); entram na caixa 1, para hoje. */
function propostaCartoes(c: Contexto, materiaId: string, cartoes: { frente: string; verso: string }[]): Resposta {
  const materia = c.e.estudos.materias.find((m) => m.id === materiaId)
  if (!materia) return so(c, 'Não achei essa matéria em Estudos. Não criei nada.')
  const alteracoes: Alteracao[] = cartoes.map((x, i) => {
    const id = `cartao-${c.base}-${i + 1}`
    return {
      id: novoId('alt'),
      tipo: 'criada',
      rotulo: x.frente,
      detalhe: x.verso,
      acao: { tipo: 'estudos/criarCartao', cartao: { id, materiaId, frente: x.frente, verso: x.verso, caixa: 1, proxima: c.hoje, criadoEm: c.em } },
      inversa: { tipo: 'estudos/excluirCartao', id },
      alvo: { colecao: 'cartoes', id },
    }
  })
  const n = cartoes.length
  const quantos = n === 1 ? '1 flashcard' : `${n} flashcards`
  return comProposta(c, `Escrevi ${quantos} de ${materia.nome}. Confira as respostas (dá para tirar algum em Editar) e confirme: nada é criado antes disso.`, {
    resumo: `${n === 1 ? '1 flashcard novo' : `${n} flashcards novos`} em ${materia.nome}`,
    alteracoes,
    decisoes: [],
    avisoAplicada: `${n === 1 ? '1 flashcard criado' : `${n} flashcards criados`} em ${materia.nome}. ${n === 1 ? 'Ele já entra' : 'Eles já entram'} na revisão de hoje.`,
  })
}

/**
 * Categoria de um lançamento só pela descrição que a IA mandou. Um gasto nunca cai numa categoria de renda
 * ("bolsa nova" é Outros, não Estágio); sem palavra conhecida, a descrição é a própria ("Umas balas").
 */
function categoriaDoLancamento(descricao: string, receita: boolean): Categoria {
  const d = descricao.trim()
  const achada = categoriaDaPergunta(/^\d+$/.test(d) ? `no ${d}` : d)
  if (achada && (achada.categoria === 'Renda') === receita) return achada
  return { descricao: d.replace(/^\p{L}/u, (x) => x.toUpperCase()), categoria: receita ? 'Renda' : 'Outros' }
}

// ---------------------------------------------------------------- dinheiro

function perguntaValores(n: string): boolean {
  return (
    (/\bquanto\b/.test(n) && /\b(gastei|gasto|gastos|paguei|recebi|ganhei|sobrou|sobra|tenho|custou|devo|entrou)\b/.test(n)) ||
    /\b(saldo|extrato)\b/.test(n) ||
    /\b(total|soma) (de |dos |do )?(gastos|lancamentos)\b/.test(n)
  )
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** Os períodos que o planejador sabe somar. */
export type Periodo = 'mes' | 'mes_passado' | 'hoje' | 'ontem' | 'semana'
export const PERIODOS: readonly Periodo[] = ['mes', 'mes_passado', 'hoje', 'ontem', 'semana']

/** Uma pergunta de valores: gastos, receitas ou o saldo, num período, de uma categoria (ou de tudo). */
export interface Consulta {
  tipo: 'gasto' | 'receita' | 'saldo'
  periodo: Periodo
  /** Categoria conhecida ("mercado", "ifood"). */
  cat?: Categoria
  /** Palavra livre, quando não é uma categoria conhecida ("dentista"): procura na descrição e na categoria. */
  termo?: string
  /** O envelope que a pergunta cita pelo nome ("lazer"): os lançamentos dele entram mesmo com outra categoria. */
  envelopeId?: string
}

/** A consulta escrita numa frase ("quanto gastei no mercado ontem?"). */
function consultaDaPergunta(pergunta: string, e: Estado): Consulta {
  const n = normalizar(pergunta)
  const tipo = /\bsaldo\b/.test(n) ? 'saldo' : /\b(recebi|ganhei|entrou|receita)\b/.test(n) ? 'receita' : 'gasto'
  const periodo: Periodo = /\bhoje\b/.test(n) ? 'hoje' : /\bontem\b/.test(n) ? 'ontem' : /\bsemana\b/.test(n) ? 'semana' : /\bmes passado\b/.test(n) ? 'mes_passado' : 'mes'
  const cat = categoriaDaPergunta(pergunta)
  if (cat) return { tipo, periodo, cat }
  // Fora da lista fixa: as categorias e os envelopes que a pessoa usa ("lazer", "moradia"), como palavra inteira; o
  // nome mais longo vence ("Saúde mental" antes de "Saúde").
  const palavrasDaPergunta = ` ${n.replace(/[^a-z0-9]+/g, ' ')} `
  const nomes = [...new Set([...e.financas.envelopes.map((x) => x.nome), ...e.financas.lancamentos.map((l) => l.categoria)])].filter(Boolean)
  const citado = nomes.filter((nome) => palavrasDaPergunta.includes(` ${normalizar(nome).replace(/[^a-z0-9]+/g, ' ').trim()} `)).sort((a, b) => b.length - a.length)[0]
  if (!citado) return { tipo, periodo }
  const env = e.financas.envelopes.find((x) => normalizar(x.nome) === normalizar(citado))
  return { tipo, periodo, termo: citado, ...(env ? { envelopeId: env.id } : {}) }
}

function responderValores(c: Contexto, q: Consulta): Resposta {
  const { e, hoje } = c
  if (!e.config.assistente.lerValoresFinancas && !e.assistente.valoresLiberados) {
    return so(
      c,
      'Para responder, preciso ver os valores das suas Finanças, e eles estão fechados para mim (Configurações > Assistente). Posso ver só nesta conversa?',
      'permissao',
    )
  }
  if (q.tipo === 'saldo') {
    // O saldo é o dinheiro da conta agora (o mesmo de Finanças), não o gasto do mês.
    const r = resumoDoMes(e.financas, hoje)
    return so(
      c,
      `Seu saldo na conta agora é ${dinheiro(r.saldoCentavos)}. Em ${MESES[Number(hoje.slice(5, 7)) - 1]}, entraram ${dinheiro(r.receitasCentavos)} e saíram ${dinheiro(Math.abs(r.despesasCentavos))}.`,
    )
  }
  const receita = q.tipo === 'receita'
  let de = hoje.slice(0, 8) + '01'
  let ate = hoje
  let periodo = `em ${MESES[Number(hoje.slice(5, 7)) - 1]}`
  if (q.periodo === 'hoje') [de, periodo] = [hoje, 'hoje']
  else if (q.periodo === 'ontem') [de, ate, periodo] = [adicionarDias(hoje, -1), adicionarDias(hoje, -1), 'ontem']
  else if (q.periodo === 'semana') [de, periodo] = [adicionarDias(hoje, -6), 'nos últimos 7 dias']
  else if (q.periodo === 'mes_passado') {
    const fimAnterior = adicionarDias(hoje.slice(0, 8) + '01', -1)
    ;[de, ate, periodo] = [fimAnterior.slice(0, 8) + '01', fimAnterior, `em ${MESES[Number(fimAnterior.slice(5, 7)) - 1]}`]
  }
  const cat = q.cat
  const termo = !cat && q.termo?.trim() ? q.termo.trim() : ''
  const env = cat?.envelope ? e.financas.envelopes.find((x) => x.nome === cat.envelope) : undefined
  const daCategoria = (l: Lancamento) =>
    termo
      ? (!!q.envelopeId && l.envelopeId === q.envelopeId) || normalizar(l.descricao).includes(normalizar(termo)) || normalizar(l.categoria).includes(normalizar(termo))
      : !cat || (env ? l.envelopeId === env.id : false) || normalizar(l.descricao).includes(normalizar(cat.descricao)) || (!cat.envelope && l.categoria === cat.categoria)
  const lancs = e.financas.lancamentos.filter((l) => l.data >= de && l.data <= ate && (receita ? l.valorCentavos > 0 : l.valorCentavos < 0) && daCategoria(l))
  const total = lancs.reduce((s, l) => s + Math.abs(l.valorCentavos), 0)
  const nome = cat?.descricao ?? termo
  const alvo = nome ? ` em ${nome}` : ''
  if (!lancs.length) return so(c, `Não achei ${receita ? 'receitas' : 'gastos'}${nome ? ` com ${nome.toLowerCase()}` : ''} ${periodo}.`)
  return so(c, `${maiuscula(periodo)}, você ${receita ? 'recebeu' : 'gastou'} ${dinheiro(total)}${alvo} (${plural(lancs.length, 'lançamento', 'lançamentos')}).`)
}

/** Depois de "Liberar só nesta conversa": responde a pergunta que tinha ficado esperando. */
function depoisDeLiberar(c: Contexto): Resposta {
  if (!c.e.assistente.valoresLiberados) return so(c, 'Os valores de Finanças continuam fechados para mim. Nada mudou.')
  const conversa = c.e.assistente.conversa
  const iPermissao = conversa.map((m) => m.tipo).lastIndexOf('permissao')
  // Só a mensagem que pediu a permissão (a sua logo antes dela), nunca uma pergunta mais antiga sobre outra coisa.
  const pergunta = iPermissao < 0 ? undefined : [...conversa.slice(0, iPermissao)].reverse().find((m) => m.autor === 'voce')
  if (!pergunta?.texto || !perguntaValores(normalizar(pergunta.texto))) {
    return so(c, 'Combinado: nesta conversa eu vejo os valores de Finanças. O que você quer saber?')
  }
  return responderValores(c, consultaDaPergunta(pergunta.texto, c.e))
}

function propostaDinheiro(c: Contexto): Resposta {
  const { n, hoje } = c
  const receita = /\b(recebi|ganhei)\b/.test(n)
  const valor = lerValor(c.texto)
  if (valor.centavos === undefined || valor.aproximado) {
    return so(c, `Quanto foi, exatamente? Me diga o valor (por exemplo, “${receita ? 'recebi 1600 da bolsa' : 'gastei 45 no mercado'}”) que eu preparo o lançamento. Nada foi registrado.`)
  }
  const data = /\banteontem\b/.test(n) ? adicionarDias(hoje, -2) : /\bontem\b/.test(n) ? adicionarDias(hoje, -1) : hoje
  return propostaLancamento(c, { receita, centavos: valor.centavos, cat: lerCategoria(c.texto, receita), data })
}

function propostaLancamento(c: Contexto, { receita, centavos, cat, data }: { receita: boolean; centavos: number; cat: Categoria; data: string }): Resposta {
  const { e, hoje, agora } = c
  const valor = { centavos }
  const hora = data === hoje ? horaMin(agora) : undefined
  const envelope = receita ? undefined : cat.envelope ? e.financas.envelopes.find((x) => x.nome === cat.envelope) : envelopeDaCategoria(e.financas, cat.categoria)
  const id = `l-${c.base}`
  const valorCentavos = receita ? valor.centavos : -valor.centavos
  const lancamento: Lancamento = { id, versao: 1, descricao: cat.descricao, categoria: cat.categoria, envelopeId: envelope?.id, valorCentavos, data, hora, origem: 'assistente', criadoEm: agora.toISOString() }
  const detalhe = [dinheiro(valorCentavos, { sinal: true }), cat.categoria, envelope && `envelope ${envelope.nome}`, data === hoje ? `hoje ${hora}` : `${nomeDoDia(data)}, ${dataCurta(data)}`]
    .filter(Boolean)
    .join(' · ')
  const alt: Alteracao = {
    id: novoId('alt'),
    tipo: 'criada',
    rotulo: cat.descricao,
    detalhe,
    acao: { tipo: 'financas/lancar', lancamento },
    inversa: { tipo: 'financas/excluir', id },
    alvo: { colecao: 'lancamentos', id },
  }
  const oQue = receita ? `uma receita de ${dinheiro(valorCentavos)} de ${cat.descricao}` : `um gasto de ${dinheiro(valor.centavos)} em ${cat.descricao}`
  const daCategoria = cat.categoria !== cat.descricao ? ` (${cat.categoria})` : ''
  return comProposta(c, `Entendi ${oQue}${daCategoria}. Confira e confirme: nada é registrado antes disso.`, {
    resumo: receita ? `Receita de ${dinheiro(valorCentavos)} de ${cat.descricao}` : `Gasto de ${dinheiro(valor.centavos)} em ${cat.descricao}`,
    alteracoes: [alt],
    decisoes: [],
    avisoAplicada: receita ? `Receita registrada: ${dinheiro(valorCentavos, { sinal: true })} de ${cat.descricao}.` : `Gasto registrado: ${dinheiro(valorCentavos)} em ${cat.descricao}.`,
  })
}

// ---------------------------------------------------------------- Google Calendar (só leitura na v1)

function pedeEvento(n: string): boolean {
  const verbo = /\b(cri\w*|marc\w*|agend\w*|coloc\w*|adicion\w*|bot\w*|poe|ponha|mud\w*|remarc\w*|apag\w*|exclu\w*|cancel\w*)\b/
  if (/\b(google|calendario)\b/.test(n) && verbo.test(n)) return true
  return /\b(cri\w*|marc\w*|agend[ae]r?|coloc\w*|adicion\w*|bot\w*)\b/.test(n) && /\b(evento|reuniao|consulta|compromisso|encontro|entrevista)\b/.test(n)
}

/** `dito`: o que a IA já entendeu (título, dia AAAA-MM-DD, hora); o que faltar sai do texto. */
function respostaEvento(c: Contexto, dito: { titulo?: string; dia?: string; hora?: string } = {}): Resposta {
  const { e, hoje } = c
  const intro = 'Na v1 eu só leio o Google Calendar: não crio nem mudo eventos lá.'
  const titulo = dito.titulo ?? lerCompromisso(c.texto)
  const dia = dito.dia ?? lerDia(c.texto, hoje)
  const hora = dito.hora ?? lerHora(c.texto)
  if (!titulo || !dia) return so(c, `${intro} Se quiser, crio uma tarefa no Nexus para não esquecer: me diga o que é, o dia e a hora.`)
  const dur = 60
  let aviso = ''
  if (hora) {
    const ini = paraMinutos(hora)
    const choque = ocupados(e, dia, c.agora).find((o) => o.origem !== 'agora' && sobrepoe(o, { ini, fim: ini + dur }))
    if (choque) aviso = ` Nesse horário você já tem “${choque.titulo}” (${hhmm(choque.ini)}–${hhmm(choque.fim)}).`
    const sinc = notaDaSincronizacao(e, 'Conferi a agenda')
    if (sinc) aviso += ` ${sinc}`
  }
  const tarefa: Tarefa = {
    id: `t-${c.base}-1`,
    versao: 1,
    titulo,
    area: 'Compromissos',
    etapa: 'pendente',
    prazo: dia,
    hora,
    duracaoMin: dur,
    paraHoje: dia === hoje,
    ordemHoje: dia === hoje ? proximaOrdem(e, hora) : undefined,
    subtarefas: [],
    criadaPor: 'assistente',
    criadaEm: c.em,
  }
  return comProposta(c, `${intro} Posso criar uma tarefa no Nexus no mesmo horário, para você não esquecer.${aviso}`, {
    resumo: dia === hoje ? 'Uma tarefa para hoje' : `Uma tarefa ${noDia(dia)}, ${dataCurta(dia)}`,
    alteracoes: [criarTarefa(tarefa, { detalhe: `${quando(dia, hora)} · ${duracao(dur)}` })],
    decisoes: [],
  })
}

// ---------------------------------------------------------------- Monte meu dia

const ativa = (t: Tarefa) => !t.removidaEm && t.etapa !== 'concluida'

function proximaOrdem(e: Estado, hora?: string): number {
  const doDia = e.tarefas.itens.filter((t) => t.paraHoje && !t.removidaEm)
  const fim = Math.max(0, ...doDia.map((t) => t.ordemHoje ?? 0)) + 1
  if (!hora) return fim
  // Com hora marcada, entra antes da primeira pendente que tem hora mais tarde (a lista do Hoje segue o relógio).
  const depois = doDia
    .filter((t) => t.etapa === 'pendente' && t.hora && t.hora > hora && t.ordemHoje !== undefined)
    .sort((a, b) => (a.ordemHoje ?? 0) - (b.ordemHoje ?? 0))[0]
  if (!depois) return fim
  const antes = Math.max(0, ...doDia.filter((t) => (t.ordemHoje ?? 0) < depois.ordemHoje!).map((t) => t.ordemHoje ?? 0))
  return (antes + depois.ordemHoje!) / 2
}

interface Movimento {
  tarefa: Tarefa
  dia: string
  hora?: string
  evento?: Evento
  motivo: 'pedido' | 'google'
}

/** Evento no dia com título parecido com o da tarefa (ou do evento ligado a ela), de preferência na hora dita. */
function eventoParecido(e: Estado, t: Tarefa, dia: string, hora?: string): Evento | undefined {
  const ligado = e.agenda.eventos.find((x) => x.id === t.eventoId)
  const chave = new Set([...palavras(t.titulo), ...(ligado ? palavras(ligado.titulo) : [])])
  const candidatos = e.agenda.eventos.filter((x) => x.data === dia && !x.diaInteiro && x.id !== t.eventoId && palavras(x.titulo).filter((p) => chave.has(p)).length >= 2)
  return candidatos.find((x) => !hora || x.inicio === hora) ?? (hora ? undefined : candidatos[0])
}

/** Mudanças ditas no pedido: "<a reunião com a Ana> passou para <quarta> às <10h>". */
function movimentosDoPedido(c: Contexto, e: Estado): Movimento[] {
  const res: Movimento[] = []
  const verbo = /\b(passou|passa|mudou|muda|mude|mudar|foi|vai|remarc\w*|mov\w*|transfer\w*|adi[ae]\w*|empurr\w*|jog\w*|troc\w*)\b/
  for (const frase of c.n.split(/[.;!?\n]+/)) {
    const v = frase.match(verbo)
    if (!v || v.index === undefined) continue
    const para = [...frase.matchAll(/\b(?:para|pra)\b/g)].at(-1)
    if (!para || para.index === undefined || para.index < v.index) continue
    const destino = frase.slice(para.index)
    const dia = lerDia(destino, c.hoje)
    if (!dia) continue
    const sujeito = palavras(frase.slice(0, v.index) + ' ' + frase.slice(v.index + v[0].length, para.index))
    if (!sujeito.length) continue
    let melhor: { t: Tarefa; pontos: number } | undefined
    for (const t of e.tarefas.itens) {
      if (!ativa(t)) continue
      const titulo = new Set(palavras(t.titulo))
      const pontos = sujeito.filter((p) => titulo.has(p)).length
      if (pontos > 0 && (!melhor || pontos > melhor.pontos)) melhor = { t, pontos }
    }
    if (!melhor) continue
    const horaDita = lerHora(destino)
    const evento = eventoParecido(e, melhor.t, dia, horaDita)
    res.push({ tarefa: melhor.t, dia, hora: horaDita ?? evento?.inicio ?? melhor.t.hora, evento, motivo: 'pedido' })
  }
  return res
}

/** Mudanças vistas no Google: a tarefa do dia está ligada a um evento, e o mesmo evento aparece num dia seguinte da semana. */
function movimentosDoGoogle(e: Estado, dia: string, jaMovidas: Set<string>): Movimento[] {
  const res: Movimento[] = []
  for (const t of e.tarefas.itens) {
    if (!ativa(t) || t.etapa !== 'pendente' || t.prazo !== dia || !t.eventoId || jaMovidas.has(t.id)) continue
    const ligado = e.agenda.eventos.find((x) => x.id === t.eventoId)
    if (!ligado) continue
    const titulo = normalizar(ligado.titulo)
    const depois = e.agenda.eventos
      .filter((x) => x.id !== ligado.id && !x.diaInteiro && normalizar(x.titulo) === titulo && x.data > dia && diasEntre(dia, x.data) <= 6)
      .sort((a, b) => (a.data + a.inicio).localeCompare(b.data + b.inicio))[0]
    if (depois) res.push({ tarefa: t, dia: depois.data, hora: depois.inicio, evento: depois, motivo: 'google' })
  }
  return res
}

/** O que bate com a tarefa no dia dela (evento primeiro), ignorando o evento ligado a ela e o que já passou. */
function conflitoDe(e: Estado, t: Tarefa, agora: Date): Intervalo | undefined {
  const hoje = isoData(agora)
  const dia = diaNaAgenda(t, hoje)
  const i = intervaloDaTarefa(t)
  if (!i || !dia) return undefined
  if (dia === hoje && i.fim <= paraMinutos(horaMin(agora))) return undefined
  const outros = ocupados(e, dia, agora, new Set([t.id])).filter(
    (o) => o.origem !== 'agora' && o.id !== t.eventoId && !(o.origem === 'tarefa' && t.eventoId && e.tarefas.itens.find((x) => x.id === o.id)?.eventoId === t.eventoId),
  )
  const choques = outros.filter((o) => sobrepoe(o, i))
  return choques.find((o) => o.origem === 'evento') ?? choques[0]
}

/**
 * Decisão para um conflito: opções que caem em horários livres de verdade, cada uma com as próprias alterações.
 * `reservas` são os horários das opções de decisões anteriores no mesmo dia: nenhuma combinação de escolhas se sobrepõe.
 */
function decisaoDeConflito(c: Contexto, v: Estado, t: Tarefa, bloqueio: Intervalo, reservas: readonly Intervalo[]): { decisao?: Decisao; unica?: Alteracao; horarios: Intervalo[] } {
  const dia = diaNaAgenda(t, c.hoje)!
  const dur = t.duracaoMin ?? 30
  const livres = lacunas(v, dia, c.agora, new Set([t.id]), reservas)
  const nome = /^estudar\b/i.test(t.titulo) ? 'o estudo' : `“${t.titulo}”`
  const opcoes: OpcaoDecisao[] = []
  const horarios: Intervalo[] = []
  const reservar = (ini: number, fim: number) => horarios.push({ ini, fim, origem: 'tarefa', id: t.id, titulo: t.titulo })
  const mover = (ini: number): OpcaoDecisao => {
    reservar(ini, ini + dur)
    return {
      id: novoId('op'),
      rotulo: `Mover ${nome} para ${hhmm(ini)}`,
      alteracoes: [{ ...alterarTarefa(c.e, t.id, { hora: hhmm(ini) }, 'movida', { antes: quando(dia, t.hora), depois: quando(dia, hhmm(ini)) }), dias: [dia] }],
    }
  }
  const a = primeiroEncaixe(livres, dur, bloqueio.fim) ?? primeiroEncaixe(livres, dur)
  if (a !== null) opcoes.push(mover(a))
  const iniCurto = bloqueio.ini - BLOCO_MINIMO
  if (dur > BLOCO_MINIMO && iniCurto >= INICIO_DIA && estaLivre(livres, iniCurto, bloqueio.ini)) {
    reservar(iniCurto, bloqueio.ini)
    opcoes.push({
      id: novoId('op'),
      rotulo: `Encurtar ${nome} para ${duracao(BLOCO_MINIMO)}, às ${hhmm(iniCurto)}`,
      alteracoes: [
        {
          ...alterarTarefa(c.e, t.id, { hora: hhmm(iniCurto), duracaoMin: BLOCO_MINIMO }, 'alterada', {
            campo: 'duração',
            antes: duracao(dur),
            depois: duracao(BLOCO_MINIMO),
            detalhe: quando(dia, hhmm(iniCurto)),
          }),
          dias: [dia],
        },
      ],
    })
  } else if (a !== null) {
    const b = primeiroEncaixe(livres, dur, a + dur + 60)
    if (b !== null) opcoes.push(mover(b))
  }
  if (opcoes.length === 0) return { horarios }
  if (opcoes.length === 1) return { unica: opcoes[0].alteracoes[0], horarios }
  return {
    decisao: {
      id: novoId('dec'),
      pergunta: `${maiuscula(noDia(dia))}, “${bloqueio.titulo}” (${hhmm(bloqueio.ini)}–${hhmm(bloqueio.fim)}) ocupa o horário de “${t.titulo}”.`,
      opcoes,
    },
    horarios,
  }
}

/** Provas da agenda nos próximos 7 dias depois do dia ("Prova de Física II" → "Física II"). */
function provas(e: Estado, dia: string): { evento: Evento; materia: string }[] {
  return e.agenda.eventos
    .filter((x) => /^prova d[aeo]s? /.test(normalizar(x.titulo)) && x.data > dia && diasEntre(dia, x.data) <= 7)
    .sort((a, b) => a.data.localeCompare(b.data))
    .map((x) => ({ evento: x, materia: x.titulo.replace(/^prova d[aeo]s?\s+/i, '') }))
}

/** `jaDitos`: as mudanças já entendidas (pela IA); sem elas, saem do texto do pedido. */
/** 'Seg 23/11 08:00' (com a data): quando dois dias diferentes têm o mesmo nome, só o nome confunde. */
const quandoComData = (dia: string, hora?: string) => `${diaAbrev(dia, true)} ${dataCurta(dia)}${hora ? ` ${hora}` : ''}`

/** O "de → para" de uma tarefa movida; com a data quando os dois dias têm o mesmo nome ("Seg 23/11 → Seg 30/11"). */
function antesEDepois(deDia: string | undefined, deHora: string | undefined, paraDia: string, paraHora: string | undefined) {
  if (deDia && deDia !== paraDia && diaAbrev(deDia) === diaAbrev(paraDia)) return { antes: quandoComData(deDia, deHora), depois: quandoComData(paraDia, paraHora) }
  return { antes: quando(deDia, deHora), depois: quando(paraDia, paraHora) }
}

/** Os nomes dos dias lidos; dois com o mesmo nome levam a data ("segunda (23/11) e segunda (30/11)"). */
function nomesDosDias(dias: string[]): string[] {
  const repetidos = new Set(dias.map(nomeDoDia).filter((n, i, xs) => xs.indexOf(n) !== i))
  return dias.map((d) => (repetidos.has(nomeDoDia(d)) ? `${nomeDoDia(d)} (${dataCurta(d)})` : nomeDoDia(d)))
}

function montarDia(c: Contexto, { amanha, completo }: { amanha: boolean; completo: boolean }, jaDitos?: Movimento[]): Resposta {
  const { e, hoje, agora } = c
  if (!e.config.assistente.lerAgendaTarefas) {
    return so(c, 'Para montar o dia eu preciso ler a sua agenda e as suas tarefas, e isso está desligado em Configurações > Assistente. Nada foi alterado.')
  }
  const dia = amanha ? adicionarDias(hoje, 1) : hoje
  const livre = e.config.livreMin
  const agoraMin = paraMinutos(horaMin(agora))
  let v = e // o estado como ficaria com a proposta: as próximas escolhas já respeitam as anteriores
  const alteracoes: Alteracao[] = []
  const decisoes: Decisao[] = []
  const tocadas = new Set<string>()
  // Num pedido de mover, os dias lidos são os da tarefa (de onde sai e para onde vai), não o de hoje.
  const diasLidos = new Set(completo ? [dia] : [])
  const diasMudados = new Set<string>()
  const explicacoes: string[] = []
  const fora: string[] = []
  let cortadas = 0
  // Cada decisão vira uma alteração quando é respondida: o limite conta as duas coisas.
  const cheia = () => alteracoes.length + decisoes.length >= MAXIMO_ALTERACOES
  const aplicar = (alt: Alteracao, ...dias: (string | undefined)[]): boolean => {
    if (cheia()) {
      cortadas += 1
      return false
    }
    const tocados = [...new Set(dias.filter((d): d is string => !!d))]
    alteracoes.push({ ...alt, dias: tocados })
    v = reduzir(v, alt.acao)
    tocados.forEach((d) => (diasLidos.add(d), diasMudados.add(d)))
    return true
  }

  // 1. Mudanças ditas no pedido ou vistas no Google Calendar (as que já estão no lugar ficam como estão).
  const doPedido = jaDitos ?? movimentosDoPedido(c, e)
  const movimentos = [...doPedido, ...(completo ? movimentosDoGoogle(e, dia, new Set(doPedido.map((m) => m.tarefa.id))) : [])]
  for (const m of movimentos) {
    const t = m.tarefa
    const deOnde = diaNaAgenda(t, hoje)
    if (tocadas.has(t.id) || (deOnde === m.dia && t.hora === m.hora)) continue
    const patch: Partial<Tarefa> = { ...marcaDeAtraso(t, m.dia, hoje), prazo: m.dia, hora: m.hora, paraHoje: m.dia === hoje, ordemHoje: m.dia === hoje ? (t.ordemHoje ?? proximaOrdem(v)) : undefined, eventoId: m.evento?.id }
    if (!aplicar(alterarTarefa(e, t.id, patch, 'movida', antesEDepois(deOnde, t.hora, m.dia, m.hora)), deOnde, m.dia)) continue
    tocadas.add(t.id)
    if (m.motivo === 'google' && m.evento) {
      explicacoes.push(`No Google Calendar, “${m.evento.titulo}” está ${noDia(m.dia)} às ${m.evento.inicio}; proponho levar “${t.titulo}” para lá.`)
    }
  }

  if (completo) {
    // 2. O atrasado primeiro: no primeiro tempo livre de hoje, encurtado se só couber menos (nunca abaixo de 30 min).
    //    O prazo continua sendo o vencimento; a tarefa fica no Hoje com a hora. Se já tem hora livre hoje, fica como está.
    if (dia === hoje) {
      const jaNoHorario = (t: Tarefa) => {
        const i = intervaloDaTarefa(t)
        return !!i && i.fim > agoraMin && !conflitoDe(v, t, agora)
      }
      const atrasadas = v.tarefas.itens
        .filter((t) => ativa(t) && t.etapa === 'pendente' && t.paraHoje && t.prazo && t.prazo < hoje && !tocadas.has(t.id) && !jaNoHorario(t))
        .sort((a, b) => (a.ordemHoje ?? 99) - (b.ordemHoje ?? 99))
      for (const t of atrasadas) {
        const dur = t.duracaoMin ?? BLOCO_MINIMO
        const livres = lacunas(v, dia, agora, new Set([t.id]))
        const lacuna = livres.find((l) => l.fim - l.ini >= Math.min(dur, BLOCO_MINIMO))
        if (!lacuna) {
          fora.push(`“${t.titulo}” (não achei tempo livre hoje)`)
          continue
        }
        const cabe = Math.min(dur, Math.floor((lacuna.fim - lacuna.ini) / 5) * 5)
        const hora = hhmm(lacuna.ini)
        const alt =
          cabe >= dur
            ? alterarTarefa(e, t.id, { hora, paraHoje: true }, 'alterada', { campo: 'horário', antes: t.hora ? quando(hoje, t.hora) : `${quando(hoje)}, sem hora`, depois: quando(dia, hora) })
            : alterarTarefa(e, t.id, { hora, duracaoMin: cabe, paraHoje: true }, 'alterada', { campo: 'duração', antes: duracao(dur), depois: duracao(cabe), detalhe: quando(dia, hora) })
        if (aplicar(alt, dia)) tocadas.add(t.id)
      }
    }

    // 3. O resto da semana, se o dia está leve: o que não tem hora ou bate com outro compromisso no dia dele.
    if (planejado(v, dia, hoje) < livre / 2) {
      const semana = v.tarefas.itens
        .filter((t) => ativa(t) && t.etapa === 'pendente' && !t.paraHoje && t.prazo && t.prazo > dia && diasEntre(dia, t.prazo) <= 6 && !tocadas.has(t.id))
        .sort((a, b) => `${a.prazo}${a.hora ?? ''}`.localeCompare(`${b.prazo}${b.hora ?? ''}`))
      for (const t of semana) {
        const choque = t.hora ? conflitoDe(v, t, agora) : undefined
        if (t.hora && !choque) continue
        const dur = t.duracaoMin ?? BLOCO_MINIMO
        if (planejado(v, dia, hoje) + dur > livre) continue
        const ini = primeiroEncaixe(lacunas(v, dia, agora, new Set([t.id])), dur)
        if (ini === null) continue
        const hora = hhmm(ini)
        const patch: Partial<Tarefa> = { ...marcaDeAtraso(t, dia, hoje), prazo: dia, hora, paraHoje: dia === hoje, ordemHoje: dia === hoje ? proximaOrdem(v, hora) : undefined }
        if (!aplicar(alterarTarefa(e, t.id, patch, 'movida', antesEDepois(t.prazo, t.hora, dia, hora)), t.prazo, dia)) continue
        tocadas.add(t.id)
        if (choque) explicacoes.push(`${maiuscula(noDia(t.prazo!))}, “${t.titulo}” batia com “${choque.titulo}”; trouxe para ${dia === hoje ? 'hoje' : nomeDoDia(dia)} às ${hora}.`)
      }
    }

    // 3b. As sem prazo, se o dia continua leve: a alta prioridade primeiro, depois a mais antiga. Hoje, a tarefa entra
    //     no Hoje com a hora e continua sem prazo (não vira "atrasada" amanhã); noutro dia, o dia vira o prazo dela.
    if (planejado(v, dia, hoje) < livre / 2) {
      const pesoPrioridade = (t: Tarefa) => (t.prioridade === 'alta' ? 0 : t.prioridade === 'baixa' ? 2 : 1)
      const semPrazo = v.tarefas.itens
        .filter((t) => ativa(t) && t.etapa === 'pendente' && !t.paraHoje && !t.prazo && !t.eventoId && !tocadas.has(t.id))
        .sort((a, b) => pesoPrioridade(a) - pesoPrioridade(b) || (a.criadaEm ?? '').localeCompare(b.criadaEm ?? ''))
      for (const t of semPrazo) {
        if (planejado(v, dia, hoje) >= livre / 2) break
        const dur = t.duracaoMin ?? BLOCO_MINIMO
        if (planejado(v, dia, hoje) + dur > livre) continue
        const ini = primeiroEncaixe(lacunas(v, dia, agora, new Set([t.id])), dur)
        if (ini === null) continue
        const hora = hhmm(ini)
        const patch: Partial<Tarefa> =
          dia === hoje ? { hora, paraHoje: true, ordemHoje: proximaOrdem(v, hora) } : { prazo: dia, hora }
        if (!aplicar(alterarTarefa(e, t.id, patch, 'movida', antesEDepois(undefined, t.hora, dia, hora)), dia)) continue
        tocadas.add(t.id)
      }
    }

    // 4. Um bloco de estudo para a próxima prova, se couber no tempo livre e ainda não existir.
    for (const { evento, materia } of provas(v, dia)) {
      const titulo = `Estudar para a prova de ${materia}`
      if (v.tarefas.itens.some((t) => ativa(t) && normalizar(t.titulo) === normalizar(titulo))) continue
      if (planejado(v, dia, hoje) + BLOCO_ESTUDO > livre) {
        fora.push(`um bloco de estudo para a prova de ${materia} (passaria das ${duracao(livre)} livres)`)
        break
      }
      const ini = primeiroEncaixe(lacunas(v, dia, agora), BLOCO_ESTUDO)
      if (ini === null) {
        fora.push(`um bloco de estudo para a prova de ${materia} (não achei ${duracao(BLOCO_ESTUDO)} livres)`)
        break
      }
      const hora = hhmm(ini)
      const faltam = diasEntre(dia, evento.data)
      const tarefa: Tarefa = {
        id: `t-${c.base}-estudo`,
        versao: 1,
        titulo,
        area: materia,
        etapa: 'pendente',
        prazo: dia,
        hora,
        duracaoMin: BLOCO_ESTUDO,
        paraHoje: dia === hoje,
        ordemHoje: dia === hoje ? proximaOrdem(v, hora) : undefined,
        motivo: faltam === 1 ? 'prova amanhã' : `prova em ${faltam} dias`,
        subtarefas: [],
        criadaPor: 'assistente',
        criadaEm: c.em,
      }
      if (aplicar(criarTarefa(tarefa, { detalhe: `${quando(dia, hora)} · ${duracao(BLOCO_ESTUDO)}` }), dia)) tocadas.add(tarefa.id)
      break
    }
  }

  // 5. Conflitos de horário nos dias que a proposta organiza: viram decisões. Os horários das opções de uma
  //    decisão ficam reservados para as próximas do mesmo dia (nenhuma combinação de escolhas se sobrepõe).
  //    Num pedido de mover (não é "montar o dia"), só os conflitos que a própria mudança cria, no dia para onde ela vai:
  //    um choque antigo de outro dia não entra numa proposta que não fala dele.
  const movidas = new Set(tocadas)
  /** A tarefa bate com uma das que este pedido moveu para o dia `d`? */
  const bateComMovida = (t: Tarefa, d: string) => {
    const i = intervaloDaTarefa(t)
    return (
      !!i &&
      [...movidas].some((id) => {
        const m = v.tarefas.itens.find((x) => x.id === id)
        const j = m && diaNaAgenda(m, hoje) === d ? intervaloDaTarefa(m) : null
        return !!j && sobrepoe(i, j)
      })
    )
  }
  const diasDosConflitos = completo ? [...new Set([dia, ...diasMudados])] : [...diasMudados]
  for (const d of diasDosConflitos.sort()) {
    const reservas: Intervalo[] = []
    const comHora = v.tarefas.itens.filter((t) => ativa(t) && diaNaAgenda(t, hoje) === d && t.hora && !tocadas.has(t.id)).sort((a, b) => a.hora!.localeCompare(b.hora!))
    for (const t of comHora) {
      const bloqueio = conflitoDe(v, t, agora)
      if (!bloqueio || (!completo && !bateComMovida(t, d))) continue
      tocadas.add(t.id)
      diasLidos.add(d)
      if (cheia()) {
        cortadas += 1
        continue
      }
      const { decisao, unica, horarios } = decisaoDeConflito(c, v, t, bloqueio, reservas)
      if (decisao) {
        decisoes.push(decisao)
        reservas.push(...horarios)
      } else if (unica) {
        if (aplicar(unica, d)) explicacoes.push(`${maiuscula(noDia(d))}, “${t.titulo}” batia com “${bloqueio.titulo}”; só achei um horário livre para ele.`)
      } else fora.push(`“${t.titulo}” bate com “${bloqueio.titulo}” ${noDia(d)} e não achei outro horário livre`)
    }
  }

  const lidos = juntar(nomesDosDias([...diasLidos].sort()))
  const sinc = notaDaSincronizacao(e, 'Montei')
  if (!alteracoes.length && !decisoes.length) {
    // Sem nenhuma tarefa aberta (ex.: logo depois de "Começar do zero"), não há o que montar: diz isso, em vez de
    // "o seu dia já está montado (0 min de 6h)", e mostra o caminho.
    if (!e.tarefas.itens.some(ativa)) {
      return so(c, `Você ainda não tem tarefas abertas para eu encaixar. Capture o que precisa fazer (no + ou em “Capturar tarefa”) e eu monto o dia em volta da sua agenda.${sinc ? ` ${sinc}` : ''}`)
    }
    const plano = planoDoDia(e, dia, hoje)
    const quanto = `${duracao(plano.tarefasMin)} de ${duracao(livre)}${plano.feitasMin ? `, faltam ${duracao(plano.faltaMin)}` : ''}`
    const extra = fora.length ? ` Ficou de fora: ${juntar(fora)}.` : ''
    const montado = dia === hoje ? 'o seu dia já está montado' : diaMontado(dia)
    return so(c, `Li sua agenda e as tarefas de ${lidos}: ${montado}, sem conflitos e dentro do tempo livre (${quanto}). Não há nada para mudar.${extra}${sinc ? ` ${sinc}` : ''}`)
  }

  const proponho = alteracoes.length
    ? `Proponho ${plural(alteracoes.length, 'mudança', 'mudanças')}${decisoes.length ? ` e preciso de ${decisoes.length === 1 ? 'uma decisão sua' : `${decisoes.length} decisões suas`}` : ''}.`
    : `Achei ${decisoes.length === 1 ? 'um conflito' : `${decisoes.length} conflitos`} e preciso de ${decisoes.length === 1 ? 'uma decisão sua' : `${decisoes.length} decisões suas`}.`
  const partes = [`Li sua agenda e as tarefas de ${lidos}.`]
  if (sinc) partes.push(sinc)
  partes.push(...explicacoes, proponho)
  if (fora.length) partes.push(`Ficou de fora: ${juntar(fora)}.`)
  if (cortadas) partes.push(`Deixei ${plural(cortadas, 'mudança', 'mudanças')} para uma próxima proposta: no máximo ${MAXIMO_ALTERACOES} por vez.`)
  // Num pedido de mover, a proposta é do dia para onde a tarefa vai ("Sua segunda ficou com…"), não de hoje.
  const base = { alteracoes, decisoes, dia: !completo && doPedido.length ? doPedido[0].dia : dia, resumo: '' }
  return comProposta(c, partes.join(' '), { ...base, resumo: fraseDaProposta({ ...base, id: '', numero: 0, pedido: '', estado: 'aberta', removidas: [], criadaEm: '' }) })
}

// ---------------------------------------------------------------- replanejar (várias tarefas, vários dias)

export interface PedidoDeReplanejar {
  /** Primeiro e último dia do período ('YYYY-MM-DD'). */
  de: string
  ate: string
  /**
   * 'ajustar' (padrão): só o que precisa (atrasadas, sem horário, em conflito, dias acima do tempo livre).
   * 'tudo': redistribui todas as tarefas abertas do período, do zero.
   */
  modo: 'ajustar' | 'tudo'
  /** Tarefas que vão primeiro, na ordem (ids). */
  prioridade?: string[]
}

const PESO_PRIORIDADE = { alta: 0, media: 1, baixa: 2 } as const

/**
 * Replanejar: encaixa várias tarefas em vários dias numa proposta só (com Confirmar e Desfazer, como o resto). A conta
 * é toda do app: cada tarefa vai para o primeiro horário livre (08:00–22:00, sem bater com evento nem com outra
 * tarefa) do primeiro dia do período em que ainda cabe no tempo livre (Configurações), na ordem: as que a pessoa pôs
 * na frente, as atrasadas, a prioridade e o prazo. A tarefa do agora e as ligadas a um evento ficam onde estão. O que
 * não couber em nenhum dia é dito ("não coube"), nunca encaixado à força.
 */
export function replanejar(c: Contexto, p: PedidoDeReplanejar): Resposta {
  const { e, hoje, agora } = c
  if (!e.config.assistente.lerAgendaTarefas) {
    return so(c, 'Para replanejar eu preciso ler a sua agenda e as suas tarefas, e isso está desligado em Configurações > Assistente. Nada foi alterado.')
  }
  const de = p.de < hoje ? hoje : p.de
  const ate = p.ate < de ? de : p.ate
  const dias: string[] = []
  for (let d = de; d <= ate && dias.length < 14; d = adicionarDias(d, 1)) dias.push(d)
  const livre = e.config.livreMin
  const dur = (t: Tarefa) => t.duracaoMin ?? BLOCO_MINIMO
  const noPeriodo = (t: Tarefa) => {
    const d = diaNaAgenda(t, hoje)
    return !!d && d <= ate
  }
  const movivel = (t: Tarefa) => ativa(t) && t.etapa === 'pendente' && !t.eventoId && noPeriodo(t)

  // 1. Quais tarefas entram.
  const escolhidas = new Map<string, Tarefa>()
  for (const t of e.tarefas.itens) {
    if (!movivel(t)) continue
    const d = diaNaAgenda(t, hoje)!
    const atrasada = d < hoje || (!!t.prazo && t.prazo < hoje)
    if (p.modo === 'tudo' || atrasada || !t.hora || conflitoDe(e, t, agora)) escolhidas.set(t.id, t)
  }
  if (p.modo === 'ajustar') {
    // Dia acima do tempo livre: saem as de menor prioridade e mais tarde, até caber.
    for (const d of dias) {
      let sobra = planejado(e, d, hoje) - livre
      if (sobra <= 0) continue
      const doDia = e.tarefas.itens
        .filter((t) => movivel(t) && diaNaAgenda(t, hoje) === d && !escolhidas.has(t.id))
        .sort((a, b) => PESO_PRIORIDADE[b.prioridade ?? 'media'] - PESO_PRIORIDADE[a.prioridade ?? 'media'] || (b.hora ?? '').localeCompare(a.hora ?? ''))
      for (const t of doDia) {
        if (sobra <= 0) break
        escolhidas.set(t.id, t)
        sobra -= dur(t)
      }
    }
  }
  const frente = p.prioridade ?? []
  const fila = [...escolhidas.values()].sort((a, b) => {
    const fa = frente.indexOf(a.id)
    const fb = frente.indexOf(b.id)
    if (fa !== fb) return (fa < 0 ? 99 : fa) - (fb < 0 ? 99 : fb)
    const atrA = (a.prazo ?? '9999') < hoje ? 0 : 1
    const atrB = (b.prazo ?? '9999') < hoje ? 0 : 1
    return (
      atrA - atrB ||
      PESO_PRIORIDADE[a.prioridade ?? 'media'] - PESO_PRIORIDADE[b.prioridade ?? 'media'] ||
      (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999') ||
      dur(b) - dur(a)
    )
  })

  // 2. Encaixar, uma por uma, no estado como ficaria (as próximas respeitam as anteriores).
  let v = e
  const alteracoes: Alteracao[] = []
  const pendentes = new Set(fila.map((t) => t.id))
  const fora: string[] = []
  let cortadas = 0
  /** Minutos já ocupados no dia, sem contar as tarefas que ainda vão ser encaixadas (o lugar delas está livre). */
  const usado = (d: string) =>
    planejado(v, d, hoje) - v.tarefas.itens.filter((t) => pendentes.has(t.id) && diaNaAgenda(t, hoje) === d).reduce((s, t) => s + (t.duracaoMin ?? 0), 0)
  for (const t of fila) {
    const atual = v.tarefas.itens.find((x) => x.id === t.id) ?? t
    let lugar: { d: string; hora: string } | null = null
    for (const d of dias) {
      if (usado(d) + dur(t) > livre) continue
      const ini = primeiroEncaixe(lacunas(v, d, agora, pendentes), dur(t))
      if (ini === null) continue
      lugar = { d, hora: hhmm(ini) }
      break
    }
    pendentes.delete(t.id)
    if (!lugar) {
      fora.push(`“${t.titulo}”`)
      continue
    }
    const deOnde = diaNaAgenda(atual, hoje)
    if (deOnde === lugar.d && atual.hora === lugar.hora) continue
    if (alteracoes.length >= MAXIMO_ALTERACOES) {
      cortadas += 1
      continue
    }
    const patch: Partial<Tarefa> = {
      ...marcaDeAtraso(atual, lugar.d, hoje),
      prazo: lugar.d,
      hora: lugar.hora,
      paraHoje: lugar.d === hoje,
      ordemHoje: lugar.d === hoje ? proximaOrdem(v, lugar.hora) : undefined,
    }
    const alt = alterarTarefa(e, t.id, patch, 'movida', antesEDepois(deOnde, atual.hora, lugar.d, lugar.hora))
    alteracoes.push({ ...alt, dias: [...new Set([deOnde, lugar.d].filter((x): x is string => !!x))] })
    v = reduzir(v, alt.acao)
  }

  // 3. A resposta.
  const periodo = dias.length === 1 ? noDia(de) : `de ${nomeDoDia(de)} (${dataCurta(de)}) a ${nomeDoDia(ate)} (${dataCurta(ate)})`
  const sinc = notaDaSincronizacao(e, 'Replanejei')
  const foraTexto = fora.length ? `Não coube no tempo livre: ${juntar(fora)}.` : ''
  if (!alteracoes.length) {
    const ok = escolhidas.size ? 'não achei como melhorar sem passar do tempo livre' : 'está tudo em ordem: sem atrasadas, sem conflitos e dentro do tempo livre'
    return so(c, [`Li sua agenda e as tarefas ${periodo}: ${ok}. Não há nada para mudar.`, foraTexto, sinc].filter(Boolean).join(' '))
  }
  const lidos = [...new Set(alteracoes.flatMap((a) => a.dias ?? []))].sort()
  const partes = [`Li sua agenda e as tarefas de ${juntar(nomesDosDias(lidos))}.`]
  if (sinc) partes.push(sinc)
  partes.push(`Proponho ${plural(alteracoes.length, 'mudança', 'mudanças')} ${periodo}, cada uma no primeiro horário livre que cabe no seu tempo do dia.`)
  if (foraTexto) partes.push(foraTexto)
  if (cortadas) partes.push(`Deixei ${plural(cortadas, 'mudança', 'mudanças')} para uma próxima proposta: no máximo ${MAXIMO_ALTERACOES} por vez.`)
  const base = { alteracoes, decisoes: [], dia: lidos[0] ?? de, resumo: '' }
  return comProposta(c, partes.join(' '), { ...base, resumo: fraseDaProposta({ ...base, id: '', numero: 0, pedido: '', estado: 'aberta', removidas: [], criadaEm: '' }) })
}

/** Pedido de replanejar no modo simples: "replaneje minha semana", "refaça minhas tarefas", "reorganize as atrasadas". */
export function pedeReplanejar(n: string): boolean {
  return (
    /\b(replanej\w*|reorganiz\w*|refa(ca|z|zer|zendo)|redistribu\w*|reagend\w*|reprogram\w*|remarc\w*|remarqu\w*)\b.*\b(tarefas|semana|tudo|todas|atrasad\w*|dias|agenda)\b/.test(n) ||
    /\b(organiz\w*|planej\w*|distribu\w*)\b.*\b(semana|todas as tarefas|minhas tarefas|tarefas atrasadas|as atrasadas)\b/.test(n)
  )
}

/** O período e o modo ditos no pedido ("amanhã", "a semana", "até sexta", "tudo"). */
export function lerReplanejar(texto: string, hoje: string): PedidoDeReplanejar {
  const n = normalizar(texto)
  const tudo = /\b(tudo|todas|do zero|refa(ca|z|zer)|redistribu\w*)\b/.test(n) && !/\batrasad/.test(n)
  const modo = tudo ? 'tudo' : 'ajustar'
  if (/\bamanha\b/.test(n) && !/\bsemana\b/.test(n)) {
    const d = adicionarDias(hoje, 1)
    return { de: d, ate: d, modo }
  }
  if (/\bhoje\b/.test(n) && !/\bsemana\b/.test(n)) return { de: hoje, ate: hoje, modo }
  const i = n.indexOf(' ate ')
  const ate = i >= 0 ? lerDia(n.slice(i), hoje) : undefined
  return { de: hoje, ate: ate && ate >= hoje ? ate : adicionarDias(hoje, 6), modo }
}

// ---------------------------------------------------------------- espaçar as tarefas de um dia

export interface PedidoDeEspacar {
  dia: string
  /** As tarefas a espaçar; vazio = todas as que têm horário no dia. */
  ids: string[]
  /** Minutos entre o fim de uma e o começo da próxima; sem ele, o app escolhe (mais folga do que há hoje). */
  intervaloMin?: number
}

/** "espace minhas tarefas", "dê mais intervalo entre elas", "separe mais os horários das duas". */
export function pedeEspacar(n: string): boolean {
  return (
    /\b(espac\w*|intervalo|folga|separ\w*|distanci\w*|afast\w*|respiro)\b/.test(n) &&
    /\b(tarefas|elas|eles|as duas|os dois|as tres|horarios?|entre)\b/.test(n)
  )
}

/** O intervalo dito: "30 min", "1 hora", "meia hora", "uma hora e meia". */
export function lerIntervalo(n: string): number | undefined {
  if (/\buma hora e meia\b/.test(n)) return 90
  if (/\bmeia hora\b/.test(n)) return 30
  if (/\buma hora\b/.test(n)) return 60
  const m = n.match(/\b(\d{1,3})\s*(min|minutos?)\b/)
  if (m) return Number(m[1])
  const h = n.match(/\b(\d)\s*(h|hora|horas)\b(?!\s*\d)/)
  if (h && !/\bas\s+\d/.test(n)) return Number(h[1]) * 60
  return undefined
}

/** O dia dito (padrão: hoje) e o intervalo; as tarefas são as do dia (a pessoa diz "as duas", "minhas tarefas"). */
export function lerEspacar(texto: string, e: Estado, hoje: string): PedidoDeEspacar {
  const n = normalizar(texto)
  const dito = lerDia(texto, hoje)
  // Só as citadas pelo título, se a pessoa citou alguma; senão, todas do dia.
  const doDia = e.tarefas.itens.filter((t) => ativa(t) && t.etapa === 'pendente' && t.hora && diaNaAgenda(t, hoje) === (dito ?? hoje))
  const citadas = doDia.filter((t) => n.includes(normalizar(t.titulo)))
  return { dia: dito ?? hoje, ids: citadas.length >= 2 ? citadas.map((t) => t.id) : [], intervaloMin: lerIntervalo(n) }
}

/**
 * Espaça as tarefas de um dia: uma depois da outra, na ordem de agora, com um intervalo entre o fim de uma e o começo
 * da próxima, sem bater com os compromissos nem com as outras tarefas, e nunca antes de agora. Sem intervalo dito, dá
 * mais folga do que a maior que já existe (pelo menos 30 min). Vira uma proposta para confirmar.
 */
export function espacar(c: Contexto, p: PedidoDeEspacar): Resposta {
  const { e, hoje, agora } = c
  if (!e.config.assistente.lerAgendaTarefas) {
    return so(c, 'Para mexer nos horários eu preciso ler a sua agenda e as suas tarefas, e isso está desligado em Configurações > Assistente. Nada foi alterado.')
  }
  const dia = p.dia < hoje ? hoje : p.dia
  const qual = dia === hoje ? 'hoje' : noDia(dia)
  const doDia = e.tarefas.itens.filter((t) => ativa(t) && t.etapa === 'pendente' && !t.eventoId && diaNaAgenda(t, hoje) === dia)
  const escolhidas = (p.ids.length ? doDia.filter((t) => p.ids.includes(t.id)) : doDia.filter((t) => t.hora)).sort((a, b) =>
    (a.hora ?? '99:99').localeCompare(b.hora ?? '99:99'),
  )
  if (escolhidas.length < 2) {
    return so(c, `Para espaçar, preciso de pelo menos duas tarefas com horário ${qual}. ${escolhidas.length ? `Só achei “${escolhidas[0].titulo}”.` : 'Não achei nenhuma.'} Não mudei nada.`)
  }
  const dur = (t: Tarefa) => t.duracaoMin ?? BLOCO_MINIMO
  // A folga de agora entre uma e a próxima; sem intervalo dito, a nova é maior que a maior delas.
  let maiorFolga = 0
  for (let i = 1; i < escolhidas.length; i++) {
    const a = escolhidas[i - 1]
    const b = escolhidas[i]
    if (a.hora && b.hora) maiorFolga = Math.max(maiorFolga, paraMinutos(b.hora) - (paraMinutos(a.hora) + dur(a)))
  }
  const intervalo = Math.min(240, Math.max(5, p.intervaloMin ?? Math.max(30, Math.ceil((maiorFolga + 30) / 15) * 15)))

  const ids = new Set(escolhidas.map((t) => t.id))
  const agoraMin = dia === hoje ? paraMinutos(horaMin(agora)) : 0
  let cursor = Math.max(INICIO_DIA, escolhidas[0].hora ? paraMinutos(escolhidas[0].hora) : INICIO_DIA, agoraMin)
  const reservas: Intervalo[] = []
  const alteracoes: Alteracao[] = []
  const novos: string[] = []
  const fora: string[] = []
  for (const t of escolhidas) {
    const ini = primeiroEncaixe(lacunas(e, dia, agora, ids, reservas), dur(t), cursor)
    if (ini === null) {
      fora.push(`“${t.titulo}”`)
      continue
    }
    reservas.push({ ini, fim: ini + dur(t), origem: 'tarefa', id: t.id, titulo: t.titulo })
    cursor = ini + dur(t) + intervalo
    const hora = hhmm(ini)
    novos.push(`“${t.titulo}” às ${hora}`)
    if (t.hora === hora || alteracoes.length >= MAXIMO_ALTERACOES) continue
    alteracoes.push({ ...alterarTarefa(e, t.id, { hora }, 'alterada', { campo: 'horário', antes: quando(dia, t.hora), depois: quando(dia, hora) }), dias: [dia] })
  }
  const foraTexto = fora.length ? ` Não coube até as 22h: ${juntar(fora)}.` : ''
  if (!alteracoes.length) return so(c, `As tarefas ${qual} já estão com ${duracao(intervalo)} ou mais entre elas.${foraTexto} Não mudei nada.`)
  const semDuracao = escolhidas.some((t) => !t.duracaoMin) ? ` As sem duração marcada contei como ${duracao(BLOCO_MINIMO)}.` : ''
  const texto = `Espacei ${plural(escolhidas.length - fora.length, 'tarefa', 'tarefas')} ${qual} com ${duracao(intervalo)} entre uma e outra: ${juntar(novos)}.${semDuracao}${foraTexto}`
  const base = { alteracoes, decisoes: [], dia, resumo: '' }
  return comProposta(c, texto, { ...base, resumo: fraseDaProposta({ ...base, id: '', numero: 0, pedido: '', estado: 'aberta', removidas: [], criadaEm: '' }) })
}

/**
 * Até 3 horários em que a tarefa cabe no dia (sem bater com a agenda nem com as outras tarefas, nunca antes de agora),
 * de hora em hora dentro das lacunas livres, fora o horário em que ela já está.
 */
function horariosLivres(c: Contexto, t: Tarefa, dia: string): string[] {
  const dur = t.duracaoMin ?? BLOCO_MINIMO
  const saida: string[] = []
  for (const l of lacunas(c.e, dia, c.agora, new Set([t.id]))) {
    for (let ini = l.ini; ini + dur <= l.fim && saida.length < 3; ini += 60) {
      const hora = hhmm(ini)
      if (hora !== t.hora) saida.push(hora)
    }
    if (saida.length >= 3) break
  }
  return saida
}
