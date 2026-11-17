/** Setas aceitas em grupos horizontais (abas): só esquerda e direita. */
export const SETAS_HORIZONTAIS = ['ArrowLeft', 'ArrowRight'] as const
/** Setas aceitas em grupos de rádio: as quatro, como no rádio nativo. */
export const SETAS_TODAS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] as const

const ANTERIOR = new Set(['ArrowLeft', 'ArrowUp'])

/**
 * Foco itinerante (abas, segmentado): devolve o índice do próximo item habilitado para a tecla,
 * com volta nas pontas, ou undefined quando a tecla não navega. Home e End vão ao primeiro e ao último habilitado.
 */
export function indiceDaTecla(tecla: string, atual: number, habilitados: readonly boolean[], setas: readonly string[]): number | undefined {
  const n = habilitados.length
  const achar = (inicio: number, passo: number) => {
    for (let k = 0, i = inicio; k < n; k++, i = (i + passo + n) % n) if (habilitados[i]) return i
    return undefined
  }
  if (tecla === 'Home') return achar(0, 1)
  if (tecla === 'End') return achar(n - 1, -1)
  if (!setas.includes(tecla)) return undefined
  const passo = ANTERIOR.has(tecla) ? -1 : 1
  return achar((atual + passo + n) % n, passo)
}
