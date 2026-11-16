// Ícones de src/design/icones (exportados do Figma com currentColor), inline para herdar a cor do texto.
const arquivos = import.meta.glob<string>('../design/icones/*.svg', { query: '?raw', import: 'default', eager: true })

const icones: Record<string, string> = {}
for (const [caminho, svg] of Object.entries(arquivos)) {
  icones[caminho.slice(caminho.lastIndexOf('/') + 1, -'.svg'.length)] = svg
}

interface Props {
  nome: string
  /** 20 (padrão) ou 16 (pequeno), como no Figma. */
  tamanho?: 16 | 20 | 24
  className?: string
}

/** Ícone decorativo: o nome acessível fica no botão ou no texto ao lado. */
export function Icone({ nome, tamanho = 20, className = '' }: Props) {
  const svg = icones[nome]
  if (!svg && import.meta.env.DEV) console.warn(`Ícone desconhecido: ${nome}`)
  return (
    <span
      className={`icone ${className}`}
      style={{ width: tamanho, height: tamanho }}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: svg ?? '' }}
    />
  )
}
