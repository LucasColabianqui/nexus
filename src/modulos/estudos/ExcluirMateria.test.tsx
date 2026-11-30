// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Toasts } from '../../componentes/Toasts'
import { retratoDaMateria } from '../../dados/estudos'
import { definirRelogio } from '../../dados/formato'
import { estadoInicial, ProvedorLoja, reduzir, useLoja, type Estado } from '../../dados/loja'
import { TelaEstudos } from './TelaEstudos'

const AGORA = Date.UTC(2026, 10, 17, 17, 32)
let atual: Estado
function Espiao() {
  atual = useLoja().estado
  return null
}

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false
  }
})
beforeEach(() => definirRelogio(AGORA))
afterEach(() => cleanup())

describe('excluir matéria: os dados', () => {
  it('saem a matéria, as revisões, os flashcards e os simulados dela; as sessões ficam; Desfazer põe tudo de volta no lugar', () => {
    const antes = estadoInicial('cheio')
    const retrato = retratoDaMateria(antes.estudos, 'm-calculo')!
    expect(retrato.revisoes.length).toBeGreaterThan(0)
    expect(retrato.cartoes.length).toBeGreaterThan(0)
    let e = reduzir(antes, { tipo: 'estudos/excluirMateria', id: 'm-calculo' })
    expect(e.estudos.materias.some((m) => m.id === 'm-calculo')).toBe(false)
    expect(e.estudos.revisoes.some((r) => r.materiaId === 'm-calculo')).toBe(false)
    expect(e.estudos.cartoes!.some((c) => c.materiaId === 'm-calculo')).toBe(false)
    // As sessões (o histórico e o XP) ficam.
    expect(e.estudos.sessoes.filter((x) => x.materiaId === 'm-calculo')).toEqual(antes.estudos.sessoes.filter((x) => x.materiaId === 'm-calculo'))
    // O foco do Pomodoro era Cálculo: passa para a primeira matéria que sobrou.
    expect(e.estudos.foco?.materiaId).toBe(e.estudos.materias[0].id)

    e = reduzir(e, { tipo: 'estudos/restaurarMateria', retrato })
    expect(e.estudos.materias.map((m) => m.id)).toEqual(antes.estudos.materias.map((m) => m.id))
    expect(e.estudos.foco).toEqual(antes.estudos.foco)
    expect(e.estudos.revisoes.filter((r) => r.materiaId === 'm-calculo')).toHaveLength(retrato.revisoes.length)
    expect(e.estudos.cartoes!.filter((c) => c.materiaId === 'm-calculo')).toHaveLength(retrato.cartoes.length)
  })

  it('com um Pomodoro dela rodando, não exclui', () => {
    const e = estadoInicial('cheio')
    const rodando = reduzir(e, { tipo: 'estudos/iniciarPomodoro', sessaoId: 's-x', materiaId: 'm-fisica', em: new Date(AGORA).toISOString() })
    expect(reduzir(rodando, { tipo: 'estudos/excluirMateria', id: 'm-fisica' }).estudos.materias.some((m) => m.id === 'm-fisica')).toBe(true)
  })
})

describe('excluir matéria: a tela', () => {
  it('o ⋯ da matéria abre a confirmação, que diz o que sai e o que fica; Excluir tem Desfazer', async () => {
    const u = userEvent.setup()
    window.location.hash = '#/estudos'
    render(
      <ProvedorLoja demo="cheio">
        <TelaEstudos ponto="desktop" />
        <Toasts />
        <Espiao />
      </ProvedorLoja>,
    )
    await u.click(screen.getByRole('button', { name: 'Opções de Algoritmos' }))
    await u.click(screen.getByRole('menuitem', { name: /Excluir matéria/ }))
    const d = screen.getByRole('dialog', { name: 'Excluir Algoritmos?' })
    expect(within(d).getByText(/^Saem junto: /).textContent).toMatch(/revis/)
    expect(within(d).getByText(/sess(ão|ões) de estudo continua/)).toBeTruthy()
    await u.click(within(d).getByRole('button', { name: 'Excluir matéria' }))
    expect(atual.estudos.materias.some((m) => m.id === 'm-algoritmos')).toBe(false)
    expect(screen.getByText('Matéria “Algoritmos” excluída.')).toBeTruthy()
    await u.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(atual.estudos.materias.map((m) => m.id)).toContain('m-algoritmos')
  })
})
