import type { AcaoAcesso } from './acesso'
import type { AcaoAgenda } from './agenda'
import type { AcaoAlertas } from './alertas'
import type { AcaoAssistente } from './assistente'
import type { AcaoEstudos } from './estudos'
import type { AcaoFinancas } from './financas'
import type { AcaoJogador } from './jogador'
import type { AcaoConfig, AcaoHabitos, AcaoNotas } from './pequenas'
import type { AcaoTarefas } from './tarefas'
import type { Demo } from './tipos'
import type { AcaoUi } from './ui'

export type AcaoSistema =
  /** Aplica várias ações de uma vez (um Desfazer que mexe em mais de um item). */
  | { tipo: 'sistema/lote'; acoes: Acao[] }
  | { tipo: 'sistema/reiniciar'; demo: Demo }

/** Toda ação da loja. Cada fatia ignora o que não é dela. */
export type Acao = AcaoTarefas | AcaoAgenda | AcaoFinancas | AcaoNotas | AcaoHabitos | AcaoConfig | AcaoAssistente | AcaoUi | AcaoEstudos | AcaoJogador | AcaoAlertas | AcaoAcesso | AcaoSistema
