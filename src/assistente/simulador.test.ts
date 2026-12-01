import { describe, expect, it } from 'vitest'
import { reduzir as reduzirLoja, estadoInicial as estadoInicialLoja } from '../dados/loja'
import { responder as responderSim } from './simulador'

describe('ordem do Hoje depois de aplicar', () => {
  it('uma tarefa criada com hora entra na lista antes das que têm hora mais tarde', () => {
    const agora = new Date(Date.UTC(2026, 10, 17, 17, 32))
    let e = estadoInicialLoja('cheio')
    e = reduzirLoja(e, { tipo: 'assistente/enviar', mensagem: { id: 'm-ordem', autor: 'voce', tipo: 'texto', texto: 'Monte meu dia.', em: agora.toISOString() } })
    e = reduzirLoja(e, { tipo: 'assistente/responder', ...responderSim(e, 'Monte meu dia.', agora, 'ordem') })
    const p = e.assistente.propostas.at(-1)!
    for (const d of p.decisoes) e = reduzirLoja(e, { tipo: 'assistente/decidir', propostaId: p.id, decisaoId: d.id, opcaoId: d.opcoes[0].id })
    e = reduzirLoja(e, { tipo: 'assistente/confirmar', propostaId: p.id, em: agora.toISOString() })
    const comHora = e.tarefas.itens
      .filter((t) => t.paraHoje && t.etapa === 'pendente' && t.hora)
      .sort((a, b) => (a.ordemHoje ?? 99) - (b.ordemHoje ?? 99))
      .map((t) => t.hora!)
    expect(comHora).toEqual([...comHora].sort())
  })
})
import { alteracoesEfetivas, type Alteracao, type Proposta } from '../dados/assistente'
import { dinheiro, horaMin, isoData, paraMinutos } from '../dados/formato'
import { estadoInicial, reduzir, type Estado } from '../dados/loja'
import type { Tarefa } from '../dados/tarefas'
import type { Demo } from '../dados/tipos'
import { lerDia, lerHora, lerValor } from './entender'
import { fraseDaProposta, MAXIMO_ALTERACOES, responder, type Resposta } from './simulador'
import { diaMontado, diaNaAgenda, intervaloDaTarefa, naSuaDia, noDia, ocupados, seuDia, sobrepoe } from './tempo'
import { textoAplicada } from './usarAssistente'
import { ferramentaDoPlanejador, traduzirResposta } from './ia/cliente'

/** Terça, 17/11/2026, 14:32 em Recife (o "agora" do Figma). */
const AGORA = new Date(Date.UTC(2026, 10, 17, 17, 32))
const EM = AGORA.toISOString()
const PEDIDO = 'Monte meu dia. A reunião com a Ana passou para quarta às 10h.'

const tarefa = (e: Estado, id: string) => e.tarefas.itens.find((t) => t.id === id)
const porRotulo = (p: Proposta, rotulo: string) => p.alteracoes.find((a) => a.rotulo === rotulo)

function perguntar(e: Estado, texto: string, base = 't'): { e: Estado; r: Resposta } {
  e = reduzir(e, { tipo: 'assistente/enviar', mensagem: { id: `${base}-voce`, autor: 'voce', tipo: 'texto', texto, em: EM } })
  const r = responder(e, texto, AGORA, base)
  return { e: reduzir(e, { tipo: 'assistente/responder', ...r }), r }
}

/** Escolhe a opção `opcao` em cada decisão e confirma pela raiz (tudo ou nada). */
function confirmar(e: Estado, p: Proposta, opcao = 0): Estado {
  for (const d of p.decisoes) e = reduzir(e, { tipo: 'assistente/decidir', propostaId: p.id, decisaoId: d.id, opcaoId: d.opcoes[opcao].id })
  return reduzir(e, { tipo: 'assistente/confirmar', propostaId: p.id, em: EM })
}

/** Toda tarefa que a proposta pôs num horário cai em tempo livre de verdade (nem no passado, nem em cima de outro compromisso). */
function emHorarioLivre(depois: Estado, alteracoes: Alteracao[]) {
  for (const a of alteracoes) {
    if (a.alvo.colecao !== 'tarefas') continue
    const t = tarefa(depois, a.alvo.id)!
    const i = intervaloDaTarefa(t)
    const dia = diaNaAgenda(t, isoData(AGORA))
    if (!i || !dia) continue
    if (dia === isoData(AGORA)) expect(i.ini, `${t.titulo} no passado`).toBeGreaterThanOrEqual(paraMinutos(horaMin(AGORA)))
    const choques = ocupados(depois, dia, AGORA, new Set([t.id])).filter(
      (o) => o.origem !== 'agora' && o.id !== t.eventoId && !(o.origem === 'tarefa' && t.eventoId && tarefa(depois, o.id)?.eventoId === t.eventoId),
    )
    expect(
      choques.filter((o) => sobrepoe(o, i)).map((o) => o.titulo),
      `${t.titulo} (${t.prazo} ${t.hora})`,
    ).toEqual([])
  }
}

