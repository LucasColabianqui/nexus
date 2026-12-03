/**
 * Leituras da Agenda a partir da loja (puras: recebem o estado e o "hoje"). O que entra em cada dia, as propostas do
 * assistente ainda não confirmadas, a escala da grade e a arrumação dos blocos que se sobrepõem lado a lado.
 */
import type { Evento } from '../../dados/agenda'
import { alteracoesEfetivas } from '../../dados/assistente'
import { adicionarDias, dataCurta, dataMedia, diaDaSemana, diasEntre, duracao, paraHhmm, paraMinutos } from '../../dados/formato'
import { reduzir, type Estado } from '../../dados/loja'
import type { Tarefa } from '../../dados/tarefas'

// ---------------------------------------------------------------- escala (figma/scripts/tela-prof2.js)

/** A grade vai das 08:00 às 21:00; se algo cair fora, ela cresce até a hora cheia que o cabe. */
export const HORA_INICIO = 8
export const HORA_FIM = 21
export const PX_POR_HORA = 52
/** Alvo mínimo de toque e clique no computador: o desenho segue a duração, o alvo nunca fica abaixo disto. */
export const ALVO_MINIMO = 44
/** No celular, o alvo mínimo é 48 px (--tamanho-linha-celular). */
export const ALVO_CELULAR = 48
/** Alvo mínimo da plataforma. */
export const alvoDa = (plataforma: 'computador' | 'celular' | undefined) => (plataforma === 'celular' ? ALVO_CELULAR : ALVO_MINIMO)
/** Respiro do desenho dentro da faixa de horário (2 px em cima e embaixo, como no Figma). */
const RESPIRO = 2
/** Espaço entre blocos lado a lado: 4 px de cada lado do bloco (o left/width da Grade). */
export const FOLGA_LATERAL = 8
/** Largura mínima de um dia sem nada lado a lado: abaixo disto, a semana rola na horizontal. */
export const DIA_MINIMO = 80

// ---------------------------------------------------------------- datas

/** Segunda-feira da semana de `iso` (a semana começa na segunda). */
export function inicioDaSemana(iso: string): string {
  return adicionarDias(iso, -((diaDaSemana(iso) + 6) % 7))
}

/** Os 7 dias da semana de `iso`, de segunda a domingo. */
export function diasDaSemana(iso: string): string[] {
  const seg = inicioDaSemana(iso)
  return Array.from({ length: 7 }, (_, i) => adicionarDias(seg, i))
}

/** 'AAAA-MM-DD' de verdade (mês e dia existem). */
export function dataValida(s: string | undefined): s is string {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [a, m, d] = s.split('-').map(Number)
  const t = new Date(Date.UTC(a, m - 1, d))
  return t.getUTCFullYear() === a && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}

/** '16 a 22/11' · '30/11 a 06/12' */
export function intervaloDaSemana(iso: string): string {
  const dias = diasDaSemana(iso)
  const [ini, fim] = [dias[0], dias[6]]
  return ini.slice(5, 7) === fim.slice(5, 7) ? `${ini.slice(8, 10)} a ${dataCurta(fim)}` : `${dataCurta(ini)} a ${dataCurta(fim)}`
}

const DIAS_CABECALHO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
/** 'ter 17', como no cabeçalho da grade. */
export function rotuloDoDia(iso: string): string {
  return `${DIAS_CABECALHO[diaDaSemana(iso)]} ${iso.slice(8, 10)}`
}

/** 'terça, 17/11' (o fólio do dia, em minúsculas como no Figma). */
export function diaPorExtenso(iso: string): string {
  return dataMedia(iso).toLowerCase()
}

// ---------------------------------------------------------------- rota

export type Vista = 'dia' | 'semana'

