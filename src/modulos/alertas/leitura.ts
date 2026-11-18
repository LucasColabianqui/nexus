/**
 * Leituras puras da tela de Alertas: o que mostrar, em que grupo, com que hora e com que fólio.
 * As regras de cada alerta ficam em src/dados/alertas.ts.
 */
import { gerarAlertas, type Alerta } from '../../dados/alertas'
import { diaAbrev, horaMin, isoData } from '../../dados/formato'
import type { Estado } from '../../dados/loja'

export type Filtro = 'todos' | 'naoLidos' | 'lembretes'

export const FILTROS: readonly { valor: Filtro; rotulo: string }[] = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'naoLidos', rotulo: 'Não lidos' },
  { valor: 'lembretes', rotulo: 'Lembretes' },
]

export interface AlertaNaTela extends Alerta {
  lido: boolean
  /** Hoje: 'HH:MM'; nos outros dias: 'seg', 'dom'. */
  quando: string
  /** Para o <time>: 'YYYY-MM-DDTHH:MM' em Recife. */
  quandoIso: string
}

export interface GrupoAlertas {
  id: 'hoje' | 'semana'
  titulo: string
  alertas: AlertaNaTela[]
}

export interface LeituraAlertas {
  /** Todos os alertas da semana, do mais novo para o mais antigo. */
  todos: AlertaNaTela[]
  naoLidos: number
}

export function lerAlertas(e: Estado, agora: Date): LeituraAlertas {
  const hoje = isoData(agora)
  const lidos = new Set(e.alertas.lidos)
  const todos = gerarAlertas(e, agora).map((a): AlertaNaTela => {
    const d = new Date(a.em)
    const dia = isoData(d)
    return { ...a, lido: lidos.has(a.id), quando: dia === hoje ? horaMin(d) : diaAbrev(dia), quandoIso: `${dia}T${horaMin(d)}` }
  })
  return { todos, naoLidos: todos.filter((a) => !a.lido).length }
}

export function filtrar(lista: readonly AlertaNaTela[], filtro: Filtro): AlertaNaTela[] {
  if (filtro === 'naoLidos') return lista.filter((a) => !a.lido)
  if (filtro === 'lembretes') return lista.filter((a) => a.lembrete)
  return [...lista]
}

/** Hoje e Esta semana (os 6 dias antes), na ordem da lista. Grupo sem alerta não aparece. */
export function agrupar(lista: readonly AlertaNaTela[], hoje: string): GrupoAlertas[] {
  const deHoje = lista.filter((a) => isoData(new Date(a.em)) === hoje)
  const antes = lista.filter((a) => isoData(new Date(a.em)) !== hoje)
  const grupos: GrupoAlertas[] = [
    { id: 'hoje', titulo: 'Hoje', alertas: deHoje },
    { id: 'semana', titulo: 'Esta semana', alertas: antes },
  ]
  return grupos.filter((g) => g.alertas.length > 0)
}

const naoLidosTexto = (n: number) => (n === 1 ? '1 não lido' : `${n} não lidos`)

/** Fólio do cabeçalho: '3 não lidos · 5 nesta semana' (no celular, só a primeira parte). */
export function folioAlertas(l: LeituraAlertas, celular: boolean): string {
  const total = l.todos.length
  if (total === 0) return 'nada novo'
  const primeira = l.naoLidos ? naoLidosTexto(l.naoLidos) : 'tudo lido'
  return celular ? primeira : `${primeira} · ${total} nesta semana`
}

/** Mensagem do toast do "Marcar todos como lidos". */
export const textoMarcados = (n: number) => (n === 1 ? '1 alerta marcado como lido.' : `${n} alertas marcados como lidos.`)
