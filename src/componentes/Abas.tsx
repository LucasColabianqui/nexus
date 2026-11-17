import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { classePlataforma, type Plataforma } from './plataforma'
import { indiceDaTecla, SETAS_HORIZONTAIS } from './teclado'
import './abas.css'

export interface Aba<T extends string = string> {
  id: T
  rotulo: string
  /** Contagem em mono ao lado do rótulo (opcional). */
  contagem?: number | string
  desabilitada?: boolean
}

interface Props<T extends string> {
  abas: readonly Aba<T>[]
  ativa: T
  aoTrocar: (id: T) => void
  /** Nome acessível da barra (ex.: "Seções de Configurações"). */
  rotulo: string
  /**
   * Conteúdo da aba ativa, dentro do role="tabpanel" ligado à aba (aria-controls / aria-labelledby).
   * Sem children, só a barra é desenhada e as abas ficam sem aria-controls.
   */
  children?: ReactNode
  classePainel?: string
  /**
   * 'automatica' (padrão): as setas já trocam a aba, para conteúdo que aparece na hora.
   * 'manual': as setas só movem o foco; Enter ou Espaço trocam (use quando trocar de aba carrega algo pesado).
   */
  ativacao?: 'automatica' | 'manual'
  plataforma?: Plataforma
  className?: string
}

/**
 * Abas: trocam o conteúdo dentro de um módulo (Tarefas: Hoje, Kanban, Calendário, Lista). Para trocar só a vista
 * do mesmo conteúdo (Dia, Semana, Mês), use o Segmentado.
 * Aba de 44 px (48 no celular); a ativa leva peso 600 e o traço de 2 px em texto 1 (nunca cobre); fio de 1 px sob a barra.
 * Teclado: setas esquerda e direita (com volta nas pontas), Home e End; Tab sai da barra e entra no painel.
 * Com mais abas que a largura, a barra rola na horizontal e a aba ativa fica sempre à vista.
 */
export function Abas<T extends string>({ abas, ativa, aoTrocar, rotulo, children, classePainel = '', ativacao = 'automatica', plataforma, className = '' }: Props<T>) {
  const base = useId()
  const lista = useRef<HTMLDivElement>(null)
  const botoes = useRef(new Map<string, HTMLButtonElement>())
  const comPainel = children !== undefined
  const idAba = (id: string) => `${base}-aba-${id}`
  const idPainel = (id: string) => `${base}-painel-${id}`

  // Quem recebe o Tab: a aba ativa; se ela não existir ou estiver desabilitada, a primeira habilitada.
  const focavel = abas.some((a) => a.id === ativa && !a.desabilitada) ? ativa : abas.find((a) => !a.desabilitada)?.id

  // Mantém a aba ativa à vista quando a barra rola (só no eixo horizontal, sem mexer na rolagem da página).
  useEffect(() => {
    const l = lista.current
    const b = botoes.current.get(ativa)
    if (!l || !b || l.scrollWidth <= l.clientWidth) return
    if (b.offsetLeft < l.scrollLeft) l.scrollLeft = b.offsetLeft
    else if (b.offsetLeft + b.offsetWidth > l.scrollLeft + l.clientWidth) l.scrollLeft = b.offsetLeft + b.offsetWidth - l.clientWidth
  }, [ativa])

  function aoTecla(ev: KeyboardEvent<HTMLButtonElement>, i: number) {
    const j = indiceDaTecla(
      ev.key,
      i,
      abas.map((a) => !a.desabilitada),
      SETAS_HORIZONTAIS,
    )
    if (j === undefined) return
    ev.preventDefault()
    const alvo = abas[j]
    botoes.current.get(alvo.id)?.focus()
    if (ativacao === 'automatica' && alvo.id !== ativa) aoTrocar(alvo.id)
  }

  return (
    <>
      <div ref={lista} className={`abas${classePlataforma('abas', plataforma)} ${className}`} role="tablist" aria-label={rotulo} aria-orientation="horizontal">
        {abas.map((a, i) => {
          const sel = a.id === ativa
          return (
            <button
              key={a.id}
              ref={(el) => {
                if (el) botoes.current.set(a.id, el)
                else botoes.current.delete(a.id)
              }}
              type="button"
              role="tab"
              id={idAba(a.id)}
              aria-selected={sel}
              aria-controls={comPainel && sel ? idPainel(a.id) : undefined}
              tabIndex={a.id === focavel ? 0 : -1}
              disabled={a.desabilitada}
              className={`abas__aba${sel ? ' abas__aba--ativa' : ''}`}
              onClick={() => {
                if (!sel) aoTrocar(a.id)
              }}
              onKeyDown={(ev) => aoTecla(ev, i)}
            >
              <span className={sel ? 't-rotulo' : 't-rotulo-medio'}>{a.rotulo}</span>
              {a.contagem !== undefined && <span className="abas__contagem t-numero-p">{a.contagem}</span>}
            </button>
          )
        })}
      </div>
      {comPainel && (
        <div role="tabpanel" id={idPainel(ativa)} aria-labelledby={idAba(ativa)} tabIndex={0} className={`abas__painel ${classePainel}`}>
          {children}
        </div>
      )}
    </>
  )
}