/**
 * Sub-rotas da Agenda:
 *  #/agenda                     semana de hoje (dia de hoje no celular)
 *  #/agenda/semana[/AAAA-MM-DD] semana que contém a data
 *  #/agenda/dia[/AAAA-MM-DD]    um dia (ex.: o "Ver amanhã" do Hoje: #/agenda/dia/2026-11-18)
 *  #/agenda/AAAA-MM-DD          o dia, na vista Dia
 * Data inválida cai em hoje.
 */
export function lerRotaAgenda(caminho: string[], hoje: string, padrao: Vista): { vista: Vista; data: string } {
  const [, a, b] = caminho
  if (a === 'dia' || a === 'semana') return { vista: a, data: dataValida(b) ? b : hoje }
  if (dataValida(a)) return { vista: 'dia', data: a }
  return { vista: padrao, data: hoje }
}

export const rotaAgenda = (vista: Vista, data: string) => `agenda/${vista}/${data}`

const NOMES_DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

/**
 * O rótulo do botão entre as setas: onde a pessoa está em relação a hoje, curto o bastante para não empurrar as setas.
 *  - Dia: Hoje, Amanhã, Ontem; até 6 dias à frente, o nome do dia ("Sexta"); até 6 para trás, "Há 3 dias"; mais longe, a data ("25/11").
 *  - Semana: Esta semana, Próxima semana, Semana passada, "Em 3 semanas", "Há 3 semanas".
 * Clicar sempre volta para hoje; quando o rótulo não é o de hoje, o botão diz isso no title e no nome acessível.
 * `curto` (celular, onde a linha divide espaço com o Novo evento): Próx. semana, Sem. passada, Em 3 sem., Há 3 sem.
 */
export function rotuloDoPeriodo(vista: Vista, data: string, hoje: string, curto = false): string {
  if (vista === 'semana') {
    const n = Math.round(diasEntre(diasDaSemana(hoje)[0], diasDaSemana(data)[0]) / 7)
    if (n === 0) return 'Esta semana'
    if (n === 1) return curto ? 'Próx. semana' : 'Próxima semana'
    if (n === -1) return curto ? 'Sem. passada' : 'Semana passada'
    const s = curto ? 'sem.' : 'semanas'
    return n > 0 ? `Em ${n} ${s}` : `Há ${-n} ${s}`
  }
  const n = diasEntre(hoje, data)
  if (n === 0) return 'Hoje'
  if (n === 1) return 'Amanhã'
  if (n === -1) return 'Ontem'
  if (n > 1 && n <= 6) return NOMES_DIAS[diaDaSemana(data)]
  if (n < -1 && n >= -6) return `Há ${-n} dias`
  return dataCurta(data)
}

// ---------------------------------------------------------------- o que entra na agenda

export type TipoItem = 'evento' | 'tarefa' | 'proposta'

/** Um bloco da agenda: evento (Google ou Nexus), tarefa com hora ou proposta do assistente ainda não confirmada. */
export interface ItemDaAgenda {
  /** Chave única na grade. */
  chave: string
  tipo: TipoItem
  titulo: string
  data: string
  /** Minutos desde 00:00. */
  inicio: number
  fim: number
  /** Quem manda no item: Google Calendar (só leitura), Nexus, Tarefas ou Assistente. */
  origem: 'google' | 'nexus' | 'tarefas' | 'assistente'
  local?: string
  eventoId?: string
  tarefaId?: string
  /** Vínculo da tarefa (Cálculo II, Estágio…). */
  area?: string
  propostaId?: string
  numeroProposta?: number
  /** Evento de dia inteiro (fica na faixa do topo, não na grade de horários). */
  diaInteiro?: boolean
  /** Evento só com a hora de início: mostra só o início (o fim é a reserva da grade). */
  semFim?: boolean
}

const ativa = (t: Tarefa) => !t.removidaEm && t.etapa !== 'concluida'

/**
 * Dia em que a tarefa aparece na agenda, ou undefined se não aparece. Mesma regra do Hoje (agendaDoDia):
 * precisa de hora, não pode estar ligada a um evento (o evento já aparece), nem concluída, nem na lixeira.
 * A que está no Hoje (paraHoje) aparece hoje, mesmo com o prazo vencido; as outras, no dia do prazo.
 */
