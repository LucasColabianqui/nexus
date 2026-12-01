import { useEffect, useRef, useState, type MouseEvent as EventoMouse, type PointerEvent as EventoPonteiro, type RefObject } from 'react'

/** Onde o material cai: a matéria (o grupo) e o material antes do qual ele entra (null = no fim). */
export interface Alvo {
  materiaId: string
  antesDe: string | null
}

export interface Arrasto {
  id: string
  /** O ponteiro agora. */
  x: number
  y: number
  /** Onde a linha foi pega (para o fantasma não pular para baixo do dedo). */
  offX: number
  offY: number
  largura: number
  alvo: Alvo | null
}

interface Pendente {
  id: string
  x0: number
  y0: number
  x: number
  y: number
  toque: boolean
  linha: HTMLElement
  timer: number
}

/** O elemento que rola a lista (o primeiro ancestral com rolagem; senão, a página). */
function rolador(el: HTMLElement | null): HTMLElement {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY
    if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p
  }
  return (document.scrollingElement as HTMLElement) ?? document.documentElement
}

/**
 * Segurar e arrastar os materiais da lista. Com o mouse, o arraste começa ao mover a linha pega; no toque, segurando
 * um instante (um toque rápido abre, arrastar rápido rola a página); pela alça, na hora. Os grupos marcam
 * `data-grupo-materia` e as linhas `data-material`: o alvo vem da posição do ponteiro sobre eles. Perto da borda, a
 * lista rola sozinha. Esc cancela.
 */
