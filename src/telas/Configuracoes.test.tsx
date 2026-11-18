// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Dispatch } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NavLateral } from '../componentes/Navegacao'
import { Toasts } from '../componentes/Toasts'
import type { Acao } from '../dados/acoes'
import { definirRelogio, instante } from '../dados/formato'
import { ProvedorLoja, useLoja, type Estado } from '../dados/loja'
import { Configuracoes } from './Configuracoes'

let loja: { estado: Estado; despachar: Dispatch<Acao> }
function Espiao() {
  loja = useLoja()
  return null
}

/** O jsdom não tem matchMedia: simula a largura da janela para o usePonto. */
function largura(px: number) {
  window.matchMedia = vi.fn((q: string) => ({
    matches: px >= Number(/min-width:\s*(\d+)px/.exec(q)?.[1] ?? Infinity),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
}

function montar(rota: string, opcoes: { px?: number; demo?: 'cheio' | 'carregando'; menu?: boolean } = {}) {
  largura(opcoes.px ?? 1440)
  window.location.hash = rota
  const user = userEvent.setup()
  render(
    <ProvedorLoja demo={opcoes.demo ?? 'cheio'}>
      <Espiao />
      {opcoes.menu && <NavLateral ativo="configuracoes" recolhido={false} aoNavegar={() => {}} aoAlternarModo={() => {}} />}
      <Configuracoes tema="light" densidade="comfortable" aoMudarTema={() => {}} aoMudarDensidade={() => {}} />
      <Toasts />
    </ProvedorLoja>,
  )
  return user
}

// O jsdom não tem showModal/close no <dialog>: o mock imita o navegador, que devolve o foco a quem abriu ao fechar.
const quemAbriu = new WeakMap<HTMLDialogElement, Element | null>()
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    quemAbriu.set(this, document.activeElement)
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open')
    ;(quemAbriu.get(this) as HTMLElement | null | undefined)?.focus()
    this.dispatchEvent(new Event('close'))
  }
})
beforeEach(() => definirRelogio(instante('2026-11-17', '14:32')))
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  window.location.hash = ''
})

