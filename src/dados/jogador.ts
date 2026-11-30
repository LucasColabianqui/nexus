/**
 * Jogador (ESPECIFICACAO-V1, tópico 5): XP, nível, missões, penalidades e atributos.
 *
 * O Jogador só soma o que já aconteceu nos outros módulos; a pessoa nunca registra nada aqui. Por isso o XP
 * **não é acumulado pelo redutor**: ele é calculado, numa função pura, a partir do que existe agora na loja
 * (tarefas concluídas, gastos lançados, blocos de Pomodoro e revisões, missões e tarefas atrasadas), mais a
 * base do histórico (`xpBase`). Desfazer qualquer coisa (o Desfazer do toast, reabrir, mover, o Desfazer do
 * assistente, excluir um lançamento) devolve o XP sozinho, porque o item que gerava o XP deixa de existir
 * ou deixa de estar concluído. Não há dois registros para manter de acordo.
 *
 * O nível sai de uma linha do tempo: os eventos de XP em ordem, com o maior nível já alcançado. Assim a
 * penalidade nunca derruba o nível: o total fica preso no piso do nível alcançado (a barra para em zero de
 * verdade, sem déficit escondido), e a entrega devolve só o que a penalidade de fato tirou. Desfazer um ganho
 * volta o nível junto, porque o ganho some da linha do tempo.
 *
 * Os blocos de Pomodoro também são lidos do Estudos (`pomodoro.blocosEm` e `sessoes[].blocosEm`): um bloco que o
 * Estudos recusou não dá XP.
 *
 * As missões são da semana: quando a semana guardada acaba, a da semana atual é gerada das tarefas reais
 * (`gerarSemana`), e a tela grava a virada ('jogador/virarSemana'), que guarda as missões fechadas da semana
 * que acabou em `missoesAnteriores` (o XP delas fica).
 *
 * O redutor guarda só o que não dá para derivar: a base do histórico, as datas dos níveis, as missões da semana
 * (e as fechadas das anteriores), os atributos, a sequência até ontem, os dias de descanso e as semanas de provas.
 */
import type { Acao } from './acoes'
import { estudosDeExemplo } from './estudos'
import { financasDeExemplo } from './financas'
import { adicionarDias, dataCurta, diaDaSemana, diasEntre, instante, isoData } from './formato'
import type { Estado } from './loja'
import { habitosDeExemplo } from './pequenas'
import { prazoQueConta, tarefasDeExemplo } from './tarefas'
import type { Demo } from './tipos'

// ---------------------------------------------------------------- regras

/** Os números do tópico 5 (proposta aprovada com o módulo). */
export const REGRAS = {
  tarefaNoPrazo: 10,
  tarefaForaDoPrazo: 5,
  blocoPomodoro: 5,
  revisao: 5,
  /** Flashcard respondido na revisão: 1 XP, até 15 por dia. */
  cartao: 1,
  cartoesPorDia: 15,
  simulado: 10,
  gastoNoDia: 2,
  /** 5 gastos × 2 XP: até 10 XP por dia. */
  gastosPorDia: 5,
  penalidade: 15,
  /** Dias de atraso (sem contar descanso e semana de provas) para a penalidade valer. */
  diasParaPenalidade: 2,
} as const

/** XP para passar do nível n para o n+1: 800 + 100·n (do 7 para o 8: 1.500). */
export const custoDoNivel = (n: number) => 800 + 100 * n

/** XP total para chegar ao nível n. Começa no nível 1, com 0 XP. */
export const limiarDoNivel = (n: number) => 800 * (n - 1) + 50 * n * (n - 1)

/** O nível de um total de XP (sem a regra de que o nível nunca cai: essa é da linha do tempo). */
export function nivelDoXp(xp: number): number {
  let n = 1
  while (limiarDoNivel(n + 1) <= xp) n++
  return n
}

const inteiro = new Intl.NumberFormat('pt-BR')
/** '1.240' */
export const formatarXp = (xp: number) => inteiro.format(xp)

/** Segunda-feira da semana de uma data. */
export function segundaDe(iso: string): string {
  return adicionarDias(iso, -((diaDaSemana(iso) + 6) % 7))
}

/** Número da semana no calendário ISO (17/11/2026 é da semana 47). */
export function numeroDaSemana(iso: string): number {
  const quinta = adicionarDias(segundaDe(iso), 3)
  return Math.floor(diasEntre(`${quinta.slice(0, 4)}-01-01`, quinta) / 7) + 1
}

