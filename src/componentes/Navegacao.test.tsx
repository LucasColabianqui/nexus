// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { estadoInicial, ProvedorLoja, type Estado } from '../dados/loja'
import { BarraInferior } from './Navegacao'

afterEach(cleanup)

const comModulos = (modulos: Record<string, boolean>): Estado => {
  const e = estadoInicial('cheio')
  return { ...e, config: { ...e.config, modulos } }
}
const barra = (inicial: Estado, ativo = 'hoje') => {
  render(
    <ProvedorLoja inicial={inicial}>
      <BarraInferior ativo={ativo} aoNavegar={() => {}} />
    </ProvedorLoja>,
  )
  return within(screen.getByRole('navigation', { name: 'Navegação principal' }))
}

describe('barra inferior do celular', () => {
  it('o destino fixável é a Agenda', () => {
    expect(barra(estadoInicial('cheio')).getByRole('button', { name: 'Agenda' })).toBeTruthy()
  })

  it('com a Agenda desligada, o lugar dela vai para o primeiro módulo ligado', () => {
    const b = barra(comModulos({ agenda: false }))
    expect(b.queryByRole('button', { name: 'Agenda' })).toBeNull()
    expect(b.getByRole('button', { name: 'Tarefas' })).toBeTruthy()
  })

  it('sem nenhum módulo ligado, o lugar vai para os Alertas', () => {
    const b = barra(comModulos({ tarefas: false, agenda: false, estudos: false, financas: false, jogador: false }))
    expect(b.getByRole('button', { name: 'Alertas' })).toBeTruthy()
  })

  it('o Mais abre o leque: os outros módulos ligados e, por último, "Mais"; escolher navega e fecha', async () => {
    const u = userEvent.setup()
    const aoNavegar = vi.fn()
    render(
      <ProvedorLoja inicial={estadoInicial('cheio')}>
        <BarraInferior ativo="hoje" aoNavegar={aoNavegar} />
      </ProvedorLoja>,
    )
    const mais = screen.getByRole('button', { name: 'Mais' })
    await u.click(mais)
    expect(mais.getAttribute('aria-expanded')).toBe('true')
    expect(aoNavegar).not.toHaveBeenCalled()
    const menu = screen.getByRole('menu', { name: 'Outros destinos' })
    const itens = within(menu).getAllByRole('menuitem').map((b) => b.getAttribute('aria-label'))
    // A Agenda já está na barra; o resto dos módulos ligados vem no leque, e o Mais por último.
    expect(itens[0]).toMatch(/^Tarefas, \d+ abertas$/)
    expect(itens.slice(1)).toEqual(['Estudos', 'Finanças', 'Jogador', 'Mais'])
    expect(document.activeElement).toBe(within(menu).getAllByRole('menuitem')[0])
    await u.click(within(menu).getByRole('menuitem', { name: 'Finanças' }))
    expect(aoNavegar).toHaveBeenCalledWith('financas')
    await act(async () => {
      await new Promise((r) => setTimeout(r, 260))
    })
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('"Mais" no leque leva à tela Mais; Esc fecha e devolve o foco ao botão', async () => {
    const u = userEvent.setup()
    const aoNavegar = vi.fn()
    render(
      <ProvedorLoja inicial={estadoInicial('cheio')}>
        <BarraInferior ativo="hoje" aoNavegar={aoNavegar} />
      </ProvedorLoja>,
    )
    const mais = screen.getByRole('button', { name: 'Mais' })
    await u.click(mais)
    await u.keyboard('{Escape}')
    expect(document.activeElement).toBe(mais)
    await act(async () => {
      await new Promise((r) => setTimeout(r, 260))
    })
    expect(screen.queryByRole('menu')).toBeNull()
    await u.click(mais)
    await u.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: 'Mais' }))
    expect(aoNavegar).toHaveBeenCalledWith('mais')
  })

  it('um módulo sem lugar na barra marca o Mais', () => {
    const b = barra(estadoInicial('cheio'), 'financas')
    expect(b.getByRole('button', { name: 'Mais' }).getAttribute('aria-current')).toBe('page')
  })
})

describe('menu lateral com a gaveta do assistente aberta', () => {
  it('a página atual continua marcada; o Assistente fica "aberto", sem virar a página atual', async () => {
    const { NavLateral } = await import('./Navegacao')
    render(
      <ProvedorLoja inicial={estadoInicial('cheio')}>
        <NavLateral ativo="estudos" recolhido={false} assistenteAberto aoNavegar={() => {}} aoAlternarModo={() => {}} />
      </ProvedorLoja>,
    )
    const nav = within(screen.getByRole('navigation', { name: 'Navegação principal' }))
    expect(nav.getByRole('button', { name: /Estudos/ }).getAttribute('aria-current')).toBe('page')
    const assistente = nav.getByRole('button', { name: 'Assistente' })
    expect(assistente.getAttribute('aria-current')).toBeNull()
    expect(assistente.getAttribute('aria-expanded')).toBe('true')
    expect(assistente.className).toContain('item-nav--aberto')
    expect(assistente.className).not.toContain('item-nav--ativo')
  })

  it('com a gaveta fechada, o Assistente diz que está fechado', async () => {
    const { NavLateral } = await import('./Navegacao')
    render(
      <ProvedorLoja inicial={estadoInicial('cheio')}>
        <NavLateral ativo="hoje" recolhido={false} aoNavegar={() => {}} aoAlternarModo={() => {}} />
      </ProvedorLoja>,
    )
    const assistente = within(screen.getByRole('navigation', { name: 'Navegação principal' })).getByRole('button', { name: 'Assistente' })
    expect(assistente.getAttribute('aria-expanded')).toBe('false')
  })
})