describe('Monte meu dia (dia cheio, terça 17/11)', () => {
  const e0 = estadoInicial('cheio')
  const { r } = perguntar(e0, PEDIDO)
  const p = r.proposta!

  it('vira a Proposta nº 14 com a citação do pedido e uma mensagem antes do cartão', () => {
    expect(p.numero).toBe(14)
    expect(p.pedido).toBe(PEDIDO)
    expect(p.estado).toBe('aberta')
    expect(p.dia).toBe('2026-11-17')
    expect(r.mensagens.map((m) => m.tipo)).toEqual(['texto', 'proposta'])
    expect(r.mensagens[0].texto).toMatch(/terça e quarta/)
    expect(p.resumo).toBe('3 mudanças na sua terça e na quarta')
  })

  it('move a reunião de alinhamento para quarta às 10:00, ligada ao evento do Google', () => {
    const mov = porRotulo(p, 'Reunião de alinhamento com a Ana')!
    expect(mov).toMatchObject({ tipo: 'movida', antes: 'Ter 14:30', depois: 'Qua 10:00' })
    expect(mov.acao).toEqual({ tipo: 'tarefas/atualizar', id: 't-ana', patch: { prazo: '2026-11-18', hora: '10:00', paraHoje: false, ordemHoje: undefined, eventoId: 'e-ana-qua' } })
    expect(mov.alvo).toEqual({ colecao: 'tarefas', id: 't-ana', versao: 1 })
  })

  it('encaixa o atrasado (Física II) no primeiro tempo livre, encurtando para caber antes do plantão', () => {
    const alt = porRotulo(p, 'Entregar resumo de Física II')!
    expect(alt).toMatchObject({ tipo: 'alterada', campo: 'duração', antes: '45 min', depois: '30 min', detalhe: 'Ter 15:30' })
  })

  it('cria um bloco de estudo para a próxima prova no tempo livre, sem duplicar o que já existe', () => {
    const criada = p.alteracoes.find((a) => a.tipo === 'criada')!
    expect(criada.rotulo).toBe('Estudar para a prova de Física II')
    expect(criada.detalhe).toBe('Ter 17:00 · 45 min')
    expect(p.alteracoes.some((a) => /Ler capítulo 4/.test(a.rotulo))).toBe(false)
    expect(criada.alvo.versao).toBeUndefined()
  })

  it('o conflito de quarta 10:00 com "Estudar Algoritmos" vira decisão, com opções em horário livre de verdade', () => {
    expect(p.decisoes).toHaveLength(1)
    const d = p.decisoes[0]
    expect(d.pergunta).toBe('Na quarta, “Reunião com a Ana” (10:00–11:00) ocupa o horário de “Estudar Algoritmos”.')
    expect(d.opcoes.map((o) => o.rotulo)).toEqual(['Mover o estudo para 11:00', 'Encurtar o estudo para 30 min, às 09:30'])
    // Nenhuma opção cai no Estágio (14 às 18) nem na reunião.
    for (const o of d.opcoes) expect(o.alteracoes.every((a) => a.alvo.id === 't-estudo-qua')).toBe(true)
  })

  it('aplicada com qualquer das opções, nada fica em cima de outro compromisso', () => {
    for (const opcao of [0, 1]) {
      const { e } = perguntar(e0, PEDIDO, `o${opcao}`)
      const q = e.assistente.propostas.at(-1)!
      const depois = confirmar(e, q, opcao)
      const aplicada = depois.assistente.propostas.at(-1)!
      expect(aplicada.estado).toBe('aplicada')
      emHorarioLivre(depois, alteracoesEfetivas(aplicada))
    }
  })

  it('confirmar aplica tudo pela raiz e Desfazer tudo volta como estava', () => {
    const { e } = perguntar(e0, PEDIDO)
    const q = e.assistente.propostas.at(-1)!
    const depois = confirmar(e, q, 0)
    expect(tarefa(depois, 't-ana')).toMatchObject({ prazo: '2026-11-18', hora: '10:00', paraHoje: false })
    expect(tarefa(depois, 't-estudo-qua')?.hora).toBe('11:00')
    expect(tarefa(depois, 't-fisica')).toMatchObject({ hora: '15:30', duracaoMin: 30 })
    expect(depois.tarefas.itens.some((t) => t.titulo === 'Estudar para a prova de Física II' && t.paraHoje)).toBe(true)
    const volta = reduzir(depois, { tipo: 'assistente/desfazer', propostaId: q.id, em: EM })
    expect(volta.assistente.propostas.at(-1)!.estado).toBe('desfeita')
    expect(tarefa(volta, 't-ana')).toMatchObject({ prazo: '2026-11-17', hora: '14:30', paraHoje: true })
    expect(tarefa(volta, 't-estudo-qua')?.hora).toBe('10:00')
    expect(volta.tarefas.itens.some((t) => t.titulo === 'Estudar para a prova de Física II')).toBe(false)
  })

  it('"Monte meu dia." sozinho também move a reunião, porque o Google tem "Reunião com a Ana" na quarta', () => {
    const { r: s } = perguntar(e0, 'Monte meu dia.')
    expect(porRotulo(s.proposta!, 'Reunião de alinhamento com a Ana')).toMatchObject({ antes: 'Ter 14:30', depois: 'Qua 10:00' })
    expect(s.mensagens[0].texto).toMatch(/Google Calendar, “Reunião com a Ana” está na quarta às 10:00/)
  })

  it('pedir de novo depois de aplicar não cria o bloco de estudo outra vez', () => {
    const { e } = perguntar(e0, PEDIDO)
    const depois = confirmar(e, e.assistente.propostas.at(-1)!, 0)
    const { r: s } = perguntar(depois, 'Monte meu dia.', 'de-novo')
    expect(s.proposta?.numero ?? 15).toBe(15)
    expect(s.proposta?.alteracoes.some((a) => a.rotulo === 'Estudar para a prova de Física II') ?? false).toBe(false)
  })

  it('é puro: não muda o estado e a mesma entrada dá a mesma resposta', () => {
    const antes = JSON.stringify(e0)
    const a = responder(e0, PEDIDO, AGORA, 'x')
    const b = responder(e0, PEDIDO, AGORA, 'x')
    expect(JSON.stringify(e0)).toBe(antes)
    expect(a).toEqual(b)
  })
})

