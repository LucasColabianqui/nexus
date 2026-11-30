// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { Toasts } from '../../componentes/Toasts'
import { cartoesParaHoje } from '../../dados/cartoes'
import { definirRelogio } from '../../dados/formato'
import { ProvedorLoja, useLoja, type Estado } from '../../dados/loja'
import { embaralhar } from './Simulado'
import { TelaEstudos } from './TelaEstudos'

const AGORA = Date.UTC(2026, 10, 17, 17, 32)
let atual: Estado
function Espiao() {
  atual = useLoja().estado
  return null
}
function abrir(hash: string) {
  window.location.hash = hash
  return render(
    <ProvedorLoja demo="cheio">
      <TelaEstudos ponto="desktop" />
      <Toasts />
      <Espiao />
    </ProvedorLoja>,
  )
}

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false
  }
})
let relogio = AGORA
beforeEach(() => {
  relogio = AGORA
  definirRelogio(() => relogio)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('Flashcards: a aba', () => {
  it('mostra quantos são para hoje, cada matéria e a lista; "Novo cartão" cria na matéria escolhida', async () => {
    const u = userEvent.setup()
    abrir('#/estudos/flashcards')
    const hoje = cartoesParaHoje(atual.estudos, '2026-11-17').length
    expect(screen.getByRole('heading', { name: `${hoje} cartões para revisar hoje` })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Revisar agora' })).toHaveProperty('disabled', false)
    await u.click(screen.getByRole('button', { name: 'Novo cartão' }))
    const d = screen.getByRole('dialog', { name: 'Novo cartão' })
    await u.selectOptions(within(d).getByRole('combobox', { name: 'Matéria' }), 'm-ingles')
    await u.type(within(d).getByRole('textbox', { name: 'Frente (a pergunta)' }), 'O que é skimming?')
    await u.type(within(d).getByRole('textbox', { name: 'Verso (a resposta)' }), 'Ler por cima, buscando a ideia geral.')
    await u.click(within(d).getByRole('button', { name: 'Salvar' }))
    expect(atual.estudos.cartoes!.at(-1)).toMatchObject({ materiaId: 'm-ingles', frente: 'O que é skimming?', caixa: 1, proxima: '2026-11-17' })
  })

  it('excluir um cartão tem Desfazer', async () => {
    const u = userEvent.setup()
    abrir('#/estudos/flashcards')
    const antes = atual.estudos.cartoes!.length
    await u.click(screen.getByRole('button', { name: 'Excluir o cartão “Busca binária: complexidade”' }))
    expect(atual.estudos.cartoes!).toHaveLength(antes - 1)
    await u.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(atual.estudos.cartoes!).toHaveLength(antes)
  })
})

describe('Flashcards: a revisão', () => {
  it('mostrar a resposta, Acertei sobe a caixa, Errei volta no fim da fila (sem contar de novo) e o fim resume', async () => {
    const u = userEvent.setup()
    abrir('#/estudos/flashcards/revisar/m-fisica')
    const fila = cartoesParaHoje(atual.estudos, '2026-11-17', 'm-fisica')
    expect(screen.getByRole('heading', { level: 1, name: 'Revisão de Física II' })).toBeTruthy()
    // Primeiro: errei.
    await u.click(screen.getByRole('button', { name: 'Mostrar resposta' }))
    await u.click(screen.getByRole('button', { name: 'Errei' }))
    expect(atual.estudos.cartoes!.find((c) => c.id === fila[0].id)).toMatchObject({ caixa: 1, proxima: '2026-11-18' })
    // O resto: acertei (com o teclado: Espaço e 2).
    for (let i = 1; i < fila.length; i++) {
      await u.keyboard(' ')
      await u.keyboard('2')
    }
    // O errado volta uma vez para treinar; a resposta não conta de novo.
    await u.click(screen.getByRole('button', { name: 'Mostrar resposta' }))
    await u.click(screen.getByRole('button', { name: 'Acertei' }))
    expect(atual.estudos.cartoes!.find((c) => c.id === fila[0].id)!.respostas).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'Revisão concluída' })).toBeTruthy()
    expect(screen.getByText(new RegExp(`${fila.length - 1} de ${fila.length} na primeira tentativa`))).toBeTruthy()
  })
})

describe('Simulado', () => {
  it('embaralha sem perder nada', () => {
    const a = [1, 2, 3, 4, 5]
    const b = embaralhar(a, () => 0.3)
    expect([...b].sort()).toEqual(a)
  })

  it('o cartão da prova abre o simulado; responder tudo dá a nota, vira o último simulado e tem Desfazer', async () => {
    const u = userEvent.setup()
    abrir('#/estudos/simulado/m-calculo')
    const total = atual.estudos.cartoes!.filter((c) => c.materiaId === 'm-calculo').length
    expect(screen.getByRole('heading', { name: `${total} questões em ${total} minutos` })).toBeTruthy()
    await u.click(screen.getByRole('button', { name: 'Começar' }))
    for (let i = 0; i < total; i++) {
      await u.click(screen.getByRole('button', { name: 'Mostrar resposta' }))
      await u.click(screen.getByRole('button', { name: i === 0 ? 'Errei' : 'Acertei' }))
    }
    const nota = Math.round(((total - 1) / total) * 100) / 10
    expect(screen.getByText(String(nota).replace('.', ','))).toBeTruthy()
    expect(atual.estudos.materias.find((m) => m.id === 'm-calculo')!.ultimoSimulado).toMatchObject({ nota, total: 10 })
    expect(atual.estudos.simulados).toHaveLength(1)
    await u.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(atual.estudos.simulados).toHaveLength(0)
    expect(atual.estudos.materias.find((m) => m.id === 'm-calculo')!.ultimoSimulado).toBeUndefined()
  })

  it('acabou o tempo: termina sozinho e o que faltou conta como erro', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const u = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    abrir('#/estudos/simulado/m-fisica')
    const total = atual.estudos.cartoes!.filter((c) => c.materiaId === 'm-fisica').length
    await u.click(screen.getByRole('button', { name: 'Começar' }))
    // O relógio do app passa do tempo do simulado (1 min por questão).
    relogio = AGORA + total * 60_000 + 1000
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    expect(atual.estudos.simulados).toHaveLength(1)
    expect(atual.estudos.simulados![0]).toMatchObject({ acertos: 0, total })
    expect(screen.getByText(/Para revisar/)).toBeTruthy()
  })

  it('com poucos cartões, explica e leva aos Flashcards', () => {
    abrir('#/estudos/simulado/m-ingles')
    expect(screen.getByRole('heading', { name: 'Poucos cartões de Inglês instrumental' })).toBeTruthy()
  })
})
