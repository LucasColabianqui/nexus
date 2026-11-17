import { describe, expect, it } from 'vitest'
import { estadoInicial, reduzir } from './loja'

const EM = '2026-11-17T17:40:00.000Z'

describe('tarefas do Hoje', () => {
  it('concluir o agora passa a próxima da ordem para o cartão, pausada', () => {
    const e = reduzir(estadoInicial('cheio'), { tipo: 'tarefas/concluir', id: 't-lista3', em: EM })
    const fisica = e.tarefas.itens.find((t) => t.id === 't-fisica')!
    expect(e.tarefas.itens.find((t) => t.id === 't-lista3')!.etapa).toBe('concluida')
    expect(fisica.etapa).toBe('andamento')
    expect(fisica.bloco).toEqual({ restanteSeg: 45 * 60 })
  })

  it('pausar guarda o tempo restante e retomar volta a contar', () => {
    let e = estadoInicial('cheio')
    e = reduzir(e, { tipo: 'tarefas/pausar', id: 't-lista3', em: '2026-11-17T17:46:00.000Z' })
    const pausada = e.tarefas.itens.find((t) => t.id === 't-lista3')!
    expect(pausada.bloco?.restanteSeg).toBe(10 * 60 + 10)
    e = reduzir(e, { tipo: 'tarefas/retomar', id: 't-lista3', em: '2026-11-17T18:00:00.000Z' })
    expect(e.tarefas.itens.find((t) => t.id === 't-lista3')!.bloco?.terminaEm).toBe('2026-11-17T18:10:10.000Z')
  })

  it('restaurar um retrato desfaz só os itens do retrato, e a versão continua subindo', () => {
    let e = estadoInicial('cheio')
    const antes = e.tarefas.itens.filter((t) => t.id === 't-lista3' || t.id === 't-fisica')
    e = reduzir(e, { tipo: 'tarefas/concluir', id: 't-lista3', em: EM })
    e = reduzir(e, { tipo: 'tarefas/atualizar', id: 't-jantar', patch: { motivo: 'antes das 18:00' } })
    e = reduzir(e, { tipo: 'tarefas/restaurarRetrato', itens: antes })
    const lista3 = e.tarefas.itens.find((t) => t.id === 't-lista3')!
    expect(lista3.etapa).toBe('andamento')
    expect(lista3.versao).toBeGreaterThan(antes[0].versao)
    expect(e.tarefas.itens.find((t) => t.id === 't-fisica')!.etapa).toBe('pendente')
    expect(e.tarefas.itens.find((t) => t.id === 't-jantar')!.motivo).toBe('antes das 18:00')
  })

  it('a agenda do Google é só leitura', () => {
    const e = estadoInicial('cheio')
    const depois = reduzir(e, { tipo: 'agenda/atualizar', id: 'e-ana-ter', patch: { inicio: '16:00' } })
    expect(depois).toBe(e)
  })
})
