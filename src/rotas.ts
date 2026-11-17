import { useCallback, useSyncExternalStore } from 'react'

/**
 * Rotas por hash (#/tarefas, #/estudos/pomodoro), para funcionar em qualquer hospedagem estática.
 * O ?estado= da demonstração fica na busca da URL, antes do hash.
 */
function lerCaminho(): string[] {
  const h = window.location.hash.replace(/^#\/?/, '')
  const partes = h.split('/').filter(Boolean).map(decodeURIComponent)
  return partes.length ? partes : ['hoje']
}

let cache = { hash: '', caminho: ['hoje'] }
function instantaneo() {
  if (cache.hash !== window.location.hash) cache = { hash: window.location.hash, caminho: lerCaminho() }
  return cache.caminho
}

function assinar(aviso: () => void) {
  window.addEventListener('hashchange', aviso)
  return () => window.removeEventListener('hashchange', aviso)
}

export function irPara(destino: string) {
  const alvo = '#/' + destino.replace(/^[#/]+/, '')
  if (window.location.hash !== alvo) window.location.hash = alvo
}

export function useRota(): { caminho: string[]; ir: (destino: string) => void } {
  const caminho = useSyncExternalStore(assinar, instantaneo, () => ['hoje'])
  const ir = useCallback((destino: string) => irPara(destino), [])
  return { caminho, ir }
}