// ---------------------------------------------------------------- estado

export type CriterioMissao =
  /** Fecha quando a tarefa é entregue dentro da semana. */
  | { tipo: 'tarefa'; tarefaId: string }
  /** Fecha quando a sequência do hábito chega a `dias`. */
  | { tipo: 'habito'; habitoId: string; dias: number }
  /** Já fechou (ex.: "sobreviver à segunda-feira" fecha quando a segunda acaba). `em` é ISO. */
  | { tipo: 'fechada'; em: string }

export interface Missao {
  id: string
  titulo: string
  /** +10 a +50, conforme a missão. */
  xp: number
  criterio: CriterioMissao
}

/** As missões são geradas na segunda a partir das tarefas reais: 4 por semana, 1 delas de humor. */
export interface SemanaJogador {
  /** Segunda-feira ('YYYY-MM-DD'). */
  inicio: string
  /** "Semana 47: o Nó segura a terça." */
  manchete: string
  missoes: Missao[]
  /** Nome curto das tarefas atrasadas, gerado com as missões ("Resumo de Física atrasado"). Sem ele, vale o título. */
  rotulosDeAtraso: Record<string, string>
}

export type IdAtributo = 'foco' | 'constancia' | 'saude' | 'financas'

/** Atributos (a versão completa é da v1.1): +1 por semana quando a meta da semana é cumprida. */
export interface Atributo {
  id: IdAtributo
  nome: string
  valor: number
  /** Quanto subiu nesta semana. */
  naSemana: number
}

export interface EstadoJogador {
  /** XP do histórico, de antes do que a loja guarda. O resto do XP é calculado do que existe nos módulos. */
  xpBase: number
  /** Quando cada nível foi alcançado (o que veio antes dos dados da loja). */
  marcos: { nivel: number; em: string }[]
  semana?: SemanaJogador
  atributos: Atributo[]
  /** Dias seguidos com algo feito, até `ate` (inclusive). Hoje entra sozinho quando algo é feito. */
  sequencia: { dias: number; ate?: string }
  /** Dias marcados como descanso: não contam para a penalidade. */
  descanso: string[]
  /** Segundas-feiras das semanas de provas: não contam para a penalidade. */
  semanasDeProva: string[]
  /** Missões fechadas nas semanas que já acabaram (ref `${inicio}/${id}`, `em` ISO): o XP delas não some na virada. */
  missoesAnteriores: MissaoFechada[]
  /** Dia em que o Nó chegou ('YYYY-MM-DD'), sem missões: as primeiras chegam na segunda seguinte. */
  chegouEm?: string
}

export interface MissaoFechada {
  ref: string
  xp: number
  em: string
}

export type AcaoJogador =
  | { tipo: 'jogador/marcarDescanso'; data: string; descanso: boolean }
  | { tipo: 'jogador/marcarSemanaDeProvas'; data: string; ativa: boolean }
  /** A semana guardada acabou: grava a nova (gerada das tarefas) e guarda as missões fechadas da que acabou. */
  | { tipo: 'jogador/virarSemana'; semana: SemanaJogador; anteriores: MissaoFechada[] }

function alternarEm(lista: string[], valor: string, presente: boolean): string[] {
  if (lista.includes(valor) === presente) return lista
  return presente ? [...lista, valor].sort() : lista.filter((v) => v !== valor)
}

/**
 * Nenhuma ação dos outros módulos muda esta fatia: o XP delas é derivado (ver `lerJogador`).
 * Aqui entram os dias de descanso, as semanas de provas e a virada da semana.
 */
export function reduzirJogador(s: EstadoJogador, a: Acao): EstadoJogador {
  switch (a.tipo) {
    case 'jogador/virarSemana': {
      // Uma vez por semana (o StrictMode e um relógio parado repetem a ação).
      if (s.semana && s.semana.inicio >= a.semana.inicio) return s
      const refs = new Set(s.missoesAnteriores.map((m) => m.ref))
      return {
        ...s,
        semana: a.semana,
        missoesAnteriores: [...s.missoesAnteriores, ...a.anteriores.filter((m) => !refs.has(m.ref))],
        atributos: s.atributos.map((x) => (x.naSemana === 0 ? x : { ...x, naSemana: 0 })),
      }
    }
    case 'jogador/marcarDescanso': {
      const descanso = alternarEm(s.descanso, a.data, a.descanso)
      return descanso === s.descanso ? s : { ...s, descanso }
    }
    case 'jogador/marcarSemanaDeProvas': {
      const semanasDeProva = alternarEm(s.semanasDeProva, segundaDe(a.data), a.ativa)
      return semanasDeProva === s.semanasDeProva ? s : { ...s, semanasDeProva }
    }
    default:
      return s
  }
}