describe('abas', () => {
  it('as abas da v1, sem Integrações nem Avisos no celular; sem aba na rota, Módulos', () => {
    montar('#/configuracoes')
    expect(screen.getByRole('heading', { level: 1, name: 'Configurações' })).toBeTruthy()
    expect(screen.getByText('conta de Bia · dados só neste navegador')).toBeTruthy()
    const abas = screen.getAllByRole('tab').map((a) => a.textContent)
    expect(abas).toEqual(['Módulos', 'Assistente', 'Tema', 'Dados e backup'])
    expect(screen.getByRole('tab', { name: 'Módulos' }).getAttribute('aria-selected')).toBe('true')
  })

  it('a aba Assistente continua como era', () => {
    montar('#/configuracoes/assistente')
    expect(screen.getByRole('tab', { name: 'Assistente' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('switch', { name: 'Valores de Finanças' })).toBeTruthy()
  })
})

describe('Módulos', () => {
  it('agrupa em Profissional e Pessoal, com o fólio de cada grupo e a explicação', () => {
    montar('#/configuracoes/modulos')
    expect(screen.getByText('O menu mostra só os módulos ligados. Desligar não apaga nada.')).toBeTruthy()
    const profissional = screen.getByRole('group', { name: 'Profissional' })
    expect(within(profissional).getByText('2 de 2')).toBeTruthy()
    expect(within(profissional).getAllByRole('switch').map((s) => s.closest('label')!.textContent)).toEqual(['Tarefas', 'Agenda'])
    const pessoal = screen.getByRole('group', { name: 'Pessoal' })
    expect(within(pessoal).getAllByRole('switch')).toHaveLength(3)
    // Hoje e Assistente não desligam.
    expect(screen.queryByRole('switch', { name: 'Hoje' })).toBeNull()
    expect(screen.queryByRole('switch', { name: 'Assistente' })).toBeNull()
  })

  it('o toggle muda config.modulos, o menu lateral reflete e o Desfazer do toast devolve', async () => {
    const user = montar('#/configuracoes/modulos', { menu: true })
    const menu = screen.getByRole('navigation', { name: 'Navegação principal' })
    expect(within(menu).getByRole('button', { name: /Jogador/ })).toBeTruthy()

    await user.click(screen.getByRole('switch', { name: 'Jogador' }))
    expect(loja.estado.config.modulos).toEqual({ jogador: false })
    expect((screen.getByRole('switch', { name: 'Jogador' }) as HTMLInputElement).checked).toBe(false)
    expect(within(menu).queryByRole('button', { name: /Jogador/ })).toBeNull()
    expect(within(screen.getByRole('group', { name: 'Pessoal' })).getByText('2 de 3')).toBeTruthy()
    expect(screen.getByText('Jogador desligado: saiu do menu, nada foi apagado.')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(loja.estado.config.modulos).toEqual({ jogador: true })
    expect(within(menu).getByRole('button', { name: /Jogador/ })).toBeTruthy()
  })

  it('alternar o mesmo módulo de novo põe um toast novo, que fica os 10 s inteiros (sem empilhar)', () => {
    vi.useFakeTimers()
    try {
      montar('#/configuracoes/modulos')
      const jogador = () => screen.getByRole('switch', { name: 'Jogador' })
      act(() => jogador().click())
      expect(screen.getByText('Jogador desligado: saiu do menu, nada foi apagado.')).toBeTruthy()
      act(() => vi.advanceTimersByTime(9_000))
      act(() => jogador().click())
      // Troca o anterior em vez de empilhar.
      expect(screen.queryByText('Jogador desligado: saiu do menu, nada foi apagado.')).toBeNull()
      expect(loja.estado.ui.toasts).toHaveLength(1)
      act(() => vi.advanceTimersByTime(9_000))
      expect(screen.getByRole('button', { name: 'Desfazer' })).toBeTruthy()
      act(() => vi.advanceTimersByTime(1_100))
      expect(screen.queryByRole('button', { name: 'Desfazer' })).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('no computador, a aba mostra o fólio "N de 5 ligados"', async () => {
    const user = montar('#/configuracoes/modulos')
    expect(screen.getByText('5 de 5 ligados')).toBeTruthy()
    await user.click(screen.getByRole('switch', { name: 'Agenda' }))
    expect(screen.getByText('4 de 5 ligados')).toBeTruthy()
  })

  it('um grupo sem nenhum ligado some do menu; com tudo desligado, o aviso diz o que sobra', async () => {
    const user = montar('#/configuracoes/modulos', { menu: true })
    const menu = screen.getByRole('navigation', { name: 'Navegação principal' })
    await user.click(screen.getByRole('switch', { name: 'Tarefas' }))
    await user.click(screen.getByRole('switch', { name: 'Agenda' }))
    expect(within(menu).queryByRole('button', { name: /Profissional/ })).toBeNull()
    expect(within(menu).getByRole('button', { name: /Pessoal/ })).toBeTruthy()
    for (const nome of ['Estudos', 'Finanças', 'Jogador']) await user.click(screen.getByRole('switch', { name: nome }))
    expect(within(menu).queryByRole('button', { name: /Pessoal/ })).toBeNull()
    expect(screen.getByText('Nenhum módulo ligado')).toBeTruthy()
    // Hoje e Assistente continuam no menu.
    expect(within(menu).getByRole('button', { name: 'Hoje' })).toBeTruthy()
  })
})

describe('Dados e backup', () => {
  function espiarDownload() {
    const blobs: Blob[] = []
    URL.createObjectURL = vi.fn((b: Blob) => {
      blobs.push(b)
      return 'blob:nexus'
    }) as typeof URL.createObjectURL
    URL.revokeObjectURL = vi.fn()
    const nomes: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      nomes.push(this.download)
    })
    return { blobs, nomes }
  }

  it('o texto é honesto: os dados ficam só neste navegador; nada de importar', () => {
    montar('#/configuracoes/dados')
    expect(screen.getByText(/seus dados ficam só neste navegador/)).toBeTruthy()
    expect(screen.getByText(/sincronização entre aparelhos chega junto com a conta/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Importar/ })).toBeNull()
  })

  it('Exportar tudo baixa nexus-AAAA-MM-DD.json com um JSON válido, sem a ui', async () => {
    const { blobs, nomes } = espiarDownload()
    const user = montar('#/configuracoes/dados')
    await user.click(screen.getByRole('button', { name: 'Exportar tudo' }))
    expect(nomes).toEqual(['nexus-2026-11-17.json'])
    expect(blobs[0].type).toBe('application/json')
    const json = JSON.parse(await blobs[0].text())
    expect(json.dados.ui).toBeUndefined()
    expect(json.dados.tarefas.itens.length).toBe(loja.estado.tarefas.itens.length)
    expect(screen.getByText('Backup baixado: nexus-2026-11-17.json.')).toBeTruthy()
    expect(screen.getByText(/Baixado às/).textContent).toMatch(/14:32 · nexus-2026-11-17\.json · \d+ KB/)
  })

  it('se o navegador não deixar baixar, o Aviso de erro tem Tentar de novo', async () => {
    URL.createObjectURL = vi.fn(() => {
      throw new Error('bloqueado')
    }) as typeof URL.createObjectURL
    const user = montar('#/configuracoes/dados')
    await user.click(screen.getByRole('button', { name: 'Exportar tudo' }))
    const alerta = screen.getByRole('alert')
    expect(within(alerta).getByText('O backup não foi baixado')).toBeTruthy()
    const { nomes } = espiarDownload()
    await user.click(within(alerta).getByRole('button', { name: 'Tentar de novo' }))
    expect(nomes).toEqual(['nexus-2026-11-17.json'])
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('carregando: Exportar fica desabilitado, com o motivo escrito', () => {
    montar('#/configuracoes/dados', { demo: 'carregando' })
    const botao = screen.getByRole('button', { name: 'Exportar tudo' }) as HTMLButtonElement
    expect(botao.disabled).toBe(true)
    const motivo = document.getElementById(botao.getAttribute('aria-describedby')!)!
    expect(motivo.textContent!.trim()).toBe('Espere os módulos terminarem de carregar para exportar tudo.')
  })

  it('Sair pede confirmação: Cancelar não sai; Sair da conta vai para Entrar', async () => {
    const user = montar('#/configuracoes/dados')
    await user.click(screen.getByRole('button', { name: 'Sair' }))
    let dialogo = screen.getByRole('dialog', { name: 'Sair da conta?' })
    expect(within(dialogo).getByText(/fecha o que estiver aberto/)).toBeTruthy()
    await user.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(loja.estado.acesso.sessao).toBe('dentro')

    loja.despachar({ tipo: 'ui/abrirAssistente' })
    await user.click(screen.getByRole('button', { name: 'Sair' }))
    dialogo = screen.getByRole('dialog', { name: 'Sair da conta?' })
    await user.click(within(dialogo).getByRole('button', { name: 'Sair da conta' }))
    expect(loja.estado.acesso.sessao).toBe('fora')
    expect(loja.estado.ui.assistenteAberto).toBe(false)
    expect(window.location.hash).toBe('#/entrar')
  })

  it('fechar a confirmação de Sair (Cancelar, x ou Esc) devolve o foco ao botão Sair', async () => {
    const user = montar('#/configuracoes/dados')
    const botaoSair = screen.getByRole('button', { name: 'Sair' })
    for (const fechar of ['Cancelar', 'Fechar', 'Esc']) {
      await user.click(botaoSair)
      const dialogo = screen.getByRole('dialog', { name: 'Sair da conta?' })
      if (fechar === 'Esc') act(() => void dialogo.dispatchEvent(new Event('cancel', { cancelable: true })))
      else await user.click(within(dialogo).getByRole('button', { name: fechar }))
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(document.activeElement).toBe(botaoSair)
    }
    expect(loja.estado.acesso.sessao).toBe('dentro')
  })
})

describe('celular', () => {
  it('a raiz é uma lista das seções, com Voltar para o Mais', async () => {
    const user = montar('#/configuracoes', { px: 390 })
    expect(screen.queryByRole('tablist')).toBeNull()
    const secoes = within(screen.getByRole('navigation', { name: 'Seções de Configurações' })).getAllByRole('button')
    expect(secoes.map((b) => b.querySelector('.t-corpo-forte')!.textContent)).toEqual(['Módulos', 'Assistente', 'Tema', 'Dados e backup'])
    expect(secoes[0].textContent).toContain('5 de 5 ligados')
    await user.click(screen.getByRole('button', { name: 'Voltar para Mais' }))
    expect(window.location.hash).toBe('#/mais')
  })

  it('cada seção abre numa tela própria, como "Módulos" no Figma', async () => {
    const user = montar('#/configuracoes/modulos', { px: 390 })
    expect(screen.getByRole('heading', { level: 1, name: 'Módulos' })).toBeTruthy()
    expect(screen.getByText('5 de 5 ligados')).toBeTruthy()
    await user.click(screen.getByRole('switch', { name: 'Estudos' }))
    expect(screen.getByText('4 de 5 ligados')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Voltar para Configurações' }))
    expect(window.location.hash).toBe('#/configuracoes')
  })

  it('a confirmação de Sair vira folha', async () => {
    const user = montar('#/configuracoes/dados', { px: 390 })
    await user.click(screen.getByRole('button', { name: 'Sair' }))
    expect(screen.getByRole('dialog', { name: 'Sair da conta?' }).className).toContain('sobreposicao--folha')
  })

  it('o fólio "N de 5 ligados" fica só no cabeçalho, sem repetir no topo da aba', () => {
    montar('#/configuracoes/modulos', { px: 390 })
    expect(screen.getAllByText('5 de 5 ligados')).toHaveLength(1)
  })
})
