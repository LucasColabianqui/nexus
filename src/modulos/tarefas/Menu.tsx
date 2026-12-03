import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { createPortal } from 'react-dom'
import { Icone } from '../../componentes/Icone'

export interface ItemMenu {
  id: string
  rotulo: string
  /** Lido só pelo leitor de tela, antes do rótulo (ex.: "Mover para "), quando o título do grupo já diz isso. */
  prefixoOculto?: string
  icone?: string
  /** Contagem em mono à direita (opções de filtro). */
  contagem?: number
  /** Com valor, o item é menuitemradio com aria-checked (a escolha atual leva o visto). */
  marcado?: boolean
  desabilitado?: boolean
  /** Texto curto ao lado, em texto 3 (ex.: "atual"). */
  nota?: string
  aoEscolher: () => void
}

export interface GrupoMenu {
  titulo?: string
  itens: ItemMenu[]
}

export interface PropsGatilho {
  ref: Ref<HTMLButtonElement>
  onClick: () => void
  onKeyDown: (ev: KeyboardEvent<HTMLButtonElement>) => void
  'aria-haspopup': 'menu'
  'aria-expanded': boolean
  'aria-controls'?: string
}

interface Props {
  /** Nome acessível do menu. */
  rotulo: string
  grupos: GrupoMenu[]
  /** O botão que abre o menu, com as props de ligação (ref, clique, teclado e ARIA). */
  gatilho: (p: PropsGatilho) => ReactNode
  /** Borda do botão a que o menu se alinha. */
  alinhar?: 'inicio' | 'fim'
  celular?: boolean
}

/** Nome falado do item: "Mover para Pendente, atual" ou "Site da padaria, 8 tarefas". */
function nomeDoItem(item: ItemMenu): string {
  const contagem = item.contagem === undefined ? '' : `${item.contagem} ${item.contagem === 1 ? 'tarefa' : 'tarefas'}`
  return [`${item.prefixoOculto ?? ''}${item.rotulo}`, item.nota, contagem].filter(Boolean).join(', ')
}

/**
 * Menu de ações (padrão "menu button" da WAI-ARIA): Enter, Espaço ou seta para baixo abrem e focam o primeiro item;
 * setas, Home e End andam; Esc fecha e devolve o foco ao botão; Tab fecha e segue a ordem a partir do botão. Fica por cima de tudo (portal, posição
 * fixa), para não ser cortado pela rolagem do quadro. Itens de 44 px (48 no celular).
 */
