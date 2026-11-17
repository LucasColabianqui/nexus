// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { definirRelogio } from '../dados/formato'
import { estadoInicial, ProvedorLoja, useLoja, type Estado } from '../dados/loja'
import { AreaAssistente } from './AreaAssistente'
import { TelaAssistente } from './TelaAssistente'
import { ESPERA_RESPOSTA_MS } from './usarAssistente'
import { AGORA_VITRINE, estadoComConversa } from './Vitrine'

let atual: Estado
function Espia() {
  atual = useLoja().estado
  return null
}

function Abrir() {
  const { despachar } = useLoja()
  return (
    <button type="button" onClick={() => despachar({ tipo: 'ui/abrirAssistente' })}>
      Abrir o assistente
    </button>
  )
}

/** Moldura mínima: o conteúdo com o botão que abre, a área do assistente (sobreposta, abaixo de 1440) e a espia. */
function montar(inicial: Estado = estadoInicial('cheio')) {
  return render(
    <ProvedorLoja inicial={inicial}>
      <main id="conteudo" tabIndex={-1}>
        <Abrir />
      </main>
      <AreaAssistente ponto="notebook" />
      <Espia />
    </ProvedorLoja>,
  )
}

const campo = () => screen.getByRole('textbox', { name: 'Mensagem para o assistente' })
function escrever(texto: string) {
  fireEvent.change(campo(), { target: { value: texto } })
  fireEvent.keyDown(campo(), { key: 'Enter' })
}
/** Deixa o tempo correr em passos (cada resposta agenda a próxima depois de renderizar). */
async function esperar(ms: number) {
  for (let t = 0; t < ms; t += 100) {
    await act(async () => {
      vi.advanceTimersByTime(100)
    })
  }
}

beforeAll(() => {
  // jsdom não tem <dialog> modal.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false
  }
})
beforeEach(() => {
  definirRelogio(AGORA_VITRINE.getTime())
  // jsdom não tem matchMedia: a gaveta fica sobreposta (abaixo de 1440).
  window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllEnvs()
  window.history.replaceState(null, '', '/')
})

describe('Demonstração por URL', () => {
  it('fora do desenvolvimento, ?pedido=…&passo=aplicar não faz nada', async () => {
    vi.stubEnv('DEV', false)
    window.history.replaceState(null, '', '/?pedido=Monte%20meu%20dia.&passo=aplicar')
    montar()
    await act(async () => {})
    expect(atual.ui.assistenteAberto).toBe(false)
    expect(atual.assistente.conversa).toHaveLength(0)
  })

  it('em desenvolvimento: responde uma vez só no StrictMode, aplica, anota o "Pronto" e limpa a URL (o hash fica)', async () => {
    window.history.replaceState(null, '', '/?estado=cheio&pedido=Monte%20meu%20dia.&passo=aplicar#/hoje')
    render(
      <StrictMode>
        <ProvedorLoja inicial={estadoInicial('cheio')}>
          <main id="conteudo" tabIndex={-1} />
          <AreaAssistente ponto="desktop" />
          <Espia />
        </ProvedorLoja>
      </StrictMode>,
    )
    expect(atual.ui.assistenteAberto).toBe(true)
    expect(window.location.search).toBe('?estado=cheio')
    expect(window.location.hash).toBe('#/hoje')
    await waitFor(() => expect(atual.assistente.propostas.at(-1)?.estado).toBe('aplicada'), { timeout: 3000 })
    await act(async () => {})
    const conversa = atual.assistente.conversa
    expect(conversa.filter((m) => m.autor === 'voce')).toHaveLength(1)
    expect(conversa.filter((m) => m.tipo === 'proposta')).toHaveLength(1)
    expect(conversa.at(-1)?.texto).toMatch(/^Pronto: apliquei as 4 mudanças às 14:32\./)
    expect(screen.getByRole('dialog', { name: 'Assistente' })).toBeTruthy()
  })
})

