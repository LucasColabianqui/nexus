/**
 * Tempo livre de um dia, lido da loja: o que está ocupado (eventos e tarefas com hora) e as lacunas entre eles.
 * Puro: recebe o estado e o "agora"; o simulador usa isso para que toda proposta caia em horário livre de verdade.
 */
import { dataCurta, diaAbrev, diaDaSemana, duracao, horaMin, isoData, paraHhmm, paraMinutos } from '../dados/formato'
import type { Estado } from '../dados/loja'
import type { Tarefa } from '../dados/tarefas'

/** Janela do dia em que o assistente encaixa coisas (08:00 às 22:00). */
export const INICIO_DIA = 8 * 60
export const FIM_DIA = 22 * 60
/** Menor bloco que vale a pena propor. */
export const BLOCO_MINIMO = 30

export interface Intervalo {
  ini: number
  fim: number
  /** Quem ocupa: evento ou tarefa (para dizer "a reunião ocupa o horário do estudo"). */
  origem: 'evento' | 'tarefa' | 'agora'
  id: string
  titulo: string
}

export interface Lacuna {
  ini: number
  fim: number
}

const NOMES_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** 'terça' */
export function nomeDoDia(iso: string): string {
  return NOMES_DIA[diaDaSemana(iso)]
}

/** Sábado e domingo são masculinos ("no sábado", "seu domingo"); os outros, femininos ("na quarta"). */
const masculino = (iso: string) => [0, 6].includes(diaDaSemana(iso))

/** 'na quarta' · 'no sábado' */
export function noDia(iso: string): string {
  return `${masculino(iso) ? 'no' : 'na'} ${nomeDoDia(iso)}`
}

/** 'na sua quarta' · 'no seu sábado' */
export function naSuaDia(iso: string): string {
  return `${masculino(iso) ? 'no seu' : 'na sua'} ${nomeDoDia(iso)}`
}

/** 'sua quarta' · 'seu sábado' */
export function seuDia(iso: string): string {
  return `${masculino(iso) ? 'seu' : 'sua'} ${nomeDoDia(iso)}`
}

/** 'a sua quarta já está montada' · 'o seu sábado já está montado' */
export function diaMontado(iso: string): string {
  return masculino(iso) ? `o seu ${nomeDoDia(iso)} já está montado` : `a sua ${nomeDoDia(iso)} já está montada`
}

/** Primeira letra maiúscula. */
export const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/**
 * Dia em que a tarefa ocupa a agenda: a que está no Hoje (paraHoje) ocupa hoje, mesmo com o prazo vencido
 * (o prazo continua sendo o vencimento); as outras, o dia do prazo.
 */
export function diaNaAgenda(t: Tarefa, hoje: string): string | undefined {
  return t.paraHoje ? hoje : t.prazo
}

/** Arredonda para cima no múltiplo de 15 min (14:32 → 14:45). */
export function arredondar15(min: number): number {
  return Math.ceil(min / 15) * 15
}

/** Tarefa que conta na agenda: não está na lixeira nem concluída. */
const ativa = (t: Tarefa) => !t.removidaEm && t.etapa !== 'concluida'

/** Intervalo de uma tarefa com hora (sem duração, conta 30 min). */
export function intervaloDaTarefa(t: Tarefa): Intervalo | null {
  if (!t.hora) return null
  const ini = paraMinutos(t.hora)
  return { ini, fim: ini + (t.duracaoMin ?? 30), origem: 'tarefa', id: t.id, titulo: t.titulo }
}

/**
 * O que ocupa o dia: eventos da agenda (Google e Nexus), tarefas com hora marcada (as do Hoje ocupam hoje)
 * e `extras` (horários já reservados por outras opções da mesma proposta).
 * Hoje, o que já passou e o bloco que está correndo agora também contam como ocupados.
 */
