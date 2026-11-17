/**
 * Leituras do módulo Tarefas a partir da fatia (puras, testadas em dados.test.ts):
 * etapas do Kanban, filtros com contagem, fólio, linhas da lista, previsão de entrega e as ações de mover.
 */
import type { Acao } from '../../dados/acoes'
import { adicionarDias, atraso, dataCurta, diaAbrev, diaDaSemana, diasEntre, duracao, isoData, paraHhmm, paraMinutos } from '../../dados/formato'
import { reduzirTarefas, type EstadoTarefas, type EtapaTarefa, type Prioridade, type Tarefa } from '../../dados/tarefas'

// ---------------------------------------------------------------- etapas

export const ETAPAS: readonly EtapaTarefa[] = ['pendente', 'andamento', 'concluida']

export const NOME_ETAPA: Record<EtapaTarefa, string> = { pendente: 'Pendente', andamento: 'Em andamento', concluida: 'Concluída' }

/** Nó da etapa no cabeçalho da coluna: vazado, o do agora e cheio (como no Figma). */
export const NO_DA_ETAPA = { pendente: 'proximo', andamento: 'agora', concluida: 'feito' } as const

export const NOME_PRIORIDADE: Record<Prioridade, string> = { alta: 'Alta', media: 'Média', baixa: 'Baixa' }

/** O elo do cartão e da linha: o projeto, ou a área quando não há projeto. */
export const eloDe = (t: Tarefa) => t.projeto ?? t.area

export const aberta = (t: Tarefa) => t.etapa !== 'concluida'

/** Dias de atraso (0 quando não está atrasada ou já foi feita). */
export function diasDeAtraso(t: Tarefa, hoje: string): number {
  if (!t.prazo || !aberta(t)) return 0
  return Math.max(0, diasEntre(t.prazo, hoje))
}

/** Ordem dentro da coluna e da lista: prazo mais perto primeiro (as atrasadas no topo), sem prazo no fim. */
export function porPrazo(a: Tarefa, b: Tarefa): number {
  return (a.prazo ?? '9999-12-31').localeCompare(b.prazo ?? '9999-12-31') || a.titulo.localeCompare(b.titulo, 'pt-BR')
}

export function porEtapa(itens: readonly Tarefa[]): Record<EtapaTarefa, Tarefa[]> {
  const r: Record<EtapaTarefa, Tarefa[]> = { pendente: [], andamento: [], concluida: [] }
  for (const t of itens) r[t.etapa].push(t)
  for (const e of ETAPAS) r[e].sort(porPrazo)
  return r
}

/**
 * As tarefas que o módulo mostra: fora da lixeira. Na demonstração "vazio" (?estado=vazio), a sessão de estudo de
 * quarta que o Hoje e o "Monte meu dia" usam continua na fatia, mas fica fora das vistas de Tarefas enquanto não
 * mudar (versão 1): é assim que a tela mostra o estado Sem tarefas do Figma sem mexer nos dados do Assistente.
 */
export function visiveis(itens: readonly Tarefa[], demo?: string): Tarefa[] {
  return itens.filter((t) => !t.removidaEm && !(demo === 'vazio' && t.id === 't-estudo-qua' && t.versao === 1))
}

// ---------------------------------------------------------------- filtros

export type FiltroPrazo = 'atrasadas' | 'hoje' | 'semana' | 'depois' | 'sem'
/** Valor de "sem projeto" e "sem prioridade" nos filtros. */
export const SEM = '-'

export interface Filtros {
  projeto?: string
  etapa?: EtapaTarefa
  prioridade?: Prioridade | typeof SEM
  area?: string
  prazo?: FiltroPrazo
}
export type ChaveFiltro = keyof Filtros

/** Ordem dos chips (como no Figma): Projeto, Status, Prioridade, Área e Prazo. */
export const CHAVES: readonly ChaveFiltro[] = ['projeto', 'etapa', 'prioridade', 'area', 'prazo']
export const NOME_FILTRO: Record<ChaveFiltro, string> = { projeto: 'Projeto', etapa: 'Status', prioridade: 'Prioridade', area: 'Área', prazo: 'Prazo' }

