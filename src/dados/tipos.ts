export type EstadoTarefa = 'agora' | 'proxima' | 'atrasada' | 'feita'

export interface Tarefa {
  id: string
  titulo: string
  /** Módulo de origem (disciplina, projeto, área). */
  elo: string
  estado: EstadoTarefa
  /** Motivo da posição na ordem do assistente ("Ana esperando", "antes das 19:00"). */
  motivo?: string
  /** Atraso, sempre em ícone + texto ("há 2 dias"). */
  atraso?: string
  /** Hora marcada ("14:30") ou duração ("45 min"). */
  hora?: string
  /** Hora em que foi feita ("08:40"). */
  feitaAs?: string
  subtarefas?: { feitas: number; total: number }
  /** Tempo que falta no bloco atual ("24:10"), só para a tarefa do agora. */
  restante?: string
}

export interface Compromisso {
  id: string
  hora: string
  titulo: string
  descricao: string
  icone: 'calendario' | 'lista'
}

export interface Habito {
  id: string
  nome: string
  sequencia: number
  feito: boolean
}

export interface Dia {
  saudacao: string
  clima: string
  dataLonga: string
  dataCurta: string
  agora: string
  planejado: string
  livre: string
  tarefas: Tarefa[]
  agenda: Compromisso[]
  habitos: Habito[]
  resumo: string
  alertas: number
}