// ---------------------------------------------------------------- XP derivado

/** O que o Jogador lê da loja. */
export type FontesJogador = Pick<Estado, 'tarefas' | 'financas' | 'habitos' | 'estudos' | 'jogador'>

export type FonteXp = 'base' | 'tarefa' | 'gasto' | 'pomodoro' | 'foco' | 'revisao' | 'cartao' | 'simulado' | 'missao' | 'penalidade'

export interface EventoXp {
  /** Instante (ms). A base fica antes de tudo. */
  em: number
  xp: number
  fonte: FonteXp
  /** Id do item que gerou o XP. */
  ref?: string
}

/**
 * Dia em que a penalidade passa a valer: o 2º dia de atraso que conta (descanso e semana de provas não contam),
 * se ele chegou até `ate`. Sem penalidade, undefined.
 */
export function inicioDaPenalidade(prazo: string, ate: string, j: Pick<EstadoJogador, 'descanso' | 'semanasDeProva'>): string | undefined {
  let contados = 0
  for (let d = adicionarDias(prazo, 1); d <= ate; d = adicionarDias(d, 1)) {
    if (j.descanso.includes(d) || j.semanasDeProva.includes(segundaDe(d))) continue
    contados += 1
    if (contados >= REGRAS.diasParaPenalidade) return d
  }
  return undefined
}

const dataDe = (ms: number) => isoData(new Date(ms))

/** Fim da semana (a segunda seguinte, 00:00), em ms. */
const fimDaSemana = (semana: SemanaJogador) => instante(adicionarDias(semana.inicio, 7))

/** Quando a missão fechou (ms), ou undefined se ainda está aberta. Só conta o que fechou dentro da semana. */
function fechamentoDaMissao(m: Missao, f: FontesJogador, semana: SemanaJogador, agoraMs: number): number | undefined {
  const c = m.criterio
  switch (c.tipo) {
    case 'fechada': {
      // "Sobreviver à segunda" fecha quando a segunda acaba, não antes.
      const em = Date.parse(c.em)
      return em <= agoraMs ? em : undefined
    }
    case 'tarefa': {
      const t = f.tarefas.itens.find((x) => x.id === c.tarefaId)
      if (!t || t.etapa !== 'concluida') return undefined
      const em = t.feitaEm ? Date.parse(t.feitaEm) : agoraMs
      return dataDe(em) < adicionarDias(semana.inicio, 7) ? em : undefined
    }
    case 'habito': {
      // O hábito só guarda a sequência de agora: depois da semana, vale o que ela mostra na virada.
      const h = f.habitos.itens.find((x) => x.id === c.habitoId)
      return h && h.sequencia >= c.dias ? Math.min(agoraMs, fimDaSemana(semana) - 1) : undefined
    }
  }
}

/** As missões fechadas de uma semana, com o instante em que fecharam (ms). */
function missoesFechadas(semana: SemanaJogador, f: FontesJogador, agoraMs: number): { missao: Missao; em: number }[] {
  return semana.missoes.flatMap((missao) => {
    const em = fechamentoDaMissao(missao, f, semana, agoraMs)
    return em === undefined ? [] : [{ missao, em }]
  })
}

/** A semana guardada já acabou (hoje é de uma semana depois dela). */
const semanaEncerrada = (j: EstadoJogador, hoje: string) => !!j.semana && j.semana.inicio < segundaDe(hoje)

// ---------------------------------------------------------------- missões da semana

const FRASES = ['o Nó amarra a semana.', 'o Nó puxa o fio.', 'o Nó segura a ponta.', 'o Nó não solta.']
const HUMOR = ['antes que vire lenda', 'antes que crie raízes', 'antes que ganhe aniversário', 'antes que o Nó desconfie']

