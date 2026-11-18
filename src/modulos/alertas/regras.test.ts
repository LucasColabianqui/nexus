import { describe, expect, it } from 'vitest'
import { contarNaoLidos, gerarAlertas, reduzirAlertas, type EstadoAlertas } from '../../dados/alertas'
import type { Proposta } from '../../dados/assistente'
import type { Lancamento } from '../../dados/financas'
import { horaMin, instante, isoData } from '../../dados/formato'
import { estadoInicial, reduzir, type Estado } from '../../dados/loja'
import { agrupar, filtrar, folioAlertas, lerAlertas } from './leitura'

/** Terça, 17/11/2026, 14:32 em Recife. */
const AGORA = new Date(instante('2026-11-17', '14:32'))
const em = (data: string, hora: string) => new Date(instante(data, hora))
const ids = (e: Estado, agora = AGORA) => gerarAlertas(e, agora).map((a) => a.id)

const lancamento = (p: Partial<Lancamento> & Pick<Lancamento, 'id' | 'valorCentavos' | 'data'>): Lancamento => ({
  versao: 1,
  descricao: 'Teste',
  categoria: 'Lazer',
  origem: 'manual',
  ...p,
})

describe('Alertas · regras', () => {
  it('os dados de exemplo dão os 5 do Figma, com os valores reais, do mais novo para o mais antigo', () => {
    const lista = gerarAlertas(estadoInicial('cheio'), AGORA)
    expect(lista.map((a) => [a.id, a.titulo, a.descricao, a.destino])).toEqual([
      ['conta:l-fatura', 'Fatura do cartão vence em 25/11', 'R$ 860,00 · Finanças', 'financas'],
      ['prova:e-prova-sex', 'Prova de Física II na sexta, 20/11', 'Em 3 dias, às 08:00, Sala C3 · Estudos', 'agenda/dia/2026-11-20'],
      ['atraso:t-fisica', 'Entregar resumo de Física II', 'Atrasada há 2 dias · Tarefas', 'tarefas/t-fisica'],
      ['envelope:env-lazer:2026-11:acima', 'Lazer acima do limite', 'R$ 230,00 de R$ 200,00 · Finanças', 'financas'],
      ['envelope:env-transporte:2026-11:perto', 'Transporte perto do limite', 'R$ 180,00 de R$ 200,00 · Finanças', 'financas'],
    ])
    // Os lembretes chegam no resumo das 09:00 de hoje; os envelopes, no início do dia do lançamento que passou da marca
    // (lançado à mão, sem hora nem registro).
    expect(lista.map((a) => `${isoData(new Date(a.em))} ${horaMin(new Date(a.em))}`)).toEqual([
      '2026-11-17 09:00',
      '2026-11-17 09:00',
      '2026-11-17 09:00',
      '2026-11-16 00:00',
      '2026-11-15 00:00',
    ])
    expect(lista.filter((a) => a.lembrete).map((a) => a.tipo)).toEqual(['conta', 'prova', 'atraso'])
  })

  it('antes das 09:00, os lembretes ainda são os de ontem', () => {
    const lista = gerarAlertas(estadoInicial('cheio'), em('2026-11-17', '08:00'))
    const conta = lista.find((a) => a.id === 'conta:l-fatura')!
    expect(isoData(new Date(conta.em))).toBe('2026-11-16')
    // A tarefa venceu no domingo: o atraso aparece na segunda às 09:00.
    expect(isoData(new Date(lista.find((a) => a.id === 'atraso:t-fisica')!.em))).toBe('2026-11-16')
  })

  it('conta: avisa a partir de 10 dias antes e some quando a fatura já foi paga pelo extrato', () => {
    const e = estadoInicial('cheio')
    expect(ids(e, em('2026-11-14', '10:00'))).not.toContain('conta:l-fatura')
    expect(ids(e, em('2026-11-15', '09:00'))).toContain('conta:l-fatura')
    const paga = { ...e, financas: { ...e.financas, lancamentos: [lancamento({ id: 'l-pagto', categoria: 'Cartão de crédito', valorCentavos: -86000, data: '2026-11-17' }), ...e.financas.lancamentos] } }
    expect(ids(paga)).not.toContain('conta:l-fatura')
    // A do mês seguinte também entra, dentro dos 10 dias.
    const dezembro = { ...e, financas: { ...e.financas, lancamentos: [lancamento({ id: 'l-aluguel-dez', descricao: 'Aluguel', categoria: 'Moradia', valorCentavos: -85000, data: '2026-12-03' })] } }
    expect(ids(dezembro, em('2026-11-24', '10:00'))).toContain('conta:l-aluguel-dez')
  })

  it('conta: no dia do vencimento, "vence hoje"; um gasto lançado hoje não é conta', () => {
    const e = estadoInicial('cheio')
    const vence = (agora: Date, est: Estado = e) => gerarAlertas(est, agora).find((a) => a.id === 'conta:l-fatura')
    expect(vence(em('2026-11-24', '10:00'))?.titulo).toBe('Fatura do cartão vence em 25/11')
    const hoje = vence(em('2026-11-25', '10:00'))!
    expect(hoje.titulo).toBe('Fatura do cartão vence hoje')
    expect(hoje.descricao).toBe('R$ 860,00 · Finanças')
    expect(`${isoData(new Date(hoje.em))} ${horaMin(new Date(hoje.em))}`).toBe('2026-11-25 09:00')
    // No dia seguinte, já venceu: sai.
    expect(vence(em('2026-11-26', '10:00'))).toBeUndefined()
    // Paga pelo extrato no próprio dia: sai.
    const paga = { ...e, financas: { ...e.financas, lancamentos: [lancamento({ id: 'l-pagto', categoria: 'Cartão de crédito', valorCentavos: -86000, data: '2026-11-25', origem: 'importacao' }), ...e.financas.lancamentos] } }
    expect(ids(paga, em('2026-11-25', '10:00'))).not.toContain('conta:l-fatura')
    expect(ids(paga, em('2026-11-25', '10:00'))).not.toContain('conta:l-pagto')
    // Gasto do dia (lançado hoje ou vindo do extrato) não vira "vence hoje"; a conta agendada antes, sim.
    const com = (l: Lancamento) => ({ ...e, financas: { ...e.financas, lancamentos: [l, ...e.financas.lancamentos] } })
    const doDia = com(lancamento({ id: 'l-cafe', valorCentavos: -800, data: '2026-11-17', criadoEm: AGORA.toISOString() }))
    expect(ids(doDia)).not.toContain('conta:l-cafe')
    const doExtrato = com(lancamento({ id: 'l-ext', valorCentavos: -800, data: '2026-11-17', origem: 'importacao' }))
    expect(ids(doExtrato)).not.toContain('conta:l-ext')
    const agendada = com(lancamento({ id: 'l-luz', descricao: 'Conta de luz', valorCentavos: -5010, data: '2026-11-17', criadoEm: em('2026-11-10', '08:00').toISOString() }))
    expect(gerarAlertas(agendada, AGORA).find((a) => a.id === 'conta:l-luz')?.titulo).toBe('Conta de luz vence hoje')
  })

  it('prova: a partir de 7 dias antes, "amanhã" na véspera e some depois que acaba', () => {
    const e = estadoInicial('cheio')
    expect(ids(e, em('2026-11-12', '10:00'))).not.toContain('prova:e-prova-sex')
    const vespera = gerarAlertas(e, em('2026-11-19', '10:00')).find((a) => a.id === 'prova:e-prova-sex')!
    expect(vespera.titulo).toBe('Prova de Física II amanhã')
    expect(vespera.descricao).toBe('Amanhã, às 08:00, Sala C3 · Estudos')
    expect(ids(e, em('2026-11-20', '10:30'))).not.toContain('prova:e-prova-sex')
    // Sem a Agenda ligada, o toque leva a Estudos.
    const semAgenda = { ...e, config: { ...e.config, modulos: { agenda: false } } }
    expect(gerarAlertas(semAgenda, AGORA).find((a) => a.id === 'prova:e-prova-sex')!.destino).toBe('estudos')
  })

  it('tarefa atrasada: some ao concluir e não conta a da lixeira', () => {
    let e = estadoInicial('cheio')
    e = reduzir(e, { tipo: 'tarefas/concluir', id: 't-fisica', em: AGORA.toISOString() })
    expect(ids(e)).not.toContain('atraso:t-fisica')
    e = estadoInicial('cheio')
    e = reduzir(e, { tipo: 'tarefas/remover', id: 't-fisica', em: AGORA.toISOString() })
    expect(ids(e)).not.toContain('atraso:t-fisica')
  })

  it('envelope: perto vira acima com id novo, e um estorno que volta abaixo tira o alerta', () => {
    const e = estadoInicial('cheio')
    const mais = (l: Lancamento) => ({ ...e, financas: { ...e.financas, lancamentos: [l, ...e.financas.lancamentos] } })
    const acima = mais(lancamento({ id: 'l-taxi', categoria: 'Transporte', envelopeId: 'env-transporte', valorCentavos: -3000, data: '2026-11-17', hora: '13:00' }))
    const t = gerarAlertas(acima, AGORA).find((a) => a.id.startsWith('envelope:env-transporte'))!
    expect(t.id).toBe('envelope:env-transporte:2026-11:acima')
    expect(horaMin(new Date(t.em))).toBe('13:00')
    const estorno = mais(lancamento({ id: 'l-estorno', categoria: 'Transporte', envelopeId: 'env-transporte', valorCentavos: 5000, data: '2026-11-17', hora: '13:00' }))
    expect(ids(estorno).some((id) => id.startsWith('envelope:env-transporte'))).toBe(false)
  })

  it('envelope: extrato importado hoje com uma compra antiga chega na hora da importação, e não some', () => {
    const e = estadoInicial('cheio')
    const importadoEm = AGORA.toISOString()
    const compra = lancamento({ id: 'l-imp', categoria: 'Alimentação', envelopeId: 'env-mercado', valorCentavos: -40000, data: '2026-11-04', origem: 'importacao' })
    const depois = reduzir(e, { tipo: 'financas/importar', lancamentos: [compra], arquivo: 'extrato.ofx', em: importadoEm })
    const alerta = gerarAlertas(depois, AGORA).find((a) => a.id === 'envelope:env-mercado:2026-11:acima')!
    expect(alerta).toBeTruthy()
    expect(alerta.descricao).toBe('R$ 730,00 de R$ 500,00 · Finanças')
    expect(alerta.em).toBe(Date.parse(importadoEm))
    // Uma semana depois, a importação já saiu da janela.
    expect(ids(depois, em('2026-11-24', '10:00'))).not.toContain('envelope:env-mercado:2026-11:acima')
  })

  it('envelope: a hora do alerta não anda com o relógio (lançamento de hoje sem hora nem registro)', () => {
    const e = estadoInicial('cheio')
    const semRegistro: Estado = { ...e, financas: { ...e.financas, importacao: { estado: 'ok' } } }
    const mais = (l: Lancamento, base: Estado = e): Estado => ({ ...base, financas: { ...base.financas, lancamentos: [l, ...base.financas.lancamentos] } })
    const hora = (est: Estado, agora: Date) => horaMin(new Date(gerarAlertas(est, agora).find((a) => a.id === 'envelope:env-mercado:2026-11:acima')!.em))
    const compra = lancamento({ id: 'l-imp', categoria: 'Alimentação', envelopeId: 'env-mercado', valorCentavos: -20000, data: '2026-11-17', origem: 'importacao' })
    // Sem a hora da importação: o início do dia, sempre.
    const sem = mais(compra, semRegistro)
    expect(['10:05', '10:47', '11:30', '14:32'].map((h) => hora(sem, em('2026-11-17', h)))).toEqual(['00:00', '00:00', '00:00', '00:00'])
    // Com a importação às 10:00: o início do dia antes dela, a hora dela depois.
    const comImportacao = reduzir(e, { tipo: 'financas/importar', lancamentos: [compra], arquivo: 'extrato.ofx', em: em('2026-11-17', '10:00').toISOString() })
    expect(['09:30', '10:05', '10:47', '11:30'].map((h) => hora(comImportacao, em('2026-11-17', h)))).toEqual(['00:00', '10:00', '10:00', '10:00'])
    // Lançado à mão com criadoEm: a hora do registro.
    const manual = mais(lancamento({ id: 'l-m', categoria: 'Alimentação', envelopeId: 'env-mercado', valorCentavos: -20000, data: '2026-11-17', criadoEm: em('2026-11-17', '08:15').toISOString() }))
    expect(hora(manual, AGORA)).toBe('08:15')
  })

  it('proposta aplicada vira alerta; aberta ou cancelada, não', () => {
    const e = estadoInicial('cheio')
    const p: Proposta = { id: 'p1', numero: 14, pedido: 'Monte meu dia.', resumo: '3 mudanças na sua terça', estado: 'aplicada', alteracoes: [], decisoes: [], removidas: [], criadaEm: AGORA.toISOString(), aplicadaEm: AGORA.toISOString() }
    const com = (q: Proposta) => ({ ...e, assistente: { ...e.assistente, propostas: [q] } })
    const lista = gerarAlertas(com(p), AGORA)
    expect(lista[0]).toMatchObject({ id: 'proposta:p1', titulo: 'Proposta nº 14 aplicada', descricao: '3 mudanças na sua terça · Assistente', destino: 'assistente' })
    expect(ids(com({ ...p, estado: 'cancelada' }))).not.toContain('proposta:p1')
    expect(ids(com({ ...p, estado: 'aberta', aplicadaEm: undefined }))).not.toContain('proposta:p1')
  })

  it('módulo desligado não gera alerta', () => {
    const e = estadoInicial('cheio')
    const sem = { ...e, config: { ...e.config, modulos: { financas: false, tarefas: false } } }
    expect(ids(sem)).toEqual(['prova:e-prova-sex'])
  })

  it('ficam só os da semana (hoje e os 6 dias antes)', () => {
    // Em 22/11, o perto do Transporte (15/11) já saiu; o acima do Lazer (16/11) ainda está.
    const lista = ids(estadoInicial('cheio'), em('2026-11-22', '10:00'))
    expect(lista).toContain('envelope:env-lazer:2026-11:acima')
    expect(lista).not.toContain('envelope:env-transporte:2026-11:perto')
  })

  it('os ids são estáveis de um dia para o outro e quando outros dados mudam', () => {
    const e = estadoInicial('cheio')
    const antes = ids(e).filter((id) => !id.startsWith('envelope'))
    const depois = reduzir(e, { tipo: 'financas/lancar', lancamento: lancamento({ id: 'l-novo', valorCentavos: -1000, data: '2026-11-17' }) })
    // No dia seguinte, as tarefas de hoje que ficarem sem entrega entram como atrasadas; as de antes seguem com o mesmo id.
    expect(ids(depois, em('2026-11-18', '10:00'))).toEqual(expect.arrayContaining(antes))
    expect(ids(depois, em('2026-11-18', '10:00'))).toContain('atraso:t-jantar')
  })

  it('sem dados (?estado=vazio), nenhum alerta', () => {
    const e = estadoInicial('vazio')
    expect(gerarAlertas(e, AGORA)).toEqual([])
    expect(contarNaoLidos(e, AGORA)).toBe(0)
  })
})

