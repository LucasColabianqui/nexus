import type { Estado } from '../../dados/loja'
import {
  BLOCOS_POR_CICLO,
  blocoNoCiclo,
  duracaoDaFase,
  ehPausaLonga,
  FOCO_SEG,
  minutosNaSemana,
  provasMarcadas,
  RAPIDO_SEG,
  restanteDaFase,
  revisoesDeHoje,
  type EstadoEstudos,
  type Pomodoro,
  type ProvaMarcada,
  type Revisao,
} from '../../dados/estudos'
import { dataCurta, diaAbrev, duracao, isoData } from '../../dados/formato'
import type { EstadoTimer } from './Timer'

/** Leituras da tela de Estudos: tudo o que vira texto sai daqui (puro, a partir da loja e do relógio). */

const minuscula = (t: string) => t.charAt(0).toLocaleLowerCase('pt-BR') + t.slice(1)

/** '0h', '45 min', '4h', '5h30' */
export const horas = (min: number) => (min <= 0 ? '0h' : duracao(min))

export function nomeDaMateria(s: EstadoEstudos, id: string): string {
  return s.materias.find((m) => m.id === id)?.nome ?? 'Matéria removida'
}

/** "Física II · revisão de 7 dias" */
export function contextoRevisao(s: EstadoEstudos, r: Revisao): string {
  return `${nomeDaMateria(s, r.materiaId)} · revisão de ${r.intervalo} ${r.intervalo === 1 ? 'dia' : 'dias'}`
}

/** "3 dias", "amanhã", "hoje" */
export function contagemProva(dias: number): string {
  if (dias <= 0) return 'hoje'
  if (dias === 1) return 'amanhã'
  return `${dias} dias`
}

/** "sex 20/11 · 08:00 · Sala C3" (o local como foi escrito, igual na aba Provas). */
export function quandoProva(p: ProvaMarcada): string {
  const { data, inicio, local } = p.evento
  return [`${diaAbrev(data)} ${dataCurta(data)}`, inicio, local ?? null].filter(Boolean).join(' · ')
}

/** "6,5 de 10" */
export function notaSimulado(nota: number, total: number): string {
  const f = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
  return `${f(nota)} de ${f(total)}`
}

export interface LeituraEstudos {
  hoje: string
  materias: { id: string; nome: string; feitoMin: number; metaMin: number }[]
  totalMin: number
  metaMin: number
  revisoesHoje: Revisao[]
  /** Revisões feitas hoje (para o "3 feitas hoje" quando não sobra nenhuma). */
  feitasHoje: number
  provas: ProvaMarcada[]
  proxima?: ProvaMarcada
  /** Desktop: "12h30 de 20h na semana · prova em 3 dias". Celular: "12h30 de 20h". */
  folio: string
  folioCurto: string
}

export function lerEstudos(e: Estado, agoraMs: number): LeituraEstudos {
  const s = e.estudos
  const hoje = isoData(new Date(agoraMs))
  const porMateria = minutosNaSemana(s, hoje)
  const materias = s.materias.map((m) => ({ id: m.id, nome: m.nome, feitoMin: porMateria.get(m.id) ?? 0, metaMin: m.metaSemanaMin }))
  const totalMin = materias.reduce((t, m) => t + m.feitoMin, 0)
  const metaMin = materias.reduce((t, m) => t + m.metaMin, 0)
  const provas = provasMarcadas(s, e.agenda.eventos, agoraMs)
  const proxima = provas[0]
  const semana = metaMin > 0 ? `${horas(totalMin)} de ${horas(metaMin)}` : `${horas(totalMin)} na semana`
  const prova = proxima ? (proxima.dias <= 1 ? `prova ${contagemProva(proxima.dias)}` : `prova em ${proxima.dias} dias`) : 'nenhuma prova marcada'
  const feitasHoje = s.revisoes.reduce((n, r) => n + r.feitas.filter((f) => isoData(new Date(f.feitaEm)) === hoje).length, 0)
  return {
    hoje,
    materias,
    totalMin,
    metaMin,
    revisoesHoje: revisoesDeHoje(s, hoje),
    feitasHoje,
    provas,
    proxima,
    folio: `${semana}${metaMin > 0 ? ' na semana' : ''} · ${prova}`,
    folioCurto: semana,
  }
}

// ---------------------------------------------------------------- Pomodoro

export type ModoPomodoro = 'parado' | 'rodando' | 'pausado' | 'pausa' | 'pausaAcabou'

export interface VistaPomodoro {
  modo: ModoPomodoro
  estadoTimer: EstadoTimer
  /** Rótulo pequeno acima ("Pomodoro", "Pausa curta"). */
  rotulo: string
  /** "Cálculo II · lista 3" ou "Bloco 2 de 4 concluído". */
  titulo: string
  restanteSeg: number
  totalSeg: number
  /** Legenda dentro do timer ("foco · bloco 2 de 4"). */
  legenda: string
  sugestao?: string
  rapido: boolean
}

export interface ItemDepois {
  icone: string
  titulo: string
  descricao: string
}

