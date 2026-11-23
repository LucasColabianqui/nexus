// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { lerHoje } from '../telas/hojeDados'
import { agendaDoDia } from '../telas/hojeDados'
import { comecarDoZero } from './comeco'
import { definirRelogio, emRelogioReal, instante, isoData } from './formato'
import { estadoInicial, estadoNovo, reduzir, type Estado } from './loja'
import { lerJogador } from './jogador'

beforeAll(() => {
  window.matchMedia = vi.fn((q: string) => ({ matches: true, media: q, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})
beforeEach(() => {
  definirRelogio(instante('2026-11-17', '14:32'))
  sessionStorage.clear()
  localStorage.clear()
})
afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
  definirRelogio(instante('2026-11-17', '14:32'))
})

describe('o app vazio', () => {
  it('sem tarefas, eventos, lançamentos, matérias nem hábitos; o Nó chega hoje, no nível 1', () => {
    const base = reduzir(estadoInicial('cheio'), { tipo: 'config/modulo', id: 'jogador', ligado: false })
    const e = estadoNovo(base, 'Lucas', '2026-11-22')
    expect(e.tarefas.itens).toEqual([])
    expect(e.agenda.eventos).toEqual([])
    expect(e.financas.lancamentos).toEqual([])
    expect(e.estudos.materias).toEqual([])
    expect(e.habitos.itens).toEqual([])
    expect(e.demo).toBe('cheio')
    expect(e.config.nome).toBe('Lucas')
    // As escolhas da pessoa ficam (módulos, assistente).
    expect(e.config.modulos).toEqual({ jogador: false })
    expect(e.jogador.chegouEm).toBe('2026-11-22')
    const j = lerJogador(e, new Date(instante('2026-11-22', '10:00')))
    expect([j.nivel, j.xpNoNivel, j.penalidades.length]).toEqual([1, 0, 0])
    expect(lerHoje(e, new Date(instante('2026-11-22', '10:00'))).doDia).toEqual([])
  })

  it('o nome: espaços saem, vazio não vale, até 40 letras', () => {
    const e = estadoInicial('cheio')
    expect(reduzir(e, { tipo: 'config/nome', nome: '  Lucas   Silva ' }).config.nome).toBe('Lucas Silva')
    expect(reduzir(e, { tipo: 'config/nome', nome: '   ' })).toBe(e)
    expect(reduzir(e, { tipo: 'config/nome', nome: 'x'.repeat(60) }).config.nome).toHaveLength(40)
  })

  it('começar do zero passa para o relógio real e troca os dados', () => {
    let e: Estado = estadoInicial('cheio')
    comecarDoZero(e, 'Lucas', (a) => (e = reduzir(e, a)))
    expect(emRelogioReal()).toBe(true)
    expect(e.tarefas.itens).toEqual([])
    expect(e.config.nome).toBe('Lucas')
    expect(e.jogador.chegouEm).toBe(isoData(new Date()))
  })
})

describe('Hábitos no Hoje', () => {
  it('sem hábitos (app vazio), o cartão não aparece; com hábitos, aparece', async () => {
    const { Hoje } = await import('../telas/Hoje')
    const { ProvedorLoja } = await import('./loja')
    const vazio = estadoNovo(estadoInicial('cheio'), 'Lucas', '2026-11-17')
    const um = render(
      <ProvedorLoja inicial={vazio}>
        <Hoje ponto="desktop" />
      </ProvedorLoja>,
    )
    expect(screen.queryByText('Hábitos')).toBeNull()
    um.unmount()
    render(
      <ProvedorLoja inicial={estadoInicial('cheio')}>
        <Hoje ponto="desktop" />
      </ProvedorLoja>,
    )
    expect(screen.getByText('Hábitos')).toBeTruthy()
  })
})

describe('dia inteiro no Hoje', () => {
  it('fica no topo da agenda do dia, como "dia todo", mesmo depois da hora', () => {
    const e = reduzir(estadoInicial('cheio'), {
      tipo: 'agenda/receberGoogle',
      eventos: [{ id: 'g-feriado@2026-11-17', versao: 1, titulo: 'Feriado de teste', data: '2026-11-17', inicio: '00:00', fim: '23:59', origem: 'google', diaInteiro: true }],
      de: '2026-11-17',
      ate: '2026-11-17',
      salvoAs: '14:32',
      removidos: [],
    })
    const itens = agendaDoDia(e, new Date(instante('2026-11-17', '14:32')))
    expect(itens[0]).toMatchObject({ titulo: 'Feriado de teste', hora: 'dia todo' })
  })
})

describe('Onboarding: como começar', () => {
  async function carregarApp(url: string) {
    window.history.replaceState(null, '', url)
    vi.resetModules()
    const { App } = await import('../App')
    const f = await import('./formato')
    f.definirRelogio(f.instante('2026-11-17', '14:32'))
    const user = userEvent.setup()
    render(<App />)
    return { user }
  }

  it('escolher "Começar vazio" com um nome leva ao Hoje vazio, com o nome na saudação', async () => {
    const { user } = await carregarApp('/?acesso=onboarding#/hoje')
    await user.type(screen.getByRole('textbox', { name: 'Como devo te chamar?' }), 'Lucas')
    await user.click(screen.getByRole('radio', { name: /Começar vazio/ }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await user.click(await screen.findByRole('button', { name: 'Continuar' }))
    await user.click(await screen.findByRole('button', { name: 'Agora não' }))
    await user.click(await screen.findByRole('button', { name: 'Começar' }))
    await waitFor(() => expect(screen.getByText(/, Lucas ·/)).toBeTruthy())
    expect(screen.getByText('Nada para hoje ainda')).toBeTruthy()
  })

  it('na demonstração, o padrão é ver com os dados de exemplo', async () => {
    await carregarApp('/?acesso=onboarding#/hoje')
    expect((screen.getByRole('radio', { name: /Ver com dados de exemplo/ }) as HTMLInputElement).checked).toBe(true)
  })
})

describe('lixeira de 30 dias', () => {
  it('esvaziar a lixeira apaga só as removidas antes do limite', () => {
    let e = estadoInicial('cheio')
    e = reduzir(e, { tipo: 'tarefas/remover', id: 't-lista3', em: '2026-10-01T12:00:00.000Z' })
    e = reduzir(e, { tipo: 'tarefas/remover', id: 't-fisica', em: '2026-11-16T12:00:00.000Z' })
    const n = e.tarefas.itens.length
    const depois = reduzir(e, { tipo: 'tarefas/esvaziarLixeira', antesDe: '2026-10-18T12:00:00.000Z' })
    expect(depois.tarefas.itens.length).toBe(n - 1)
    expect(depois.tarefas.itens.some((t) => t.id === 't-lista3')).toBe(false)
    expect(depois.tarefas.itens.find((t) => t.id === 't-fisica')?.removidaEm).toBeTruthy()
    expect(reduzir(depois, { tipo: 'tarefas/esvaziarLixeira', antesDe: '2026-10-18T12:00:00.000Z' })).toBe(depois)
  })
})