describe('Monte meu dia: outros dias', () => {
  it('dia vazio: propõe a partir das tarefas da semana e cria o estudo da prova', () => {
    const { r } = perguntar(estadoInicial('vazio'), 'Monte meu dia.')
    const p = r.proposta!
    expect(p.decisoes).toHaveLength(0)
    expect(porRotulo(p, 'Estudar Algoritmos')).toMatchObject({ tipo: 'movida', antes: 'Qua 10:00', depois: 'Ter 17:00' })
    expect(porRotulo(p, 'Estudar para a prova de Física II')?.detalhe).toBe('Ter 18:00 · 45 min')
    expect(r.mensagens[0].texto).toMatch(/batia com “Reunião com a Ana”/)
    const depois = confirmar(reduzir(estadoInicial('vazio'), { tipo: 'assistente/responder', ...r }), p)
    emHorarioLivre(depois, alteracoesEfetivas(depois.assistente.propostas.at(-1)!))
  })

  it('"Monte meu dia de amanhã": organiza a quarta, com o conflito do estudo como decisão', () => {
    const e0 = estadoInicial('concluido')
    const { e, r } = perguntar(e0, 'Monte meu dia de amanhã.')
    const p = r.proposta!
    expect(p.dia).toBe('2026-11-18')
    expect(p.resumo).toBe('1 mudança na sua quarta')
    expect(porRotulo(p, 'Estudar para a prova de Física II')?.detalhe).toBe('Qua 08:00 · 45 min')
    expect(p.decisoes[0].opcoes.map((o) => o.rotulo)).toEqual(['Mover o estudo para 11:00', 'Encurtar o estudo para 30 min, às 09:30'])
    for (const opcao of [0, 1]) emHorarioLivre(confirmar(e, p, opcao), [...p.alteracoes, ...p.decisoes[0].opcoes[opcao].alteracoes])
  })

  it('sem permissão para ler agenda e tarefas, não propõe nada', () => {
    const e = reduzir(estadoInicial('cheio'), { tipo: 'config/assistente', patch: { lerAgendaTarefas: false } })
    const r = responder(e, 'Monte meu dia.', AGORA, 'p')
    expect(r.proposta).toBeUndefined()
    expect(r.mensagens[0].texto).toMatch(/Configurações > Assistente/)
  })

  it('a mudança dita sozinha ("remarca … para quarta às 10h") vira proposta só com ela e o conflito', () => {
    const { r } = perguntar(estadoInicial('cheio'), 'Remarca a reunião com a Ana para quarta às 10h')
    expect(r.proposta!.alteracoes.map((a) => a.rotulo)).toEqual(['Reunião de alinhamento com a Ana'])
    expect(r.proposta!.decisoes).toHaveLength(1)
  })
})

describe('Gasto falado ao assistente', () => {
  it('"gastei 45 no mercado" vira proposta de lançamento (criada), com inversa e alvo sem versão', () => {
    const { e, r } = perguntar(estadoInicial('cheio'), 'gastei 45 no mercado')
    const p = r.proposta!
    expect(p.alteracoes).toHaveLength(1)
    const a = p.alteracoes[0]
    expect(a).toMatchObject({ tipo: 'criada', rotulo: 'Mercado', detalhe: '− R$ 45,00 · Alimentação · envelope Mercado · hoje 14:32' })
    expect(a.acao).toMatchObject({
      tipo: 'financas/lancar',
      lancamento: { valorCentavos: -4500, descricao: 'Mercado', categoria: 'Alimentação', envelopeId: 'env-mercado', data: '2026-11-17', hora: '14:32', origem: 'assistente', versao: 1 },
    })
    expect(a.inversa).toEqual({ tipo: 'financas/excluir', id: a.alvo.id })
    expect(a.alvo).toEqual({ colecao: 'lancamentos', id: a.alvo.id })
    expect(p.avisoAplicada).toBe('Gasto registrado: − R$ 45,00 em Mercado.')
    // Nada é salvo antes do Confirmar.
    expect(e.financas.lancamentos.some((l) => l.id === a.alvo.id)).toBe(false)
    const depois = confirmar(e, p)
    expect(depois.financas.lancamentos.find((l) => l.id === a.alvo.id)?.valorCentavos).toBe(-4500)
    const volta = reduzir(depois, { tipo: 'assistente/desfazer', propostaId: p.id, em: EM })
    expect(volta.financas.lancamentos.some((l) => l.id === a.alvo.id)).toBe(false)
  })

  it('por extenso e por categoria: "paguei cento e vinte de aluguel"', () => {
    const r = responder(estadoInicial('cheio'), 'paguei cento e vinte de aluguel', AGORA, 'x')
    expect(r.proposta!.alteracoes[0].acao).toMatchObject({ lancamento: { valorCentavos: -12000, categoria: 'Moradia' } })
  })

  it('valor ambíguo ("quarenta e poucos"): pergunta, sem proposta', () => {
    const r = responder(estadoInicial('cheio'), 'gastei quarenta e poucos no mercado', AGORA, 'x')
    expect(r.proposta).toBeUndefined()
    expect(r.mensagens[0].texto).toMatch(/Quanto foi, exatamente\?/)
  })
})

