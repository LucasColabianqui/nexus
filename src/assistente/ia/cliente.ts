/**
 * Lado do app da IA: o resumo dos dados que vai para a IA (só o que Configurações > Assistente libera), o pedido ao
 * servidor local e a tradução da resposta para o planejador (simulador.ts), que monta a proposta com Confirmar.
 */
import type { Mensagem } from '../../dados/assistente'
import { cabecalhosDaApi } from '../../dados/chaveDeAcesso'
import { minutosNaSemana } from '../../dados/estudos'
import { resumoDoMes, usoDosEnvelopes } from '../../dados/financas'
import { adicionarDias, dataCurta, dataLonga, diasEntre, dinheiro, duracao, horaMin, isoData, momento } from '../../dados/formato'
import type { Estado } from '../../dados/loja'
import { moduloLigado } from '../../dados/pequenas'
import { categoriaDaPergunta, lerDia, lerHora, normalizar } from '../entender'
import { lerEspacar, lerIntervalo, lerReplanejar, pedeEspacar, PERIODOS, responder, responderFerramenta, type Ferramenta, type Resposta } from '../simulador'
import { nomeDoDia, planoDoDia, textoDoPlano } from '../tempo'
import { CONTEXTO_MAX, HISTORICO_MAX, PEDIDO_MAX, ROTA_ESTADO_IA, ROTA_IA, type ErroIa, type EstadoIa, type Fala, type PedidoIa, type RespostaIa } from './protocolo'

// ---------------------------------------------------------------- o contexto

const MAX_TAREFAS = 30
const MAX_EVENTOS = 40
/** Quantos dias à frente a agenda vai no contexto. */
const DIAS_DE_AGENDA = 7

/** 'hoje', 'amanhã' ou nada, para o calendário do contexto. */
const i0 = (d: string, hoje: string) => (d === hoje ? 'hoje:' : d === adicionarDias(hoje, 1) ? 'amanhã:' : '-')

function linhaDoDia(dia: string, hoje: string): string {
  const d = diasEntre(hoje, dia)
  const rel = d === 0 ? 'hoje' : d === 1 ? 'amanhã' : d === -1 ? 'ontem' : nomeDoDia(dia)
  return `${rel} ${dataCurta(dia)} (${dia})`
}

/**
 * O resumo que vai para a IA, em texto. Respeita Configurações > Assistente: agenda e tarefas, notas e estudos, e os
 * valores de Finanças (fechados por padrão; liberados só se a pessoa ligou ou liberou nesta conversa). Módulo
 * desligado não entra.
 */