describe('Respondedor', () => {
  it('duas mensagens seguidas: responde as duas, na ordem', async () => {
    vi.useFakeTimers()
    montar()
    fireEvent.click(screen.getByRole('button', { name: 'Abrir o assistente' }))
    escrever('gastei 45 no mercado')
    await esperar(300)
    escrever('oi')
    await esperar(3 * ESPERA_RESPOSTA_MS)
    const linhas = atual.assistente.conversa.map((m) => `${m.autor}:${m.tipo}`)
    expect(linhas).toEqual(['voce:texto', 'voce:texto', 'assistente:texto', 'assistente:proposta', 'assistente:texto'])
    expect(atual.assistente.conversa.at(-1)?.texto).toMatch(/^Oi, Bia!/)
    expect(atual.assistente.pensando).toBe(false)
  })

  it('confirmar uma proposta enquanto pensa não deixa o pedido novo sem resposta', async () => {
    vi.useFakeTimers()
    const e0 = estadoComConversa(['gastei 45 no mercado'], 'l')
    montar({ ...e0, ui: { ...e0.ui, assistenteAberto: true } })
    escrever('Monte meu dia.')
    await esperar(200)
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    await esperar(2 * ESPERA_RESPOSTA_MS)
    const conversa = atual.assistente.conversa
    expect(conversa.map((m) => m.texto ?? '').some((t) => t.startsWith('Pronto: registrei o lançamento'))).toBe(true)
    expect(conversa.at(-1)?.tipo).toBe('proposta')
    expect(atual.assistente.pensando).toBe(false)
    expect(screen.queryByText('Lendo sua agenda e suas tarefas…', { selector: 'span' })).toBeNull()
  })
})

describe('Gaveta sobreposta', () => {
  it('abre com o foco no campo, Esc fecha e o foco volta para quem abriu', () => {
    montar()
    const abrir = screen.getByRole('button', { name: 'Abrir o assistente' })
    abrir.focus()
    fireEvent.click(abrir)
    const gaveta = screen.getByRole('dialog', { name: 'Assistente' })
    expect(gaveta.getAttribute('aria-modal')).toBe('true')
    expect(document.activeElement).toBe(campo())
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    expect(atual.ui.assistenteAberto).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(abrir)
  })

  it('depois de clicar numa sugestão o foco vai para o campo, e Esc fecha mesmo com o foco fora', () => {
    montar()
    fireEvent.click(screen.getByRole('button', { name: 'Abrir o assistente' }))
    const sugestao = screen.getByRole('button', { name: 'Monte meu dia' })
    sugestao.focus()
    fireEvent.click(sugestao)
    expect(document.activeElement).toBe(campo())
    ;(document.activeElement as HTMLElement).blur()
    expect(document.activeElement).toBe(document.body)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(atual.ui.assistenteAberto).toBe(false)
  })

  it('no celular não mostra a gaveta (a conversa é a tela #/assistente)', () => {
    render(
      <ProvedorLoja inicial={{ ...estadoInicial('cheio'), ui: { ...estadoInicial('cheio').ui, assistenteAberto: true } }}>
        <AreaAssistente ponto="celular" />
      </ProvedorLoja>,
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('region', { name: 'Assistente' })).toBeNull()
  })
})

describe('Tela do assistente (celular)', () => {
  it('"Apagar a conversa" pede confirmação antes de apagar', () => {
    const e0 = estadoComConversa(['Monte meu dia.'], 'apagar')
    render(
      <ProvedorLoja inicial={e0}>
        <TelaAssistente ponto="celular" />
        <Espia />
      </ProvedorLoja>,
    )
    expect(document.querySelector('.tela-assistente')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Mais opções' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Apagar a conversa' })[0])
    expect(atual.assistente.conversa.length).toBeGreaterThan(0)
    expect(screen.getByText(/a proposta aberta é descartada/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Manter' }))
    expect(atual.assistente.conversa.length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'Mais opções' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Apagar a conversa' })[0])
    const confirmar = screen.getAllByRole('button', { name: 'Apagar a conversa' }).at(-1)!
    fireEvent.click(confirmar)
    expect(atual.assistente.conversa).toHaveLength(0)
    expect(atual.assistente.propostas).toHaveLength(0)
    expect(atual.ui.toasts.at(-1)?.mensagem).toBe('Conversa apagada.')
  })
})