describe('Privacidade dos valores de Finanças', () => {
  it('com os valores fechados, "quanto gastei no mercado?" recebe uma pergunta de volta, sem nenhum valor', () => {
    const r = responder(estadoInicial('cheio'), 'Quanto gastei no mercado?', AGORA, 'x')
    expect(r.proposta).toBeUndefined()
    expect(r.mensagens[0].tipo).toBe('permissao')
    expect(r.mensagens[0].texto).not.toMatch(/R\$/)
  })

  it('liberado só nesta conversa: responde a pergunta que estava esperando, com o valor', () => {
    let { e } = perguntar(estadoInicial('cheio'), 'gastei 45 no mercado', 'g')
    e = confirmar(e, e.assistente.propostas.at(-1)!)
    ;({ e } = perguntar(e, 'Quanto gastei no mercado?', 'q'))
    expect(e.assistente.conversa.at(-1)?.tipo).toBe('permissao')
    e = reduzir(e, { tipo: 'assistente/liberarValores', valor: true })
    const { r } = perguntar(e, 'Pode ver os valores só nesta conversa.', 'l')
    // O total sai dos dados (Mercado em novembro até hoje), com o gasto de 45 que acabou de entrar.
    const doMercado = e.financas.lancamentos.filter(
      (l) => l.valorCentavos < 0 && l.data >= '2026-11-01' && l.data <= '2026-11-17' && (l.envelopeId === 'env-mercado' || /mercado/i.test(l.descricao)),
    )
    expect(doMercado.some((l) => l.valorCentavos === -4500 && l.data === '2026-11-17')).toBe(true)
    const total = doMercado.reduce((s, l) => s - l.valorCentavos, 0)
    const quantos = doMercado.length === 1 ? '1 lançamento' : `${doMercado.length} lançamentos`
    expect(r.mensagens[0].texto).toBe(`Em novembro, você gastou ${dinheiro(total)} em Mercado (${quantos}).`)
  })

  it('apagar a conversa fecha os valores de novo', () => {
    let e = reduzir(estadoInicial('cheio'), { tipo: 'assistente/liberarValores', valor: true })
    e = reduzir(e, { tipo: 'assistente/limparHistorico' })
    expect(responder(e, 'Quanto gastei este mês?', AGORA, 'x').mensagens[0].tipo).toBe('permissao')
  })
})

describe('Pedidos que o assistente não pode cumprir', () => {
  it('criar evento no Google: explica que a v1 só lê e oferece uma tarefa no Nexus', () => {
    const r = responder(estadoInicial('cheio'), 'Marca uma reunião com o João na sexta às 15h no Google.', AGORA, 'x')
    expect(r.mensagens[0].texto).toMatch(/só leio o Google Calendar/)
    const a = r.proposta!.alteracoes[0]
    expect(a).toMatchObject({ tipo: 'criada', rotulo: 'Reunião com o João', detalhe: 'Sex 15:00 · 1h' })
    expect(a.acao).toMatchObject({ tipo: 'tarefas/criar', tarefa: { prazo: '2026-11-20', hora: '15:00' } })
    expect(JSON.stringify(r)).not.toMatch(/agenda\/(criar|atualizar|excluir)/)
  })

  it('pedido desconhecido: resposta útil e nunca diz que mudou algo', () => {
    for (const texto of ['Qual a capital da França?', 'Escreve um poema', 'oi']) {
      const r = responder(estadoInicial('cheio'), texto, AGORA, 'x')
      expect(r.proposta).toBeUndefined()
      expect(r.mensagens[0].texto).not.toMatch(/\b(apliquei|registrei|criei|movi|mudei (?!nada)|alterei)\b/i)
    }
  })
})

describe('Leitura de texto', () => {
  it.each([
    ['gastei 45 no mercado', 4500],
    ['paguei R$ 45,90 na farmácia', 4590],
    ['gastei 1.200 de aluguel', 120000],
    ['gastei quarenta e cinco reais', 4500],
    ['recebi dois mil e quinhentos', 250000],
    ['às 10:30 gastei 20 no uber', 2000],
  ])('valor de "%s"', (texto, centavos) => {
    expect(lerValor(texto).centavos).toBe(centavos)
  })

  it.each([
    ['às 10h', '10:00'],
    ['14h30', '14:30'],
    ['às 14', '14:00'],
    ['meio-dia', '12:00'],
    ['duas da tarde', '14:00'],
  ])('hora de "%s"', (texto, hora) => {
    expect(lerHora(texto)).toBe(hora)
  })

  it.each([
    ['quarta', '2026-11-18'],
    ['amanhã', '2026-11-18'],
    ['sexta', '2026-11-20'],
    ['terça que vem', '2026-11-24'],
    ['dia 20', '2026-11-20'],
    ['dia 3', '2026-12-03'],
  ])('dia de "%s"', (texto, dia) => {
    expect(lerDia(texto, '2026-11-17')).toBe(dia)
  })
})

it.each<Demo>(['cheio', 'vazio', 'concluido', 'erro'])('responde sem erro em todos os estados de exemplo (%s)', (demo) => {
  for (const texto of [PEDIDO, 'Monte meu dia.', 'Monte meu dia de amanhã.', 'gastei 45 no mercado', 'quanto gastei?', 'oi']) {
    expect(() => responder(estadoInicial(demo), texto, AGORA, 'x')).not.toThrow()
  }
})

