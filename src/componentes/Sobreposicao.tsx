import { useEffect, useId, useRef, type ReactNode } from 'react'
import { BotaoIcone } from './Botao'
import './sobreposicao.css'

interface Props {
  aberto: boolean
  /** Fechar pelo x, pelo Esc ou tocando no véu. */
  aoFechar: () => void
  titulo: string
  /** 'modal' = diálogo central (computador); 'folha' = folha inferior (celular). */
  variante: 'modal' | 'folha'
  /** Com dados não salvos, pergunte antes de fechar pelo véu ou arrastando. Devolva true para fechar. */
  podeFechar?: () => boolean
  largura?: number
  /** Ações à direita do título (além do x). */
  acoesTopo?: ReactNode
  children: ReactNode
  className?: string
}

/**
 * Modal e folha sobre o véu, com <dialog> nativo: o foco fica preso dentro, Esc fecha e o foco volta a quem abriu.
 * Folha: alça, raio xl só em cima; arrastar para baixo fecha.
 */
export function Sobreposicao({ aberto, aoFechar, titulo, variante, podeFechar, largura, acoesTopo, children, className = '' }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const idTitulo = useId()
  const arraste = useRef<{ y: number; dy: number } | null>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (aberto && !d.open) d.showModal()
    if (!aberto && d.open) d.close()
  }, [aberto])

  const tentarFechar = () => {
    if (!podeFechar || podeFechar()) aoFechar()
  }

  return (
    <dialog
      ref={ref}
      className={`sobreposicao sobreposicao--${variante} ${className}`}
      aria-labelledby={idTitulo}
      // A largura é a do modal (computador); a folha do celular ocupa sempre a largura toda.
      style={largura && variante === 'modal' ? { width: `min(${largura}px, calc(100vw - 32px))` } : undefined}
      onCancel={(ev) => {
        ev.preventDefault()
        tentarFechar()
      }}
      // Se o navegador fechar o <dialog> por conta própria (ex.: Esc repetido), a loja acompanha.
      onClose={() => {
        if (aberto) aoFechar()
      }}
      onClick={(ev) => {
        if (ev.target === ref.current) tentarFechar()
      }}
    >
      <div
        className="sobreposicao__corpo"
        onPointerDown={(ev) => {
          if (variante === 'folha' && (ev.target as HTMLElement).closest('.sobreposicao__alca')) arraste.current = { y: ev.clientY, dy: 0 }
        }}
        onPointerMove={(ev) => {
          if (!arraste.current) return
          arraste.current.dy = Math.max(0, ev.clientY - arraste.current.y)
          ;(ev.currentTarget as HTMLElement).style.transform = `translateY(${arraste.current.dy}px)`
        }}
        onPointerUp={(ev) => {
          if (!arraste.current) return
          const dy = arraste.current.dy
          arraste.current = null
          ;(ev.currentTarget as HTMLElement).style.transform = ''
          if (dy > 80) tentarFechar()
        }}
      >
        {variante === 'folha' && <div className="sobreposicao__alca" aria-hidden="true" />}
        <div className="sobreposicao__topo">
          <h2 id={idTitulo} className={variante === 'folha' ? 't-titulo' : 't-subtitulo'}>
            {titulo}
          </h2>
          {acoesTopo}
          <BotaoIcone icone="fechar" rotulo="Fechar" onClick={tentarFechar} />
        </div>
        {children}
      </div>
    </dialog>
  )
}
