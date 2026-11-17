import type { Acao } from './acoes'

export type TomToast = 'neutro' | 'sucesso' | 'alerta' | 'perigo'

/** Confirmação curta de algo que já aconteceu, com Desfazer quando der. */
export interface Toast {
  id: string
  mensagem: string
  tom: TomToast
  /** Ação do toast (ex.: Desfazer): despacha a ação guardada e fecha. */
  acao?: { rotulo: string; despachar: Acao }
}

export type ModoCaptura = 'digitar' | 'voz' | 'busca'

export interface EstadoUi {
  captura: { aberta: boolean; modo: ModoCaptura }
  /** Gaveta do assistente (computador). No celular o assistente é a rota #/assistente. */
  assistenteAberto: boolean
  toasts: Toast[]
}

export type AcaoUi =
  | { tipo: 'ui/abrirCaptura'; modo?: ModoCaptura }
  | { tipo: 'ui/fecharCaptura' }
  | { tipo: 'ui/abrirAssistente' }
  | { tipo: 'ui/fecharAssistente' }
  | { tipo: 'ui/toast'; toast: Toast }
  | { tipo: 'ui/removerToast'; id: string }

export function reduzirUi(s: EstadoUi, a: Acao): EstadoUi {
  switch (a.tipo) {
    case 'ui/abrirCaptura':
      return { ...s, captura: { aberta: true, modo: a.modo ?? 'digitar' } }
    case 'ui/fecharCaptura':
      return { ...s, captura: { ...s.captura, aberta: false } }
    case 'ui/abrirAssistente':
      return { ...s, assistenteAberto: true }
    case 'ui/fecharAssistente':
      return { ...s, assistenteAberto: false }
    case 'ui/toast':
      // No máximo 3 na pilha; o mais novo embaixo.
      return { ...s, toasts: [...s.toasts.filter((t) => t.id !== a.toast.id), a.toast].slice(-3) }
    case 'ui/removerToast':
      return { ...s, toasts: s.toasts.filter((t) => t.id !== a.id) }
    default:
      return s
  }
}

export const uiInicial = (): EstadoUi => ({ captura: { aberta: false, modo: 'digitar' }, assistenteAberto: false, toasts: [] })