// ---------------------------------------------------------------- casos da revisão

/** Uma tarefa nova direto na loja (para montar cenários). */
function comTarefa(e: Estado, t: Partial<Tarefa> & Pick<Tarefa, 'id' | 'titulo'>): Estado {
  return reduzir(e, {
    tipo: 'tarefas/criar',
    tarefa: { versao: 1, area: 'Estágio', etapa: 'pendente', paraHoje: false, subtarefas: [], criadaPor: 'voce', criadaEm: EM, ...t },
  })
}

/** Todas as combinações de escolhas (uma opção por decisão). */
function combinacoes(p: Proposta): number[][] {
  return p.decisoes.reduce<number[][]>((acc, d) => acc.flatMap((c) => d.opcoes.map((_, i) => [...c, i])), [[]])
}

describe('Revisão: decisões no mesmo dia não disputam o mesmo horário', () => {
  it('duas tarefas em conflito na quarta: as opções reservam horários diferentes, e nenhuma combinação se sobrepõe', () => {
    const e0 = comTarefa(estadoInicial('cheio'), { id: 't-slides', titulo: 'Revisar slides', prazo: '2026-11-18', hora: '10:30', duracaoMin: 30 })
    const { e, r } = perguntar(e0, 'Monte meu dia de amanhã.', 'b')
    const p = r.proposta!
    expect(p.decisoes.map((d) => d.pergunta)).toEqual([
      'Na quarta, “Reunião com a Ana” (10:00–11:00) ocupa o horário de “Estudar Algoritmos”.',
      'Na quarta, “Reunião com a Ana” (10:00–11:00) ocupa o horário de “Revisar slides”.',
    ])
    const horarios = p.decisoes.flatMap((d) => d.opcoes.map((o) => o.rotulo.match(/\d{2}:\d{2}/)![0]))
    expect(new Set(horarios).size).toBe(horarios.length)
    const combos = combinacoes(p)
    expect(combos).toHaveLength(4)
    for (const escolha of combos) {
      let s = e
      p.decisoes.forEach((d, i) => (s = reduzir(s, { tipo: 'assistente/decidir', propostaId: p.id, decisaoId: d.id, opcaoId: d.opcoes[escolha[i]].id })))
      s = reduzir(s, { tipo: 'assistente/confirmar', propostaId: p.id, em: EM })
      const q = s.assistente.propostas.at(-1)!
      expect(q.estado, `escolha ${escolha}`).toBe('aplicada')
      emHorarioLivre(s, alteracoesEfetivas(q))
    }
  })
})

describe('Revisão: o atrasado encaixado fica no Hoje com hora (o prazo continua sendo o vencimento)', () => {
  it('depois de aplicar, ocupa a terça, mantém o prazo e um segundo "Monte meu dia." não propõe de novo', () => {
    const { e } = perguntar(estadoInicial('cheio'), PEDIDO, 'a1')
    const depois = confirmar(e, e.assistente.propostas.at(-1)!)
    expect(tarefa(depois, 't-fisica')).toMatchObject({ prazo: '2026-11-15', hora: '15:30', duracaoMin: 30, paraHoje: true })
    expect(ocupados(depois, '2026-11-17', AGORA).some((o) => o.id === 't-fisica')).toBe(true)
    const { r } = perguntar(depois, 'Monte meu dia.', 'a2')
    const tocadas = [...(r.proposta?.alteracoes ?? []), ...(r.proposta?.decisoes.flatMap((d) => d.opcoes.flatMap((o) => o.alteracoes)) ?? [])].map((a) => a.alvo.id)
    expect(tocadas).not.toContain('t-fisica')
    expect(tocadas).not.toContain('t-ana')
    expect(tocadas).not.toContain('t-estudo-qua')
  })

  it('quando cabe inteiro, mostra o horário com dia e hora no antes e no depois', () => {
    const e0 = reduzir(estadoInicial('cheio'), { tipo: 'tarefas/atualizar', id: 't-fisica', patch: { duracaoMin: 30 } })
    const { r } = perguntar(e0, PEDIDO, 'h')
    expect(porRotulo(r.proposta!, 'Entregar resumo de Física II')).toMatchObject({ tipo: 'alterada', campo: 'horário', antes: 'Ter, sem hora', depois: 'Ter 15:30' })
    expect(porRotulo(r.proposta!, 'Entregar resumo de Física II')?.acao).toMatchObject({ patch: { hora: '15:30', paraHoje: true } })
  })

  it('a mesma mudança dita de novo, já aplicada, não vira alteração vazia', () => {
    const { e } = perguntar(estadoInicial('cheio'), PEDIDO, 'm1')
    const depois = confirmar(e, e.assistente.propostas.at(-1)!)
    const { r } = perguntar(depois, 'A reunião com a Ana passou para quarta às 10h.', 'm2')
    expect(r.proposta).toBeUndefined()
  })
})

describe('Revisão: frase de resumo calculada das alterações que valem', () => {
  it('muda ao tirar alterações e ao responder a decisão', () => {
    let { e } = perguntar(estadoInicial('cheio'), PEDIDO, 'f')
    let p = e.assistente.propostas.at(-1)!
    expect(fraseDaProposta(p)).toBe('3 mudanças na sua terça e na quarta')
    e = reduzir(e, { tipo: 'assistente/removerAlteracao', propostaId: p.id, alteracaoId: p.alteracoes[0].id })
    p = e.assistente.propostas.at(-1)!
    expect(fraseDaProposta(p)).toBe('2 mudanças na sua terça')
    e = reduzir(e, { tipo: 'assistente/decidir', propostaId: p.id, decisaoId: p.decisoes[0].id, opcaoId: p.decisoes[0].opcoes[0].id })
    expect(fraseDaProposta(e.assistente.propostas.at(-1)!)).toBe('3 mudanças na sua terça e na quarta')
  })
})