export function diaDaTarefa(t: Tarefa, hoje: string): string | undefined {
  if (!t.hora || t.eventoId || !ativa(t)) return undefined
  return t.paraHoje ? hoje : t.prazo
}

function deEvento(ev: Evento): ItemDaAgenda {
  return {
    chave: ev.id,
    tipo: 'evento',
    titulo: ev.titulo,
    data: ev.data,
    inicio: paraMinutos(ev.inicio),
    fim: paraMinutos(ev.fim),
    origem: ev.origem,
    local: ev.local,
    eventoId: ev.id,
    ...(ev.semFim ? { semFim: true } : {}),
  }
}

function deTarefa(t: Tarefa, dia: string): ItemDaAgenda {
  const inicio = paraMinutos(t.hora!)
  // Sem duração, a tarefa ocupa 30 min (a mesma conta do assistente).
  return { chave: t.id, tipo: 'tarefa', titulo: t.titulo, data: dia, inicio, fim: inicio + (t.duracaoMin ?? 30), origem: 'tarefas', tarefaId: t.id, area: t.area }
}

const porHorario = (a: ItemDaAgenda, b: ItemDaAgenda) => a.inicio - b.inicio || b.fim - a.fim || a.titulo.localeCompare(b.titulo)

/** Eventos e tarefas com hora do dia, em ordem de horário (sem as propostas). */
export function itensDoDia(e: Estado, dia: string, hoje: string): ItemDaAgenda[] {
  const eventos = e.agenda.eventos.filter((ev) => ev.data === dia && !ev.diaInteiro).map(deEvento)
  const tarefas = e.tarefas.itens.filter((t) => diaDaTarefa(t, hoje) === dia).map((t) => deTarefa(t, dia))
  return [...eventos, ...tarefas].sort(porHorario)
}

/**
 * Propostas do assistente ainda abertas, como ficariam na agenda: aplica as alterações que valem (as escolhidas nas
 * decisões, menos as que você tirou) numa cópia do estado e devolve o que foi criado ou mudou de dia, hora ou
 * duração. O item original continua no lugar dele até o Confirmar.
 */
export function itensPropostos(e: Estado, hoje: string): ItemDaAgenda[] {
  const res: ItemDaAgenda[] = []
  for (const p of e.assistente.propostas) {
    if (p.estado !== 'aberta') continue
    const v = alteracoesEfetivas(p).reduce((s, alt) => reduzir(s, alt.acao), e)
    if (v === e) continue
    const proposto = (item: ItemDaAgenda): ItemDaAgenda => ({
      ...item,
      chave: `${p.id}:${item.chave}`,
      tipo: 'proposta',
      origem: 'assistente',
      propostaId: p.id,
      numeroProposta: p.numero,
    })
    for (const t of v.tarefas.itens) {
      const dia = diaDaTarefa(t, hoje)
      if (!dia) continue
      const novo = deTarefa(t, dia)
      const antes = e.tarefas.itens.find((x) => x.id === t.id)
      const diaAntes = antes && diaDaTarefa(antes, hoje)
      if (antes && diaAntes) {
        const velho = deTarefa(antes, diaAntes)
        if (velho.data === novo.data && velho.inicio === novo.inicio && velho.fim === novo.fim) continue
      }
      res.push(proposto(novo))
    }
    for (const ev of v.agenda.eventos) {
      if (ev.diaInteiro) continue
      const antes = e.agenda.eventos.find((x) => x.id === ev.id)
      if (antes && antes.data === ev.data && antes.inicio === ev.inicio && antes.fim === ev.fim) continue
      res.push(proposto(deEvento(ev)))
    }
  }
  return res.sort(porHorario)
}

