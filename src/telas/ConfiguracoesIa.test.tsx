// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { definirRelogio, instante } from '../dados/formato'
import { ProvedorLoja } from '../dados/loja'
import { prepararPersistencia } from '../dados/persistencia'
import { Configuracoes } from './Configuracoes'

/** A IA ligada no servidor local (nos outros testes ela nunca está). */
const ia = vi.hoisted(() => ({ ativa: true }))
vi.mock('../assistente/ia/cliente', async (original) => ({
  ...(await original<typeof import('../assistente/ia/cliente')>()),
  iaPermitida: () => true,
  consultarEstadoIa: () => Promise.resolve(ia.ativa ? { ativa: true, modelo: 'modelo-de-teste' } : { ativa: false }),
}))

function largura(px: number) {
  window.matchMedia = vi.fn((q: string) => ({
    matches: px >= Number(/min-width:\s*(\d+)px/.exec(q)?.[1] ?? Infinity),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
}

function montar(rota: string, px = 1440) {
  largura(px)
  window.location.hash = rota
  render(
    <ProvedorLoja demo="cheio">
      <Configuracoes tema="light" densidade="comfortable" aoMudarTema={() => {}} aoMudarDensidade={() => {}} />
    </ProvedorLoja>,
  )
}

beforeEach(() => {
  definirRelogio(instante('2026-11-17', '14:32'))
  ia.ativa = true
})
afterEach(() => {
  cleanup()
  window.location.hash = ''
  window.history.replaceState(null, '', '/')
  localStorage.clear()
})

describe('Configurações com a IA ligada não promete que nada sai do navegador', () => {
  it('computador: o fólio diz que a conversa vai para a Groq, sem "só neste navegador"', async () => {
    montar('#/configuracoes/assistente')
    expect(await screen.findByText(/dados salvos neste navegador; o assistente envia a conversa e o resumo que você liberou para a Groq/)).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/dados só neste navegador/)
    expect(screen.getByText(/vão para a Groq/)).toBeTruthy()
  })

  it('celular: a raiz também avisa', async () => {
    montar('#/configuracoes', 375)
    expect(await screen.findByText(/Seus dados ficam salvos neste navegador; o assistente envia a conversa/)).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/ficam só neste navegador/)
  })

  it('Dados e backup, com os dados guardados: não diz "Nada vai para um servidor"', async () => {
    window.history.replaceState(null, '', '/')
    prepararPersistencia()
    montar('#/configuracoes/dados')
    expect(await screen.findByText(/Nenhum servidor guarda seus dados \(só o assistente envia a conversa/)).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/Nada vai para um servidor/)
  })

  it('com a IA desligada, os textos de antes', async () => {
    ia.ativa = false
    montar('#/configuracoes/assistente')
    expect(await screen.findByText(/Modo simples/)).toBeTruthy()
    expect(screen.getByText('conta de Bia · dados só neste navegador')).toBeTruthy()
  })
})