describe('Revisão: concordância com sábado e domingo', () => {
  const SAB = new Date(Date.UTC(2026, 10, 21, 13, 0)) // sábado 21/11, 10:00 em Recife
  const SEX = new Date(Date.UTC(2026, 10, 20, 13, 0))

  it('artigos e preposições por dia', () => {
    expect([noDia('2026-11-21'), noDia('2026-11-22'), noDia('2026-11-18')]).toEqual(['no sábado', 'no domingo', 'na quarta'])
    expect([naSuaDia('2026-11-21'), naSuaDia('2026-11-17')]).toEqual(['no seu sábado', 'na sua terça'])
    expect([seuDia('2026-11-22'), seuDia('2026-11-19')]).toEqual(['seu domingo', 'sua quinta'])
    expect([diaMontado('2026-11-21'), diaMontado('2026-11-18')]).toEqual(['o seu sábado já está montado', 'a sua quarta já está montada'])
  })

  it('nas respostas do simulador e no "Pronto"', () => {
    const r1 = responder(estadoInicial('cheio'), 'Monte meu dia.', SAB, 'k1')
    expect(r1.proposta!.resumo).toMatch(/ no seu sábado$/)
    let e = reduzir(estadoInicial('cheio'), { tipo: 'assistente/responder', ...r1 })
    e = reduzir(e, { tipo: 'assistente/confirmar', propostaId: r1.proposta!.id, em: SAB.toISOString() })
    expect(textoAplicada(e, e.assistente.propostas.at(-1)!)).toMatch(/Seu sábado ficou com/)
    expect(responder(estadoInicial('concluido'), 'Monte meu dia de amanhã.', SEX, 'k2').mensagens[0].texto).toMatch(/o seu sábado já está montado/)
    expect(responder(estadoInicial('cheio'), 'Marca uma consulta com o dentista no sábado às 9h', SEX, 'k3').proposta!.resumo).toBe('Uma tarefa no sábado, 21/11')
  })
})

describe('Revisão: agenda sem sincronizar', () => {
  it('diz que montou pelos dados salvos às 13:10', () => {
    const r = responder(estadoInicial('erro'), 'Monte meu dia.', AGORA, 's')
    expect(r.mensagens[0].texto).toMatch(/Montei pelos dados salvos às 13:10, porque o Google Calendar não respondeu agora\./)
    expect(responder(estadoInicial('cheio'), 'Monte meu dia.', AGORA, 's').mensagens[0].texto).not.toMatch(/dados salvos/)
  })
})

describe('Revisão: no máximo 20 alterações, contando as das decisões', () => {
  it('corta o que passa de 20 e avisa', () => {
    let e = { ...estadoInicial('vazio'), config: { ...estadoInicial('vazio').config, livreMin: 14 * 60 } }
    for (let i = 0; i < 25; i++) e = comTarefa(e, { id: `t-x${i}`, titulo: `Tarefa ${i}`, prazo: '2026-11-19', duracaoMin: 10 })
    // Às 08:00 da terça, o dia inteiro está livre: as 25 tarefas da semana caberiam.
    const r = responder(e, 'Monte meu dia.', new Date(Date.UTC(2026, 10, 17, 11, 0)), 'g')
    const p = r.proposta!
    expect(p.alteracoes.length + p.decisoes.length).toBe(MAXIMO_ALTERACOES)
    expect(r.mensagens[0].texto).toMatch(/Deixei \d+ mudanças para uma próxima proposta: no máximo 20 por vez\./)
  })

  it('as decisões entram na conta', () => {
    // Sexta, 20/11: amanhã (sábado) tem 25 tarefas às 10:00, em cima da "Feira com a família".
    const SEX = new Date(Date.UTC(2026, 10, 20, 13, 0))
    let e = estadoInicial('vazio')
    for (let i = 0; i < 25; i++) e = comTarefa(e, { id: `t-c${i}`, titulo: `Conflito ${i}`, prazo: '2026-11-21', hora: '10:00', duracaoMin: 15 })
    const r = responder(e, 'Monte meu dia de amanhã.', SEX, 'g2')
    const p = r.proposta!
    const maximoPorDecisao = p.decisoes.reduce((s, d) => s + Math.max(...d.opcoes.map((o) => o.alteracoes.length)), 0)
    expect(p.decisoes.length).toBeGreaterThan(0)
    expect(p.alteracoes.length + maximoPorDecisao).toBe(MAXIMO_ALTERACOES)
    expect(r.mensagens[0].texto).toMatch(/Deixei 5 mudanças para uma próxima proposta: no máximo 20 por vez\./)
  })
})