/**
 * As 4 missões de uma semana, a partir das tarefas reais (ESPECIFICACAO-V1, tópico 5). Pura: o mesmo estado dá
 * as mesmas missões. As tarefas que contam são as que vencem até o domingo (as atrasadas primeiro), não estão na
 * lixeira e não foram feitas antes da semana.
 *  - 01: sobreviver à segunda-feira (fecha quando a segunda acaba);
 *  - uma tarefa (+30 se já estava atrasada, +20 se vence na semana);
 *  - a de humor, com outra tarefa (+10);
 *  - um hábito que ainda não chegou a 5 dias seguidos (+40), ou mais uma tarefa.
 * Sem tarefas e sem hábitos, nenhuma missão.
 */
export function gerarSemana(f: FontesJogador, inicio: string): SemanaJogador {
  const n = numeroDaSemana(inicio)
  const domingo = adicionarDias(inicio, 6)
  const inicioMs = instante(inicio)
  const tarefas = f.tarefas.itens
    .filter((t) => t.prazo && t.prazo <= domingo && !t.removidaEm && (t.etapa !== 'concluida' || (t.feitaEm !== undefined && Date.parse(t.feitaEm) >= inicioMs)))
    .sort((a, b) => (a.prazo! < b.prazo! ? -1 : a.prazo! > b.prazo! ? 1 : a.id.localeCompare(b.id)))
  const habito = f.habitos.itens.filter((h) => h.sequencia < 5).sort((a, b) => b.sequencia - a.sequencia || a.id.localeCompare(b.id))[0]

  const id = (sufixo: string) => `m-${inicio}-${sufixo}`
  const entregar = (t: (typeof tarefas)[number]): Missao => ({
    id: id(t.id),
    titulo: t.titulo,
    xp: t.prazo! < inicio ? 30 : 20,
    criterio: { tipo: 'tarefa', tarefaId: t.id },
  })
  const [primeira, segunda, terceira] = tarefas
  const comum = segunda ? primeira : undefined
  const engracada = segunda ?? primeira
  const missoes: Missao[] = []
  if (comum) missoes.push(entregar(comum))
  if (engracada) missoes.push({ ...entregar(engracada), titulo: `${engracada.titulo} ${HUMOR[n % HUMOR.length]}`, xp: 10 })
  if (habito) missoes.push({ id: id(habito.id), titulo: `${habito.nome} por 5 dias seguidos`, xp: 40, criterio: { tipo: 'habito', habitoId: habito.id, dias: 5 } })
  else if (terceira) missoes.push(entregar(terceira))
  if (missoes.length > 0) {
    missoes.unshift({
      id: id('segunda'),
      titulo: 'Missão 01: sobreviver à segunda-feira',
      xp: 20,
      criterio: { tipo: 'fechada', em: new Date(instante(inicio, '23:59')).toISOString() },
    })
  }
  return { inicio, manchete: `Semana ${n}: ${FRASES[n % FRASES.length]}`, missoes, rotulosDeAtraso: {} }
}

/**
 * A semana que vale hoje: a guardada, se é desta semana; senão, a gerada agora das tarefas (até a tela gravar a
 * virada). Na primeira semana do Nó, nenhuma: as primeiras missões chegam na segunda.
 */
export function semanaVigente(f: FontesJogador, hoje: string): SemanaJogador | undefined {
  const j = f.jogador
  const segunda = segundaDe(hoje)
  if (j.semana && j.semana.inicio >= segunda) return j.semana
  if (!j.semana && j.chegouEm && segundaDe(j.chegouEm) >= segunda) return undefined
  return gerarSemana(f, segunda)
}

/**
 * A virada da semana, se ela ainda não foi gravada: a semana nova e as missões fechadas da que acabou.
 * A tela despacha a ação quando abre; repetir não muda nada.
 */
export function virarSemana(f: FontesJogador, agora: Date): Extract<AcaoJogador, { tipo: 'jogador/virarSemana' }> | undefined {
  const j = f.jogador
  const semana = semanaVigente(f, isoData(agora))
  if (!semana || semana === j.semana) return undefined
  const anteriores = j.semana
    ? missoesFechadas(j.semana, f, agora.getTime()).map(({ missao, em }) => ({ ref: `${j.semana!.inicio}/${missao.id}`, xp: missao.xp, em: new Date(em).toISOString() }))
    : []
  return { tipo: 'jogador/virarSemana', semana, anteriores }
}