export function ocupados(e: Estado, dia: string, agora: Date, ignorar: ReadonlySet<string> = new Set(), extras: readonly Intervalo[] = []): Intervalo[] {
  const hoje = isoData(agora)
  const lista: Intervalo[] = [...extras]
  for (const ev of e.agenda.eventos) {
    // Dia inteiro (feriado, aniversário) não ocupa horário.
    if (ev.data !== dia || ev.diaInteiro || ignorar.has(ev.id)) continue
    lista.push({ ini: paraMinutos(ev.inicio), fim: paraMinutos(ev.fim), origem: 'evento', id: ev.id, titulo: ev.titulo })
  }
  for (const t of e.tarefas.itens) {
    if (!ativa(t) || diaNaAgenda(t, hoje) !== dia || ignorar.has(t.id)) continue
    const i = intervaloDaTarefa(t)
    if (i) lista.push(i)
  }
  if (dia === hoje) {
    const agoraMin = paraMinutos(horaMin(agora))
    lista.push({ ini: 0, fim: agoraMin, origem: 'agora', id: 'agora', titulo: 'agora' })
    const correndo = e.tarefas.itens.find((t) => ativa(t) && t.etapa === 'andamento' && t.bloco?.terminaEm)
    // O bloco que corre agora ocupa até terminar; um bloco que já terminou (ou a tarefa que a proposta está tirando
    // daqui) não ocupa nada: senão viraria um intervalo ao contrário ("15:14–14:56").
    if (correndo?.bloco?.terminaEm && !ignorar.has(correndo.id)) {
      const termina = new Date(correndo.bloco.terminaEm)
      const fim = paraMinutos(horaMin(termina))
      if (isoData(termina) === dia && fim > agoraMin) {
        lista.push({ ini: agoraMin, fim, origem: 'tarefa', id: correndo.id, titulo: correndo.titulo })
      }
    }
  }
  return lista.sort((a, b) => a.ini - b.ini)
}

/** Lacunas livres do dia, dentro da janela de 08:00 às 22:00, começando em horários redondos (de 15 em 15 min). */
export function lacunas(e: Estado, dia: string, agora: Date, ignorar?: ReadonlySet<string>, extras?: readonly Intervalo[]): Lacuna[] {
  const ocup = ocupados(e, dia, agora, ignorar, extras)
  const livres: Lacuna[] = []
  let cursor = INICIO_DIA
  for (const o of ocup) {
    if (o.fim <= cursor) continue
    const ini = arredondar15(cursor)
    if (o.ini > ini) livres.push({ ini, fim: Math.min(o.ini, FIM_DIA) })
    cursor = Math.max(cursor, o.fim)
  }
  const ini = arredondar15(cursor)
  if (ini < FIM_DIA) livres.push({ ini, fim: FIM_DIA })
  return livres.filter((l) => l.fim - l.ini > 0)
}

/** Primeiro horário em que cabem `duracao` minutos, a partir de `aPartirDe` (minutos), ou null. */
export function primeiroEncaixe(livres: Lacuna[], duracao: number, aPartirDe = 0): number | null {
  for (const l of livres) {
    const ini = Math.max(l.ini, arredondar15(aPartirDe))
    if (l.fim - ini >= duracao) return ini
  }
  return null
}

/** O intervalo [ini, fim) está todo livre? */
export function estaLivre(livres: Lacuna[], ini: number, fim: number): boolean {
  return livres.some((l) => l.ini <= ini && l.fim >= fim)
}

/** Tarefas do dia que contam no "Planejado": hoje, as que estão no Hoje; outro dia, as com prazo nele. */
export function tarefasDoDia(e: Estado, dia: string, hoje: string): Tarefa[] {
  return e.tarefas.itens.filter((t) => !t.removidaEm && (dia === hoje ? t.paraHoje : t.prazo === dia && !t.paraHoje))
}

/** Minutos planejados no dia (como o fólio do Hoje: soma das durações). */
export function planejado(e: Estado, dia: string, hoje: string): number {
  return tarefasDoDia(e, dia, hoje).reduce((s, t) => s + (t.duracaoMin ?? 0), 0)
}

export interface ItemDoPlano {
  /** 'HH:MM', ou ausente (tarefa sem hora; evento de dia inteiro). */
  hora?: string
  titulo: string
  tipo: 'tarefa' | 'evento'
  minutos: number
  feita?: boolean
  andamento?: boolean
  diaInteiro?: boolean
}

/**
 * O dia inteiro numa conta só, para a tela e o assistente dizerem a mesma coisa: as tarefas do dia (as que contam no
 * "Planejado") e os compromissos da Agenda, com horário e duração; o total das tarefas, quanto já foi feito e quanto
 * falta. Os compromissos ficam fora do total: o tempo livre (Configurações) já é o que sobra fora deles.
 */
export interface PlanoDoDia {
  dia: string
  itens: ItemDoPlano[]
  /** Soma das durações das tarefas do dia (feitas e a fazer): o "Planejado". */
  tarefasMin: number
  feitasMin: number
  faltaMin: number
  /** Soma dos compromissos com horário (fora do tempo livre). */
  eventosMin: number
}

