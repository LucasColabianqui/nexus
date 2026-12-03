/** Leituras do Hoje a partir da loja: o que entra no cartão Agora, na lista, na agenda do dia e no fólio. */
import type { Evento } from '../dados/agenda'
import { atraso, dataCurta, diasEntre, duracao, horaMin, instante, isoData, paraMinutos } from '../dados/formato'
import type { Estado } from '../dados/loja'
import type { Tarefa } from '../dados/tarefas'
import type { TarefaNaLista } from '../componentes/Tarefa'

export function naLista(t: Tarefa, hoje: string): TarefaNaLista {
  const dias = t.prazo && t.etapa !== 'concluida' ? diasEntre(t.prazo, hoje) : 0
  return {
    id: t.id,
    titulo: t.titulo,
    elo: t.area,
    motivo: t.motivo,
    atraso: dias > 0 ? atraso(dias) : undefined,
    // A hora e a duração, para a soma do "Planejado" bater com o que se vê na lista ("14:30 · 1h").
    hora: t.hora && t.duracaoMin && t.etapa !== 'concluida' ? `${t.hora} · ${duracao(t.duracaoMin)}` : (t.hora ?? (t.duracaoMin ? duracao(t.duracaoMin) : undefined)),
    duracao: t.duracaoMin ? duracao(t.duracaoMin) : undefined,
    feita: t.etapa === 'concluida',
    feitaAs: t.feitaEm ? horaMin(new Date(t.feitaEm)) : undefined,
    subtarefas: t.subtarefas.length ? { feitas: t.subtarefas.filter((s) => s.feita).length, total: t.subtarefas.length } : undefined,
  }
}

export function lerHoje(e: Estado, agora: Date) {
  const hoje = isoData(agora)
  const doDia = e.tarefas.itens.filter((t) => t.paraHoje && !t.removidaEm)
  const agoraT = doDia.find((t) => t.etapa === 'andamento')
  const pendentes = doDia.filter((t) => t.etapa === 'pendente' || (t.etapa === 'andamento' && t !== agoraT)).sort((a, b) => (a.ordemHoje ?? 99) - (b.ordemHoje ?? 99))
  const feitas = doDia.filter((t) => t.etapa === 'concluida').sort((a, b) => (a.feitaEm ?? '').localeCompare(b.feitaEm ?? ''))
  // "Planejado" = todas as tarefas do Hoje (as feitas também: o plano do dia). O que falta é o que ainda está aberto.
  const planejadoMin = doDia.reduce((s, t) => s + (t.duracaoMin ?? 0), 0)
  const feitasMin = feitas.reduce((s, t) => s + (t.duracaoMin ?? 0), 0)
  return { hoje, doDia, agora: agoraT, pendentes, feitas, planejadoMin, feitasMin, faltaMin: planejadoMin - feitasMin }
}

export interface ItemAgenda {
  id: string
  hora: string
  titulo: string
  descricao: string
  icone: 'calendario' | 'lista'
  /** Já começou (o marcador de agora vem depois dele). */
  comecou: boolean
}

/**
 * Agenda do dia no Hoje: eventos de hoje que ainda não acabaram + tarefas com hora marcada que não estejam
 * ligadas a um evento (para não repetir "Reunião com a Ana"), em ordem de horário.
 */
