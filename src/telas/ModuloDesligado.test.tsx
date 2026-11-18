// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { definirRelogio, instante } from '../dados/formato'

/** O jsdom não tem matchMedia: a janela finge ter 1440 px (computador, sidebar expandida). */
beforeAll(() => {
  window.matchMedia = vi.fn((q: string) => ({ matches: true, media: q, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})
beforeEach(() => definirRelogio(instante('2026-11-17', '14:32')))
afterEach(() => {
  cleanup()
  window.location.hash = ''
})

const irPara = (hash: string) =>
  act(() => {
    window.location.hash = hash
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })

describe('módulo desligado, no app inteiro', () => {
  it('desligar em Configurações tira do menu; abrir a rota mostra o estado desligado, que liga de volta', async () => {
    window.location.hash = '#/configuracoes/modulos'
    const user = userEvent.setup()
    render(<App />)
    const menu = screen.getByRole('navigation', { name: 'Navegação principal' })
    expect(menu.textContent).toContain('Estudos')

    await user.click(screen.getByRole('switch', { name: 'Estudos' }))
    expect(menu.textContent).not.toContain('Estudos')

    irPara('#/estudos')
    expect(await screen.findByRole('heading', { name: 'Estudos está desligado' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Ligar Estudos' }))
    expect(screen.queryByRole('heading', { name: 'Estudos está desligado' })).toBeNull()
    expect(menu.textContent).toContain('Estudos')
  })
})