/** Os eventos de dia inteiro do dia (feriados, aniversários), para a faixa no topo da grade. */
export function diaInteiroDoDia(e: Estado, dia: string): ItemDaAgenda[] {
  return e.agenda.eventos
    .filter((ev) => ev.data === dia && ev.diaInteiro)
    .map((ev) => ({ ...deEvento(ev), diaInteiro: true }))
    .sort((a, b) => a.titulo.localeCompare(b.titulo))
}

/** Tudo o que a grade mostra num dia: eventos, tarefas e propostas. */
export function itensDaGrade(e: Estado, dia: string, hoje: string, propostas = itensPropostos(e, hoje)): ItemDaAgenda[] {
  return [...itensDoDia(e, dia, hoje), ...propostas.filter((p) => p.data === dia)].sort(porHorario)
}

// ---------------------------------------------------------------- textos

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

function contagens(itens: ItemDaAgenda[]) {
  return {
    compromissos: itens.filter((i) => i.tipo === 'evento').length,
    tarefas: itens.filter((i) => i.tipo === 'tarefa').length,
    propostas: itens.filter((i) => i.tipo === 'proposta').length,
  }
}

/** '16 a 22/11 · 9 compromissos · 3 tarefas com hora' (+ ' · 1 proposta' quando o assistente tem algo aberto). */
export function folioDaSemana(e: Estado, data: string, hoje: string): string {
  const propostas = itensPropostos(e, hoje)
  const c = contagens(diasDaSemana(data).flatMap((d) => itensDaGrade(e, d, hoje, propostas)))
  const partes = [intervaloDaSemana(data)]
  if (c.compromissos + c.tarefas === 0) partes.push('nada marcado')
  else partes.push(plural(c.compromissos, 'compromisso', 'compromissos'), plural(c.tarefas, 'tarefa com hora', 'tarefas com hora'))
  if (c.propostas) partes.push(plural(c.propostas, 'proposta', 'propostas'))
  return partes.join(' · ')
}

/** 'terça, 17/11 · 2 compromissos · 2 tarefas' */
export function folioDoDia(e: Estado, dia: string, hoje: string): string {
  const c = contagens(itensDaGrade(e, dia, hoje))
  const partes = [diaPorExtenso(dia)]
  if (c.compromissos + c.tarefas === 0) partes.push('nada marcado')
  else partes.push(plural(c.compromissos, 'compromisso', 'compromissos'), plural(c.tarefas, 'tarefa', 'tarefas'))
  if (c.propostas) partes.push(plural(c.propostas, 'proposta', 'propostas'))
  return partes.join(' · ')
}

/** ['09:00', '–11:00'] (evento) · ['08:00', ' · 1h30'] (tarefa e proposta): num bloco estreito, só o começo aparece. */
export function partesDoHorario(i: ItemDaAgenda): [string, string] {
  if (i.semFim) return [paraHhmm(i.inicio), '']
  return [paraHhmm(i.inicio), i.tipo === 'evento' ? `–${paraHhmm(i.fim)}` : ` · ${duracao(i.fim - i.inicio)}`]
}

/** '09:00–11:00' (evento) · '08:00 · 1h30' (tarefa e proposta) */
export function horarioDoItem(i: ItemDaAgenda): string {
  if (i.diaInteiro) return 'Dia inteiro'
  return partesDoHorario(i).join('')
}

export const NOME_ORIGEM: Record<ItemDaAgenda['origem'], string> = { google: 'Google Calendar', nexus: 'Nexus', tarefas: 'Tarefas', assistente: 'Assistente' }
export const ICONE_ORIGEM: Record<ItemDaAgenda['origem'], string> = { google: 'calendario', nexus: 'calendario', tarefas: 'lista', assistente: 'assistente' }