describe('Alertas · lidos', () => {
  it('conta os não lidos: 3 nos dados de exemplo (os envelopes já foram vistos)', () => {
    expect(contarNaoLidos(estadoInicial('cheio'), AGORA)).toBe(3)
  })

  it('?estado=concluido: tudo já foi visto', () => {
    const e = estadoInicial('concluido')
    expect(gerarAlertas(e, AGORA).length).toBeGreaterThan(0)
    expect(contarNaoLidos(e, AGORA)).toBe(0)
    expect(folioAlertas(lerAlertas(e, AGORA), false)).toMatch(/^tudo lido · \d+ nesta semana$/)
  })

  it('marcar e desmarcar; repetir não muda nada', () => {
    const s: EstadoAlertas = { lidos: ['a'] }
    const m = reduzirAlertas(s, { tipo: 'alertas/marcarLidos', ids: ['b', 'b', 'a'] })
    expect(m.lidos).toEqual(['a', 'b'])
    expect(reduzirAlertas(m, { tipo: 'alertas/marcarLidos', ids: ['a'] })).toBe(m)
    expect(reduzirAlertas(m, { tipo: 'alertas/desmarcarLidos', ids: ['b'] }).lidos).toEqual(['a'])
    expect(reduzirAlertas(m, { tipo: 'alertas/desmarcarLidos', ids: ['z'] })).toBe(m)
  })

  it('pela loja: marcar todos zera o sino; o lido vale no dia seguinte', () => {
    let e = estadoInicial('cheio')
    e = reduzir(e, { tipo: 'alertas/marcarLidos', ids: ids(e) })
    expect(contarNaoLidos(e, AGORA)).toBe(0)
    // Na quarta, só são novos os atrasos das 4 tarefas de terça que ficaram abertas.
    const novos = gerarAlertas(e, em('2026-11-18', '10:00')).filter((a) => !e.alertas.lidos.includes(a.id))
    expect(novos.map((a) => a.id).sort()).toEqual(['atraso:t-algo', 'atraso:t-ana', 'atraso:t-jantar', 'atraso:t-lista3'])
    expect(contarNaoLidos(e, em('2026-11-18', '10:00'))).toBe(4)
  })
})

describe('Alertas · leitura da tela', () => {
  it('agrupa em Hoje e Esta semana, com hora ou dia, e escreve o fólio', () => {
    const l = lerAlertas(estadoInicial('cheio'), AGORA)
    const grupos = agrupar(l.todos, '2026-11-17')
    expect(grupos.map((g) => [g.titulo, g.alertas.map((a) => a.quando)])).toEqual([
      ['Hoje', ['09:00', '09:00', '09:00']],
      ['Esta semana', ['seg', 'dom']],
    ])
    expect(folioAlertas(l, false)).toBe('3 não lidos · 5 nesta semana')
    expect(folioAlertas(l, true)).toBe('3 não lidos')
    expect(filtrar(l.todos, 'naoLidos')).toHaveLength(3)
    expect(filtrar(l.todos, 'lembretes').map((a) => a.tipo)).toEqual(['conta', 'prova', 'atraso'])
    expect(folioAlertas({ todos: l.todos, naoLidos: 0 }, false)).toBe('tudo lido · 5 nesta semana')
    expect(folioAlertas({ todos: [], naoLidos: 0 }, false)).toBe('nada novo')
  })
})
