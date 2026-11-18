import type { ComponentType } from 'react'
import { VitrineAcesso } from './acesso/VitrineAcesso'
import { VitrineAlertas } from './modulos/alertas/VitrineAlertas'
import { VitrineAssistente } from './assistente/Vitrine'
import { VitrineCaptura } from './captura/Vitrine'
import { VitrineComponentes } from './componentes/VitrineComponentes'
import { VitrineAgenda } from './modulos/agenda/VitrineAgenda'
import { VitrineEstudos } from './modulos/estudos/VitrineEstudos'
import { VitrineFinancas } from './modulos/financas/VitrineFinancas'
import { VitrineJogador } from './modulos/jogador/VitrineJogador'
import { VitrineTarefas } from './modulos/tarefas/VitrineTarefas'
import type { Ponto } from './ponto'
import { useRota } from './rotas'

const VITRINES: Record<string, { rotulo: string; componente: ComponentType<{ ponto: Ponto }> }> = {
  componentes: { rotulo: 'Componentes compartilhados', componente: VitrineComponentes },
  assistente: { rotulo: 'Assistente', componente: VitrineAssistente },
  captura: { rotulo: 'Captura', componente: VitrineCaptura },
  tarefas: { rotulo: 'Tarefas', componente: VitrineTarefas },
  agenda: { rotulo: 'Agenda', componente: VitrineAgenda },
  estudos: { rotulo: 'Estudos', componente: VitrineEstudos },
  financas: { rotulo: 'Finanças', componente: VitrineFinancas },
  jogador: { rotulo: 'Jogador', componente: VitrineJogador },
  alertas: { rotulo: 'Alertas', componente: VitrineAlertas },
  acesso: { rotulo: 'Entrar e Onboarding', componente: VitrineAcesso },
}

/**
 * Vitrine de estados para conferência visual (só em desenvolvimento): #/vitrine/<modulo>.
 * Cada módulo mostra os seus componentes em todos os estados do Figma, com dados fixos.
 */
export function Vitrine({ ponto }: { ponto: Ponto }) {
  const { caminho } = useRota()
  if (!import.meta.env.DEV) return null
  const v = VITRINES[caminho[1] ?? '']
  if (v) {
    const C = v.componente
    return <C ponto={ponto} />
  }
  return (
    <ul className="t-corpo">
      {Object.entries(VITRINES).map(([id, { rotulo }]) => (
        <li key={id}>
          <a href={`#/vitrine/${id}`}>{rotulo}</a>
        </li>
      ))}
    </ul>
  )
}