const NOME_PRAZO: Record<FiltroPrazo, string> = {
  atrasadas: 'atrasadas',
  hoje: 'hoje',
  semana: 'esta semana',
  depois: 'depois desta semana',
  sem: 'sem prazo',
}

/** Domingo da semana de `hoje` (a semana começa na segunda, como no calendário do Figma). */
export function fimDaSemana(hoje: string): string {
  return adicionarDias(hoje, (7 - diaDaSemana(hoje)) % 7)
}

/**
 * Prazo:
 *  - atrasadas: abertas com o prazo antes de hoje;
 *  - hoje: prazo hoje;
 *  - esta semana: prazo até domingo, contando as atrasadas e as que já foram entregues antes (é o "o que tinha para
 *    esta semana" do Kanban do Figma, que mostra o briefing de 10/11 concluído);
 *  - depois desta semana: prazo depois de domingo;
 *  - sem prazo.
 */
function casaPrazo(t: Tarefa, f: FiltroPrazo, hoje: string): boolean {
  switch (f) {
    case 'atrasadas':
      return diasDeAtraso(t, hoje) > 0
    case 'hoje':
      return t.prazo === hoje
    case 'semana':
      return !!t.prazo && t.prazo <= fimDaSemana(hoje)
    case 'depois':
      return !!t.prazo && t.prazo > fimDaSemana(hoje)
    case 'sem':
      return !t.prazo
  }
}

function casaUm(t: Tarefa, chave: ChaveFiltro, valor: string, hoje: string): boolean {
  switch (chave) {
    case 'projeto':
      return valor === SEM ? !t.projeto : t.projeto === valor
    case 'etapa':
      return t.etapa === valor
    case 'prioridade':
      return valor === SEM ? !t.prioridade : t.prioridade === valor
    case 'area':
      return t.area === valor
    case 'prazo':
      return casaPrazo(t, valor as FiltroPrazo, hoje)
  }
}

/** A tarefa passa em todos os filtros ligados (cada filtro tem um valor só). */
export function casa(t: Tarefa, f: Filtros, hoje: string, ignorar?: ChaveFiltro): boolean {
  return CHAVES.every((c) => c === ignorar || f[c] === undefined || casaUm(t, c, f[c]!, hoje))
}

export const aplicarFiltros = (itens: readonly Tarefa[], f: Filtros, hoje: string) => itens.filter((t) => casa(t, f, hoje))

/** Quantas aparecem com este filtro desligado (o "Todos" do menu), mantendo os outros. */
export const contarSemFiltro = (itens: readonly Tarefa[], f: Filtros, hoje: string, chave: ChaveFiltro) => itens.filter((t) => casa(t, f, hoje, chave)).length

export const temFiltro = (f: Filtros) => CHAVES.some((c) => f[c] !== undefined)

export interface OpcaoFiltro {
  valor: string
  rotulo: string
  /** Quantas tarefas aparecem com esta opção, mantendo os outros filtros (contagem facetada). */
  contagem: number
}

const unicos = (xs: (string | undefined)[]) => [...new Set(xs.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'pt-BR'))

/** As opções de um filtro, com a contagem de cada uma considerando os outros filtros ligados. */
export function opcoesDe(chave: ChaveFiltro, itens: readonly Tarefa[], f: Filtros, hoje: string): OpcaoFiltro[] {
  const base = itens.filter((t) => casa(t, f, hoje, chave))
  const conta = (valor: string) => base.filter((t) => casaUm(t, chave, valor, hoje)).length
  let pares: [string, string][]
  switch (chave) {
    case 'projeto':
      pares = [...unicos(itens.map((t) => t.projeto)).map((p): [string, string] => [p, p]), [SEM, 'Sem projeto']]
      break
    case 'etapa':
      pares = ETAPAS.map((e) => [e, NOME_ETAPA[e]])
      break
    case 'prioridade':
      pares = [...(['alta', 'media', 'baixa'] as const).map((p): [string, string] => [p, NOME_PRIORIDADE[p]]), [SEM, 'Sem prioridade']]
      break
    case 'area':
      pares = unicos(itens.map((t) => t.area)).map((a) => [a, a])
      break
    case 'prazo':
      pares = (['atrasadas', 'hoje', 'semana', 'depois', 'sem'] as const).map((p) => [p, NOME_PRAZO[p].charAt(0).toUpperCase() + NOME_PRAZO[p].slice(1)])
      break
  }
  return pares.map(([valor, rotulo]) => ({ valor, rotulo, contagem: conta(valor) }))
}

