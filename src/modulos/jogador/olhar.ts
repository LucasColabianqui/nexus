/**
 * Para onde o Nó olha: um ponto da tela (px) que a interface do Jogador aponta quando o ponteiro passa por uma missão,
 * um atributo ou uma conquista. Fica fora do No3D para a tela não carregar o three.js só para isso.
 */
let alvo: { x: number; y: number } | null = null
let reacao = 0

export function olharPara(el: Element | null) {
  if (!el) {
    alvo = null
    return
  }
  const r = el.getBoundingClientRect()
  alvo = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

export const alvoDoOlhar = () => alvo

/** Pede ao Nó uma pequena reação de alegria (ex.: o ponteiro passou por uma missão feita). */
export function alegrarONo() {
  reacao++
}
export const reacoesPedidas = () => reacao
