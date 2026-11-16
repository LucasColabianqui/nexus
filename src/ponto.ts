import { useSyncExternalStore } from 'react'

/**
 * Larguras (figma/ESPECIFICACAO-V1.md, tópico 3):
 *  celular  < 768      barra inferior, 1 coluna
 *  tablet   768–1023   trilho recolhido (64), 1 coluna
 *  notebook 1024–1279  trilho recolhido, 2 colunas (lateral de 300)
 *  desktop  ≥ 1280     sidebar expandida (248), 2 colunas
 */
export type Ponto = 'celular' | 'tablet' | 'notebook' | 'desktop'

const consultas: [Ponto, string][] = [
  ['desktop', '(min-width: 1280px)'],
  ['notebook', '(min-width: 1024px)'],
  ['tablet', '(min-width: 768px)'],
]

function atual(): Ponto {
  for (const [p, q] of consultas) if (window.matchMedia(q).matches) return p
  return 'celular'
}

function assinar(aviso: () => void) {
  const listas = consultas.map(([, q]) => window.matchMedia(q))
  listas.forEach((m) => m.addEventListener('change', aviso))
  return () => listas.forEach((m) => m.removeEventListener('change', aviso))
}

export function usePonto(): Ponto {
  return useSyncExternalStore(assinar, atual, () => 'desktop')
}