/** Rótulo do chip: "Projeto: Site da padaria", "Prazo: esta semana", ou só "Status" quando desligado. */
export function rotuloDoChip(chave: ChaveFiltro, valor: string | undefined): string {
  if (valor === undefined) return NOME_FILTRO[chave]
  const v =
    chave === 'etapa'
      ? NOME_ETAPA[valor as EtapaTarefa].toLowerCase()
      : chave === 'prioridade'
        ? valor === SEM
          ? 'sem'
          : NOME_PRIORIDADE[valor as Prioridade].toLowerCase()
        : chave === 'prazo'
          ? NOME_PRAZO[valor as FiltroPrazo]
          : valor === SEM
            ? 'sem projeto'
            : valor
  return `${NOME_FILTRO[chave]}: ${v}`
}

/** Filtros guardados na URL (#/tarefas/kanban?projeto=…&prazo=semana), para a página voltar igual. */
export function filtrosDaUrl(busca: string): Filtros {
  const q = new URLSearchParams(busca)
  const f: Filtros = {}
  for (const c of CHAVES) {
    const v = q.get(c)
    if (v) (f as Record<string, string>)[c] = v
  }
  if (f.etapa && !ETAPAS.includes(f.etapa)) delete f.etapa
  if (f.prazo && !(f.prazo in NOME_PRAZO)) delete f.prazo
  if (f.prioridade && f.prioridade !== SEM && !(f.prioridade in NOME_PRIORIDADE)) delete f.prioridade
  return f
}

export function filtrosParaUrl(f: Filtros): string {
  const q = new URLSearchParams()
  for (const c of CHAVES) if (f[c] !== undefined) q.set(c, f[c]!)
  return q.toString().replace(/\+/g, '%20')
}

