/** O navegador desenha WebGL? (jsdom e navegadores sem aceleração: não.) Fora do No3D para não baixar o three.js à toa. */
export function temWebgl(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}
