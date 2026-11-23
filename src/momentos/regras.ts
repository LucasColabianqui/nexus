import { isoData } from '../dados/formato'
import type { EventoXp, LeituraJogador } from '../dados/jogador'
import type { Estado } from '../dados/loja'

/**
 * Momentos de recompensa (docs/MOVIMENTO.md, princípio 2: proporcional à importância). Tudo aqui é puro: o retrato do
 * que importa agora (`retratoDosMarcos`) e a diferença entre dois retratos (`momentosEntre`). A tela (Momentos.tsx)
 * só mostra o que sai daqui.
 *
 * Tamanhos:
 * - 1, pequeno: ganhou XP (um "+10 XP" sobe do Jogador no menu).
 * - 2, médio: meta do dia, missões da semana, conquista, recorde (um cartão no topo, 4 s, não interrompe).
 * - 3, grande: subir de nível (o Nó aparece no meio da tela; some com um toque).
 */

export type Importancia = 1 | 2 | 3

export interface Momento {
  id: string
  tipo: 'xp' | 'meta-do-dia' | 'missoes' | 'conquista' | 'recorde' | 'nivel'
  importancia: Importancia
  titulo: string
  descricao?: string
  xp?: number
  nivel?: number
}

export interface Conquista {
  id: string
  titulo: string
  descricao: string
  /** Quanto falta, para a lista do Jogador ("3 de 10"). */
  progresso: { feito: number; meta: number }
  alcancada: boolean
}

export interface RetratoDosMarcos {
  xpTotal: number
  nivel: number
  /** Tarefas do Hoje: feitas e total. */
  hojeFeitas: number
  hojeTotal: number
  missoesFeitas: number
  missoesTotal: number
  sequencia: number
  /** A maior sequência de dias com XP já feita (a de agora entra). */
  recorde: number
  conquistas: string[]
}

const contar = (eventos: EventoXp[], fonte: EventoXp['fonte']) => eventos.filter((e) => e.fonte === fonte && e.xp > 0).length

/** A maior sequência de dias seguidos com algum XP ganho, a partir dos eventos. */
export function maiorSequencia(eventos: EventoXp[]): number {
  const dias = [...new Set(eventos.filter((e) => e.xp > 0 && Number.isFinite(e.em) && e.fonte !== 'base').map((e) => isoData(new Date(e.em))))].sort()
  let maior = 0
  let atual = 0
  let antes: number | null = null
  for (const d of dias) {
    const t = Date.parse(`${d}T12:00:00Z`)
    atual = antes !== null && Math.round((t - antes) / 86_400_000) === 1 ? atual + 1 : 1
    maior = Math.max(maior, atual)
    antes = t
  }
  return maior
}

/** As conquistas do Jogador, todas (alcançadas e por alcançar), em ordem de dificuldade. */
export function conquistas(l: LeituraJogador, e: Estado): Conquista[] {
  const pomodoros = contar(l.eventos, 'pomodoro')
  const revisoes = contar(l.eventos, 'revisao')
  const tarefas = contar(l.eventos, 'tarefa')
  const materiais = (e.estudos.materiais ?? []).filter((m) => m.materiaId).length
  const recorde = Math.max(maiorSequencia(l.eventos), l.sequencia)
  const semanaCompleta = l.missoes.length > 0 && l.missoes.every((m) => m.feita)
  const c = (id: string, titulo: string, descricao: string, feito: number, meta: number): Conquista => ({
    id,
    titulo,
    descricao,
    progresso: { feito: Math.min(feito, meta), meta },
    alcancada: feito >= meta,
  })
  return [
    c('primeiro-fio', 'Primeiro fio', 'Concluir a primeira tarefa.', tarefas, 1),
    c('foco', 'Foco em blocos', 'Fechar 10 blocos de Pomodoro.', pomodoros, 10),
    c('revisor', 'Memória viva', 'Fazer 10 revisões espaçadas.', revisoes, 10),
    c('semana', 'Semana fechada', 'Cumprir todas as missões de uma semana.', semanaCompleta ? 1 : 0, 1),
    c('constancia-7', 'Sete dias de fio', 'Ganhar XP 7 dias seguidos.', recorde, 7),
    c('nivel-5', 'Nó firme', 'Chegar ao nível 5.', l.nivel, 5),
    c('estante', 'Estante arrumada', 'Organizar 10 materiais de estudo.', materiais, 10),
    c('nivel-10', 'Nó de aço', 'Chegar ao nível 10.', l.nivel, 10),
    c('constancia-30', 'Um mês de fio', 'Ganhar XP 30 dias seguidos.', recorde, 30),
  ]
}

