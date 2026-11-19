import type { AcaoAcesso } from './acesso'
import type { AcaoAgenda } from './agenda'
import type { AcaoAlertas } from './alertas'
import type { AcaoAssistente } from './assistente'
import type { AcaoEstudos } from './estudos'
import type { AcaoFinancas } from './financas'
import type { AcaoJogador } from './jogador'
import type { AcaoConfig, AcaoHabitos, AcaoNotas } from './pequenas'
import type { AcaoTarefas } from './tarefas'
import type { Estado } from './loja'
import type { Demo } from './tipos'
import type { AcaoUi } from './ui'

export type AcaoSistema =
  /** Aplica várias ações de uma vez (um Desfazer que mexe em mais de um item). */
  | { tipo: 'sistema/lote'; acoes: Acao[] }
  | { tipo: 'sistema/reiniciar'; demo: Demo }
  /**
   * Troca os dados inteiros (outra aba gravou, um backup foi importado, a demonstração recomeçou). Ficam a `ui` do
   * momento e a sessão desta aba (`acesso`).
   */
  | { tipo: 'sistema/carregar'; estado: Estado }
  /**
   * O Desfazer da importação: volta a `anterior` só se nada mudou desde que `importado` foi carregado. Se mudou, não
   * troca nada e avisa, com um "Desfazer mesmo assim" (que perde também o que mudou depois).
   */
  | { tipo: 'sistema/desfazerImportacao'; anterior: Estado; importado: Estado }

/** Toda ação da loja. Cada fatia ignora o que não é dela. */
export type Acao = AcaoTarefas | AcaoAgenda | AcaoFinancas | AcaoNotas | AcaoHabitos | AcaoConfig | AcaoAssistente | AcaoUi | AcaoEstudos | AcaoJogador | AcaoAlertas | AcaoAcesso | AcaoSistema