/**
 * Todos os eventos de XP que o estado atual sustenta. Puro: o mesmo estado e o mesmo agora dão o mesmo XP.
 *  - tarefa concluída: +10 até o prazo, +5 sem prazo ou fora dele (as que estão na lixeira continuam valendo);
 *  - penalidade: −15 a partir do 2º dia de atraso que conta; quando a tarefa é entregue, volta (+15);
 *  - gasto lançado no mesmo dia: +2, até 5 por dia (os do extrato importado, origem 'importacao', não contam);
 *  - bloco de Pomodoro concluído: +5 (lido de `estudos.pomodoro.blocosEm` e `estudos.sessoes[].blocosEm`);
 *  - revisão espaçada feita no dia marcado: +5 (lida de `estudos.revisoes[].feitas`);
 *  - missão fechada: o XP da missão (as da semana que vale hoje, a guardada que acabou e ainda não virou, e as
 *    fechadas das semanas anteriores).
 */
export function eventosDeXp(f: FontesJogador, agora: Date): EventoXp[] {
  const j = f.jogador
  const agoraMs = agora.getTime()
  const hoje = isoData(agora)
  const eventos: EventoXp[] = [{ em: Number.NEGATIVE_INFINITY, xp: j.xpBase, fonte: 'base' }]

  for (const t of f.tarefas.itens) {
    const feitaEm = t.etapa === 'concluida' ? (t.feitaEm ? Date.parse(t.feitaEm) : agoraMs) : undefined
    // Feita: vale o prazo da entrega (mudar o prazo depois não mexe no XP). Os dados de exemplo não têm e valem pelo prazo.
    const prazo = feitaEm !== undefined && t.prazoNaEntrega !== undefined ? t.prazoNaEntrega || undefined : prazoQueConta(t)
    // Blocos do Modo foco: +5 cada (como um bloco de Pomodoro), mesmo antes de a tarefa ser feita.
    ;(t.focoEm ?? []).forEach((em, i) => eventos.push({ em: Date.parse(em), xp: REGRAS.blocoPomodoro, fonte: 'foco', ref: `${t.id}#${i}` }))
    if (feitaEm !== undefined) {
      const noPrazo = !!prazo && dataDe(feitaEm) <= prazo
      eventos.push({ em: feitaEm, xp: noPrazo ? REGRAS.tarefaNoPrazo : REGRAS.tarefaForaDoPrazo, fonte: 'tarefa', ref: t.id })
    }
    // Na lixeira e não feita: não é mais compromisso, sem penalidade.
    if (!prazo || (feitaEm === undefined && t.removidaEm)) continue
    const inicio = inicioDaPenalidade(prazo, feitaEm !== undefined ? dataDe(feitaEm) : hoje, j)
    // Entregue no instante em que a penalidade valeria: não chegou a valer.
    if (!inicio || (feitaEm !== undefined && feitaEm <= instante(inicio))) continue
    eventos.push({ em: instante(inicio), xp: -REGRAS.penalidade, fonte: 'penalidade', ref: t.id })
    // A penalidade some quando a tarefa é entregue.
    if (feitaEm !== undefined) eventos.push({ em: feitaEm, xp: REGRAS.penalidade, fonte: 'penalidade', ref: t.id })
  }

  const gastosPorDia = new Map<string, { id: string; hora?: string }[]>()
  for (const l of f.financas.lancamentos) {
    // Lançamento com data futura (conta agendada) ainda não foi registrado no dia dele.
    if (l.valorCentavos >= 0 || l.origem === 'importacao' || l.data > hoje) continue
    // "No mesmo dia" é conferido pelo criadoEm (os dados de exemplo não têm e valem pela data).
    if (l.criadoEm && isoData(new Date(l.criadoEm)) !== l.data) continue
    gastosPorDia.set(l.data, [...(gastosPorDia.get(l.data) ?? []), { id: l.id, hora: l.hora }])
  }
  for (const [data, gastos] of gastosPorDia) {
    gastos
      .sort((a, b) => (a.hora ?? '12:00').localeCompare(b.hora ?? '12:00') || a.id.localeCompare(b.id))
      .slice(0, REGRAS.gastosPorDia)
      .forEach((g) => eventos.push({ em: instante(data, g.hora ?? '12:00'), xp: REGRAS.gastoNoDia, fonte: 'gasto', ref: g.id }))
  }

  // Blocos do Estudos: os da sessão em andamento e os das registradas (o mesmo bloco nunca está nos dois).
  const blocos = (sessaoId: string, blocosEm: string[]) =>
    blocosEm.forEach((em, i) => eventos.push({ em: Date.parse(em), xp: REGRAS.blocoPomodoro, fonte: 'pomodoro', ref: `${sessaoId}#${i}` }))
  for (const s of f.estudos.sessoes) blocos(s.id, s.blocosEm)
  if (f.estudos.pomodoro) blocos(f.estudos.pomodoro.sessaoId, f.estudos.pomodoro.blocosEm)

  // Revisão feita no dia marcado (o mesmo `noDia` do Estudos). Desfazer volta a revisão ao retrato e o XP sai junto.
  for (const r of f.estudos.revisoes) {
    for (const x of r.feitas) {
      const em = Date.parse(x.feitaEm)
      if (dataDe(em) === x.data) eventos.push({ em, xp: REGRAS.revisao, fonte: 'revisao', ref: `${r.id}#${x.feitaEm}` })
    }
  }

  // Flashcards respondidos: +1 cada, até 15 por dia (a resposta mais cedo primeiro). Simulado feito: +10.
  const respostasPorDia = new Map<string, { em: number; ref: string }[]>()
  for (const c of f.estudos.cartoes ?? []) {
    ;(c.respostas ?? []).forEach((r, i) => {
      const em = Date.parse(r.em)
      respostasPorDia.set(dataDe(em), [...(respostasPorDia.get(dataDe(em)) ?? []), { em, ref: `${c.id}#${i}` }])
    })
  }
  for (const respostas of respostasPorDia.values()) {
    respostas
      .sort((a, b) => a.em - b.em || a.ref.localeCompare(b.ref))
      .slice(0, REGRAS.cartoesPorDia)
      .forEach((r) => eventos.push({ em: r.em, xp: REGRAS.cartao, fonte: 'cartao', ref: r.ref }))
  }
  for (const sim of f.estudos.simulados ?? []) eventos.push({ em: Date.parse(sim.feitoEm), xp: REGRAS.simulado, fonte: 'simulado', ref: sim.id })

  for (const m of j.missoesAnteriores) eventos.push({ em: Date.parse(m.em), xp: m.xp, fonte: 'missao', ref: m.ref })
  // A semana guardada que acabou e ainda não virou conta como a virada vai guardar (mesma ref).
  if (j.semana && semanaEncerrada(j, hoje)) {
    for (const { missao, em } of missoesFechadas(j.semana, f, agoraMs)) eventos.push({ em, xp: missao.xp, fonte: 'missao', ref: `${j.semana.inicio}/${missao.id}` })
  }
  const vigente = semanaVigente(f, hoje)
  if (vigente) {
    for (const { missao, em } of missoesFechadas(vigente, f, agoraMs)) eventos.push({ em, xp: missao.xp, fonte: 'missao', ref: missao.id })
  }

  return eventos
}