/** Nome acessível do bloco: tudo o que o desenho diz, inclusive o que ele esconde quando é curto. */
export function descricaoDoItem(i: ItemDaAgenda): string {
  const quando = i.semFim ? `às ${paraHhmm(i.inicio)}` : `${paraHhmm(i.inicio)} a ${paraHhmm(i.fim)}`
  if (i.tipo === 'proposta') return `${i.titulo}, ${quando}, proposta nº ${i.numeroProposta} do assistente, ainda não confirmada`
  if (i.tipo === 'tarefa') return `${i.titulo}, ${quando}, tarefa${i.area ? ` de ${i.area}` : ''}`
  return `${i.titulo}, ${quando}${i.local ? `, ${i.local}` : ''}, ${i.origem === 'google' ? 'Google Calendar, só leitura' : 'evento do Nexus'}`
}

/** Linha da lista do dia (sem conexão): 'Google Calendar · Sala B12 · 1h' · 'tarefa · 1h30'. */
export function linhaDoItem(i: ItemDaAgenda): string {
  const dur = duracao(i.fim - i.inicio)
  if (i.tipo === 'tarefa') return `tarefa · ${dur}`
  if (i.tipo === 'proposta') return `proposta do assistente · ${dur}`
  return [NOME_ORIGEM[i.origem], i.local, i.semFim ? undefined : dur].filter(Boolean).join(' · ')
}

// ---------------------------------------------------------------- grade: escala e arrumação

export interface Faixa {
  /** Primeira e última hora cheia da grade (08 e 21, ou mais se algo cair fora). */
  inicio: number
  fim: number
}

/** A grade das 08 às 21h, esticada até a hora cheia que cabe o que estiver fora. */
export function faixaDaGrade(itens: readonly Pick<ItemDaAgenda, 'inicio' | 'fim'>[]): Faixa {
  let inicio = HORA_INICIO
  let fim = HORA_FIM
  for (const i of itens) {
    inicio = Math.min(inicio, Math.floor(i.inicio / 60))
    fim = Math.max(fim, Math.ceil(i.fim / 60))
  }
  return { inicio: Math.max(0, inicio), fim: Math.min(24, fim) }
}

export const alturaDaGrade = (f: Faixa) => (f.fim - f.inicio) * PX_POR_HORA

/** Posição (px) de um horário (minutos) na grade. */
export const yDoMinuto = (min: number, f: Faixa) => ((min - f.inicio * 60) * PX_POR_HORA) / 60

export interface Medidas {
  /** Topo e altura do desenho, em px, na escala do tempo (2 px de respiro em cima e embaixo). */
  topo: number
  altura: number
  /** Topo e altura do alvo clicável: nunca menos que o alvo mínimo (44 px; 48 no celular); sobe se passaria do fim da grade. */
  alvoTopo: number
  alvoAltura: number
  /** Blocos de até 1 h escondem a linha de horário. */
  mostraHorario: boolean
  /** cheio: horário, título e origem · compacto: uma linha (ícone e título), dentro do desenho. */
  modo: 'cheio' | 'compacto'
}

/**
 * Altura mínima do desenho: uma linha de título cabe dentro. Um bloco de 15 ou 20 min (9 a 17 px na escala) desenha
 * 22 px e passa um pouco do fim; não cobre o vizinho, porque blocos cujos alvos de 44 px se tocam já ficam lado a lado.
 */
export const DESENHO_MINIMO = 22

export function medirBloco(i: Pick<ItemDaAgenda, 'inicio' | 'fim'>, f: Faixa, alvo: number = ALVO_MINIMO): Medidas {
  const altura = Math.max(DESENHO_MINIMO, yDoMinuto(i.fim, f) - yDoMinuto(i.inicio, f) - 2 * RESPIRO)
  // No fim da grade, o desenho mínimo sobe o que passaria das 21:00.
  const topo = Math.max(0, Math.min(yDoMinuto(i.inicio, f) + RESPIRO, alturaDaGrade(f) - altura - RESPIRO))
  const alvoAltura = Math.max(altura, alvo)
  const alvoTopo = Math.max(0, Math.min(topo, alturaDaGrade(f) - alvoAltura))
  const modo = altura >= ALVO_MINIMO ? 'cheio' : 'compacto'
  return { topo, altura, alvoTopo, alvoAltura, mostraHorario: i.fim - i.inicio > 60, modo }
}

