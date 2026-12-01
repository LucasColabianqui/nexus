import { describe, expect, it } from 'vitest'
import { instante } from '../dados/formato'
import { estadoInicial } from '../dados/loja'
import { resumoDoDia } from './hojeDados'

const AGORA = new Date(instante('2026-11-17', '14:32'))

describe('resumo do dia (Hoje)', () => {
  it('conta vazia: convida a capturar, sem prometer tarefas que não existem; com tarefas abertas, oferece montar o dia', () => {
    // A conta que acabou de começar não tem tarefa nenhuma (a demonstração "vazio" ainda guarda uma para amanhã).
    const vazio = { ...estadoInicial('vazio'), tarefas: { ...estadoInicial('vazio').tarefas, itens: [] } }
    expect(resumoDoDia(vazio, AGORA)).toMatch(/^Nada planejado ainda\. .*; capture o que precisa fazer e eu organizo o dia\.$/)
    const comTarefas = { ...vazio, tarefas: { ...vazio.tarefas, itens: [{ ...estadoInicial('cheio').tarefas.itens[0], paraHoje: false }] } }
    expect(resumoDoDia(comTarefas, AGORA)).toMatch(/posso montar o dia com as tarefas da semana\.$/)
  })

  it('a conta que acabou de começar não traz sequências de hábito', () => {
    expect(estadoInicial('vazio').habitos.itens.every((h) => h.sequencia === 0 && !h.feitoHoje)).toBe(true)
  })
})
