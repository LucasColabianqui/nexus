/**
 * O Nó, o personagem do Jogador (figma/scripts/tela-pes4.js): um nó sobre um traço diagonal, como o da marca,
 * com dois pontos de olhos. Linha de 2 px em texto 1 (não escala com o tamanho) e centro cobre.
 * Decorativo: o nível e o humor do Nó estão escritos ao lado.
 */
export function ONo({ tamanho = 120, className = '' }: { tamanho?: number; className?: string }) {
  return (
    <svg className={`o-no ${className}`} width={tamanho} height={tamanho} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <path className="o-no__traco" d="M16 108 L42 78 M78 42 L104 12" />
      <circle className="o-no__contorno" cx="60" cy="60" r="24" />
      <circle className="o-no__centro" cx="60" cy="60" r="9" />
      <circle className="o-no__olho" cx="51" cy="54" r="2.5" />
      <circle className="o-no__olho" cx="69" cy="54" r="2.5" />
    </svg>
  )
}