export interface Arrumado<T> {
  item: T
  /** Coluna do bloco dentro do grupo de blocos que se sobrepõem (0 = a mais à esquerda). */
  coluna: number
  /** Quantas colunas ele ocupa (estica para a direita quando não há nada ao lado). */
  vao: number
  /** Colunas do grupo: a largura de cada uma é 1/colunas do dia. */
  colunas: number
}

/**
 * Arruma os blocos de um dia lado a lado quando os ALVOS clicáveis se sobrepõem, não só os horários. O alvo é o de
 * medirBloco: nunca menor que o alvo mínimo e, perto do fim da grade, puxado para cima. Assim dois alvos nunca ficam
 * um por cima do outro: uma tarefa de 15 min às 10:00 e um evento às 10:30 ficam lado a lado, e o mesmo vale para
 * uma tarefa curta às 20:45, cujo alvo sobe para não passar das 21:00 e encosta no bloco anterior.
 * Os blocos encostados uns nos outros formam um grupo; cada um vai para a primeira coluna livre do grupo e depois
 * estica para a direita enquanto não bater em ninguém. Sem `faixa`, usa a que os próprios itens pedem (08 às 21h, ou mais).
 */
export function arrumarColunas<T extends { inicio: number; fim: number }>(itens: readonly T[], faixa: Faixa = faixaDaGrade(itens), alvo: number = ALVO_MINIMO): Arrumado<T>[] {
  interface ComAlvo {
    item: T
    /** Alvo clicável na grade, em px. */
    ini: number
    fim: number
  }
  const ordenados: ComAlvo[] = itens
    .map((item) => {
      const m = medirBloco(item, faixa, alvo)
      return { item, ini: m.alvoTopo, fim: m.alvoTopo + m.alvoAltura }
    })
    .sort((a, b) => a.ini - b.ini || b.fim - a.fim)
  const batem = (a: ComAlvo, b: ComAlvo) => a.ini < b.fim && b.ini < a.fim
  const res: Arrumado<T>[] = []
  let grupo: { alvo: ComAlvo; coluna: number }[] = []
  let finsDasColunas: number[] = []
  let fimDoGrupo = -Infinity

  const fecharGrupo = () => {
    const colunas = finsDasColunas.length
    for (const a of grupo) {
      let vao = 1
      while (a.coluna + vao < colunas && !grupo.some((b) => b !== a && b.coluna === a.coluna + vao && batem(a.alvo, b.alvo))) vao += 1
      res.push({ item: a.alvo.item, coluna: a.coluna, vao, colunas })
    }
    grupo = []
    finsDasColunas = []
    fimDoGrupo = -Infinity
  }

  for (const c of ordenados) {
    if (c.ini >= fimDoGrupo && grupo.length) fecharGrupo()
    let coluna = finsDasColunas.findIndex((fim) => fim <= c.ini)
    if (coluna === -1) coluna = finsDasColunas.length
    finsDasColunas[coluna] = c.fim
    fimDoGrupo = Math.max(fimDoGrupo, c.fim)
    grupo.push({ alvo: c, coluna })
  }
  if (grupo.length) fecharGrupo()
  return res
}

/** Mais colunas lado a lado num dia (1 quando nada se sobrepõe). */
export const colunasDoDia = (arrumados: readonly { colunas: number }[]) => arrumados.reduce((n, a) => Math.max(n, a.colunas), 1)

/**
 * Largura mínima da coluna de um dia, em px: os 80 px da semana, ou mais quando há blocos lado a lado, para que cada
 * um tenha pelo menos o alvo mínimo de largura (mais 4 px de cada lado). Abaixo disto, a semana rola na horizontal.
 */
export const larguraMinimaDoDia = (colunas: number, alvo: number = ALVO_MINIMO) => Math.max(DIA_MINIMO, colunas * (alvo + FOLGA_LATERAL))
