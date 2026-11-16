/** Símbolo Elo: um N cuja diagonal é interrompida por um nó. Hastes em texto 1 e nó cobre (segue o tema). */
export function Simbolo({ tamanho = 24 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <g stroke="var(--texto-1)" strokeWidth="2.5">
        <path d="M5.25 4V20" />
        <path d="M18.75 4V20" />
        <path d="M5.93 4.81L8.37 7.7" />
        <path d="M15.63 16.3L18.07 19.19" />
      </g>
      <circle cx="12" cy="12" r="3.125" fill="var(--marca-acento)" />
    </svg>
  )
}

/** Assinatura: símbolo + "Nexus" em Red Hat Display 600. */
export function Assinatura() {
  return (
    <span className="assinatura">
      <Simbolo />
      <span className="t-titulo">Nexus</span>
    </span>
  )
}