// ---------------------------------------------------------------- leitura para a tela

export type EstadoMarco = 'feito' | 'agora' | 'proximo'

export interface MarcoTrilha {
  nivel: number
  estado: EstadoMarco
  /** Feito: a data ('02/10'); agora: 'agora'; o próximo: o XP que falta ('260 XP'); o resto: ''. */
  legenda: string
}

export interface MissaoLida {
  id: string
  numero: number
  titulo: string
  xp: number
  feita: boolean
}

export interface Penalidade {
  tarefaId: string
  titulo: string
  /** Dias de atraso, corridos ("há 2 dias"). */
  dias: number
  xp: number
}

export interface LeituraJogador {
  hoje: string
  manchete: string
  nivel: number
  /** XP líquido (ganhos menos penalidades). */
  xpTotal: number
  /** XP dentro do nível: nunca negativo. */
  xpNoNivel: number
  /** XP do nível atual para o próximo. */
  custo: number
  faltam: number
  /** Dias seguidos com algo feito, contando hoje se já tem. */
  sequencia: number
  /** Nível 1 sem nenhum XP: o Nó acabou de chegar. */
  novato: boolean
  trilha: MarcoTrilha[]
  missoes: MissaoLida[]
  penalidades: Penalidade[]
  atributos: Atributo[]
  eventos: EventoXp[]
}

const FEITOS: FonteXp[] = ['tarefa', 'gasto', 'pomodoro', 'foco', 'revisao', 'cartao', 'simulado']

const porInstante = (a: EventoXp, b: EventoXp) => (a.em === b.em ? b.xp - a.xp : a.em < b.em ? -1 : 1)

