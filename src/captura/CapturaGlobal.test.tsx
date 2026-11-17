// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Toasts } from '../componentes/Toasts'
import { definirRelogio } from '../dados/formato'
import { ProvedorLoja, useLoja, type Estado } from '../dados/loja'
import { CapturaGlobal } from './CapturaGlobal'

let atual: Estado
function Espiao() {
  atual = useLoja().estado
  return null
}
function AbrirCaptura() {
  const { despachar } = useLoja()
  return (
    <>
      <button type="button" onClick={() => despachar({ tipo: 'ui/abrirCaptura', modo: 'digitar' })}>
        Abrir captura
      </button>
      {/* O toque longo no + despacha o modo voz. */}
      <button type="button" onClick={() => despachar({ tipo: 'ui/abrirCaptura', modo: 'voz' })}>
        Abrir pela voz
      </button>
    </>
  )
}

function montar({ estrito = false } = {}) {
  const arvore = (
    <ProvedorLoja demo="cheio">
      <AbrirCaptura />
      <CapturaGlobal ponto="desktop" />
      <Toasts />
      <Espiao />
    </ProvedorLoja>
  )
  render(estrito ? <StrictMode>{arvore}</StrictMode> : arvore)
  return userEvent.setup()
}

/** Reconhecimento de fala de mentira (Web Speech), com transcrição no aparelho disponível. */
class FalaFalsa {
  static todas: FalaFalsa[] = []
  static available = async () => 'available' as const
  lang = ''
  continuous = false
  interimResults = false
  processLocally = false
  onresult: ((ev: { resultIndex: number; results: { isFinal: boolean; 0: { transcript: string } }[] }) => void) | null = null
  onerror: ((ev: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  ativa = false
  constructor() {
    FalaFalsa.todas.push(this)
  }
  start() {
    this.ativa = true
  }
  stop() {
    this.ativa = false
    this.onend?.()
  }
  abort() {
    this.ativa = false
  }
  falar(transcript: string) {
    act(() => this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript } }] }))
  }
}
const ativas = () => FalaFalsa.todas.filter((f) => f.ativa)

const campoCaptura = () => screen.getByRole('textbox', { name: 'O que você quer capturar?' }) as HTMLTextAreaElement