/** O que vem na volta da pausa: a primeira revisão de hoje ou o próximo bloco. */
function proximoPasso(s: EstadoEstudos, hoje: string, proxBloco: number): { frase: string; item: ItemDepois } {
  const r = revisoesDeHoje(s, hoje)[0]
  if (r) {
    return {
      frase: `revisar ${minuscula(r.tema)}`,
      item: { icone: 'repetir', titulo: `Revisar ${minuscula(r.tema)}`, descricao: `${nomeDaMateria(s, r.materiaId)} · ${duracao(r.duracaoMin)}` },
    }
  }
  const materia = s.pomodoro ? nomeDaMateria(s, s.pomodoro.materiaId) : s.foco ? nomeDaMateria(s, s.foco.materiaId) : ''
  const n = blocoNoCiclo(proxBloco)
  return {
    frase: `bloco ${n} de ${BLOCOS_POR_CICLO}`,
    item: { icone: 'relogio', titulo: `Bloco ${n} de ${BLOCOS_POR_CICLO}`, descricao: [materia, duracao(FOCO_SEG / 60)].filter(Boolean).join(' · ') },
  }
}

const tituloDoFoco = (s: EstadoEstudos, materiaId: string, assunto?: string) => [nomeDaMateria(s, materiaId), assunto].filter(Boolean).join(' · ')

function descricaoPausa(longa: boolean) {
  return longa ? '15 min · saia da cadeira e caminhe' : '5 min · levante e beba água'
}

/** Como o Pomodoro aparece agora: o timer, os textos e a sugestão da pausa. `rapido` vale para o "parado". */
export function vistaDoPomodoro(s: EstadoEstudos, agoraMs: number, rapido = false): VistaPomodoro | null {
  const p = s.pomodoro
  const hoje = isoData(new Date(agoraMs))
  if (!p) {
    if (!s.foco) return null
    const total = rapido ? RAPIDO_SEG : FOCO_SEG
    return {
      modo: 'parado',
      estadoTimer: 'parado',
      rotulo: 'Pomodoro',
      titulo: tituloDoFoco(s, s.foco.materiaId, s.foco.assunto),
      restanteSeg: total,
      totalSeg: total,
      legenda: 'foco · pronto para começar',
      rapido,
    }
  }
  const restante = restanteDaFase(p, agoraMs)
  const total = duracaoDaFase(p)
  const n = blocoNoCiclo(p.bloco)
  if (p.fase === 'foco') {
    const pausado = !p.terminaEm
    return {
      modo: pausado ? 'pausado' : 'rodando',
      estadoTimer: pausado ? 'pausado' : 'rodando',
      rotulo: 'Pomodoro',
      titulo: tituloDoFoco(s, p.materiaId, p.assunto),
      restanteSeg: restante,
      totalSeg: total,
      legenda: pausado ? 'pausado' : `foco · bloco ${n} de ${BLOCOS_POR_CICLO}`,
      rapido: !!p.rapido,
    }
  }
  const longa = ehPausaLonga(p.bloco)
  const acabou = restante <= 0
  const prox = proximoPasso(s, hoje, p.bloco + 1)
  const minutos = longa ? 15 : 5
  return {
    modo: acabou ? 'pausaAcabou' : 'pausa',
    estadoTimer: 'pausa',
    rotulo: acabou ? 'A pausa acabou' : longa ? 'Pausa longa' : 'Pausa curta',
    titulo: `Bloco ${n} de ${BLOCOS_POR_CICLO} ${p.ultimoFoco === 'interrompido' ? 'interrompido' : 'concluído'}`,
    restanteSeg: restante,
    totalSeg: total,
    legenda: acabou ? `hora do bloco ${blocoNoCiclo(p.bloco + 1)} de ${BLOCOS_POR_CICLO}` : `pausa · depois, bloco ${blocoNoCiclo(p.bloco + 1)} de ${BLOCOS_POR_CICLO}`,
    sugestao: acabou
      ? undefined
      : longa
        ? `Ciclo de ${BLOCOS_POR_CICLO} blocos completo. Saia da cadeira, caminhe e beba água por ${minutos} min. Na volta: ${prox.frase}.`
        : `Levante, beba água e olhe para longe por ${minutos} min. Na volta: ${prox.frase}.`,
    rapido: !!p.rapido,
  }
}

/** A fila "Depois" da tela do Pomodoro: a pausa (durante o foco) e o que vem na volta. */
export function filaDepois(s: EstadoEstudos, agoraMs: number): ItemDepois[] {
  const p = s.pomodoro
  const hoje = isoData(new Date(agoraMs))
  if (!p) return s.foco ? [proximoPasso(s, hoje, 1).item].filter((i) => i.icone === 'repetir') : []
  const prox = proximoPasso(s, hoje, p.bloco + 1).item
  if (p.fase === 'foco') {
    const longa = ehPausaLonga(p.bloco)
    return [{ icone: 'pausar', titulo: longa ? 'Pausa longa' : 'Pausa curta', descricao: descricaoPausa(longa) }, prox]
  }
  return [prox]
}

/** O texto do toast ao encerrar (e se há o que registrar). */
export function mensagemDaSessao(s: EstadoEstudos, p: Pomodoro, minutos: number): string {
  return minutos >= 1
    ? `Sessão registrada: ${duracao(minutos)} de ${nomeDaMateria(s, p.materiaId)}.`
    : 'Sessão encerrada. Nada foi registrado: menos de 1 min de foco.'
}
