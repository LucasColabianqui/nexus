import type { Acao } from './acoes'
import { adicionarDias, instante } from './formato'
import { atualizarItem, type Demo, type Versionado } from './tipos'

export type EtapaTarefa = 'pendente' | 'andamento' | 'concluida'
export type Prioridade = 'alta' | 'media' | 'baixa'

export interface Subtarefa {
  id: string
  titulo: string
  feita: boolean
}

/** Bloco de tempo da tarefa do agora: correndo (terminaEm) ou pausado (restanteSeg). */
export interface Bloco {
  terminaEm?: string
  restanteSeg?: number
}

export interface Tarefa extends Versionado {
  titulo: string
  /** Vínculo exibido no Elo: disciplina, área ou projeto. */
  area: string
  projeto?: string
  etapa: EtapaTarefa
  prioridade?: Prioridade
  /** Prazo 'YYYY-MM-DD'. Passou e não foi feita: atrasada ("há 2 dias"). */
  prazo?: string
  /** Hora marcada 'HH:MM'. */
  hora?: string
  duracaoMin?: number
  /** Está na lista do Hoje, na ordem proposta pelo assistente. */
  paraHoje: boolean
  ordemHoje?: number
  /** Motivo da posição na ordem ("Ana esperando", "antes das 19:00"). */
  motivo?: string
  subtarefas: Subtarefa[]
  quando?: string
  onde?: string
  notas?: string
  /** Ligada a um evento da agenda: a agenda do Hoje mostra só o evento. */
  eventoId?: string
  bloco?: Bloco
  feitaEm?: string
  /** Na lixeira desde (30 dias). */
  removidaEm?: string
  criadaPor: 'voce' | 'assistente' | 'captura'
  criadaEm: string
}

export interface EstadoTarefas {
  itens: Tarefa[]
}

export type AcaoTarefas =
  | { tipo: 'tarefas/criar'; tarefa: Tarefa }
  | { tipo: 'tarefas/atualizar'; id: string; patch: Partial<Tarefa> }
  /** Conclui. Se era a tarefa do agora, a próxima da ordem do Hoje assume o cartão, pausada. */
  | { tipo: 'tarefas/concluir'; id: string; em: string }
  | { tipo: 'tarefas/reabrir'; id: string }
  | { tipo: 'tarefas/mover'; id: string; etapa: EtapaTarefa }
  /** Manda para a lixeira (30 dias). */
  | { tipo: 'tarefas/remover'; id: string; em: string }
  | { tipo: 'tarefas/restaurar'; id: string }
  /** Apaga de vez. Só para desfazer uma criação. */
  | { tipo: 'tarefas/excluir'; id: string }
  | { tipo: 'tarefas/pausar'; id: string; em: string }
  | { tipo: 'tarefas/retomar'; id: string; em: string }
  | { tipo: 'tarefas/adiar'; id: string; para: string }
  | { tipo: 'tarefas/ordenarHoje'; ids: string[]; motivos?: Record<string, string> }
  | { tipo: 'tarefas/alternarSubtarefa'; id: string; subId: string }
  /** Volta itens a um retrato anterior (Desfazer de um toast). Só os ids do retrato mudam. */
  | { tipo: 'tarefas/restaurarRetrato'; itens: Tarefa[] }

const BLOCO_PADRAO_SEG = 25 * 60

function proximaDoHoje(itens: Tarefa[], excetoId: string): Tarefa | undefined {
  return itens
    .filter((t) => t.paraHoje && t.etapa === 'pendente' && !t.removidaEm && t.id !== excetoId)
    .sort((a, b) => (a.ordemHoje ?? 99) - (b.ordemHoje ?? 99))[0]
}

function restanteDe(bloco: Bloco | undefined, em: string): number {
  if (!bloco) return BLOCO_PADRAO_SEG
  if (bloco.terminaEm) return Math.max(0, Math.round((Date.parse(bloco.terminaEm) - Date.parse(em)) / 1000))
  return bloco.restanteSeg ?? BLOCO_PADRAO_SEG
}