describe('Revisão: fila de mensagens e apagar a conversa', () => {
  const voce = (id: string, texto = 'oi') => ({ tipo: 'assistente/enviar' as const, mensagem: { id, autor: 'voce' as const, tipo: 'texto' as const, texto, em: EM } })

  it('duas mensagens seguidas ficam na fila; "pensando" só desliga quando as duas foram respondidas', () => {
    let e = reduzir(reduzir(estadoInicial('cheio'), voce('m1')), voce('m2'))
    expect(e.assistente.fila).toEqual(['m1', 'm2'])
    e = reduzir(e, { tipo: 'assistente/responder', mensagens: [], respondeA: 'm1' })
    expect(e.assistente).toMatchObject({ fila: ['m2'], pensando: true })
    e = reduzir(e, { tipo: 'assistente/responder', mensagens: [], respondeA: 'm2' })
    expect(e.assistente).toMatchObject({ fila: [], pensando: false })
  })

  it('apagar descarta as propostas abertas, guarda as aplicadas com Desfazer e desliga "pensando"', () => {
    let { e } = perguntar(estadoInicial('cheio'), 'gastei 45 no mercado', 'd1')
    const gasto = e.assistente.propostas.at(-1)!
    e = confirmar(e, gasto)
    ;({ e } = perguntar(e, PEDIDO, 'd2'))
    e = reduzir(e, voce('d3', 'Monte meu dia.'))
    e = reduzir(e, { tipo: 'assistente/limparHistorico', em: EM })
    expect(e.assistente).toMatchObject({ pensando: false, fila: [], valoresLiberados: false })
    expect(e.assistente.propostas.map((p) => `${p.numero}:${p.estado}`)).toEqual(['14:aplicada'])
    expect(e.assistente.conversa).toEqual([expect.objectContaining({ tipo: 'proposta', propostaId: gasto.id })])
    // O Desfazer continua valendo.
    const volta = reduzir(e, { tipo: 'assistente/desfazer', propostaId: gasto.id, em: EM })
    expect(volta.assistente.propostas[0].estado).toBe('desfeita')
  })

  it('depois de 24 h, apagar leva também as aplicadas (sem "em", como em Configurações, guarda todas)', () => {
    let { e } = perguntar(estadoInicial('cheio'), 'gastei 45 no mercado', 'z')
    e = confirmar(e, e.assistente.propostas.at(-1)!)
    expect(reduzir(e, { tipo: 'assistente/limparHistorico' }).assistente.propostas).toHaveLength(1)
    const depois = new Date(AGORA.getTime() + 25 * 3_600_000).toISOString()
    expect(reduzir(e, { tipo: 'assistente/limparHistorico', em: depois }).assistente.propostas).toHaveLength(0)
  })
})

describe('Monte meu dia com tarefas sem prazo', () => {
  /** O app vazio (como depois de "Começar do zero") com duas tarefas capturadas sem prazo. */
  function vazioComSemPrazo(): Estado {
    const base = estadoInicial('vazio')
    const t = (id: string, titulo: string, criadaEm: string, extra: Partial<Tarefa> = {}): Tarefa => ({
      id,
      versao: 1,
      titulo,
      area: '',
      etapa: 'pendente',
      paraHoje: false,
      subtarefas: [],
      criadaPor: 'voce',
      criadaEm,
      ...extra,
    })
    return {
      ...base,
      agenda: { ...base.agenda, eventos: [] },
      tarefas: { itens: [t('t-a', 'Teste', '2026-11-16T12:00:00.000Z'), t('t-b', 'Teste 2', '2026-11-16T13:00:00.000Z', { duracaoMin: 60 })] },
    }
  }

  it('as sem prazo entram no Hoje com hora, depois de agora, e continuam sem prazo', () => {
    const e = vazioComSemPrazo()
    const r = responder(e, 'Monte meu dia.', AGORA, 'sp1')
    expect(r.proposta).toBeDefined()
    const depois = r.proposta!.alteracoes.reduce((v, a) => reduzir(v, a.acao), e)
    for (const id of ['t-a', 't-b']) {
      const t = tarefa(depois, id)!
      expect(t, id).toMatchObject({ paraHoje: true })
      expect(t.prazo, id).toBeUndefined()
      expect(paraMinutos(t.hora!) >= paraMinutos(horaMin(AGORA)), id).toBe(true)
    }
    // Sem bater uma com a outra.
    expect(sobrepoe(intervaloDaTarefa(tarefa(depois, 't-a')!)!, intervaloDaTarefa(tarefa(depois, 't-b')!)!)).toBe(false)
  })

  it('a alta prioridade vem antes da mais antiga', () => {
    const e = vazioComSemPrazo()
    const comPrioridade: Estado = { ...e, tarefas: { itens: e.tarefas.itens.map((t) => (t.id === 't-b' ? { ...t, prioridade: 'alta' as const } : t)) } }
    const r = responder(comPrioridade, 'Monte meu dia.', AGORA, 'sp2')
    expect(r.proposta!.alteracoes[0].alvo.id).toBe('t-b')
  })
})

