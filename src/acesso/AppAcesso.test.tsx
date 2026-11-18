// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { definirRelogio, instante } from '../dados/formato'

/** O jsdom não tem matchMedia: a janela finge ter 1440 px. */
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
})
afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
  sessionStorage.clear()
})

/** O parâmetro e a aba são lidos quando a loja nasce: importa o App de novo, como num carregamento da página. */
async function carregarApp(url: string) {
  window.history.replaceState(null, '', url)
  vi.resetModules()
  const { App } = await import('../App')
  const { definirRelogio: relogio, instante: em } = await import('../dados/formato')
  relogio(em('2026-11-17', '14:32'))
  const user = userEvent.setup()
  const tela = render(<App />)
  return { user, tela }
}

describe('Acesso no app inteiro', () => {
  it('?acesso=fora começa em Entrar, sai da URL, e a chave certa leva ao Hoje dentro da moldura', async () => {
    // O parâmetro é lido uma vez, quando a loja nasce: importa o App de novo, já com a URL da demonstração.
    window.history.replaceState(null, '', '/?acesso=fora#/hoje')
    vi.resetModules()
    const { App } = await import('../App')
    const { definirRelogio: relogio, instante: em } = await import('../dados/formato')
    relogio(em('2026-11-17', '14:32'))
    const user = userEvent.setup()
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Entrar no Nexus' })).toBeTruthy()
    expect(screen.queryByRole('navigation', { name: 'Navegação principal' })).toBeNull()
    expect(window.location.search).toBe('')
    await waitFor(() => expect(window.location.hash).toBe('#/entrar'))

    await user.type(screen.getByLabelText('Chave de acesso'), '7kq2-9fjd-p4la{Enter}')
    await waitFor(() => expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeTruthy())
    expect(window.location.hash).toBe('#/hoje')
    expect(screen.queryByRole('heading', { level: 1, name: 'Entrar no Nexus' })).toBeNull()
  })

  it('?acesso=onboarding começa no passo 1; Começar leva ao Hoje, e o Voltar do navegador não reabre o onboarding', async () => {
    window.history.replaceState(null, '', '/#/agenda')
    window.location.hash = '#/hoje' // um passo no histórico antes do Acesso
    const { user } = await carregarApp('/?acesso=onboarding#/hoje')
    expect(window.location.search).toBe('')
    expect(screen.getByRole('heading', { level: 1, name: 'Como você vai usar o Nexus?' })).toBeTruthy()
    expect(screen.queryByRole('navigation', { name: 'Navegação principal' })).toBeNull()
    await waitFor(() => expect(window.location.hash).toBe('#/onboarding/1'))

    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await screen.findByText('Passo 2 de 4 · Módulos')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await user.click(await screen.findByRole('button', { name: 'Agora não' }))
    await user.click(await screen.findByRole('button', { name: 'Começar' }))
    await waitFor(() => expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeTruthy())
    expect(window.location.hash).toBe('#/hoje')

    window.history.back()
    await waitFor(() => expect(window.location.hash).toBe('#/agenda'))
    expect(screen.queryByText(/Passo \d de 4/)).toBeNull()
    expect(screen.queryByRole('heading', { level: 1, name: 'Entrar no Nexus' })).toBeNull()
  })

  it('recarregar a página não desfaz o Sair: a aba lembra que a sessão está fora', async () => {
    const primeira = await carregarApp('/?acesso=fora#/hoje')
    expect(screen.getByRole('heading', { level: 1, name: 'Entrar no Nexus' })).toBeTruthy()
    primeira.tela.unmount()
    // F5 sem o parâmetro: continua no Entrar, não entra sozinho.
    await carregarApp('/#/tarefas')
    expect(screen.getByRole('heading', { level: 1, name: 'Entrar no Nexus' })).toBeTruthy()
    await waitFor(() => expect(window.location.hash).toBe('#/entrar'))
  })
})