export function reduzirTarefas(s: EstadoTarefas, a: Acao): EstadoTarefas {
  switch (a.tipo) {
    case 'tarefas/criar':
      return s.itens.some((t) => t.id === a.tarefa.id) ? s : { itens: [...s.itens, a.tarefa] }
    case 'tarefas/atualizar':
      return { itens: atualizarItem(s.itens, a.id, a.patch) }
    case 'tarefas/concluir': {
      const alvo = s.itens.find((t) => t.id === a.id)
      if (!alvo || alvo.etapa === 'concluida') return s
      let itens = atualizarItem(s.itens, a.id, { etapa: 'concluida', feitaEm: a.em, bloco: undefined })
      if (alvo.etapa === 'andamento' && alvo.paraHoje) {
        const prox = proximaDoHoje(itens, a.id)
        if (prox) itens = atualizarItem(itens, prox.id, { etapa: 'andamento', bloco: { restanteSeg: (prox.duracaoMin ?? 25) * 60 } })
      }
      return { itens }
    }
    case 'tarefas/reabrir':
      return { itens: atualizarItem(s.itens, a.id, { etapa: 'pendente', feitaEm: undefined }) }
    case 'tarefas/mover':
      return { itens: atualizarItem(s.itens, a.id, (t) => ({ etapa: a.etapa, feitaEm: a.etapa === 'concluida' ? t.feitaEm : undefined })) }
    case 'tarefas/remover':
      return { itens: atualizarItem(s.itens, a.id, { removidaEm: a.em }) }
    case 'tarefas/restaurar':
      return { itens: atualizarItem(s.itens, a.id, { removidaEm: undefined }) }
    case 'tarefas/excluir':
      return { itens: s.itens.filter((t) => t.id !== a.id) }
    case 'tarefas/pausar':
      return { itens: atualizarItem(s.itens, a.id, (t) => ({ bloco: { restanteSeg: restanteDe(t.bloco, a.em) } })) }
    case 'tarefas/retomar':
      return {
        itens: atualizarItem(s.itens, a.id, (t) => ({
          bloco: { terminaEm: new Date(Date.parse(a.em) + restanteDe(t.bloco, a.em) * 1000).toISOString() },
        })),
      }
    case 'tarefas/adiar':
      return { itens: atualizarItem(s.itens, a.id, { prazo: a.para, paraHoje: false, ordemHoje: undefined, etapa: 'pendente', bloco: undefined }) }
    case 'tarefas/ordenarHoje': {
      let itens = s.itens
      a.ids.forEach((id, i) => {
        itens = atualizarItem(itens, id, { paraHoje: true, ordemHoje: i + 1, ...(a.motivos?.[id] ? { motivo: a.motivos[id] } : {}) })
      })
      return { itens }
    }
    case 'tarefas/alternarSubtarefa':
      return {
        itens: atualizarItem(s.itens, a.id, (t) => ({ subtarefas: t.subtarefas.map((st) => (st.id === a.subId ? { ...st, feita: !st.feita } : st)) })),
      }
    case 'tarefas/restaurarRetrato': {
      const porId = new Map(a.itens.map((t) => [t.id, t]))
      const restantes = s.itens.filter((t) => !porId.has(t.id))
      const atuais = new Map(s.itens.map((t) => [t.id, t]))
      // A versão continua subindo: o retrato volta o conteúdo, não o histórico.
      const voltaram = a.itens.map((t) => ({ ...t, versao: (atuais.get(t.id)?.versao ?? t.versao) + 1 }))
      return { itens: [...restantes, ...voltaram] }
    }
    default:
      return s
  }
}

// ---------------------------------------------------------------- dados de exemplo (os do Figma)

