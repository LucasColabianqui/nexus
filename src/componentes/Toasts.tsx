import { useEffect, useRef, useState } from 'react'
import { useLoja } from '../dados/loja'
import type { Toast } from '../dados/ui'
import { BotaoIcone } from './Botao'
import { Icone } from './Icone'
import './toasts.css'

const ICONE: Record<Toast['tom'], string> = { neutro: 'info', sucesso: 'sucesso', alerta: 'alerta', perigo: 'erro' }

/** Fica 6 s (10 s com ação), pausa com ponteiro ou foco; erro nunca some sozinho. */
function UmToast({ toast }: { toast: Toast }) {
  const { despachar } = useLoja()
  const [pausado, setPausado] = useState(false)
  const restante = useRef(toast.acao ? 10_000 : 6_000)

  useEffect(() => {
    if (pausado || toast.tom === 'perigo') return
    const inicio = Date.now()
    const t = window.setTimeout(() => despachar({ tipo: 'ui/removerToast', id: toast.id }), restante.current)
    return () => {
      window.clearTimeout(t)
      restante.current -= Date.now() - inicio
    }
  }, [pausado, toast, despachar])

  return (
    <div
      className={`toast toast--${toast.tom}`}
      onPointerEnter={() => setPausado(true)}
      onPointerLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
    >
      <Icone nome={ICONE[toast.tom]} className="toast__icone" />
      <p className="t-corpo toast__mensagem">{toast.mensagem}</p>
      {toast.acao && (
        <button
          type="button"
          className="toast__acao t-rotulo"
          onClick={() => {
            despachar(toast.acao!.despachar)
            despachar({ tipo: 'ui/removerToast', id: toast.id })
          }}
        >
          {toast.acao.rotulo}
        </button>
      )}
      <BotaoIcone icone="fechar" rotulo="Fechar aviso" onClick={() => despachar({ tipo: 'ui/removerToast', id: toast.id })} />
    </div>
  )
}

/** Pilha de toasts. Computador: canto inferior esquerdo, depois da navegação; celular: acima da barra inferior. */
export function Toasts() {
  const { estado } = useLoja()
  return (
    <div className="toasts" role="status" aria-live="polite">
      {estado.ui.toasts.map((t) => (
        <UmToast key={t.id} toast={t} />
      ))}
    </div>
  )
}
