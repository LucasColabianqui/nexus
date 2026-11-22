import { describe, expect, it } from 'vitest'
import { instante } from '../dados/formato'
import { estadoInicial, type Estado } from '../dados/loja'
import { responder } from './simulador'
import { ocupados } from './tempo'

const HOJE = '2026-11-17'
/** 15:14, com o bloco do "Agora" (Revisar lista 3) terminado às 14:56, como depois de um tempo com o app aberto. */
const AGORA = new Date(instante(HOJE, '15:14'))
const comBlocoTerminado = (): Estado => {
  const e = estadoInicial('cheio')
  const itens = e.tarefas.itens.map((t) => (t.id === 't-lista3' ? { ...t, etapa: 'andamento' as const, bloco: { terminaEm: new Date(instante(HOJE, '14:56')).toISOString() } } : t))
  return { ...e, tarefas: { ...e.tarefas, itens } }
}

describe('bloco do Agora que já terminou', () => {
  it('não ocupa nada (nada de intervalo ao contrário)', () => {
    const ocup = ocupados(comBlocoTerminado(), HOJE, AGORA)
    expect(ocup.every((o) => o.fim >= o.ini)).toBe(true)
    // Fica só o horário marcado da tarefa (08:00–09:30), não um "bloco correndo" a partir de agora.
    expect(ocup.filter((o) => o.id === 't-lista3').map((o) => [o.ini, o.fim])).toEqual([[8 * 60, 9 * 60 + 30]])
  })

  it('a tarefa que a proposta tira do dia não bloqueia o próprio dia', () => {
    const e = estadoInicial('cheio')
    const itens = e.tarefas.itens.map((t) => (t.id === 't-lista3' ? { ...t, etapa: 'andamento' as const, bloco: { terminaEm: new Date(instante(HOJE, '15:40')).toISOString() } } : t))
    const ocup = ocupados({ ...e, tarefas: { ...e.tarefas, itens } }, HOJE, AGORA, new Set(['t-lista3']))
    expect(ocup.some((o) => o.id === 't-lista3' && o.ini === 15 * 60 + 14)).toBe(false)
  })

  it('mover a tarefa do Agora para quinta não inventa conflito na terça', () => {
    const r = responder(comBlocoTerminado(), 'Mude Revisar lista 3 de Cálculo II para 19/11 às 10:00.', AGORA, 'bt')
    expect(r.proposta).toBeTruthy()
    for (const d of r.proposta!.decisoes) expect(d.pergunta).not.toMatch(/15:14–14:56/)
    expect(r.proposta!.alteracoes.some((a) => a.alvo.id === 't-lista3')).toBe(true)
  })
})