const HOJE = '2026-11-17'
const em = (data: string, hora: string) => new Date(instante(data, hora)).toISOString()

function base(p: Partial<Tarefa> & Pick<Tarefa, 'id' | 'titulo' | 'area'>): Tarefa {
  return { versao: 1, etapa: 'pendente', paraHoje: false, subtarefas: [], criadaPor: 'voce', criadaEm: em('2026-11-10', '09:00'), ...p }
}

const subtarefasLista3: Subtarefa[] = [
  { id: 's1', titulo: 'Exercícios 1 a 4', feita: true },
  { id: 's2', titulo: 'Exercícios 5 a 8', feita: true },
  { id: 's3', titulo: 'Exercícios 9 a 12', feita: false },
  { id: 's4', titulo: 'Conferir gabarito', feita: false },
  { id: 's5', titulo: 'Anotar dúvidas para o plantão', feita: false },
]

export function tarefasDeExemplo(demo: Demo): EstadoTarefas {
  const doDia: Tarefa[] = [
    base({ id: 't-lista3', titulo: 'Revisar lista 3 de Cálculo II', area: 'Cálculo II', etapa: 'andamento', prazo: HOJE, hora: '08:00', duracaoMin: 90, paraHoje: true, ordemHoje: 0, motivo: 'vence hoje', subtarefas: subtarefasLista3, bloco: { terminaEm: new Date(instante(HOJE, '14:56') + 10_000).toISOString() } }),
    base({ id: 't-fisica', titulo: 'Entregar resumo de Física II', area: 'Física II', prazo: adicionarDias(HOJE, -2), duracaoMin: 45, paraHoje: true, ordemHoje: 1, prioridade: 'alta' }),
    base({ id: 't-ana', titulo: 'Reunião de alinhamento com a Ana', area: 'Estágio', prazo: HOJE, hora: '14:30', duracaoMin: 60, paraHoje: true, ordemHoje: 2, motivo: 'Ana esperando', eventoId: 'e-ana-ter' }),
    base({ id: 't-jantar', titulo: 'Comprar ingredientes do jantar', area: 'Casa', prazo: HOJE, duracaoMin: 20, paraHoje: true, ordemHoje: 3, motivo: 'antes das 19:00' }),
    base({ id: 't-algo', titulo: 'Ler capítulo 4 de Algoritmos', area: 'Algoritmos', prazo: HOJE, hora: '19:30', duracaoMin: 45, paraHoje: true, ordemHoje: 4, motivo: 'prova em 4 dias', criadaPor: 'assistente' }),
    base({ id: 't-relatorio', titulo: 'Enviar relatório semanal do estágio', area: 'Estágio', etapa: 'concluida', prazo: HOJE, duracaoMin: 40, paraHoje: true, feitaEm: em(HOJE, '08:40') }),
    base({ id: 't-boleto', titulo: 'Pagar boleto da faculdade', area: 'Casa', etapa: 'concluida', prazo: HOJE, duracaoMin: 20, paraHoje: true, feitaEm: em(HOJE, '09:15') }),
  ]
  // Fora do Hoje: a sessão de estudo de quarta, que a decisão do "Monte meu dia" pode mover ou encurtar.
  const semana: Tarefa[] = [
    base({ id: 't-estudo-qua', titulo: 'Estudar Algoritmos', area: 'Algoritmos', prazo: adicionarDias(HOJE, 1), hora: '10:00', duracaoMin: 60 }),
  ]

  if (demo === 'vazio') return { itens: semana }
  if (demo === 'concluido') {
    const horas = ['10:30', '11:50', '13:10', '15:20', '16:45', '08:40', '09:15']
    return {
      itens: [
        ...doDia.map((t, i) => ({ ...t, etapa: 'concluida' as const, bloco: undefined, feitaEm: em(HOJE, horas[i]) })),
        ...semana,
      ],
    }
  }
  return { itens: [...doDia, ...semana] }
}