describe('espaçar as tarefas de um dia', () => {
  /** Duas tarefas no Hoje, coladas (15:00 e 15:30), sem duração marcada: o caso do pedido. */
  function duasColadas(): Estado {
    const base = estadoInicial('vazio')
    const t = (id: string, titulo: string, hora: string): Tarefa => ({
      id,
      versao: 1,
      titulo,
      area: '',
      etapa: 'pendente',
      hora,
      paraHoje: true,
      ordemHoje: id === 't-a' ? 1 : 2,
      subtarefas: [],
      criadaPor: 'voce',
      criadaEm: '2026-11-16T12:00:00.000Z',
    })
    return { ...base, agenda: { ...base.agenda, eventos: [] }, tarefas: { itens: [t('t-a', 'Teste', '15:00'), t('t-b', 'Teste 2', '15:30')] } }
  }
  const PEDIDO_ESPACO = 'quero remarcar o horario das duas tarefas, dando mais espaçamento entre elas'

  it('o pedido da pessoa vira uma proposta: a primeira fica, a segunda vai para depois, com folga', () => {
    const e = duasColadas()
    const r = responder(e, PEDIDO_ESPACO, AGORA, 'es1')
    expect(r.proposta).toBeDefined()
    expect(r.mensagens[0].texto).toMatch(/^Espacei 2 tarefas hoje com 30 min entre uma e outra: “Teste” às 15:00 e “Teste 2” às 16:00\./)
    const depois = r.proposta!.alteracoes.reduce((v, a) => reduzir(v, a.acao), e)
    expect(tarefa(depois, 't-a')!.hora).toBe('15:00')
    expect(tarefa(depois, 't-b')!.hora).toBe('16:00')
  })

  it('o intervalo dito vale ("com 1 hora entre elas")', () => {
    const r = responder(duasColadas(), 'espace minhas tarefas com 1 hora entre elas', AGORA, 'es2')
    expect(r.mensagens[0].texto).toMatch(/“Teste 2” às 16:30/)
  })

  it('pela IA: mesmo se ela escolher mover uma tarefa sem hora nova, o pedido de espaçar vale', () => {
    const e = duasColadas()
    const f = ferramentaDoPlanejador({ tipo: 'ferramenta', nome: 'mover_tarefa', argumentos: { tarefa: 'Teste', dia: '2026-11-17' } }, e, '2026-11-17', PEDIDO_ESPACO)
    expect(f).toMatchObject({ tipo: 'espacar', dia: '2026-11-17' })
  })

  it('pela IA: a ferramenta espacar_tarefas com o intervalo', () => {
    const e = duasColadas()
    const r = traduzirResposta({ tipo: 'ferramenta', nome: 'espacar_tarefas', argumentos: { tarefas: ['Teste', 'Teste 2'], intervalo_min: 45 } }, e, 'separe mais as duas tarefas', AGORA, 'es3')
    expect(r.mensagens[0].texto).toMatch(/com 45 min entre uma e outra: “Teste” às 15:00 e “Teste 2” às 16:15/)
  })

  it('com uma tarefa só, explica e não muda nada', () => {
    const e = duasColadas()
    const uma: Estado = { ...e, tarefas: { itens: e.tarefas.itens.slice(0, 1) } }
    const r = responder(uma, PEDIDO_ESPACO, AGORA, 'es4')
    expect(r.proposta).toBeUndefined()
    expect(r.mensagens[0].texto).toMatch(/pelo menos duas tarefas com horário hoje/)
  })
})

describe('remarcar sem dizer o horário', () => {
  it('oferece os próximos horários livres do dia, em vez de só dizer que já está lá', () => {
    const base = estadoInicial('vazio')
    const t: Tarefa = { id: 't-x', versao: 1, titulo: 'Teste', area: '', etapa: 'pendente', hora: '15:00', duracaoMin: 30, paraHoje: true, ordemHoje: 1, subtarefas: [], criadaPor: 'voce', criadaEm: '2026-11-16T12:00:00.000Z' }
    const e: Estado = { ...base, agenda: { ...base.agenda, eventos: [] }, tarefas: { itens: [t] } }
    const r = traduzirResposta({ tipo: 'ferramenta', nome: 'mover_tarefa', argumentos: { tarefa: 'Teste', dia: '2026-11-17' } }, e, 'remarque o teste', AGORA, 'hl1')
    expect(r.proposta).toBeUndefined()
    expect(r.mensagens[0].texto).toMatch(/^“Teste” já está .+15:00\. Horários livres hoje em que ela cabe: 14:45, 15:45 e 16:45\. Me diga o novo horário/)
  })
})

describe('valores no modo simples: categorias e envelopes da pessoa', () => {
  const liberado = () => {
    const e = estadoInicial('cheio')
    return { ...e, config: { ...e.config, assistente: { ...e.config.assistente, lerValoresFinancas: true } } }
  }
  const texto = (e: Estado, pergunta: string) => responder(e, pergunta, AGORA).mensagens.map((m) => m.texto).join(' ')

  it('"quanto gastei com lazer este mês?" soma o envelope Lazer, não o mês inteiro', () => {
    const e = liberado()
    const lazer = e.financas.envelopes.find((x) => x.nome === 'Lazer')!
    const doMes = e.financas.lancamentos.filter((l) => l.data >= '2026-11-01' && l.data <= '2026-11-17' && l.valorCentavos < 0)
    const esperado = doMes.filter((l) => l.envelopeId === lazer.id || /lazer/i.test(l.categoria)).reduce((t, l) => t - l.valorCentavos, 0)
    expect(esperado).toBeGreaterThan(0)
    expect(texto(e, 'quanto já gastei com lazer este mês?')).toBe(`Em novembro, você gastou ${dinheiro(esperado)} em Lazer (${doMes.filter((l) => l.envelopeId === lazer.id || /lazer/i.test(l.categoria)).length} lançamentos).`)
  })

  it('a categoria só vale como palavra inteira, e sem categoria citada continua o total', () => {
    const e = liberado()
    expect(texto(e, 'quanto gastei este mês?')).toMatch(/^Em novembro, você gastou R\$ [\d.,]+ \(\d+ lançamentos\)\.$/)
    // "lazeres" não é "Lazer".
    expect(texto(e, 'quanto gastei com lazeres este mês?')).not.toContain('em Lazer')
  })
})