export function retratoDosMarcos(l: LeituraJogador, e: Estado, hojeFeitas: number, hojeTotal: number): RetratoDosMarcos {
  return {
    xpTotal: l.xpTotal,
    nivel: l.nivel,
    hojeFeitas,
    hojeTotal,
    missoesFeitas: l.missoes.filter((m) => m.feita).length,
    missoesTotal: l.missoes.length,
    sequencia: l.sequencia,
    recorde: Math.max(maiorSequencia(l.eventos), l.sequencia),
    conquistas: conquistas(l, e)
      .filter((c) => c.alcancada)
      .map((c) => c.id),
  }
}

/** Um salto grande demais de uma vez (importar backup, começar do zero, outra aba): não é conquista, é troca de dados. */
const TROCA_DE_DADOS_XP = 400

/**
 * O que comemorar entre dois retratos, do maior para o menor. Nada quando os dados foram trocados (o XP caiu de
 * nível, ou saltou demais de uma vez) ou quando nada subiu.
 */
export function momentosEntre(a: RetratoDosMarcos, b: RetratoDosMarcos, nomes: (id: string) => string, base = 'm'): Momento[] {
  if (b.nivel < a.nivel || Math.abs(b.xpTotal - a.xpTotal) > TROCA_DE_DADOS_XP) return []
  const m: Momento[] = []
  if (b.nivel > a.nivel) {
    m.push({ id: `${base}-nivel-${b.nivel}`, tipo: 'nivel', importancia: 3, titulo: `Nível ${b.nivel}`, descricao: 'O Nó ficou mais forte. O XP do próximo nível começa agora.', nivel: b.nivel })
  }
  for (const id of b.conquistas.filter((x) => !a.conquistas.includes(x))) {
    m.push({ id: `${base}-conquista-${id}`, tipo: 'conquista', importancia: 2, titulo: `Conquista: ${nomes(id)}`, descricao: 'Ela fica na aba Jogador.' })
  }
  if (b.recorde > a.recorde && b.recorde >= 3 && b.sequencia === b.recorde) {
    m.push({ id: `${base}-recorde-${b.recorde}`, tipo: 'recorde', importancia: 2, titulo: `Novo recorde: ${b.recorde} dias seguidos`, descricao: 'A maior sequência de dias com XP até agora.' })
  }
  if (b.missoesTotal > 0 && b.missoesFeitas === b.missoesTotal && a.missoesFeitas < a.missoesTotal) {
    m.push({ id: `${base}-missoes`, tipo: 'missoes', importancia: 2, titulo: 'Missões da semana cumpridas', descricao: `As ${b.missoesTotal} missões estão feitas.` })
  }
  if (b.hojeTotal > 0 && b.hojeFeitas === b.hojeTotal && a.hojeFeitas < a.hojeTotal) {
    m.push({ id: `${base}-dia`, tipo: 'meta-do-dia', importancia: 2, titulo: 'Tudo feito por hoje', descricao: `As ${b.hojeTotal} tarefas do dia estão concluídas.` })
  }
  const ganho = b.xpTotal - a.xpTotal
  // O XP aparece sozinho só quando nada maior já está comemorando (o nível e o cartão já dizem que o XP subiu).
  if (ganho > 0 && !m.length) m.push({ id: `${base}-xp`, tipo: 'xp', importancia: 1, titulo: `+${ganho} XP`, xp: ganho })
  return m
}
