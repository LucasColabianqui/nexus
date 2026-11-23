// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => window.history.replaceState(null, '', '/'))

it('importar o app não lê nem tira os parâmetros de demonstração da URL (o main.tsx precisa deles para decidir)', async () => {
  window.history.replaceState(null, '', '/?acesso=onboarding&estado=vazio#/hoje')
  vi.resetModules()
  await import('./App')
  await import('./vitrine')
  expect(window.location.search).toBe('?acesso=onboarding&estado=vazio')
  const { ehDemonstracao } = await import('./dados/persistencia')
  expect(ehDemonstracao()).toBe(true)
})