// ---------------------------------------------------------------- textos

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** "11 abertas · 4 vencem hoje · 1 atrasada"; sem nada aberto, "0 abertas · 3 concluídas em novembro". */
export function folioTarefas(itens: readonly Tarefa[], hoje: string): string {
  const abertas = itens.filter(aberta)
  if (!abertas.length) {
    const mes = hoje.slice(0, 7)
    const feitas = itens.filter((t) => t.feitaEm && isoData(new Date(t.feitaEm)).startsWith(mes)).length
    return feitas ? `0 abertas · ${plural(feitas, 'concluída', 'concluídas')} em ${MESES[Number(hoje.slice(5, 7)) - 1]}` : '0 abertas'
  }
  const vencem = abertas.filter((t) => t.prazo === hoje).length
  const atrasadas = abertas.filter((t) => diasDeAtraso(t, hoje) > 0).length
  return [
    plural(abertas.length, 'aberta', 'abertas'),
    vencem ? `${vencem} ${vencem === 1 ? 'vence' : 'vencem'} hoje` : '',
    atrasadas ? plural(atrasadas, 'atrasada', 'atrasadas') : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

/** Descrição da linha da lista: "atrasada · 15/11", "em andamento · 18/11", "pendente · sem prazo". */
export function descricaoDaLinha(t: Tarefa, hoje: string): string {
  const estado = diasDeAtraso(t, hoje) > 0 ? 'atrasada' : NOME_ETAPA[t.etapa].toLowerCase()
  return `${estado} · ${t.prazo ? dataCurta(t.prazo) : 'sem prazo'}`
}

/** "Qui 19/11" */
export const diaCurto = (iso: string) => `${diaAbrev(iso, true)} ${dataCurta(iso)}`

/** Linha "Quando" do Detalhe: dia e faixa de horário ("Qui 19/11 · 11:30–13:00") ou o prazo, sem hora. */
export function quandoDe(t: Tarefa, hoje: string): { titulo: string; descricao: string } {
  if (t.prazo && t.hora) {
    const fim = t.duracaoMin ? `–${paraHhmm(paraMinutos(t.hora) + t.duracaoMin)}` : ''
    return { titulo: `${diaCurto(t.prazo)} · ${t.hora}${fim}`, descricao: t.quando ?? 'na Agenda' }
  }
  if (t.prazo) {
    const d = diasEntre(hoje, t.prazo)
    const rel = d < 0 ? `venceu ${diaCurto(t.prazo).toLowerCase()}` : d === 0 ? 'vence hoje' : d === 1 ? 'vence amanhã' : `vence ${diaCurto(t.prazo).toLowerCase()}`
    return { titulo: 'Sem horário marcado', descricao: t.quando ?? `${rel}${t.duracaoMin ? ` · ${duracao(t.duracaoMin)}` : ''}` }
  }
  return { titulo: 'Sem prazo nem horário', descricao: t.quando ?? 'use Reagendar para escolher um dia' }
}

/** Etiqueta de prazo do Detalhe: atrasada (perigo), vence hoje (alerta), vence em X (neutro) ou concluída. */
export function etiquetaDoPrazo(t: Tarefa, hoje: string): { tom: 'perigo' | 'alerta' | 'neutro' | 'sucesso'; texto: string } | undefined {
  if (t.etapa === 'concluida') return { tom: 'sucesso', texto: t.feitaEm ? `concluída ${dataCurta(isoData(new Date(t.feitaEm)))}` : 'concluída' }
  const dias = diasDeAtraso(t, hoje)
  if (dias > 0) return { tom: 'perigo', texto: `atrasada ${atraso(dias)}` }
  if (!t.prazo) return undefined
  if (t.prazo === hoje) return { tom: 'alerta', texto: 'vence hoje' }
  return { tom: 'neutro', texto: `vence ${diasEntre(hoje, t.prazo) === 1 ? 'amanhã' : diaCurto(t.prazo).toLowerCase()}` }
}

// ---------------------------------------------------------------- previsão de entrega

export interface Previsao {
  /** 'YYYY-MM-DD' */
  provavel: string
  ate: string
  /** Quantas tarefas entraram na conta. */
  base: number
  /** 'parecidas': do mesmo projeto (ou área); 'ritmo': todas as concluídas da janela, quando faltam parecidas. */
  criterio: 'parecidas' | 'ritmo'
  /** O "pode ir até" passa do prazo da tarefa, que ainda não venceu (a atrasada já passou: não é mais um risco). */
  passaDoPrazo: boolean
}

/** Janela do "seu ritmo das últimas 2 semanas". */
export const JANELA_DIAS = 14
/** Abaixo disso, as parecidas não bastam e entra o ritmo geral. */
const MINIMO_PARECIDAS = 2

const mediana = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/**
 * Previsão de entrega ("provável 18/11 · pode ir até 22/11"). A regra, por partes:
 *  1. Histórico: as tarefas concluídas nos últimos 14 dias (o "seu ritmo das últimas 2 semanas"). Delas, as
 *     **parecidas** são as do mesmo projeto; sem projeto, as da mesma área. Com menos de 2 parecidas, a conta usa
 *     todas as concluídas da janela (o ritmo geral). Sem nenhuma concluída na janela, não há previsão.
 *  2. Quanto cada uma levou: dias corridos da criação até a conclusão (no mínimo 1).
 *  3. Quanto falta desta: os passos abertos ÷ os passos. Sem passos: tudo, se pendente; metade, se em andamento.
 *  4. Provável = hoje + a mediana × o que falta; pode ir até = hoje + a mais demorada × o que falta.
 *     Os dois arredondam para cima, em dias. A tarefa concluída não tem previsão.
 * Exemplo do Figma: "Texto da seção Sobre" tem 2 de 4 passos (falta ½); as 3 parecidas levaram 1, 2 e 10 dias;
 * mediana 2 × ½ = 1 dia (18/11) e a mais demorada 10 × ½ = 5 dias (22/11).
 */
export function previsaoDeEntrega(t: Tarefa, todas: readonly Tarefa[], hoje: string): Previsao | undefined {
  if (t.etapa === 'concluida') return undefined
  const inicioJanela = adicionarDias(hoje, -JANELA_DIAS)
  const janela = todas.filter((x) => {
    if (x.id === t.id || x.etapa !== 'concluida' || !x.feitaEm || x.removidaEm) return false
    const d = isoData(new Date(x.feitaEm))
    return d >= inicioJanela && d <= hoje
  })
  if (!janela.length) return undefined
  const parecidas = janela.filter((x) => (t.projeto ? x.projeto === t.projeto : !x.projeto && x.area === t.area))
  const usadas = parecidas.length >= MINIMO_PARECIDAS ? parecidas : janela
  const levou = usadas.map((x) => Math.max(1, diasEntre(isoData(new Date(x.criadaEm)), isoData(new Date(x.feitaEm!)))))
  const falta = t.subtarefas.length ? t.subtarefas.filter((s) => !s.feita).length / t.subtarefas.length : t.etapa === 'andamento' ? 0.5 : 1
  const provavel = adicionarDias(hoje, Math.ceil(mediana(levou) * falta))
  const ate = adicionarDias(hoje, Math.ceil(Math.max(...levou) * falta))
  return { provavel, ate, base: usadas.length, criterio: usadas === parecidas ? 'parecidas' : 'ritmo', passaDoPrazo: !!t.prazo && t.prazo >= hoje && ate > t.prazo }
}

/** Os textos da caixa "Previsão de entrega". */
export function textoDaPrevisao(p: Previsao): { linha: string; explicacao: string } {
  const linha = p.provavel === p.ate ? `provável ${dataCurta(p.provavel)}` : `provável ${dataCurta(p.provavel)} · pode ir até ${dataCurta(p.ate)}`
  const base =
    p.criterio === 'parecidas'
      ? `Com base em ${plural(p.base, 'tarefa parecida', 'tarefas parecidas')} e no seu ritmo das últimas 2 semanas.`
      : `Com base ${p.base === 1 ? 'na tarefa que você concluiu' : `nas ${p.base} tarefas que você concluiu`} nas últimas 2 semanas.`
  return { linha, explicacao: base }
}

// ---------------------------------------------------------------- mover e desfazer

/**
 * As ações para levar uma tarefa a outra etapa. Concluir e reabrir usam as ações próprias (o Jogador ouve
 * tarefas/concluir e tarefas/reabrir); entre Pendente e Em andamento, tarefas/mover.
 */
export function acoesParaMover(t: Tarefa, para: EtapaTarefa, em: string): Acao[] {
  if (t.etapa === para) return []
  if (para === 'concluida') return [{ tipo: 'tarefas/concluir', id: t.id, em }]
  if (t.etapa === 'concluida') {
    const reabrir: Acao = { tipo: 'tarefas/reabrir', id: t.id }
    return para === 'pendente' ? [reabrir] : [reabrir, { tipo: 'tarefas/mover', id: t.id, etapa: para, em }]
  }
  return [{ tipo: 'tarefas/mover', id: t.id, etapa: para, em }]
}

/**
 * Retrato do que as ações vão mudar (para o Desfazer do toast, com tarefas/restaurarRetrato): roda as ações na
 * fatia e guarda o "antes" de toda tarefa que mudaria. Pega também a próxima do Hoje quando concluir o agora.
 */
export function retratoAntes(estado: EstadoTarefas, acoes: readonly Acao[]): Tarefa[] {
  const depois = acoes.reduce(reduzirTarefas, estado)
  const novos = new Map(depois.itens.map((t) => [t.id, t]))
  return estado.itens.filter((t) => novos.get(t.id) !== t)
}

/**
 * O Desfazer de um toast: o retrato de antes, com a versão de cada item logo depois das ações. Se o item mudar de
 * novo (um passo marcado, outro movimento), o retrato deixa de valer e o Desfazer não apaga essa mudança.
 */
export function desfazerDe(estado: EstadoTarefas, acoes: readonly Acao[]): Extract<Acao, { tipo: 'tarefas/restaurarRetrato' }> {
  const depois = acoes.reduce(reduzirTarefas, estado)
  const novos = new Map(depois.itens.map((t) => [t.id, t]))
  const itens = estado.itens.filter((t) => novos.get(t.id) !== t)
  const versoes = Object.fromEntries(itens.map((t) => [t.id, novos.get(t.id)?.versao ?? -1]))
  return { tipo: 'tarefas/restaurarRetrato', itens, versoes }
}

/** Uma ação só, ou o lote (o Desfazer volta tudo de uma vez). */
export const juntar = (acoes: Acao[]): Acao => (acoes.length === 1 ? acoes[0] : { tipo: 'sistema/lote', acoes })