beforeAll(() => {
  // O jsdom não tem showModal/close no <dialog>.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})
// Terça, 17/11/2026, 14:32 em Recife.
beforeEach(() => {
  definirRelogio(Date.UTC(2026, 10, 17, 17, 32))
  FalaFalsa.todas = []
  ;(window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition = FalaFalsa
})
afterEach(cleanup)

describe('captura pelo +', () => {
  it('gasto: digitar → cartão de confirmação → Confirmar → lançamento e toast com Desfazer → Desfazer remove', async () => {
    const user = montar()
    const antes = atual.financas.lancamentos.length
    const abrir = screen.getByRole('button', { name: 'Abrir captura' })
    await user.click(abrir)

    expect(screen.getByRole('heading', { name: 'Capturar' })).toBeTruthy()
    expect(document.activeElement).toBe(campoCaptura())
    await user.type(campoCaptura(), 'gastei 45 no mercado')
    expect(screen.getByRole('button', { name: 'Gasto' }).getAttribute('aria-pressed')).toBe('true')
    await user.keyboard('{Enter}')

    expect(screen.getByRole('heading', { name: 'Confirmar gasto' })).toBeTruthy()
    const cartao = screen.getByRole('group', { name: 'Gasto proposto' })
    expect(cartao.textContent).toContain('Você escreveu: “gastei 45 no mercado”')
    for (const t of ['Mercado', 'Alimentação · envelope Mercado', '− R$ 45,00', 'Hoje, 14:32', 'terça, 17/11', 'Nada é salvo antes de você confirmar.']) {
      expect(within(cartao).getByText(t)).toBeTruthy()
    }
    // Nada é salvo antes do Confirmar.
    expect(atual.financas.lancamentos.length).toBe(antes)

    await user.click(within(cartao).getByRole('button', { name: 'Confirmar' }))
    expect(atual.ui.captura.aberta).toBe(false)
    expect(atual.financas.lancamentos.length).toBe(antes + 1)
    const novo = atual.financas.lancamentos[0]
    expect(novo).toMatchObject({ descricao: 'Mercado', valorCentavos: -4500, categoria: 'Alimentação', envelopeId: 'env-mercado', data: '2026-11-17', hora: '14:32', origem: 'manual' })
    expect(screen.getByText('Gasto registrado: − R$ 45,00 em Mercado.')).toBeTruthy()
    // O foco volta a quem abriu.
    expect(document.activeElement).toBe(abrir)

    await user.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(atual.financas.lancamentos.length).toBe(antes)
    expect(atual.financas.lancamentos.some((l) => l.id === novo.id)).toBe(false)
    expect(screen.queryByText('Gasto registrado: − R$ 45,00 em Mercado.')).toBeNull()
  })

  it('valor ambíguo: o campo valor vem vazio e em foco; Confirmar espera, com o motivo escrito', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Abrir captura' }))
    await user.type(campoCaptura(), 'gastei quarenta e poucos no mercado{Enter}')

    const valor = screen.getByLabelText('Valor') as HTMLInputElement
    expect(valor.value).toBe('')
    expect(document.activeElement).toBe(valor)
    const confirmar = screen.getByRole('button', { name: 'Confirmar' }) as HTMLButtonElement
    expect(confirmar.disabled).toBe(true)
    expect(screen.getByText('Falta o valor para confirmar.')).toBeTruthy()

    await user.type(valor, '47,50')
    expect(confirmar.disabled).toBe(false)
    await user.click(confirmar)
    expect(atual.financas.lancamentos[0]).toMatchObject({ descricao: 'Mercado', valorCentavos: -4750 })
  })

  it('Editar troca o resumo pelos campos, e o que mudou é o que vai ser criado', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Abrir captura' }))
    await user.type(campoCaptura(), 'comprar pão amanhã{Enter}')
    expect(screen.getByRole('heading', { name: 'Confirmar tarefa' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    const titulo = screen.getByLabelText('Título') as HTMLInputElement
    expect(document.activeElement).toBe(titulo)
    await user.clear(titulo)
    await user.type(titulo, 'Comprar pão integral')
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(atual.tarefas.itens.at(-1)).toMatchObject({ titulo: 'Comprar pão integral', prazo: '2026-11-18', criadaPor: 'captura' })
    expect(screen.getByText('Tarefa criada: “Comprar pão integral”, para amanhã.')).toBeTruthy()
  })

  it('fechar com texto pergunta antes de descartar; sem texto, fecha direto', async () => {
    const user = montar()
    const tarefas = atual.tarefas.itens.length
    await user.click(screen.getByRole('button', { name: 'Abrir captura' }))
    await user.type(campoCaptura(), 'comprar pão')
    await user.keyboard('{Escape}')

    expect(screen.getByRole('heading', { name: 'Descartar o que você escreveu?' })).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Continuar' }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(campoCaptura().value).toBe('comprar pão')

    await user.click(screen.getByRole('button', { name: 'Fechar' }))
    await user.click(screen.getByRole('button', { name: 'Descartar' }))
    expect(atual.ui.captura.aberta).toBe(false)
    expect(atual.tarefas.itens.length).toBe(tarefas)

    await user.click(screen.getByRole('button', { name: 'Abrir captura' }))
    await user.keyboard('{Escape}')
    expect(atual.ui.captura.aberta).toBe(false)
  })

  it('trocar o tipo na edição não perde o que foi editado; o Rádio troca gasto e receita', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Abrir captura' }))
    await user.type(campoCaptura(), 'gastei 45 no mercado{Enter}')
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    const descricao = screen.getByLabelText('Descrição')
    await user.clear(descricao)
    await user.type(descricao, 'Feira do bairro')

    await user.click(screen.getByRole('button', { name: 'Tarefa' }))
    expect(screen.getByRole('heading', { name: 'Confirmar tarefa' })).toBeTruthy()
    expect((screen.getByLabelText('Título') as HTMLInputElement).value).toBe('Feira do bairro')

    await user.click(screen.getByRole('button', { name: 'Gasto' }))
    expect((screen.getByLabelText('Descrição') as HTMLInputElement).value).toBe('Feira do bairro')
    expect((screen.getByLabelText('Valor') as HTMLInputElement).value).toBe('45,00')

    await user.click(screen.getByRole('radio', { name: 'Receita' }))
    expect(screen.getByRole('heading', { name: 'Confirmar receita' })).toBeTruthy()
    expect((screen.getByLabelText('Valor') as HTMLInputElement).value).toBe('45,00')
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(atual.financas.lancamentos[0]).toMatchObject({ descricao: 'Feira do bairro', valorCentavos: 4500, categoria: 'Renda' })
    expect(screen.getByText('Receita registrada: + R$ 45,00 de Feira do bairro.')).toBeTruthy()
  })

  it('receita detectada acende o chip Gasto e vira "Confirmar receita"', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Abrir captura' }))
    expect(screen.queryByRole('button', { name: 'Receita' })).toBeNull()
    await user.type(campoCaptura(), 'recebi 1600 da bolsa')
    expect(screen.getByRole('button', { name: 'Gasto' }).getAttribute('aria-pressed')).toBe('true')
    await user.keyboard('{Enter}')
    expect(screen.getByRole('heading', { name: 'Confirmar receita' })).toBeTruthy()
    expect(screen.getByText('+ R$ 1.600,00')).toBeTruthy()
  })

  it('Ctrl K com a captura aberta não abre a paleta nem perde o texto', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Abrir captura' }))
    await user.type(campoCaptura(), 'comprar pão')
    await user.keyboard('{Control>}k{/Control}')
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(atual.ui.captura).toEqual({ aberta: true, modo: 'digitar' })
    expect(campoCaptura().value).toBe('comprar pão')
  })
})

describe('captura pela voz (toque longo no +)', () => {
  it('no StrictMode abre uma só gravação, com o foco em "Concluir gravação"', async () => {
    const user = montar({ estrito: true })
    await user.click(screen.getByRole('button', { name: 'Abrir pela voz' }))
    const concluir = await screen.findByRole('button', { name: 'Concluir gravação' })
    expect(document.activeElement).toBe(concluir)
    expect(FalaFalsa.todas).toHaveLength(1)
    expect(ativas()).toHaveLength(1)
  })

  it('gravando, Esc e véu perguntam antes; "Continuar" volta à mesma gravação sem regravar', async () => {
    const user = montar({ estrito: true })
    // Quantos lançamentos os dados de exemplo têm: nada desta gravação pode mudar o número.
    const antes = atual.financas.lancamentos.length
    await user.click(screen.getByRole('button', { name: 'Abrir pela voz' }))
    await screen.findByRole('button', { name: 'Concluir gravação' })

    // Gravando, ainda sem fala: Esc pergunta.
    await user.keyboard('{Escape}')
    expect(screen.getByRole('heading', { name: 'Descartar o que você falou?' })).toBeTruthy()
    expect(screen.getByText('A gravação ainda não foi salva. Se descartar, ela se perde.')).toBeTruthy()
    expect(atual.ui.captura.aberta).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Concluir gravação' }))
    expect(FalaFalsa.todas).toHaveLength(1)
    expect(ativas()).toHaveLength(1)

    // Com fala: tocar no véu (o próprio <dialog>) pergunta, e a fala continua lá.
    ativas()[0].falar('gastei 45 no mercado')
    await user.click(document.querySelector('dialog')!)
    expect(screen.getByRole('heading', { name: 'Descartar o que você falou?' })).toBeTruthy()
    expect(screen.getByText('“gastei 45 no mercado” ainda não foi salvo. Se descartar, a fala se perde.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(FalaFalsa.todas).toHaveLength(1)
    expect(screen.getByText('gastei 45 no mercado')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Concluir gravação' }))
    expect(screen.getByRole('heading', { name: 'Confirmar gasto' })).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Gasto proposto' }).textContent).toContain('Você disse: “gastei 45 no mercado”')
    expect(atual.financas.lancamentos.length).toBe(antes)

    // Fechar o cartão que veio da fala fala de fala; Descartar fecha sem salvar.
    await user.keyboard('{Escape}')
    expect(screen.getByRole('heading', { name: 'Descartar o que você falou?' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Descartar' }))
    expect(atual.ui.captura.aberta).toBe(false)
    expect(atual.financas.lancamentos.length).toBe(antes)
  })

  it('descartar a gravação ou concluir sem fala devolve o foco ao campo de texto', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Abrir pela voz' }))
    await user.click(await screen.findByRole('button', { name: 'Descartar gravação' }))
    expect(document.activeElement).toBe(campoCaptura())
    expect(ativas()).toHaveLength(0)
    // Sem gravação nem texto, fecha direto.
    await user.keyboard('{Escape}')
    expect(atual.ui.captura.aberta).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Abrir pela voz' }))
    await user.click(await screen.findByRole('button', { name: 'Concluir gravação' }))
    expect(document.activeElement).toBe(campoCaptura())
    expect(screen.getByRole('heading', { name: 'Capturar' })).toBeTruthy()
  })
})

describe('paleta Ctrl K', () => {
  it('combobox com aria-activedescendant: setas movem, Enter pergunta ao assistente', async () => {
    const user = montar()
    await user.keyboard('{Control>}k{/Control}')
    const busca = screen.getByRole('combobox', { name: 'Buscar ou capturar' })
    expect(document.activeElement).toBe(busca)
    expect(screen.getByRole('option', { name: 'Criar tarefa' }).getAttribute('aria-selected')).toBe('true')

    await user.type(busca, 'física')
    const opcoes = screen.getAllByRole('option')
    expect(screen.getByRole('group', { name: 'Tarefas, 1' })).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Agenda, 2' })).toBeTruthy()
    expect(busca.getAttribute('aria-activedescendant')).toBe(opcoes[0].id)
    await user.keyboard('{ArrowDown}')
    expect(busca.getAttribute('aria-activedescendant')).toBe(opcoes[1].id)
    await user.keyboard('{ArrowUp}{ArrowUp}')
    const ultima = opcoes[opcoes.length - 1]
    expect(busca.getAttribute('aria-activedescendant')).toBe(ultima.id)
    expect(screen.getByRole('option', { name: 'Perguntar ao assistente sobre “física”' })).toBe(ultima)
    expect(ultima.getAttribute('aria-selected')).toBe('true')

    await user.keyboard('{Enter}')
    expect(atual.ui.captura.aberta).toBe(false)
    expect(atual.ui.assistenteAberto).toBe(true)
    expect(atual.assistente.conversa.at(-1)).toMatchObject({ autor: 'voce', texto: 'física' })
  })

  it('Esc fecha e devolve o foco a quem abriu', async () => {
    const user = montar()
    const botao = screen.getByRole('button', { name: 'Abrir captura' })
    botao.focus()
    await user.keyboard('{Control>}k{/Control}')
    expect(document.activeElement).toBe(screen.getByRole('combobox'))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(document.activeElement).toBe(botao)
  })

  it('sem resultados, cria com o próprio texto: vai para o cartão de confirmação, sem salvar', async () => {
    const user = montar()
    const antes = atual.financas.lancamentos.length
    await user.keyboard('{Control>}k{/Control}')
    await user.type(screen.getByRole('combobox'), 'gastei 45 no mercado')
    expect(screen.getByText('Nada encontrado para “gastei 45 no mercado”.', { selector: '.paleta__vazio' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Registrar gasto “gastei 45 no mercado”' }).getAttribute('aria-selected')).toBe('true')
    await user.keyboard('{Enter}')
    expect(screen.getByRole('heading', { name: 'Confirmar gasto' })).toBeTruthy()
    expect(atual.financas.lancamentos.length).toBe(antes)
  })
})
