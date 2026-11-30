// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cronometro, definirRelogio } from '../../dados/formato'
import { lerJogador } from '../../dados/jogador'
import { estadoInicial, ProvedorLoja, reduzir, useLoja, type Estado } from '../../dados/loja'
import { ModoFoco } from './ModoFoco'
import { TelaTarefas } from './TelaTarefas'

/** Terça, 17/11/2026, 14:32 em Recife. */
const AGORA = Date.UTC(2026, 10, 17, 17, 32)
const EM = new Date(AGORA).toISOString()
let relogio = AGORA
let atual: Estado
function Espiao() {
  atual = useLoja().estado
  return null
}
const tarefa = (e: Estado, id: string) => e.tarefas.itens.find((t) => t.id === id)!

beforeEach(() => {
  relogio = AGORA
  definirRelogio(() => relogio)
  window.location.hash = ''
})
afterEach(() => cleanup())

describe('Modo foco: as ações', () => {
  it('focar: a tarefa vira o Agora (no Hoje, em andamento, primeira) e o bloco corre a duração planejada', () => {
    const e = estadoInicial('cheio')
    const alvo = e.tarefas.itens.find((t) => t.etapa === 'pendente' && !t.paraHoje && t.duracaoMin)!
    const antes = e.tarefas.itens.find((t) => t.paraHoje && t.etapa === 'andamento')!
    const depois = reduzir(e, { tipo: 'tarefas/focar', id: alvo.id, em: EM })
    const t = tarefa(depois, alvo.id)
    expect(t).toMatchObject({ etapa: 'andamento', paraHoje: true })
    expect(Date.parse(t.bloco!.terminaEm!) - AGORA).toBe(alvo.duracaoMin! * 60_000)
    expect(Math.min(...depois.tarefas.itens.filter((x) => x.paraHoje).map((x) => x.ordemHoje ?? 99))).toBe(t.ordemHoje)
    // O Agora de antes volta para a lista, pausado.
    expect(tarefa(depois, antes.id)).toMatchObject({ etapa: 'pendente' })
    expect(tarefa(depois, antes.id).bloco?.restanteSeg).toBeGreaterThan(0)
  })

  it('estender dá mais minutos a partir de agora; foco cumprido conta uma vez só e vira +5 XP', () => {
    let e = estadoInicial('cheio')
    const alvo = e.tarefas.itens.find((t) => t.etapa === 'pendente' && !t.paraHoje)!
    e = reduzir(e, { tipo: 'tarefas/focar', id: alvo.id, em: EM })
    const fim = tarefa(e, alvo.id).bloco!.terminaEm!
    const xpAntes = lerJogador(e, new Date(Date.parse(fim) + 1000)).xpTotal
    e = reduzir(e, { tipo: 'tarefas/focoCumprido', id: alvo.id, fimDoBloco: fim })
    e = reduzir(e, { tipo: 'tarefas/focoCumprido', id: alvo.id, fimDoBloco: fim })
    expect(tarefa(e, alvo.id).focoEm).toEqual([fim])
    expect(lerJogador(e, new Date(Date.parse(fim) + 1000)).xpTotal).toBe(xpAntes + 5)
    const depoisDoFim = new Date(Date.parse(fim) + 60_000).toISOString()
    e = reduzir(e, { tipo: 'tarefas/estender', id: alvo.id, min: 10, em: depoisDoFim })
    expect(Date.parse(tarefa(e, alvo.id).bloco!.terminaEm!)).toBe(Date.parse(depoisDoFim) + 10 * 60_000)
  })
})

describe('Modo foco: a tela', () => {
  it('"Iniciar foco" no Detalhe abre o Modo foco com a tarefa no Agora', async () => {
    const u = userEvent.setup()
    window.location.hash = '#/tarefas/t-padaria-sobre'
    render(
      <ProvedorLoja demo="cheio">
        <TelaTarefas ponto="desktop" />
        <Espiao />
      </ProvedorLoja>,
    )
    await u.click(screen.getByRole('button', { name: 'Iniciar foco' }))
    expect(window.location.hash).toBe('#/foco/t-padaria-sobre')
    expect(tarefa(atual, 't-padaria-sobre')).toMatchObject({ etapa: 'andamento', paraHoje: true })
  })

  it('mostra o tempo, os passos e, quando o tempo acaba, conta o bloco e oferece +10 min', async () => {
    const u = userEvent.setup()
    const e = reduzir(estadoInicial('cheio'), { tipo: 'tarefas/focar', id: 't-padaria-sobre', em: EM })
    const dur = tarefa(e, 't-padaria-sobre').duracaoMin ?? 25
    render(
      <ProvedorLoja inicial={e}>
        <ModoFoco id="t-padaria-sobre" />
        <Espiao />
      </ProvedorLoja>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Texto da seção Sobre' })).toBeTruthy()
    expect(screen.getByRole('timer').textContent).toBe(cronometro(dur * 60))
    expect(screen.getByRole('heading', { name: /Passos/ })).toBeTruthy()

    // Pausar e retomar.
    await u.click(screen.getByRole('button', { name: 'Pausar' }))
    expect(tarefa(atual, 't-padaria-sobre').bloco?.terminaEm).toBeUndefined()
    await u.click(screen.getByRole('button', { name: 'Retomar' }))

    // O tempo planejado passa: o bloco conta (+5 XP) e aparece o "+ 10 min".
    relogio = AGORA + (dur * 60 + 5) * 1000
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1100))
    })
    expect(screen.getByText(/Bloco de foco cumprido: \+5 XP/)).toBeTruthy()
    expect(tarefa(atual, 't-padaria-sobre').focoEm).toHaveLength(1)
    await u.click(screen.getByRole('button', { name: '+ 10 min' }))
    expect(screen.getByRole('button', { name: 'Pausar' })).toBeTruthy()
  })

  it('tarefa que não existe mais: um estado vazio com o caminho de volta', () => {
    render(
      <ProvedorLoja demo="cheio">
        <ModoFoco id="nao-existe" />
      </ProvedorLoja>,
    )
    expect(screen.getByRole('button', { name: 'Voltar para o Hoje' })).toBeTruthy()
  })
})