export function planoDoDia(e: Estado, dia: string, hoje: string): PlanoDoDia {
  const tarefas = tarefasDoDia(e, dia, hoje)
  const ligados = new Set(tarefas.map((t) => t.eventoId).filter(Boolean))
  const itens: ItemDoPlano[] = [
    ...tarefas.map((t) => ({
      hora: t.hora,
      titulo: t.titulo,
      tipo: 'tarefa' as const,
      minutos: t.duracaoMin ?? 0,
      ...(t.etapa === 'concluida' ? { feita: true } : {}),
      ...(t.etapa === 'andamento' ? { andamento: true } : {}),
    })),
    // O evento que já tem tarefa ligada (a reunião) não conta duas vezes.
    ...e.agenda.eventos
      .filter((ev) => ev.data === dia && !ligados.has(ev.id))
      .map((ev) => ({
        hora: ev.diaInteiro ? undefined : ev.inicio,
        titulo: ev.titulo,
        tipo: 'evento' as const,
        minutos: ev.diaInteiro ? 0 : Math.max(0, paraMinutos(ev.fim) - paraMinutos(ev.inicio)),
        ...(ev.diaInteiro ? { diaInteiro: true } : {}),
      })),
  ].sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99'))
  const soma = (xs: ItemDoPlano[]) => xs.reduce((s, x) => s + x.minutos, 0)
  const doDia = itens.filter((i) => i.tipo === 'tarefa')
  const tarefasMin = soma(doDia)
  const feitasMin = soma(doDia.filter((i) => i.feita))
  return { dia, itens, tarefasMin, feitasMin, faltaMin: tarefasMin - feitasMin, eventosMin: soma(itens.filter((i) => i.tipo === 'evento')) }
}

/** "5h20 planejadas" ou, com algo já feito, "5h20 planejadas (1h45 feitas, faltam 3h35)". */
export function frasePlanejado(p: PlanoDoDia): string {
  // Sem nenhuma duração marcada, "0 min planejadas" não diz nada: diz quantas tarefas são.
  if (!p.tarefasMin) {
    const n = p.itens.filter((i) => i.tipo === 'tarefa' && !i.feita).length
    return n ? `${n === 1 ? '1 tarefa' : `${n} tarefas`} sem duração marcada` : 'nada planejado'
  }
  const total = `${duracao(p.tarefasMin)} planejadas`
  return p.feitasMin ? `${total} (${duracao(p.feitasMin)} feitas, ${p.faltaMin ? `faltam ${duracao(p.faltaMin)}` : 'nada falta'})` : total
}

/** O dia em texto, para o assistente: cada atividade com horário e duração, e as contas no fim. */
export function textoDoPlano(p: PlanoDoDia, hoje: string, livreMin: number): string {
  const titulo = `${p.dia === hoje ? 'Hoje' : maiuscula(nomeDoDia(p.dia))}, ${dataCurta(p.dia)}`
  if (!p.itens.length) return `${titulo}: nada marcado ainda, nem tarefa nem compromisso. Você tem ${duracao(livreMin)} livres; posso montar o dia com as tarefas da semana.`
  const linha = (i: ItemDoPlano) => {
    const quando = i.diaInteiro ? 'dia todo' : (i.hora ?? 'sem hora')
    const dur = i.minutos ? ` · ${duracao(i.minutos)}` : i.tipo === 'tarefa' ? ' · sem duração' : ''
    const estado = i.feita ? ' (feita)' : i.andamento ? ' (em andamento)' : ''
    return `• ${quando} — ${i.titulo}${i.tipo === 'evento' ? ' (compromisso)' : ''}${dur}${estado}`
  }
  const contas = [`Tarefas: ${duracao(p.tarefasMin)} no total`]
  if (p.feitasMin) contas.push(`${duracao(p.feitasMin)} já feitas`, `faltam ${duracao(p.faltaMin)}`)
  let fim = `${contas.join(', ')}, de ${duracao(livreMin)} livres.`
  if (p.eventosMin) fim += ` Compromissos da agenda: ${duracao(p.eventosMin)}, fora do tempo livre.`
  return [`${titulo}:`, ...p.itens.map(linha), fim].join(String.fromCharCode(10))
}

/** Dois intervalos se sobrepõem? */
export const sobrepoe = (a: { ini: number; fim: number }, b: { ini: number; fim: number }) => a.ini < b.fim && b.ini < a.fim

/** 'Ter 14:30' (ou só 'Ter' sem hora). */
export function quando(dia: string | undefined, hora?: string): string {
  if (!dia) return hora ?? 'sem data'
  return hora ? `${diaAbrev(dia, true)} ${hora}` : diaAbrev(dia, true)
}

export const hhmm = paraHhmm
