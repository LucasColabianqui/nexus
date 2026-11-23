import gsap from 'gsap'
import { Flip } from 'gsap/Flip'
import { useLayoutEffect, useRef, type RefObject } from 'react'

gsap.registerPlugin(Flip)

/**
 * Ajudas de movimento com GSAP (docs/MOVIMENTO.md): saídas curtas antes de tirar algo do estado e listas que se
 * rearrumam deslizando (Flip). Com "reduzir movimento" (ou sem matchMedia, como nos testes), tudo acontece na hora.
 */

export function semMovimento(): boolean {
  return typeof window === 'undefined' || typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Faz o elemento sair (desliza para o lado e some, ≤ 220 ms) e só então chama `depois` (que muda o estado).
 * Sem o elemento ou sem movimento, chama na hora. O clique vale de qualquer jeito: a saída não pode ser cancelada.
 */
export function sairAntes(el: Element | null | undefined, depois: () => void, como: 'lado' | 'encolher' = 'lado') {
  if (!el || semMovimento()) return depois()
  const alvo = el as HTMLElement
  const vars: gsap.TweenVars =
    como === 'lado'
      ? { x: 28, autoAlpha: 0, duration: 0.22, ease: 'power2.in' }
      : { scale: 0.92, autoAlpha: 0, duration: 0.2, ease: 'power2.in' }
  gsap.to(alvo, {
    ...vars,
    onComplete: () => {
      depois()
      // Se o elemento continuar na tela (o React o reaproveitou), ele volta ao normal.
      gsap.set(alvo, { clearProps: 'transform,opacity,visibility' })
    },
  })
}

/**
 * Lista que se rearruma deslizando: chame `marcar()` logo antes de mudar o estado; depois do próximo render, os itens
 * (`seletor`, dentro de `raiz`) vão das posições antigas para as novas (GSAP Flip).
 */
export function useFlip(raiz: RefObject<HTMLElement | null>, seletor: string) {
  const estado = useRef<Flip.FlipState | null>(null)
  useLayoutEffect(() => {
    const s = estado.current
    if (!s || !raiz.current) return
    estado.current = null
    Flip.from(s, { targets: raiz.current.querySelectorAll(seletor), duration: 0.38, ease: 'power2.inOut', absolute: false, nested: true, prune: true })
  })
  return {
    marcar: () => {
      if (!raiz.current || semMovimento()) return
      estado.current = Flip.getState(raiz.current.querySelectorAll(seletor))
    },
  }
}

/** Um pequeno estalo de mola num elemento (o nó que se completa, a estrela que acende). */
export function estalo(el: Element | null | undefined, forca = 1) {
  if (!el || semMovimento()) return
  gsap.fromTo(el, { scale: 1 - 0.35 * forca }, { scale: 1, duration: 0.5, ease: `back.out(${2 + forca})`, clearProps: 'scale' })
}