/**
 * A linha do tempo do XP, com os eventos em ordem. O nível é o maior já alcançado e o total nunca fica abaixo do
 * piso dele: a penalidade tira só até o começo do nível (`tirado`, por tarefa), e a entrega devolve exatamente isso.
 */
export function linhaDoTempo(eventos: EventoXp[]): { xpTotal: number; nivel: number; alcancado: Map<number, number>; tirado: Map<string, number> } {
  let xpTotal = 0
  let nivel = 1
  const alcancado = new Map<number, number>()
  const tirado = new Map<string, number>()
  for (const e of eventos) {
    if (e.fonte === 'penalidade' && e.xp < 0) {
      const antes = xpTotal
      xpTotal = Math.max(limiarDoNivel(nivel), xpTotal + e.xp)
      tirado.set(e.ref ?? '', antes - xpTotal)
    } else if (e.fonte === 'penalidade') {
      xpTotal += tirado.get(e.ref ?? '') ?? 0
      tirado.delete(e.ref ?? '')
    } else {
      xpTotal = Math.max(limiarDoNivel(nivel), xpTotal + e.xp)
    }
    const n = nivelDoXp(xpTotal)
    while (nivel < n) {
      nivel += 1
      alcancado.set(nivel, e.em)
    }
  }
  return { xpTotal, nivel, alcancado, tirado }
}

/** Tudo o que a tela do Jogador mostra, calculado do estado e do agora. */
export function lerJogador(f: FontesJogador, agora: Date): LeituraJogador {
  const j = f.jogador
  const hoje = isoData(agora)
  const eventos = eventosDeXp(f, agora).sort(porInstante)

  const { xpTotal, nivel, alcancado, tirado } = linhaDoTempo(eventos)
  const custo = custoDoNivel(nivel)
  const xpNoNivel = Math.min(custo, xpTotal - limiarDoNivel(nivel))
  const faltam = custo - xpNoNivel

  const dataDoNivel = (n: number) => {
    const marco = j.marcos.find((m) => m.nivel === n)
    if (marco) return dataCurta(marco.em)
    const em = alcancado.get(n)
    return em !== undefined && Number.isFinite(em) ? dataCurta(dataDe(em)) : ''
  }
  const primeiro = Math.max(1, nivel - 2)
  const trilha: MarcoTrilha[] = Array.from({ length: 5 }, (_, i) => {
    const n = primeiro + i
    if (n < nivel) return { nivel: n, estado: 'feito', legenda: dataDoNivel(n) }
    if (n === nivel) return { nivel: n, estado: 'agora', legenda: 'agora' }
    return { nivel: n, estado: 'proximo', legenda: n === nivel + 1 ? `${formatarXp(faltam)} XP` : '' }
  })

  const semana = semanaVigente(f, hoje)
  const fechadas = new Set(eventos.filter((e) => e.fonte === 'missao').map((e) => e.ref))
  const missoes: MissaoLida[] = (semana?.missoes ?? []).map((m, i) => ({ id: m.id, numero: i + 1, titulo: m.titulo, xp: m.xp, feita: fechadas.has(m.id) }))

  // O que cada penalidade de fato tirou (menos de 15 quando a barra já estava perto do começo do nível).
  const penalidades: Penalidade[] = f.tarefas.itens
    .filter((t) => t.etapa !== 'concluida' && !t.removidaEm && prazoQueConta(t) && inicioDaPenalidade(prazoQueConta(t)!, hoje, j))
    .map((t) => ({ tarefaId: t.id, titulo: semana?.rotulosDeAtraso[t.id] ?? t.titulo, dias: diasEntre(prazoQueConta(t)!, hoje), xp: tirado.get(t.id) ?? REGRAS.penalidade }))
    .sort((a, b) => b.dias - a.dias)

  const algoHoje =
    eventos.some((e) => FEITOS.includes(e.fonte) && Number.isFinite(e.em) && dataDe(e.em) === hoje) || f.habitos.itens.some((h) => h.feitoHoje)
  const { dias, ate } = j.sequencia
  const ontem = adicionarDias(hoje, -1)
  const sequencia = ate === hoje ? dias : (ate === ontem ? dias : 0) + (algoHoje ? 1 : 0)

  const manchete = semana?.manchete ?? `Semana ${numeroDaSemana(hoje)}: as primeiras missões chegam na segunda.`
  // Os atributos guardam quanto subiram na semana guardada; numa semana nova, ainda não subiram.
  const atributos = semanaEncerrada(j, hoje) ? j.atributos.map((x) => ({ ...x, naSemana: 0 })) : j.atributos

  return {
    hoje,
    manchete,
    nivel,
    xpTotal,
    xpNoNivel,
    custo,
    faltam,
    sequencia,
    novato: nivel === 1 && xpTotal <= 0,
    trilha,
    missoes,
    penalidades,
    atributos,
    eventos,
  }
}