export function useArrastarMateriais({ ativo, raiz, aoSoltar }: { ativo: boolean; raiz: RefObject<HTMLElement | null>; aoSoltar: (id: string, alvo: Alvo) => void }) {
  const [arrasto, setArrasto] = useState<Arrasto | null>(null)
  const atual = useRef<Arrasto | null>(null)
  const pendente = useRef<Pendente | null>(null)
  const suprimirClique = useRef(false)
  const desligar = useRef<() => void>(() => {})
  const aoSoltarRef = useRef(aoSoltar)
  aoSoltarRef.current = aoSoltar

  const definir = (a: Arrasto | null) => {
    atual.current = a
    setArrasto(a)
  }

  const alvoEm = (y: number, id: string): Alvo | null => {
    const grupos = [...(raiz.current?.querySelectorAll<HTMLElement>('[data-grupo-materia]') ?? [])]
    if (!grupos.length) return null
    const distancia = (el: HTMLElement) => {
      const r = el.getBoundingClientRect()
      return y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0
    }
    const grupo = grupos.reduce((a, b) => (distancia(b) < distancia(a) ? b : a))
    const linhas = [...grupo.querySelectorAll<HTMLElement>('[data-material]')].filter((el) => el.dataset.material !== id)
    const antes = linhas.find((el) => {
      const r = el.getBoundingClientRect()
      return y < r.top + r.height / 2
    })
    return { materiaId: grupo.dataset.grupoMateria!, antesDe: antes?.dataset.material ?? null }
  }

  const comecar = () => {
    const p = pendente.current
    if (!p || atual.current) return
    window.clearTimeout(p.timer)
    const r = p.linha.getBoundingClientRect()
    navigator.vibrate?.(12)
    document.documentElement.classList.add('arrastando-material')
    definir({ id: p.id, x: p.x, y: p.y, offX: p.x0 - r.left, offY: p.y0 - r.top, largura: r.width, alvo: alvoEm(p.y, p.id) })
  }

  const terminar = (cancelado: boolean) => {
    const p = pendente.current
    pendente.current = null
    if (p) window.clearTimeout(p.timer)
    desligar.current()
    document.documentElement.classList.remove('arrastando-material')
    const a = atual.current
    if (!a) return
    definir(null)
    // O clique que o navegador manda ao soltar não abre o material.
    suprimirClique.current = true
    window.setTimeout(() => (suprimirClique.current = false), 0)
    if (!cancelado && a.alvo) aoSoltarRef.current(a.id, a.alvo)
  }

  const moverPara = (x: number, y: number) => {
    const p = pendente.current
    if (!p) return
    p.x = x
    p.y = y
    const a = atual.current
    if (!a) {
      const d = Math.hypot(x - p.x0, y - p.y0)
      if (!p.toque && d > 6) comecar()
      // No toque, mexer antes de segurar é rolar a página: desiste.
      else if (p.toque && d > 10) terminar(true)
      return
    }
    definir({ ...a, x, y, alvo: alvoEm(y, a.id) })
  }

  const ligar = () => {
    desligar.current()
    const pm = (e: PointerEvent) => moverPara(e.clientX, e.clientY)
    const pu = () => terminar(false)
    // No toque, o navegador pode cancelar o ponteiro no meio do arraste; aí quem segue é o touchmove/touchend.
    const pc = () => {
      if (!(atual.current && pendente.current?.toque)) terminar(true)
    }
    const tm = (e: TouchEvent) => {
      if (!atual.current) return
      e.preventDefault()
      const t = e.touches[0]
      if (t) moverPara(t.clientX, t.clientY)
    }
    const te = () => {
      if (atual.current) terminar(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !atual.current) return
      e.preventDefault()
      e.stopPropagation()
      terminar(true)
    }
    window.addEventListener('pointermove', pm)
    window.addEventListener('pointerup', pu)
    window.addEventListener('pointercancel', pc)
    window.addEventListener('touchmove', tm, { passive: false })
    window.addEventListener('touchend', te)
    window.addEventListener('keydown', esc, true)
    desligar.current = () => {
      window.removeEventListener('pointermove', pm)
      window.removeEventListener('pointerup', pu)
      window.removeEventListener('pointercancel', pc)
      window.removeEventListener('touchmove', tm)
      window.removeEventListener('touchend', te)
      window.removeEventListener('keydown', esc, true)
      desligar.current = () => {}
    }
  }

  /** No pointerdown da linha (`imediato` = pela alça). */
  const segurar = (ev: EventoPonteiro<HTMLElement>, id: string, imediato: boolean) => {
    if (!ativo || ev.button !== 0 || atual.current) return
    if (!imediato && (ev.target as HTMLElement).closest('.linha-material__estrela, .linha-material__alca')) return
    const linha = (ev.currentTarget as HTMLElement).closest<HTMLElement>('[data-material]')
    if (!linha) return
    const toque = ev.pointerType !== 'mouse'
    pendente.current = { id, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, toque, linha, timer: 0 }
    ligar()
    if (imediato) comecar()
    else if (toque) pendente.current.timer = window.setTimeout(comecar, 400)
  }

  /** Segurar no toque abre o menu do navegador: enquanto há um toque pendente, não. */
  const aoMenu = (ev: EventoMouse) => {
    if (pendente.current?.toque) ev.preventDefault()
  }
  const aoClicarCaptura = (ev: EventoMouse) => {
    if (!suprimirClique.current) return
    ev.preventDefault()
    ev.stopPropagation()
  }

  // Perto da borda de cima ou de baixo, a lista rola sozinha (mais rápido quanto mais perto).
  const arrastando = !!arrasto
  useEffect(() => {
    if (!arrastando) return
    const el = rolador(raiz.current)
    const pagina = el === document.scrollingElement || el === document.documentElement
    let quadro = 0
    const passo = () => {
      const a = atual.current
      if (a) {
        const r = pagina ? { top: 0, bottom: window.innerHeight } : el.getBoundingClientRect()
        const borda = 72
        let v = 0
        if (a.y < r.top + borda) v = -Math.ceil(((r.top + borda - a.y) / borda) * 14)
        else if (a.y > r.bottom - borda) v = Math.ceil(((a.y - (r.bottom - borda)) / borda) * 14)
        if (v) {
          const antes = el.scrollTop
          el.scrollTop += v
          if (el.scrollTop !== antes) definir({ ...a, alvo: alvoEm(a.y, a.id) })
        }
      }
      quadro = requestAnimationFrame(passo)
    }
    quadro = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(quadro)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrastando])

  // Saiu da tela no meio do arraste: solta tudo.
  useEffect(
    () => () => {
      desligar.current()
      document.documentElement.classList.remove('arrastando-material')
    },
    [],
  )

  return { arrasto, segurar, aoMenu, aoClicarCaptura }
}