export function agendaDoDia(e: Estado, agora: Date): ItemAgenda[] {
  const hoje = isoData(agora)
  const ms = agora.getTime()
  // Dia inteiro: no topo, sem horário ("dia todo").
  const diaTodo = e.agenda.eventos
    .filter((ev: Evento) => ev.data === hoje && ev.diaInteiro)
    .map((ev) => ({
      id: ev.id,
      hora: 'dia todo',
      titulo: ev.titulo,
      descricao: `${ev.local ?? (ev.origem === 'google' ? 'Google Calendar' : 'Nexus')} · dia inteiro`,
      icone: 'calendario' as const,
      comecou: true,
    }))
  const eventos = e.agenda.eventos
    .filter((ev: Evento) => ev.data === hoje && !ev.diaInteiro && instante(ev.data, ev.fim) > ms)
    .map((ev) => {
      const min = paraMinutos(ev.fim) - paraMinutos(ev.inicio)
      return {
        id: ev.id,
        hora: ev.inicio,
        titulo: ev.titulo,
        descricao: ev.semFim ? (ev.local ?? (ev.origem === 'google' ? 'Google Calendar' : 'Nexus')) : `${ev.local ?? (ev.origem === 'google' ? 'Google Calendar' : 'Nexus')} · ${duracao(min)}`,
        icone: 'calendario' as const,
        comecou: instante(ev.data, ev.inicio) <= ms,
      }
    })
  // Tarefa com hora entra se vence hoje ou se foi encaixada no Hoje (ex.: um atrasado que o assistente pôs às 15:30).
  const tarefas = e.tarefas.itens
    .filter((t) => (t.prazo === hoje || t.paraHoje) && t.hora && !t.eventoId && t.etapa !== 'concluida' && !t.removidaEm)
    .filter((t) => instante(hoje, t.hora!) + (t.duracaoMin ?? 0) * 60_000 > ms)
    .map((t) => ({
      id: t.id,
      hora: t.hora!,
      titulo: t.titulo,
      descricao: `tarefa${t.duracaoMin ? ` · ${duracao(t.duracaoMin)}` : ''}`,
      icone: 'lista' as const,
      comecou: instante(hoje, t.hora!) <= ms,
    }))
  return [...diaTodo, ...[...eventos, ...tarefas].sort((a, b) => a.hora.localeCompare(b.hora))]
}

/** Resumo do assistente no Hoje (só lê; mudar é sempre por proposta). */
export function resumoDoDia(e: Estado, agora: Date): string {
  const { pendentes, feitas, doDia, planejadoMin, faltaMin, hoje } = lerHoje(e, agora)
  const livre = e.config.livreMin
  if (doDia.length === 0) {
    // Conta só os compromissos que ainda vêm (como o card Agenda ao lado): os que já passaram não são "você tem".
    const comHora = e.agenda.eventos.filter((ev) => ev.data === hoje && !ev.diaInteiro)
    const n = comHora.filter((ev) => instante(ev.data, ev.fim) > agora.getTime()).length
    const compromissos = n
      ? `Você ainda tem ${n} ${n === 1 ? 'compromisso' : 'compromissos'} hoje`
      : comHora.length
        ? 'Os compromissos de hoje já passaram'
        : 'Você não tem compromissos hoje'
    const abertas = e.tarefas.itens.some((t) => t.etapa !== 'concluida' && !t.removidaEm)
    const convite = abertas ? 'posso montar o dia com as tarefas da semana' : 'capture o que precisa fazer e eu organizo o dia'
    return `Nada planejado ainda. ${compromissos} e cerca de ${duracao(livre)} livres; ${convite}.`
  }
  if (feitas.length === doDia.length) return `Você fechou as ${doDia.length} tarefas de ${dataCurta(hoje)}. Quer que eu monte o dia de amanhã?`
  const atrasada = pendentes.find((t) => t.prazo && diasEntre(t.prazo, hoje) > 0)
  const proximoEvento = agendaDoDia(e, agora).find((i) => i.icone === 'calendario')
  const falta = feitas.length ? ` (faltam ${duracao(faltaMin)})` : ''
  const aperto =
    planejadoMin > livre * 0.8
      ? `Dia apertado: ${duracao(planejadoMin)} planejadas para ${duracao(livre)} livres${falta}.`
      : `${duracao(planejadoMin)} planejadas para ${duracao(livre)} livres${falta}.`
  const partes = [aperto]
  if (atrasada) {
    const d = diasEntre(atrasada.prazo!, hoje)
    partes.push(`${atrasada.titulo.replace(/^Entregar /, 'O ')} está ${d === 1 ? '1 dia' : `${d} dias`} atrasado${proximoEvento ? `; dá para encaixar antes de “${proximoEvento.titulo}” (${proximoEvento.hora})` : ''}.`)
  }
  return partes.join(' ')
}