// ---------------------------------------------------------------- dados de exemplo (Figma, página 05 · Jogador)

const HOJE = '2026-11-17'
/** O agora do Figma: terça, 17/11, 14:32. */
const AGORA_DO_FIGMA = new Date(instante(HOJE, '14:32'))
/** Nível 7 com 1.240 de 1.500 XP, já com a penalidade do resumo de Física. */
const XP_DO_FIGMA = limiarDoNivel(7) + 1240

function novato(): EstadoJogador {
  return {
    xpBase: 0,
    marcos: [],
    atributos: [
      { id: 'foco', nome: 'Foco', valor: 0, naSemana: 0 },
      { id: 'constancia', nome: 'Constância', valor: 0, naSemana: 0 },
      { id: 'saude', nome: 'Saúde', valor: 0, naSemana: 0 },
      { id: 'financas', nome: 'Finanças', valor: 0, naSemana: 0 },
    ],
    sequencia: { dias: 0 },
    descanso: [],
    semanasDeProva: [],
    missoesAnteriores: [],
    chegouEm: HOJE,
  }
}

const semana47: SemanaJogador = {
  inicio: '2026-11-16',
  manchete: 'Semana 47: o Nó segura a terça.',
  missoes: [
    { id: 'm-segunda', titulo: 'Missão 01: sobreviver à segunda-feira', xp: 50, criterio: { tipo: 'fechada', em: new Date(instante('2026-11-16', '23:59')).toISOString() } },
    { id: 'm-louca', titulo: 'Lavar a louça antes que ela crie consciência', xp: 10, criterio: { tipo: 'fechada', em: new Date(instante('2026-11-16', '20:10')).toISOString() } },
    { id: 'm-fisica', titulo: 'Entregar o resumo de Física antes que vire lenda', xp: 30, criterio: { tipo: 'tarefa', tarefaId: 't-fisica' } },
    { id: 'm-ler', titulo: 'Ler 20 min por 5 dias seguidos', xp: 40, criterio: { tipo: 'habito', habitoId: 'h-ler', dias: 5 } },
  ],
  rotulosDeAtraso: { 't-fisica': 'Resumo de Física atrasado' },
}

/**
 * A Bia no nível 7. A base do histórico fecha a conta com os dados de exemplo dos outros módulos (no dia cheio):
 * a ficha mostra 1.240 de 1.500 XP mesmo que Tarefas, Finanças ou Estudos mudem os exemplos deles.
 * No dia vazio, o Jogador também começa vazio: nível 1, sem missões.
 */
export function jogadorDeExemplo(demo: Demo): EstadoJogador {
  if (demo === 'vazio') return novato()
  const historico: EstadoJogador = {
    xpBase: 0,
    marcos: [
      { nivel: 5, em: '2026-10-02' },
      { nivel: 6, em: '2026-10-28' },
      { nivel: 7, em: '2026-11-08' },
    ],
    semana: semana47,
    atributos: [
      { id: 'foco', nome: 'Foco', valor: 12, naSemana: 2 },
      { id: 'constancia', nome: 'Constância', valor: 9, naSemana: 1 },
      { id: 'saude', nome: 'Saúde', valor: 7, naSemana: 0 },
      { id: 'financas', nome: 'Finanças', valor: 8, naSemana: 1 },
    ],
    sequencia: { dias: 5, ate: adicionarDias(HOJE, -1) },
    descanso: [],
    semanasDeProva: [],
    missoesAnteriores: [],
  }
  const fontes: FontesJogador = {
    tarefas: tarefasDeExemplo('cheio'),
    financas: financasDeExemplo('cheio'),
    habitos: habitosDeExemplo('cheio'),
    estudos: estudosDeExemplo('cheio'),
    jogador: historico,
  }
  const doDia = eventosDeXp(fontes, AGORA_DO_FIGMA).reduce((s, e) => s + e.xp, 0)
  return { ...historico, xpBase: XP_DO_FIGMA - doDia }
}