export function contextoParaIa(e: Estado, agora: Date): string {
  const hoje = isoData(agora)
  const permite = e.config.assistente
  const ligado = (id: string) => moduloLigado(e.config, id)
  const partes: string[] = []

  if (permite.lerAgendaTarefas && ligado('tarefas')) {
    const abertas = e.tarefas.itens
      .filter((t) => t.etapa !== 'concluida' && !t.removidaEm)
      .sort((a, b) => (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999') || (a.hora ?? '').localeCompare(b.hora ?? ''))
    const linhas = abertas.slice(0, MAX_TAREFAS).map((t) => {
      const bits = [t.titulo, t.area]
      if (t.prazo) {
        const atraso = diasEntre(t.prazo, hoje)
        bits.push(`prazo ${linhaDoDia(t.prazo, hoje)}${t.hora ? ` às ${t.hora}` : ''}${atraso > 0 ? `, atrasada há ${atraso} ${atraso === 1 ? 'dia' : 'dias'}` : ''}`)
      } else bits.push('sem prazo')
      if (t.duracaoMin) bits.push(duracao(t.duracaoMin))
      if (t.paraHoje) bits.push(t.etapa === 'andamento' ? 'no Hoje, em andamento agora' : 'no Hoje')
      return `- ${bits.join(' · ')}`
    })
    const feitasHoje = e.tarefas.itens.filter((t) => t.etapa === 'concluida' && t.feitaEm && isoData(new Date(t.feitaEm)) === hoje && !t.removidaEm)
    partes.push(`Tarefas abertas (${abertas.length}${abertas.length > MAX_TAREFAS ? `, mostrando ${MAX_TAREFAS}` : ''}):`, ...(linhas.length ? linhas : ['- nenhuma']))
    if (feitasHoje.length) partes.push(`Concluídas hoje: ${feitasHoje.map((t) => t.titulo).join('; ')}.`)
    partes.push(`Tempo livre planejável por dia: ${duracao(e.config.livreMin)}.`)
  }

  // O calendário dos próximos 14 dias, com o dia da semana já calculado: a IA usa estas datas em vez de contar sozinha.
  partes.push(
    'Calendário (use estas datas AAAA-MM-DD; "segunda" é a próxima segunda desta lista, ou hoje se hoje for segunda):',
    Array.from({ length: 14 }, (_, i) => adicionarDias(hoje, i))
      .map((d) => `${i0(d, hoje)} ${nomeDoDia(d)} ${d}`)
      .join('; '),
  )

  // O plano de cada dia já somado pelo app (a mesma conta da tela Hoje): a IA copia daqui em vez de somar sozinha.
  if (permite.lerAgendaTarefas && (ligado('tarefas') || ligado('agenda'))) {
    const dias = Array.from({ length: DIAS_DE_AGENDA }, (_, i) => adicionarDias(hoje, i))
    const planos = dias.map((d) => planoDoDia(e, d, hoje)).filter((p, i) => i === 0 || p.itens.length)
    partes.push(
      'Plano de cada dia, já somado pelo app (use estes números ao listar o dia ou contar horas; "planejado" é a soma das tarefas do dia, feitas e a fazer; os compromissos ficam fora do tempo livre):',
      ...planos.map((p) => textoDoPlano(p, hoje, e.config.livreMin)),
    )
  }

  if (permite.lerAgendaTarefas && ligado('agenda')) {
    const ate = adicionarDias(hoje, DIAS_DE_AGENDA)
    const eventos = e.agenda.eventos
      .filter((ev) => ev.data >= hoje && ev.data <= ate)
      .sort((a, b) => `${a.data}${a.inicio}`.localeCompare(`${b.data}${b.inicio}`))
    const linhas = eventos
      .slice(0, MAX_EVENTOS)
      .map((ev) => `- ${linhaDoDia(ev.data, hoje)} ${ev.diaInteiro ? 'dia inteiro' : ev.semFim ? `às ${ev.inicio}` : `${ev.inicio}–${ev.fim}`} · ${ev.titulo}${ev.local ? ` · ${ev.local}` : ''} · ${ev.origem === 'google' ? 'Google Calendar (só leitura)' : 'Nexus'}`)
    partes.push(`Agenda de hoje até ${dataCurta(ate)}:`, ...(linhas.length ? linhas : ['- nada marcado']))
  }

  if (permite.lerNotasEstudos && ligado('estudos') && e.estudos.materias.length) {
    const feitos = minutosNaSemana(e.estudos, hoje)
    partes.push(
      'Estudos (meta da semana):',
      ...e.estudos.materias.map((m) => {
        const n = (e.estudos.cartoes ?? []).filter((c) => c.materiaId === m.id).length
        return `- ${m.nome}: ${duracao(feitos.get(m.id) ?? 0)} de ${duracao(m.metaSemanaMin)}${n ? ` · ${n} ${n === 1 ? 'flashcard' : 'flashcards'}` : ''}`
      }),
    )
  }

  if (ligado('financas')) {
    if (permite.lerValoresFinancas || e.assistente.valoresLiberados) {
      const r = resumoDoMes(e.financas, hoje)
      partes.push(
        `Finanças do mês: saldo ${dinheiro(r.saldoCentavos)}, receitas ${dinheiro(r.receitasCentavos)}, despesas ${dinheiro(r.despesasCentavos)}, previsão no fim do mês ${dinheiro(r.previsaoCentavos)}.`,
        ...usoDosEnvelopes(e.financas, hoje).map((u) => `- envelope ${u.envelope.nome}: ${dinheiro(u.gastoCentavos)} de ${dinheiro(u.envelope.limiteCentavos)}`),
      )
    } else partes.push('Finanças: os valores estão fechados para você (a pessoa pode liberar em Configurações > Assistente). Você pode registrar gastos que ela contar.')
  }

  const texto = partes.join('\n')
  return texto.length > CONTEXTO_MAX ? `${texto.slice(0, CONTEXTO_MAX - 20)}\n(…cortado)` : texto
}

/** No lugar de uma fala antiga do assistente que mostra o que as permissões de agora fecham. */
export const FALA_OCULTA = '(resposta anterior oculta: as permissões de Configurações > Assistente mudaram)'

/**
 * Uma fala antiga do assistente, como pode ir para a IA com as permissões de AGORA: com a agenda e as tarefas
 * desligadas, nenhuma fala dele vai (falam do dia, das tarefas e do Google); com os valores de Finanças fechados,
 * nenhuma que tenha um valor em reais. As falas da pessoa vão como ela escreveu.
 */
function falaPermitida(e: Estado, m: Mensagem): string {
  const texto = m.texto!.slice(0, PEDIDO_MAX)
  if (m.autor !== 'assistente') return texto
  const permite = e.config.assistente
  const valoresAbertos = (permite.lerValoresFinancas || e.assistente.valoresLiberados) && moduloLigado(e.config, 'financas')
  if (!permite.lerAgendaTarefas) return FALA_OCULTA
  if (!valoresAbertos && /R\$|\d+,\d{2}\b/.test(texto)) return FALA_OCULTA
  return texto
}

/** O pedido de uma mensagem da conversa: o texto, as falas anteriores (filtradas pelas permissões) e o contexto. */
export function montarPedido(e: Estado, mensagemId: string, agora: Date): PedidoIa | null {
  const i = e.assistente.conversa.findIndex((m) => m.id === mensagemId)
  const m = e.assistente.conversa[i]
  if (!m?.texto?.trim()) return null
  const historico: Fala[] = e.assistente.conversa
    .slice(0, i)
    .filter((x) => x.texto?.trim())
    .slice(-HISTORICO_MAX)
    .map((x) => ({ autor: x.autor, texto: falaPermitida(e, x) }))
  return {
    pedido: m.texto.slice(0, PEDIDO_MAX),
    historico,
    contexto: contextoParaIa(e, agora),
    nome: e.config.nome.slice(0, 80),
    agora: `${dataLonga(isoData(agora))}, ${horaMin(agora)}`,
  }
}

// ---------------------------------------------------------------- o servidor

export type ResultadoPedido = { ok: true; resposta: RespostaIa } | { ok: false; erro: ErroIa }

/** Prazo do lado do app (um pouco mais que o do servidor). */
const PRAZO_APP_MS = 25_000

export async function pedirIa(p: PedidoIa, buscar: typeof fetch = fetch): Promise<ResultadoPedido> {
  try {
    const r = await buscar(ROTA_IA, {
      method: 'POST',
      headers: cabecalhosDaApi({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(p),
      signal: AbortSignal.timeout(PRAZO_APP_MS),
    })
    const corpo = (await r.json().catch(() => null)) as { erro?: ErroIa } | RespostaIa | null
    if (r.ok && corpo && 'tipo' in corpo) return { ok: true, resposta: corpo }
    return { ok: false, erro: (corpo && 'erro' in corpo && corpo.erro) || 'falha' }
  } catch {
    return { ok: false, erro: 'falha' }
  }
}

let estadoEmCache: Promise<EstadoIa> | null = null

/** A IA está ligada no servidor? Pergunta uma vez por carga (o .env só muda reiniciando o servidor). */
export function consultarEstadoIa(buscar: typeof fetch = fetch): Promise<EstadoIa> {
  estadoEmCache ??= buscar(ROTA_ESTADO_IA, { headers: cabecalhosDaApi() })
    .then((r) => (r.ok ? r.json() : { ativa: false }))
    .then((c: EstadoIa) => (c && c.ativa === true ? { ativa: true, modelo: typeof c.modelo === 'string' ? c.modelo : undefined } : { ativa: false }))
    .catch(() => ({ ativa: false }))
  return estadoEmCache
}

/** Só para testes. */
export function esquecerEstadoIa() {
  estadoEmCache = null
}

/** Os testes (Vitest) nunca chamam a rede: o assistente responde com o simulador, como antes. */
export const iaPermitida = () => import.meta.env.MODE !== 'test'

// ---------------------------------------------------------------- a resposta → o planejador

/** Texto curto de um argumento: sem quebras nem caracteres de controle, cortado em `max`. */
const texto = (v: unknown, max = 120) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '')

/** 'AAAA-MM-DD' de verdade (nada de 31/02), ou ''. */
function diaIso(v: unknown): string {
  const d = texto(v, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return ''
  const t = new Date(`${d}T12:00:00`)
  return Number.isNaN(t.getTime()) || isoData(t) !== d ? '' : d
}

/** 'HH:MM' (aceita 'H:MM'), ou undefined. */
function horaValida(v: unknown): string | undefined {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(texto(v, 5))
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : undefined
}

const comparavel = (s: string) => normalizar(s).replace(/\s+/g, ' ').trim()

/**
 * O que a IA pediu, já conferido, para o planejador montar direto (sem reler uma frase). `{ texto }` quando a
 * resposta já é uma frase do app (tarefa não achada ou repetida); `undefined` se os argumentos não servem (aí o
 * pedido original vai para o planejador, como no modo simples).
 */
/**
 * O dia dito pela pessoa: na frase de agora ou, se ela não disse ("na parte da noite"), nas duas falas anteriores
 * dela ("deixe na segunda"). A IA às vezes erra a conta do dia da semana ("segunda" virava sexta): quando a pessoa
 * disse o dia, vale o que ela disse, calculado pelo app.
 */
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** "4 de janeiro" (o mês por extenso): no ano de hoje, ou no seguinte se já passou. */
function diaComMes(texto: string, hoje: string): string | undefined {
  const m = normalizar(texto).match(/\b(\d{1,2}) de (janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/)
  if (!m) return undefined
  const dd = Number(m[1])
  const mm = MESES.indexOf(m[2]) + 1
  if (dd < 1 || dd > 31) return undefined
  let ano = Number(hoje.slice(0, 4))
  const d = (a: number) => `${a}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`
  if (d(ano) < hoje) ano += 1
  return d(ano)
}

export function diaDito(original: string, e: Estado, hoje: string): string | undefined {
  const agora = diaComMes(original, hoje) ?? lerDia(original, hoje)
  if (agora) return agora
  const falas = e.assistente.conversa.filter((m) => m.autor === 'voce' && m.texto?.trim())
  // A última fala é a de agora (quando já está na conversa): ela já foi lida acima.
  const anteriores = falas.at(-1)?.texto === original ? falas.slice(-3, -1) : falas.slice(-2)
  for (const m of [...anteriores].reverse()) {
    const d = diaComMes(m.texto!, hoje) ?? lerDia(m.texto!, hoje)
    if (d) return d
  }
  return undefined
}

export function ferramentaDoPlanejador(r: Extract<RespostaIa, { tipo: 'ferramenta' }>, e: Estado, hoje: string, original = ''): Ferramenta | { texto: string } | undefined {
  const a = r.argumentos
  // "Espaçar as tarefas" dito com outras palavras: mesmo que a IA escolha mover uma tarefa, o pedido é espaçar.
  if (original && r.nome === 'mover_tarefa' && pedeEspacar(normalizar(original)) && !lerHora(original)) {
    return { tipo: 'espacar', ...lerEspacar(original, e, hoje) }
  }
  switch (r.nome) {
    case 'montar_dia':
      return { tipo: 'montarDia', amanha: a.dia === 'amanha' }
    case 'mover_tarefa': {
      const titulo = texto(a.tarefa, 200)
      const dia = diaDito(original, e, hoje) ?? diaIso(a.dia)
      if (!titulo || !dia || dia < hoje) return undefined
      // A tarefa pelo título exato (sem acento e maiúsculas), entre as abertas: nunca por palavras parecidas.
      const iguais = e.tarefas.itens.filter((t) => !t.removidaEm && t.etapa !== 'concluida' && comparavel(t.titulo) === comparavel(titulo))
      if (!iguais.length) return { texto: `Não achei a tarefa “${titulo}” entre as abertas. Me diga o nome como aparece em Tarefas. Não mudei nada.` }
      if (iguais.length > 1) {
        const prazos = iguais.map((t) => (t.prazo ? `prazo ${dataCurta(t.prazo)}${t.hora ? ` às ${t.hora}` : ''}` : 'sem prazo'))
        return { texto: `Achei ${iguais.length} tarefas chamadas “${iguais[0].titulo}” (${prazos.join('; ')}). Qual delas você quer mudar? Não mudei nada.` }
      }
      // A hora também: se a pessoa disse ("às 20"), vale a dela.
      return { tipo: 'mover', tarefaId: iguais[0].id, dia, hora: lerHora(original) ?? horaValida(a.hora) }
    }
    case 'espacar_tarefas': {
      const dia = diaDito(original, e, hoje) ?? diaIso(a.dia) ?? hoje
      const titulos = Array.isArray(a.tarefas) ? a.tarefas.map((x) => comparavel(texto(x, 200))).filter(Boolean) : []
      const abertas = e.tarefas.itens.filter((t) => !t.removidaEm && t.etapa !== 'concluida')
      const ids = titulos.map((ti) => abertas.find((t) => comparavel(t.titulo) === ti)?.id).filter((x): x is string => !!x)
      const dito = original ? lerIntervalo(normalizar(original)) : undefined
      const daIa = typeof a.intervalo_min === 'number' && a.intervalo_min > 0 ? Math.round(a.intervalo_min) : undefined
      return { tipo: 'espacar', dia: dia < hoje ? hoje : dia, ids: ids.length >= 2 ? ids : [], intervaloMin: dito ?? daIa }
    }
    case 'replanejar': {
      const de = diaIso(a.de) ?? hoje
      const ate = diaIso(a.ate) ?? adicionarDias(de < hoje ? hoje : de, 6)
      const titulos = Array.isArray(a.prioridade) ? a.prioridade.map((x) => comparavel(texto(x, 200))).filter(Boolean) : []
      const abertas = e.tarefas.itens.filter((t) => !t.removidaEm && t.etapa !== 'concluida')
      const prioridade = titulos.map((ti) => abertas.find((t) => comparavel(t.titulo) === ti)?.id).filter((x): x is string => !!x)
      // O período dito na frase vale mais que o palpite da IA ("até sexta", "amanhã").
      const dito = original ? lerReplanejar(original, hoje) : undefined
      const temPeriodo = !!original && /\b(amanha|hoje|ate|semana)\b/.test(normalizar(original))
      return {
        tipo: 'replanejar',
        de: temPeriodo && dito ? dito.de : de < hoje ? hoje : de,
        ate: temPeriodo && dito ? dito.ate : ate,
        modo: a.modo === 'tudo' ? 'tudo' : 'ajustar',
        prioridade,
      }
    }
    case 'registrar_lancamento': {
      const valor = typeof a.valor === 'number' ? a.valor : Number(texto(a.valor, 20).replace(',', '.'))
      const centavos = Math.round(valor * 100)
      const descricao = texto(a.descricao, 60)
      if (!Number.isFinite(valor) || centavos <= 0 || centavos > 100_000_000 || !descricao) return undefined
      if (a.tipo !== 'gasto' && a.tipo !== 'receita') return undefined
      const data = a.quando === 'anteontem' ? adicionarDias(hoje, -2) : a.quando === 'ontem' ? adicionarDias(hoje, -1) : hoje
      return { tipo: 'lancar', receita: a.tipo === 'receita', centavos, descricao, data }
    }
    case 'consultar_financas': {
      const tipo = a.tipo === 'receita' || a.tipo === 'saldo' ? a.tipo : 'gasto'
      const periodo = PERIODOS.find((p) => p === a.periodo)
      if (!periodo) {
        return { texto: 'Sobre valores, eu sei responder deste mês, do mês passado, de hoje, de ontem e dos últimos 7 dias. Quer saber de algum desses?' }
      }
      const termo = texto(a.categoria, 40)
      const cat = termo ? categoriaDaPergunta(termo) : undefined
      return { tipo: 'valores', consulta: { tipo, periodo, cat, termo: cat ? undefined : termo || undefined } }
    }
    case 'criar_cartoes': {
      if (!moduloLigado(e.config, 'estudos')) return { texto: 'O módulo Estudos está desligado. Ligue em Configurações para criar flashcards.' }
      const materias = e.estudos.materias
      if (!materias.length) return { texto: 'Você ainda não tem matérias em Estudos. Crie uma e eu escrevo os flashcards dela.' }
      const nome = comparavel(texto(a.materia, 80))
      const materia =
        materias.find((m) => comparavel(m.nome) === nome) ??
        (nome ? materias.find((m) => comparavel(m.nome).includes(nome) || nome.includes(comparavel(m.nome))) : undefined) ??
        (materias.length === 1 ? materias[0] : undefined)
      if (!materia) return { texto: `Em qual matéria? Você tem ${materias.map((m) => m.nome).join(', ')}. Não criei nada.` }
      // Os cartões: limpos, sem repetidos (nem entre si, nem com os que a matéria já tem), no máximo 12.
      const ja = new Set((e.estudos.cartoes ?? []).filter((c) => c.materiaId === materia.id).map((c) => comparavel(c.frente)))
      const cartoes: { frente: string; verso: string }[] = []
      for (const x of Array.isArray(a.cartoes) ? a.cartoes : []) {
        const c = (x ?? {}) as Record<string, unknown>
        const frente = texto(c.frente, 200)
        const verso = texto(c.verso, 300)
        if (!frente || !verso || ja.has(comparavel(frente))) continue
        ja.add(comparavel(frente))
        cartoes.push({ frente, verso })
        if (cartoes.length === 12) break
      }
      if (!cartoes.length) return { texto: `Não consegui escrever cartões novos para ${materia.nome}. Me diga o assunto (ex.: “crie 5 flashcards de ${materia.nome} sobre …”). Não criei nada.` }
      return { tipo: 'cartoes', materiaId: materia.id, cartoes }
    }
    case 'pedido_de_evento': {
      const dia = diaDito(original, e, hoje) ?? diaIso(a.dia)
      return { tipo: 'evento', titulo: texto(a.titulo, 80) || undefined, dia: dia && dia >= hoje ? dia : undefined, hora: lerHora(original) ?? horaValida(a.hora) }
    }
  }
}

/**
 * A conversa mostra texto puro: tira o negrito e o itálico de markdown que a IA às vezes manda ("**5h20**") e os
 * títulos (#); listas com "-" ou "*" no começo da linha viram "•".
 */
export function semMarcacao(t: string): string {
  return t
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*]\s+/gm, '• ')
}

/**
 * A resposta do assistente: o texto da IA, ou a proposta do planejador para a ferramenta que ela escolheu. A
 * proposta cita o pedido como a pessoa escreveu (`original`), e o Refazer manda esse mesmo texto.
 */
export function traduzirResposta(r: RespostaIa, e: Estado, original: string, agora: Date, base: string): Resposta {
  const mensagem = (t: string): Resposta => ({ mensagens: [{ id: `${base}-m1`, autor: 'assistente', tipo: 'texto', texto: t, em: momento(agora) }] })
  if (r.tipo === 'texto') return mensagem(semMarcacao(r.texto))
  const f = ferramentaDoPlanejador(r, e, isoData(agora), original)
  if (!f) return responder(e, original, agora, base)
  if ('texto' in f) return mensagem(f.texto)
  return responderFerramenta(e, f, original, agora, base)
}

/**
 * A pergunta que pediu a permissão de ver os valores: a sua mensagem logo antes do último pedido de permissão.
 * Depois de "Liberar só nesta conversa", é ela que a IA responde (com as palavras da pessoa, não uma pergunta antiga).
 */
export function perguntaQuePediuValores(conversa: readonly Mensagem[]): Mensagem | undefined {
  const i = conversa.map((m) => m.tipo).lastIndexOf('permissao')
  if (i < 0) return undefined
  const m = [...conversa.slice(0, i)].reverse().find((x) => x.autor === 'voce')
  return m?.texto?.trim() ? m : undefined
}

/** O aviso quando a IA não respondeu e o modo simples assumiu. `undefined` = sem aviso (IA desligada no servidor). */
export function avisoDeFalha(erro: ErroIa): string | undefined {
  if (erro === 'sem-chave') return undefined
  if (erro === 'limite') return 'A IA atingiu o limite de uso da Groq agora; respondi no modo simples.'
  if (erro === 'chave-invalida') return 'A chave da Groq no servidor não foi aceita; respondi no modo simples.'
  if (erro === 'sem-acesso') return 'A IA não aceitou a sua chave de acesso: saia (Configurações > Dados e backup) e entre de novo. Respondi no modo simples.'
  return 'A IA não respondeu agora; respondi no modo simples.'
}