export function Menu({ rotulo, grupos, gatilho, alinhar = 'fim', celular }: Props) {
  const [aberto, setAberto] = useState(false)
  const [pos, setPos] = useState<CSSProperties>({ visibility: 'hidden' })
  const botao = useRef<HTMLButtonElement | null>(null)
  const menu = useRef<HTMLDivElement>(null)
  const itens = useRef<(HTMLButtonElement | null)[]>([])
  const focoInicial = useRef<'primeiro' | 'ultimo'>('primeiro')
  const id = useId()
  const todos = grupos.flatMap((g) => g.itens)

  const habilitados = () => itens.current.map((el, i) => (el && !todos[i]?.desabilitado ? i : -1)).filter((i) => i >= 0)
  const focar = (i: number) => itens.current[i]?.focus()

  const fechar = (devolverFoco: boolean) => {
    setAberto(false)
    if (devolverFoco) botao.current?.focus()
  }

  // Posição: abaixo do botão (ou acima, se não couber), alinhado à borda pedida.
  useLayoutEffect(() => {
    if (!aberto || !botao.current || !menu.current) return
    const r = botao.current.getBoundingClientRect()
    const h = menu.current.offsetHeight
    const w = menu.current.offsetWidth
    const cabeEmbaixo = r.bottom + 4 + h <= window.innerHeight - 8 || r.top < h + 12
    const esquerda = alinhar === 'fim' ? r.right - w : r.left
    const lugar = { top: cabeEmbaixo ? r.bottom + 4 : r.top - 4 - h, left: Math.max(8, Math.min(esquerda, window.innerWidth - w - 8)) }
    // Já no lugar e visível antes de focar: um item com visibility: hidden não recebe foco (e o Esc não fechava).
    Object.assign(menu.current.style, { top: `${lugar.top}px`, left: `${lugar.left}px`, visibility: '' })
    setPos(lugar)
    const marcado = todos.findIndex((t) => t.marcado && !t.desabilitado)
    const lista = habilitados()
    focar(focoInicial.current === 'ultimo' ? lista[lista.length - 1] : marcado >= 0 ? marcado : lista[0])
    // Só ao abrir: a posição e o foco inicial não mudam enquanto o menu está aberto.
  }, [aberto])

  // Fecha ao tocar fora, ao rolar a página (fora do menu) e ao mudar o tamanho da janela.
  useEffect(() => {
    if (!aberto) return
    const fora = (ev: Event) => {
      const alvo = ev.target as Node
      if (!menu.current?.contains(alvo) && !botao.current?.contains(alvo)) setAberto(false)
    }
    const rolou = (ev: Event) => {
      if (!menu.current?.contains(ev.target as Node)) setAberto(false)
    }
    const redimensionou = () => setAberto(false)
    document.addEventListener('pointerdown', fora)
    window.addEventListener('scroll', rolou, true)
    window.addEventListener('resize', redimensionou)
    return () => {
      document.removeEventListener('pointerdown', fora)
      window.removeEventListener('scroll', rolou, true)
      window.removeEventListener('resize', redimensionou)
    }
  }, [aberto])

  const abrir = (onde: 'primeiro' | 'ultimo') => {
    focoInicial.current = onde
    setPos({ visibility: 'hidden' })
    setAberto(true)
  }

  const teclaNoBotao = (ev: KeyboardEvent<HTMLButtonElement>) => {
    if (ev.key === 'Escape' && aberto) {
      ev.preventDefault()
      ev.stopPropagation()
      fechar(false)
    } else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault()
      abrir(ev.key === 'ArrowUp' ? 'ultimo' : 'primeiro')
    }
  }

  const teclaNoMenu = (ev: KeyboardEvent<HTMLDivElement>) => {
    const lista = habilitados()
    const atual = lista.indexOf(itens.current.findIndex((el) => el === document.activeElement))
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault()
      const passo = ev.key === 'ArrowDown' ? 1 : -1
      focar(lista[(atual + passo + lista.length) % lista.length])
    } else if (ev.key === 'Home' || ev.key === 'End') {
      ev.preventDefault()
      focar(ev.key === 'Home' ? lista[0] : lista[lista.length - 1])
    } else if (ev.key === 'Escape') {
      ev.preventDefault()
      ev.stopPropagation()
      fechar(true)
    } else if (ev.key === 'Tab') {
      // O menu mora num portal no fim da página: devolve o foco ao botão antes de o navegador andar, para o Tab
      // (ou Shift+Tab) seguir a ordem a partir dele, como pede o padrão menu button.
      fechar(true)
    }
  }

  let indice = -1
  return (
    <>
      {gatilho({
        ref: (el) => {
          botao.current = el
        },
        onClick: () => (aberto ? fechar(false) : abrir('primeiro')),
        onKeyDown: teclaNoBotao,
        'aria-haspopup': 'menu',
        'aria-expanded': aberto,
        'aria-controls': aberto ? id : undefined,
      })}
      {aberto &&
        createPortal(
          <div ref={menu} id={id} role="menu" aria-label={rotulo} className={`tarefas-menu${celular ? ' tarefas-menu--celular' : ''}`} style={pos} onKeyDown={teclaNoMenu}>
            {grupos.map((g, gi) => (
              <div key={gi} role="group" aria-label={g.titulo} className="tarefas-menu__grupo">
                {g.titulo && (
                  <p className="tarefas-menu__titulo t-legenda texto-3" aria-hidden="true">
                    {g.titulo}
                  </p>
                )}
                {g.itens.map((item) => {
                  indice += 1
                  const i = indice
                  const radio = item.marcado !== undefined
                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        itens.current[i] = el
                      }}
                      type="button"
                      role={radio ? 'menuitemradio' : 'menuitem'}
                      aria-checked={radio ? item.marcado : undefined}
                      aria-disabled={item.desabilitado || undefined}
                      aria-label={nomeDoItem(item)}
                      tabIndex={-1}
                      className={`tarefas-menu__item${item.marcado ? ' tarefas-menu__item--marcado' : ''}`}
                      onClick={() => {
                        if (item.desabilitado) return
                        fechar(true)
                        item.aoEscolher()
                      }}
                    >
                      <span className="tarefas-menu__icone">{item.marcado ? <Icone nome="visto" tamanho={16} /> : item.icone ? <Icone nome={item.icone} tamanho={16} /> : null}</span>
                      <span className={item.marcado ? 't-rotulo' : 't-corpo'}>{item.rotulo}</span>
                      {item.nota && <span className="t-corpo-pequeno texto-3">{item.nota}</span>}
                      {item.contagem !== undefined && <span className="tarefas-menu__contagem t-numero-p texto-3">{item.contagem}</span>}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </>
  )
}
