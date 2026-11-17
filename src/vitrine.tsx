import { VitrineAssistente } from './assistente/Vitrine'
import { VitrineCaptura } from './captura/Vitrine'
import type { Ponto } from './ponto'
import { useRota } from './rotas'

/**
 * Vitrine de estados para conferência visual (só em desenvolvimento): #/vitrine/assistente, #/vitrine/captura.
 * Cada módulo mostra os seus componentes em todos os estados do Figma, com dados fixos.
 */
export function Vitrine({ ponto }: { ponto: Ponto }) {
  const { caminho } = useRota()
  if (!import.meta.env.DEV) return null
  if (caminho[1] === 'assistente') return <VitrineAssistente ponto={ponto} />
  if (caminho[1] === 'captura') return <VitrineCaptura ponto={ponto} />
  return (
    <ul className="t-corpo">
      <li>
        <a href="#/vitrine/assistente">Assistente</a>
      </li>
      <li>
        <a href="#/vitrine/captura">Captura</a>
      </li>
    </ul>
  )
}
