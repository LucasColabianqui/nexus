/**
 * Calendário de provas (Estudos > Provas, v1.1): todas as provas do semestre (as que já passaram também) e o plano até
 * cada uma, lido do que o app já sabe da matéria: as revisões que vencem até a prova, os flashcards de hoje, o último
 * simulado e quanto estudar por dia (pela meta da semana, em blocos de Pomodoro).
 */
import type { Evento } from '../../dados/agenda'
import { cartoesParaHoje } from '../../dados/cartoes'
import { citaMateria, semAcento, type EstadoEstudos, type Materia } from '../../dados/estudos'
import { adicionarDias, diasEntre, instante } from '../../dados/formato'

export interface Prova {
  evento: Evento
  materia: Materia
  /** Dias até a prova (negativo = já passou; 0 = hoje). */
  dias: number
  passou: boolean
}

/** As provas da agenda ("Prova de Física II"), com as que já passaram, em ordem de data. */
export function todasAsProvas(s: Pick<EstadoEstudos, 'materias'>, eventos: readonly Evento[], agoraMs: number, hoje: string): Prova[] {
  const materias = [...s.materias].sort((a, b) => b.nome.length - a.nome.length)
  const lista: Prova[] = []
  for (const evento of eventos) {
    const titulo = semAcento(evento.titulo)
    if (!/^prova\b/.test(titulo)) continue
    const materia = materias.find((m) => citaMateria(titulo, semAcento(m.nome)))
    if (materia) lista.push({ evento, materia, dias: diasEntre(hoje, evento.data), passou: instante(evento.data, evento.fim) <= agoraMs })
  }
  return lista.sort((a, b) => instante(a.evento.data, a.evento.inicio) - instante(b.evento.data, b.evento.inicio))
}

/** Um passo do plano até a prova; `acao` diz qual botão mostrar. */
export interface PassoDoPlano {
  id: string
  texto: string
  acao?: 'revisar-cartoes' | 'simulado' | 'pomodoro' | 'criar-cartoes' | 'revisoes'
}

/** Minutos de um bloco de Pomodoro (o plano conta em blocos). */
const BLOCO = 25

/**
 * O plano até a prova, em até 4 passos, do mais urgente ao mais geral:
 * flashcards para hoje → revisões que vencem até a prova → simulado (sem nenhum nos últimos 7 dias) → blocos por dia.
 */
export function planoAteProva(s: EstadoEstudos, p: Prova, hoje: string): PassoDoPlano[] {
  if (p.passou) return []
  const m = p.materia
  const passos: PassoDoPlano[] = []
  const cartoes = (s.cartoes ?? []).filter((c) => c.materiaId === m.id)
  const deHoje = cartoesParaHoje(s, hoje, m.id).length
  if (deHoje) passos.push({ id: 'cartoes', texto: `Revisar ${deHoje} ${deHoje === 1 ? 'flashcard' : 'flashcards'} de hoje`, acao: 'revisar-cartoes' })

  const revisoes = s.revisoes.filter((r) => r.materiaId === m.id && !r.concluidaEm && r.data <= p.evento.data)
  if (revisoes.length) passos.push({ id: 'revisoes', texto: `${revisoes.length} ${revisoes.length === 1 ? 'revisão vence' : 'revisões vencem'} até a prova`, acao: 'revisoes' })

  const ultimo = (s.simulados ?? []).filter((x) => x.materiaId === m.id).sort((a, b) => b.feitoEm.localeCompare(a.feitoEm))[0]
  const recente = ultimo && diasEntre(ultimo.feitoEm.slice(0, 10), hoje) <= 7
  if (cartoes.length >= 3 && !recente && p.dias >= 1) passos.push({ id: 'simulado', texto: 'Fazer um simulado cronometrado', acao: 'simulado' })
  else if (cartoes.length < 3) passos.push({ id: 'criar', texto: `Criar flashcards de ${m.nome} (com 3, dá para fazer simulado)`, acao: 'criar-cartoes' })

  // Quanto estudar por dia: a meta da semana dividida por 7, em blocos de 25 min (pelo menos 1).
  const blocos = Math.max(1, Math.round(m.metaSemanaMin / 7 / BLOCO))
  passos.push({
    id: 'pomodoro',
    texto: p.dias <= 0 ? 'A prova é hoje: uma revisão rápida antes' : `${blocos} ${blocos === 1 ? 'bloco' : 'blocos'} de Pomodoro por dia até lá`,
    acao: 'pomodoro',
  })
  return passos
}

/** Um dia da jornada até a prova: um nó do fio, com o que fazer nele. */
export interface DiaDaJornada {
  data: string
  tipo: 'hoje' | 'dia' | 'prova'
  passos: PassoDoPlano[]
}

/**
 * A jornada até a prova, dia a dia, de hoje ao dia da prova: os passos do plano postos nos dias em que cabem.
 * Hoje: os flashcards de hoje, as revisões atrasadas e o Pomodoro (e criar flashcards, se faltam). As revisões, no dia
 * delas. O simulado, na véspera (ou hoje, se a prova é amanhã). O último nó é a prova.
 */
export function jornadaAteProva(s: EstadoEstudos, p: Prova, hoje: string): DiaDaJornada[] {
  if (p.passou) return []
  const plano = planoAteProva(s, p, hoje)
  const passo = (id: string) => plano.find((x) => x.id === id)
  const dias: DiaDaJornada[] = []
  for (let i = 0; i <= Math.max(0, p.dias); i++) {
    const data = adicionarDias(hoje, i)
    dias.push({ data, tipo: data === p.evento.data ? 'prova' : i === 0 ? 'hoje' : 'dia', passos: [] })
  }
  const em = (data: string) => dias.find((d) => d.data === data) ?? dias[0]
  const doHoje = dias[0]
  const cartoes = passo('cartoes')
  if (cartoes) doHoje.passos.push(cartoes)
  const criar = passo('criar')
  if (criar) doHoje.passos.push(criar)

  // As revisões no dia delas (as atrasadas, hoje).
  for (const r of s.revisoes.filter((x) => x.materiaId === p.materia.id && !x.concluidaEm && x.data <= p.evento.data)) {
    em(r.data < hoje ? hoje : r.data).passos.push({ id: `revisao-${r.id}`, texto: `Revisar ${r.tema}`, acao: 'revisoes' })
  }
  const simulado = passo('simulado')
  if (simulado) em(p.dias >= 2 ? adicionarDias(p.evento.data, -1) : hoje).passos.push(simulado)
  const pomodoro = passo('pomodoro')
  if (pomodoro && doHoje.tipo !== 'prova') doHoje.passos.push(pomodoro)

  const fim = dias[dias.length - 1]
  fim.passos.unshift({ id: 'prova', texto: [`${p.evento.titulo} às ${p.evento.inicio}`, p.evento.local].filter(Boolean).join(' · ') })
  if (fim.tipo === 'prova' && fim === doHoje && pomodoro) fim.passos.push(pomodoro)
  return dias
}
