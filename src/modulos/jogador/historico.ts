import { dataCurta, diaAbrev, horaMin, isoData } from '../../dados/formato'
import type { EventoXp, LeituraJogador } from '../../dados/jogador'
import type { Estado } from '../../dados/loja'

/** Uma linha do histórico de evolução: de onde veio o XP, quando e quanto. */
export interface LinhaDoHistorico {
  id: string
  titulo: string
  detalhe: string
  xp: number
}

const FONTE: Record<EventoXp['fonte'], string> = {
  base: 'Começo',
  tarefa: 'Tarefa concluída',
  gasto: 'Gasto registrado',
  pomodoro: 'Bloco de Pomodoro',
  foco: 'Bloco de foco',
  cartao: 'Flashcard revisado',
  simulado: 'Simulado feito',
  revisao: 'Revisão feita',
  missao: 'Missão da semana',
  penalidade: 'Penalidade',
}

/** O nome do que gerou o XP, quando dá para achar (a tarefa, a revisão, o lançamento). */
function nomeDoItem(ev: EventoXp, e: Estado): string | undefined {
  const ref = ev.ref?.split('#')[0]
  if (!ref) return undefined
  if (ev.fonte === 'tarefa' || ev.fonte === 'penalidade' || ev.fonte === 'foco') return e.tarefas.itens.find((t) => t.id === ref)?.titulo
  if (ev.fonte === 'revisao') return e.estudos.revisoes.find((r) => r.id === ref)?.tema
  if (ev.fonte === 'gasto') return e.financas.lancamentos.find((l) => l.id === ref)?.descricao
  if (ev.fonte === 'pomodoro') {
    const s = e.estudos.sessoes.find((x) => x.id === ref) ?? (e.estudos.pomodoro?.sessaoId === ref ? e.estudos.pomodoro : undefined)
    return s ? e.estudos.materias.find((m) => m.id === s.materiaId)?.nome : undefined
  }
  if (ev.fonte === 'cartao') {
    const c = (e.estudos.cartoes ?? []).find((x) => x.id === ref)
    return c ? e.estudos.materias.find((m) => m.id === c.materiaId)?.nome : undefined
  }
  if (ev.fonte === 'simulado') {
    const sim = (e.estudos.simulados ?? []).find((x) => x.id === ref)
    return sim ? e.estudos.materias.find((m) => m.id === sim.materiaId)?.nome : undefined
  }
  if (ev.fonte === 'missao') return e.jogador.semana?.missoes.find((m) => m.id === ref)?.titulo
  return undefined
}

/** Os últimos acontecimentos de XP, do mais novo para o mais velho (sem o XP do começo). */
export function historicoDoXp(l: LeituraJogador, e: Estado, quantos = 8): LinhaDoHistorico[] {
  return l.eventos
    .filter((ev) => ev.fonte !== 'base' && Number.isFinite(ev.em) && ev.xp !== 0)
    .slice(-quantos)
    .reverse()
    .map((ev, i) => {
      const d = new Date(ev.em)
      const nome = nomeDoItem(ev, e)
      return {
        id: `${ev.fonte}-${ev.ref ?? i}-${ev.em}`,
        titulo: nome ? `${FONTE[ev.fonte]}: ${nome}` : FONTE[ev.fonte],
        detalhe: `${diaAbrev(isoData(d))} ${dataCurta(isoData(d))} · ${horaMin(d)}`,
        xp: ev.xp,
      }
    })
}
