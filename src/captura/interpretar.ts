/**
 * Interpretador da captura rápida: lê o que a pessoa escreveu ou falou, em pt-BR, e propõe o tipo e os campos.
 *
 * É puro: recebe o "agora" (data e hora de Recife) como parâmetro e nunca lê o relógio.
 * Nunca decide sozinho: o resultado vira um cartão de confirmação, e nada é salvo antes do Confirmar.
 *
 * Entende:
 *  - números em dígitos e por extenso: 45 · 45,90 · 1.200,50 · R$ 45 · 45 reais · 45 conto · 2k · 2 mil ·
 *    quarenta e cinco · cento e vinte · dois mil e quinhentos · "45 reais e 90 centavos";
 *  - valor vago ("quarenta e poucos", "uns 40", "quase 50", "entre 40 e 50", "uns trocados"): fica sem valor,
 *    marcado como ambíguo, para a pessoa escrever o valor exato;
 *  - datas: hoje, amanhã, depois de amanhã, ontem, anteontem, dias da semana ("sexta", "sexta que vem",
 *    "próxima segunda", "sexta passada"), "dia 20", "20/11", "20/11/2026", "20 de novembro";
 *  - horas: 10h, 10:30, 14h30, às 14, meio-dia, meia-noite, duas da tarde, dez e meia, das 10 às 12;
 *  - tipos: gasto (gastei, paguei, comprei, R$…), receita (recebi), evento (reunião, consulta, aula… com hora),
 *    nota ("nota:", "anotar"), hábito ("todo dia", "hábito") e tarefa (o padrão);
 *  - categorias de gasto: mercado → Alimentação (envelope Mercado), ifood/restaurante → Alimentação,
 *    uber/99/ônibus/gasolina → Transporte, farmácia → Saúde, cinema/bar → Lazer, aluguel → Moradia.
 *
 * Limites conhecidos (heurísticas, sempre conferidas no cartão):
 *  - "às 3" sem período vira 15:00 (de 1 a 6 assume a tarde); "às 7" fica 07:00;
 *  - "sexta" é a próxima sexta; "sexta que vem" é a sexta da semana seguinte (semana de segunda a domingo);
 *    num gasto, "sexta" é a última sexta que passou;
 *  - só a primeira data e a primeira hora contam; meses por extenso só com "dia N de <mês>" ou "N de <mês>".
 */
import { adicionarDias, diaDaSemana, paraHhmm, paraMinutos } from '../dados/formato'

export type TipoCaptura = 'tarefa' | 'nota' | 'gasto' | 'receita' | 'evento' | 'habito'

/** O "agora" de quem fala: data 'YYYY-MM-DD' e hora 'HH:MM' (Recife). */
export interface Agora {
  data: string
  hora: string
}

export interface OpcoesInterpretar {
  /** Tipo escolhido pela pessoa nos chips: vale mais que o detectado. */
  forcar?: TipoCaptura
  /** Áreas que já existem (disciplinas, "Casa", "Estágio"), para ligar a tarefa. */
  areas?: string[]
}

export interface Interpretacao {
  /** O que a pessoa disse, sem espaços nas pontas. */
  texto: string
  tipo: TipoCaptura
  /** Título da tarefa ou do evento, texto da nota, nome do hábito ou descrição do lançamento. */
  titulo: string
  /** Gasto e receita: valor em centavos, sempre positivo. Ausente quando não foi dito ou ficou vago. */
  valorCentavos?: number
  /** O valor foi dito de um jeito vago ("quarenta e poucos"): o campo vem vazio, para a pessoa completar. */
  valorAmbiguo: boolean
  categoria?: string
  /** Nome do envelope sugerido quando a palavra pede um específico (mercado → Mercado). */
  envelope?: string
  /** Data do lançamento, prazo da tarefa ou dia do evento ('YYYY-MM-DD'). */
  data?: string
  hora?: string
  horaFim?: string
  duracaoMin?: number
  area?: string
}

// ---------------------------------------------------------------- texto em pedaços

interface Token {
  /** Como foi escrito. */
  o: string
  /** Minúsculo e sem acento, para comparar. */
  n: string
}

const RE_TOKEN = /R\$|\d+(?:[.,:/]\d+)*(?:h\d{0,2}|k(?!\p{L}))?|[\p{L}\p{M}\d]+(?:-[\p{L}\p{M}\d]+)*|\S/giu

/** Minúsculo e sem acento: "Física" → "fisica". */
export const normalizar = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')

function tokenizar(texto: string): Token[] {
  return Array.from(texto.matchAll(RE_TOKEN), (m) => ({ o: m[0], n: normalizar(m[0]) }))
}

const ehPontuacao = (tk?: Token) => !!tk && !/[\p{L}\p{N}]/u.test(tk.o)

const capitalizar = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** A frase começa na posição `pos`? (compara a forma normalizada) */
function combina(t: Token[], pos: number, frase: string[]): boolean {
  return pos >= 0 && frase.every((w, k) => t[pos + k]?.n === w)
}

function juntar(tks: Token[]): string {
  let s = ''
  for (const tk of tks) {
    const cola = /^[,.;:!?%)\]}”’]$/.test(tk.o) || /[([{“‘]$/.test(s)
    s += (s && !cola ? ' ' : '') + tk.o
  }
  return s
}

// ---------------------------------------------------------------- números

const EXTENSO = new Map<string, number>(
  Object.entries({
    zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
    dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezesseis: 16, dezasseis: 16,
    dezessete: 17, dezassete: 17, dezoito: 18, dezenove: 19, dezanove: 19,
    vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
    cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400,
    quatrocentas: 400, quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700,
    setecentas: 700, oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900,
  }),
)
const valorExtenso = (w?: string) => (w === undefined ? undefined : EXTENSO.get(w))

const UNIDADES_DINHEIRO = new Set(['real', 'reais', 'conto', 'contos', 'pila', 'pilas', 'mango', 'mangos', 'pratas'])
const CENTAVOS = new Set(['centavo', 'centavos'])
/** "um" e "uma" só contam como número diante de uma unidade ("um real", "uma hora") ou onde já se espera número. */
const DEPOIS_DE_UM = new Set([...UNIDADES_DINHEIRO, ...CENTAVOS, 'mil', 'hora', 'horas'])

interface Numero {
  valor: number
  /** Índice do primeiro token depois do número. */
  fim: number
  /** Tem cara de dinheiro sozinho: centavos com vírgula (45,90) ou "k" (2k). */
  forte: boolean
}

function numeroDeDigitos(s: string): { valor: number; forte: boolean } | null {
  const k = /\dk$/.test(s)
  const c = k ? s.slice(0, -1) : s
  let v: number
  if (/^\d+$/.test(c)) v = Number(c)
  else if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(c)) v = Number(c.replace(/\./g, '').replace(',', '.'))
  else if (/^\d+,\d{1,2}$/.test(c)) v = Number(c.replace(',', '.'))
  else if (/^\d+\.\d{1,2}$/.test(c)) v = Number(c)
  else return null
  return { valor: k ? v * 1000 : v, forte: k || /,\d{2}$/.test(c) }
}

/** "quarenta e cinco", "cento e vinte", "dois mil e quinhentos". Para no primeiro pedaço que não encaixa. */
function lerExtenso(t: Token[], i: number, umLivre: boolean): { valor: number; fim: number } | null {
  let total = 0
  let grupo = 0
  let limite = Infinity
  let leu = false
  let j = i
  while (j < t.length) {
    const w = t[j].n
    if (w === 'mil') {
      total += (grupo || 1) * 1000
      grupo = 0
      leu = true
      limite = 1000
      j++
      const prox = valorExtenso(t[j + 1]?.n)
      if (t[j]?.n === 'e' && prox !== undefined && prox < 1000) j++
      continue
    }
    const v = valorExtenso(w)
    if (v === undefined || v >= limite) break
    if ((w === 'um' || w === 'uma') && !leu && !umLivre && !DEPOIS_DE_UM.has(t[j + 1]?.n ?? '')) break
    grupo += v
    leu = true
    j++
    // Depois de centena só cabe dezena ou unidade; depois de dezena (20 a 90), só unidade; depois de 1 a 19, nada.
    limite = w === 'cem' ? 0 : v >= 100 ? 100 : v >= 20 ? 10 : 0
    const prox = valorExtenso(t[j + 1]?.n)
    if (t[j]?.n === 'e' && prox !== undefined && prox < limite) j++
    else if (t[j]?.n !== 'mil') break
  }
  return leu ? { valor: total + grupo, fim: j } : null
}

function lerNumero(t: Token[], i: number, umLivre = false): Numero | null {
  const tk = t[i]
  if (!tk) return null
  const d = numeroDeDigitos(tk.n)
  if (d) {
    let valor = d.valor
    let fim = i + 1
    if (t[fim]?.n === 'mil') {
      valor *= 1000
      fim++
      if (t[fim]?.n === 'e') {
        const resto = lerNumero(t, fim + 1, true)
        if (resto && resto.valor < 1000) {
          valor += resto.valor
          fim = resto.fim
        }
      }
    }
    return { valor, fim, forte: d.forte }
  }
  const e = lerExtenso(t, i, umLivre)
  return e && { ...e, forte: false }
}

/** Valor digitado num campo ("45", "45,90", "R$ 1.200,50") em centavos. Indefinido se não for um valor positivo. */
export function lerValor(texto: string): number | undefined {
  const s = texto.replace(/r\$/i, '').replace(/\s+/g, '')
  const d = numeroDeDigitos(s)
  if (!d || !(d.valor > 0)) return undefined
  return Math.round(d.valor * 100)
}

/** Centavos no formato do campo de valor: 4500 → "45,00". */
export function formatarValor(centavos: number): string {
  return (Math.abs(centavos) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// ---------------------------------------------------------------- horas e durações

type Periodo = 'manha' | 'tarde' | 'noite' | 'madrugada'
const PERIODOS = new Map<string, Periodo>([
  ['manha', 'manha'],
  ['tarde', 'tarde'],
  ['noite', 'noite'],
  ['madrugada', 'madrugada'],
])
const ANTES_PERIODO = new Set(['da', 'de', 'a', 'pela', 'na', 'nesta', 'esta'])
/** Hora sugerida quando só se disse o período ("amanhã de manhã"). */
const HORA_DO_PERIODO: Record<Periodo, string> = { manha: '09:00', tarde: '14:00', noite: '19:00', madrugada: '06:00' }

function lerPeriodo(t: Token[], j: number): { periodo: Periodo; fim: number } | null {
  const p = PERIODOS.get(t[j + 1]?.n ?? '')
  if (p && ANTES_PERIODO.has(t[j]?.n ?? '')) return { periodo: p, fim: j + 2 }
  if (t[j]?.n === 'cedo') return { periodo: 'manha', fim: j + 1 }
  return null
}

const MARCA_HORA = new Set(['h', 'hora', 'horas', 'hs', 'hrs'])
const MINUTOS = new Set(['min', 'minuto', 'minutos'])
/** Preposição logo antes da hora ("às 10", "das 10", "pelas 10"). */
const PREP_HORA = new Set(['as', 'a', 'das', 'pelas', 'pras'])
/** O que pode vir antes da hora e sai junto com ela ("por volta das", "lá pelas", "a partir das"). */
const CADEIA_HORA = new Set([...PREP_HORA, 'ao', 'por', 'volta', 'la', 'ate', 'para', 'pra', 'de', 'desde', 'partir'])

interface HoraLida {
  h: number
  mi: number
  fim: number
  periodo?: Periodo
  /** 10h, 10:30, meio-dia: é hora sem precisar de contexto. */
  explicita: boolean
  marcador: boolean
  meia: boolean
}

function lerHoraBruta(t: Token[], i: number): HoraLida | null {
  const n = t[i]?.n
  if (!n) return null
  const m = /^(\d{1,2})h(\d{2})?$/.exec(n) ?? /^(\d{1,2}):(\d{2})$/.exec(n)
  if (m) {
    const h = Number(m[1])
    const mi = Number(m[2] ?? 0)
    if (h > 23 || mi > 59) return null
    const p = lerPeriodo(t, i + 1)
    return { h, mi, fim: p?.fim ?? i + 1, periodo: p?.periodo, explicita: true, marcador: true, meia: false }
  }
  if (n === 'meio-dia' || (n === 'meio' && t[i + 1]?.n === 'dia')) return { h: 12, mi: 0, fim: i + (n === 'meio' ? 2 : 1), explicita: true, marcador: true, meia: false }
  if (n === 'meia-noite' || (n === 'meia' && t[i + 1]?.n === 'noite')) return { h: 0, mi: 0, fim: i + (n === 'meia' ? 2 : 1), explicita: true, marcador: true, meia: false }
  if (!/^\d{1,2}$/.test(n) && valorExtenso(n) === undefined) return null
  const nu = lerNumero(t, i, true)
  if (!nu || !Number.isInteger(nu.valor) || nu.valor > 23) return null
  let j = nu.fim
  let mi = 0
  let meia = false
  if (t[j]?.n === 'e' && t[j + 1]?.n === 'meia' && t[j + 2]?.n !== 'hora') {
    mi = 30
    meia = true
    j += 2
  } else if (t[j]?.n === 'e') {
    const mm = lerNumero(t, j + 1, true)
    if (mm && Number.isInteger(mm.valor) && mm.valor > 0 && mm.valor < 60 && !UNIDADES_DINHEIRO.has(t[mm.fim]?.n ?? '')) {
      mi = mm.valor
      j = mm.fim
      if (MINUTOS.has(t[j]?.n ?? '')) j++
    }
  }
  let marcador = false
  if (MARCA_HORA.has(t[j]?.n ?? '')) {
    marcador = true
    j++
  }
  const p = lerPeriodo(t, j)
  return { h: nu.valor, mi, fim: p?.fim ?? j, periodo: p?.periodo, explicita: false, marcador, meia }
}

function minutosDe(hb: HoraLida, periodoDoDia?: Periodo): number {
  let h = hb.h
  const periodo = hb.periodo ?? (hb.explicita ? undefined : periodoDoDia)
  if (periodo === 'tarde' || periodo === 'noite') h = h === 12 && periodo === 'noite' ? 0 : h < 12 ? h + 12 : h
  else if (!periodo && !hb.explicita && h >= 1 && h <= 6) h += 12 // "às 3" = 15:00
  return h * 60 + hb.mi
}

/** Palavras que podem seguir uma hora ("às 10 com a Ana", "às 10 amanhã"). */
const CONTINUA_HORA = new Set(['e', 'da', 'de', 'do', 'na', 'no', 'em', 'com', 'pra', 'para', 'pro', 'ate', 'que', 'pelo', 'pela', 'hoje', 'amanha', 'depois', 'antes', 'ou'])

/** "as 2 pizzas": o "as" é artigo, não hora. */
function pareceSubstantivo(tk?: Token): boolean {
  return !!tk && /^\p{L}/u.test(tk.o) && !CONTINUA_HORA.has(tk.n) && !DIAS_SEMANA.has(tk.n) && !MARCA_HORA.has(tk.n)
}

function inicioCadeia(t: Token[], i: number, cadeia: Set<string>, usado: boolean[]): number {
  let a = i
  while (a > 0 && !usado[a - 1] && cadeia.has(t[a - 1].n)) a--
  return a
}

interface Horario {
  inicio: number
  fim?: number
  ini: number
  ate: number
}

function lerHorario(t: Token[], i: number, usado: boolean[], periodoDoDia?: Periodo): Horario | null {
  const hb = lerHoraBruta(t, i)
  if (!hb) return null
  const prev = t[i - 1]
  const comPrep = !!prev && !usado[i - 1] && PREP_HORA.has(prev.n)
  // "as 2 pizzas", "a uma amiga": sem acento e seguido de substantivo, é artigo.
  const artigo = ['as', 'a'].includes(prev?.o.toLowerCase() ?? '')
  if (comPrep && artigo && !hb.explicita && !hb.periodo && !hb.marcador && pareceSubstantivo(t[hb.fim])) return null
  if (!(hb.explicita || hb.periodo || comPrep || hb.meia || (hb.marcador && hb.h >= 7))) return null
  const inicio = minutosDe(hb, periodoDoDia)
  let ate = hb.fim
  let fim: number | undefined
  const sep = t[ate]
  if (sep && (sep.n === 'as' || sep.n === 'a' || sep.n === 'ate' || sep.o === '-')) {
    const h2 = lerHoraBruta(t, ate + 1)
    if (h2) {
      let f = minutosDe(h2, hb.periodo ?? periodoDoDia)
      if (f <= inicio && f < 720 && f + 720 > inicio) f += 720
      // "das 22h à meia-noite": termina à meia-noite (00:00 do dia seguinte).
      else if (f === 0) f = 24 * 60
      if (f > inicio) {
        fim = f
        ate = h2.fim
      }
    }
  }
  return { inicio, fim, ini: inicioCadeia(t, i, CADEIA_HORA, usado), ate }
}

/** Um tempo: "30 minutos", "2 horas", "1 hora e meia", "meia hora", "2h", "1h30". */
function lerTempo(t: Token[], j: number): { min: number; fim: number; n: number; unidade: 'min' | 'hora' | 'compacto' } | null {
  if (t[j]?.n === 'meia' && t[j + 1]?.n === 'hora') return { min: 30, fim: j + 2, n: 0.5, unidade: 'hora' }
  const hm = /^(\d{1,2})h(\d{2})?$/.exec(t[j]?.n ?? '')
  if (hm) return { min: Number(hm[1]) * 60 + Number(hm[2] ?? 0), fim: j + 1, n: Number(hm[1]), unidade: 'compacto' }
  const nu = lerNumero(t, j, true)
  if (!nu || !(nu.valor > 0)) return null
  let k = nu.fim
  const u = t[k]?.n ?? ''
  if (MINUTOS.has(u)) return { min: Math.round(nu.valor), fim: k + 1, n: nu.valor, unidade: 'min' }
  if (!MARCA_HORA.has(u)) return null
  let min = Math.round(nu.valor * 60)
  k++
  if (t[k]?.n === 'e' && t[k + 1]?.n === 'meia') {
    min += 30
    k += 2
  }
  return { min, fim: k, n: nu.valor, unidade: 'hora' }
}

function lerDuracao(t: Token[], i: number): { min: number; fim: number } | null {
  const comPrep = t[i].n === 'por' || t[i].n === 'durante'
  const tempo = lerTempo(t, comPrep ? i + 1 : i)
  if (!tempo) return null
  if (comPrep || tempo.unidade === 'min') return tempo
  // Sem "por": "2 horas" e "2h" são duração quando não há "às" antes nem período depois ("estudar 2h");
  // "10 horas", "10h" e "às 2 horas" são hora.
  const limite = tempo.unidade === 'compacto' ? 4 : 6
  if (tempo.n <= limite && !lerPeriodo(t, tempo.fim) && !CADEIA_HORA.has(t[i - 1]?.n ?? '')) return tempo
  return null
}

/** "daqui a 2 horas", "daqui 30 minutos": minutos a partir de agora. */
function lerDaqui(t: Token[], i: number): { min: number; fim: number } | null {
  if (t[i].n !== 'daqui') return null
  const tempo = lerTempo(t, t[i + 1]?.n === 'a' ? i + 2 : i + 1)
  return tempo && { min: tempo.min, fim: tempo.fim }
}

// ---------------------------------------------------------------- datas

type ExprData =
  | { k: 'rel'; dias: number }
  | { k: 'semana'; dia: number; proxima: boolean; passada: boolean }
  | { k: 'diaMes'; dia: number; mes?: number; ano?: number }

const DIAS_SEMANA = new Map<string, number>([
  ['domingo', 0],
  ['segunda', 1],
  ['segunda-feira', 1],
  ['terca', 2],
  ['terca-feira', 2],
  ['quarta', 3],
  ['quarta-feira', 3],
  ['quinta', 4],
  ['quinta-feira', 4],
  ['sexta', 5],
  ['sexta-feira', 5],
  ['sabado', 6],
])
const MESES = new Map<string, number>(
  ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'].map((m, i) => [m, i + 1]),
)
/** O que pode vir antes da data e sai junto ("na sexta", "até amanhã", "para o dia 20"). */
const CADEIA_DATA = new Set(['na', 'no', 'nesta', 'neste', 'nessa', 'nesse', 'esta', 'este', 'essa', 'esse', 'ate', 'para', 'pra', 'pro', 'de', 'do', 'da', 'em', 'a', 'o', 'desde', 'proxima', 'proximo', 'numa', 'num', 'antes'])
/** O que pode seguir um dia da semana (para não confundir com o ordinal: "a segunda parte"). */
const CONTINUA_DATA = new Set(['as', 'a', 'das', 'de', 'da', 'do', 'no', 'na', 'nos', 'nas', 'em', 'com', 'e', 'ou', 'pra', 'para', 'pro', 'ate', 'que', 'pela', 'pelo', 'cedo', 'passada', 'passado', 'feira', 'depois', 'antes', 'tem', 'vou', 'preciso'])

function pareceDiaDaSemana(t: Token[], fim: number): boolean {
  const prox = t[fim]
  if (!prox || ehPontuacao(prox) || /^\d/.test(prox.n)) return true
  return CONTINUA_DATA.has(prox.n) || prox.n === 'meio-dia'
}

function lerDataEm(t: Token[], i: number): { expr: ExprData; fim: number } | null {
  const n = t[i].n
  const rel = (dias: number, fim: number) => ({ expr: { k: 'rel' as const, dias }, fim })
  if (n === 'hoje' || n === 'hj') return rel(0, i + 1)
  if (n === 'amanha') return rel(1, i + 1)
  if (n === 'depois' && combina(t, i + 1, ['de', 'amanha'])) return rel(2, i + 3)
  if (n === 'ontem') return rel(-1, i + 1)
  if (n === 'anteontem') return rel(-2, i + 1)
  if (n === 'antes' && combina(t, i + 1, ['de', 'ontem'])) return rel(-2, i + 3)

  const dia = DIAS_SEMANA.get(n)
  if (dia !== undefined) {
    let fim = i + 1
    if (t[fim]?.n === 'feira') fim++
    let proxima = t[i - 1]?.n === 'proxima' || t[i - 1]?.n === 'proximo'
    let passada = false
    if (combina(t, fim, ['que', 'vem'])) {
      proxima = true
      fim += 2
    } else if (combina(t, fim, ['da', 'semana', 'que', 'vem'])) {
      proxima = true
      fim += 4
    } else if (combina(t, fim, ['da', 'proxima', 'semana'])) {
      proxima = true
      fim += 3
    } else if (t[fim]?.n === 'passada' || t[fim]?.n === 'passado') {
      passada = true
      fim++
    }
    if (!n.endsWith('-feira') && fim === i + 1 && !proxima && !pareceDiaDaSemana(t, fim)) return null
    return { expr: { k: 'semana', dia, proxima, passada }, fim }
  }

  const j = n === 'dia' ? i + 1 : i
  const dm = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/.exec(t[j]?.n ?? '')
  if (dm) return { expr: { k: 'diaMes', dia: Number(dm[1]), mes: Number(dm[2]), ano: dm[3] ? Number(dm[3]) : undefined }, fim: j + 1 }
  if (n === 'dia' || /^\d{1,2}$/.test(n)) {
    const nu = lerNumero(t, j)
    if (nu && Number.isInteger(nu.valor) && nu.valor >= 1 && nu.valor <= 31) {
      let fim = nu.fim
      const mes = t[fim]?.n === 'de' ? MESES.get(t[fim + 1]?.n ?? '') : undefined
      let ano: number | undefined
      if (mes) {
        fim += 2
        if (t[fim]?.n === 'de' && /^\d{4}$/.test(t[fim + 1]?.n ?? '')) {
          ano = Number(t[fim + 1].n)
          fim += 2
        }
      }
      if (n === 'dia' || mes) return { expr: { k: 'diaMes', dia: nu.valor, mes, ano }, fim }
    }
  }
  return null
}

const pad = (n: number) => String(n).padStart(2, '0')
const diasNoMes = (a: number, m: number) => new Date(Date.UTC(a, m, 0)).getUTCDate()

/** Data concreta. `passado`: para gastos, "sexta" e "dia 10" são os que já passaram. */
function resolverData(e: ExprData, agora: Agora, passado: boolean): string | undefined {
  if (e.k === 'rel') return adicionarDias(agora.data, e.dias)
  if (e.k === 'semana') {
    const hoje = diaDaSemana(agora.data)
    if (e.passada || (passado && !e.proxima)) {
      const d = (hoje - e.dia + 7) % 7 || 7
      return adicionarDias(agora.data, -d)
    }
    if (e.proxima) {
      const segundaQueVem = adicionarDias(agora.data, 7 - ((hoje + 6) % 7))
      return adicionarDias(segundaQueVem, (e.dia + 6) % 7)
    }
    return adicionarDias(agora.data, (e.dia - hoje + 7) % 7 || 7)
  }
  const [a, m, d] = agora.data.split('-').map(Number)
  const montar = (aa: number, mm: number): string | undefined => {
    while (mm > 12) {
      mm -= 12
      aa++
    }
    while (mm < 1) {
      mm += 12
      aa--
    }
    return e.dia <= diasNoMes(aa, mm) ? `${aa}-${pad(mm)}-${pad(e.dia)}` : undefined
  }
  if (e.mes !== undefined) {
    if (e.mes < 1 || e.mes > 12) return undefined
    const ano = e.ano === undefined ? a : e.ano < 100 ? 2000 + e.ano : e.ano
    let r = montar(ano, e.mes)
    if (r && e.ano === undefined) {
      if (!passado && r < agora.data) r = montar(ano + 1, e.mes)
      else if (passado && r > agora.data) r = montar(ano - 1, e.mes)
    }
    return r
  }
  // "dia 31" num mês de 30: o próximo mês que tem o dia (num gasto, o anterior).
  for (let k = (passado ? e.dia <= d : e.dia >= d) ? 0 : 1; k <= 12; k++) {
    const r = montar(a, passado ? m - k : m + k)
    if (r) return r
  }
  return undefined
}

/** A data existe olhando para a frente ou para trás? ("31/11" não existe: o texto fica no título.) */
const dataPossivel = (e: ExprData, agora: Agora) => resolverData(e, agora, false) !== undefined || resolverData(e, agora, true) !== undefined

// ---------------------------------------------------------------- dinheiro

const VAGO_ANTES = [['mais', 'ou', 'menos'], ['por', 'volta', 'de'], ['em', 'torno', 'de'], ['cerca', 'de'], ['perto', 'de'], ['uns'], ['umas'], ['quase'], ['tipo'], ['aproximadamente'], ['entre']]
const VAGO_DEPOIS = [
  ['e', 'poucos'],
  ['e', 'pouco'],
  ['e', 'poucas'],
  ['e', 'pouquinho'],
  ['e', 'tantos'],
  ['e', 'tanto'],
  ['e', 'tal'],
  ['e', 'alguma', 'coisa'],
  ['e', 'uns', 'quebrados'],
  ['e', 'quebrados'],
  ['e', 'la', 'vai'],
  ['ou', 'mais'],
  ['ou', 'menos'],
  ['pra', 'mais'],
  ['mais', 'ou', 'menos'],
]
const VAGO_SEM_NUMERO = [['uns', 'trocados'], ['alguns', 'trocados'], ['alguns', 'reais'], ['uma', 'grana'], ['pouca', 'coisa'], ['um', 'dinheirinho'], ['uma', 'fortuna'], ['uma', 'nota']]
const LIGACOES = new Set(['e', 'o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas', 'no', 'na', 'nos', 'nas', 'num', 'numa', 'em', 'com', 'de', 'do', 'da', 'dos', 'das', 'pro', 'pra', 'pros', 'pras', 'para', 'por', 'pelo', 'pela', 'ao', 'aos', 'que', 'ate', 'eu', 'me', 'la'])

interface Dinheiro {
  centavos?: number
  ambiguo: boolean
  marcar: [number, number][]
}

function lerDinheiro(t: Token[], usado: boolean[], iVerbo: number, naoNumero: Set<number>): Dinheiro {
  const cands: { ini: number; inicioNumero: number; fim: number; valor: number; forte: boolean; comPor: boolean }[] = []
  for (let i = 0; i < t.length; i++) {
    if (usado[i] || naoNumero.has(i)) continue
    const rs = t[i].n === 'r$'
    const j = rs ? i + 1 : i
    if (rs && (usado[j] || naoNumero.has(j))) continue
    const nu = lerNumero(t, j, rs)
    if (!nu) continue
    if (usado.slice(j, nu.fim).some(Boolean)) continue
    let { valor, fim } = nu
    let forte = rs || nu.forte
    /** "… e 90" (de 1 a 99) logo depois do valor: são os centavos, se o que vem depois não for outra coisa. */
    const lerCentavos = (k: number) => {
      if (t[k]?.n !== 'e' || VAGO_DEPOIS.some((f) => combina(t, k, f))) return undefined
      const c = lerNumero(t, k + 1)
      const depois = c ? t[c.fim] : undefined
      const encaixa = !depois || ehPontuacao(depois) || LIGACOES.has(depois.n) || CENTAVOS.has(depois.n) || UNIDADES_DINHEIRO.has(depois.n)
      if (!c || !Number.isInteger(c.valor) || c.valor < 1 || c.valor > 99 || !encaixa) return undefined
      return { centavos: c.valor, fim: CENTAVOS.has(depois?.n ?? '') ? c.fim + 1 : c.fim }
    }
    const u = t[fim]?.n ?? ''
    if (CENTAVOS.has(u)) {
      valor /= 100
      fim++
      forte = true
    } else if (UNIDADES_DINHEIRO.has(u)) {
      fim++
      forte = true
      // "45 reais e 90 centavos" (ou "45 reais e 90" no fim da frase)
      const c = lerCentavos(fim)
      if (c) {
        valor += c.centavos / 100
        fim = c.fim
      }
    } else if (Number.isInteger(valor) && t[i - 1]?.n !== 'entre') {
      // "18 e 90", "dezoito e noventa", "trinta e cinco e cinquenta" = R$ 18,90 / R$ 35,50
      const c = lerCentavos(fim)
      if (c) {
        valor += c.centavos / 100
        fim = c.fim
        if (UNIDADES_DINHEIRO.has(t[fim]?.n ?? '')) {
          fim++
          forte = true
        }
      }
    }
    const comPor = t[i - 1]?.n === 'por' && !usado[i - 1]
    cands.push({ ini: comPor ? i - 1 : i, inicioNumero: i, fim, valor, forte, comPor })
    i = fim - 1
  }

  if (!cands.length) {
    for (let p = 0; p < t.length; p++) {
      if (usado[p]) continue
      const f = VAGO_SEM_NUMERO.find((x) => combina(t, p, x))
      if (f) return { ambiguo: true, marcar: [[p, p + f.length]] }
    }
    return { ambiguo: false, marcar: [] }
  }

  const c = cands.find((x) => x.forte) ?? cands.find((x) => x.comPor) ?? (iVerbo >= 0 ? cands.find((x) => x.inicioNumero > iVerbo) : undefined) ?? cands[0]
  let a = c.ini
  let b = c.fim
  let ambiguo = false
  const antes = VAGO_ANTES.find((f) => combina(t, c.inicioNumero - f.length, f))
  if (antes) {
    ambiguo = true
    a = Math.min(a, c.inicioNumero - antes.length)
  }
  const depois = VAGO_DEPOIS.find((f) => combina(t, c.fim, f))
  if (depois) {
    ambiguo = true
    b = c.fim + depois.length
    if (UNIDADES_DINHEIRO.has(t[b]?.n ?? '')) b++
  } else if (t[c.fim]?.n === 'ou' || (antes?.[0] === 'entre' && t[c.fim]?.n === 'e')) {
    // "40 ou 50", "entre 40 e 50"
    const outro = lerNumero(t, c.fim + 1)
    if (outro) {
      ambiguo = true
      b = UNIDADES_DINHEIRO.has(t[outro.fim]?.n ?? '') ? outro.fim + 1 : outro.fim
    }
  }
  const centavos = Math.round(c.valor * 100)
  return { centavos: ambiguo || centavos <= 0 ? undefined : centavos, ambiguo, marcar: [[a, b]] }
}

function temMarcadorDinheiro(t: Token[], usado: boolean[], naoNumero: Set<number>): boolean {
  return t.some((tk, i) => {
    if (usado[i] || naoNumero.has(i)) return false
    if (tk.n === 'r$') return true
    const nu = lerNumero(t, i)
    return !!nu && (nu.forte || UNIDADES_DINHEIRO.has(t[nu.fim]?.n ?? '') || CENTAVOS.has(t[nu.fim]?.n ?? ''))
  })
}

// ---------------------------------------------------------------- categorias

const CATEGORIAS_GASTO: { palavras: string[]; categoria: string; envelope?: string }[] = [
  { palavras: ['mercado', 'supermercado', 'mercadinho', 'feira', 'hortifruti', 'sacolao', 'atacadao', 'padaria', 'acougue'], categoria: 'Alimentação', envelope: 'Mercado' },
  { palavras: ['ifood', 'restaurante', 'lanche', 'lanchonete', 'almoco', 'jantar', 'pizza', 'hamburguer', 'delivery', 'cafe', 'cafeteria'], categoria: 'Alimentação' },
  { palavras: ['uber', '99app', 'onibus', 'metro', 'gasolina', 'combustivel', 'taxi', 'passagem', 'estacionamento', 'pedagio', 'posto'], categoria: 'Transporte' },
  { palavras: ['farmacia', 'drogaria', 'remedio', 'remedios', 'medico', 'medica', 'consulta', 'dentista', 'exame', 'exames'], categoria: 'Saúde' },
  { palavras: ['cinema', 'bar', 'show', 'teatro', 'balada', 'ingresso', 'ingressos', 'netflix', 'spotify', 'festa'], categoria: 'Lazer' },
  { palavras: ['aluguel', 'condominio', 'luz', 'energia', 'internet', 'conta de agua', 'conta de luz', 'gas'], categoria: 'Moradia' },
  { palavras: ['livro', 'livros', 'xerox', 'apostila', 'curso', 'faculdade', 'mensalidade'], categoria: 'Educação' },
]
/** "no 99", "do 99": o aplicativo de transporte, não um valor. */
const ANTES_DE_99 = new Set(['no', 'do', 'de', 'pelo', 'pro', 'o', 'um', 'com'])

function acharCategoria(t: Token[], app99: boolean) {
  const texto = ` ${t.map((x) => x.n).join(' ')} ${app99 ? '99app ' : ''}`
  return CATEGORIAS_GASTO.find((c) => c.palavras.some((p) => texto.includes(` ${p} `)))
}

function escaparRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function acharArea(textoNormalizado: string, areas: string[]): string | undefined {
  let melhor: string | undefined
  for (const a of areas) {
    const na = normalizar(a).trim()
    if (!na) continue
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])${escaparRegex(na)}($|[^\\p{L}\\p{N}])`, 'u')
    if (re.test(textoNormalizado) && (!melhor || na.length > melhor.length)) melhor = a
  }
  return melhor
}

// ---------------------------------------------------------------- tipos

const VERBOS_GASTO = new Set(['gastei', 'gastamos', 'gastou', 'gasto', 'paguei', 'pagamos', 'pagou', 'comprei', 'compramos', 'comprou', 'custou', 'custaram', 'torrei'])
const VERBOS_RECEITA = new Set(['recebi', 'recebemos', 'recebeu', 'ganhei', 'ganhamos'])
/** "caiu o salário", "entrou 1600": só com valor. */
const VERBOS_RECEITA_FRACOS = new Set(['caiu', 'entrou'])
const PALAVRAS_RENDA = new Set(['salario', 'bolsa', 'pagamento', 'freela', 'freelance', 'reembolso', 'pix', 'mesada'])
const PALAVRAS_EVENTO = new Set([
  'reuniao', 'consulta', 'aula', 'dentista', 'medico', 'medica', 'entrevista', 'encontro', 'compromisso', 'palestra', 'call',
  'prova', 'apresentacao', 'seminario', 'jantar', 'almoco', 'cafe', 'cinema', 'show', 'festa', 'aniversario', 'churrasco',
  'visita', 'treino', 'culto', 'missa',
])
/** Intenção para a frente: com valor, é tarefa ("preciso pagar R$ 200 de aluguel sexta"), não gasto. */
const INTENCOES_FUTURAS = [['lembrar'], ['lembra'], ['lembre'], ['lembrete'], ['preciso'], ['tenho', 'que'], ['tenho', 'de'], ['nao', 'esquecer'], ['nao', 'posso', 'esquecer'], ['vou'], ['devo'], ['quero'], ['vai', 'ter'], ['tem', 'que']]
const INFINITIVOS_DINHEIRO = new Set(['pagar', 'comprar', 'transferir', 'depositar', 'mandar', 'enviar', 'renovar', 'assinar', 'quitar', 'parcelar', 'gastar', 'reservar'])

const PREFIXOS_NOTA = new Set(['nota', 'anotar', 'anota', 'anote', 'anotacao'])

function ehNota(t: Token[]): boolean {
  const p = t[0]?.n
  if (!p) return false
  if (p === 'ideia' && t[1]?.o === ':') return true
  return PREFIXOS_NOTA.has(p) && t[1]?.n !== 'fiscal'
}

/** Tira só o "nota:" / "anotar que" do começo; o resto fica como foi escrito. */
function textoDaNota(texto: string): string {
  const m = /^\s*(?:nota|anotar|anota|anote|anota[çc][ãa]o)(?![\p{L}\p{N}])\s*[:\-–—]?\s*(?:(?:que|isso|aqui)(?![\p{L}\p{N}])\s*[:\-–—]?\s*)?/iu.exec(texto)
  return capitalizar((m ? texto.slice(m[0].length) : texto).trim())
}

const MARCAS_HABITO = [
  ['todo', 'santo', 'dia'],
  ['todos', 'os', 'dias'],
  ['todo', 'dia'],
  ['toda', 'manha'],
  ['toda', 'noite'],
  ['toda', 'tarde'],
  ['diariamente'],
  ['criar', 'um', 'habito', 'de'],
  ['criar', 'habito', 'de'],
  ['novo', 'habito', ':'],
  ['novo', 'habito'],
  ['habito', 'de'],
  ['habito', ':'],
  ['habito'],
]

function acharMarcasHabito(t: Token[]): [number, number][] {
  const r: [number, number][] = []
  for (let i = 0; i < t.length; i++) {
    const f = MARCAS_HABITO.find((x) => combina(t, i, x))
    if (f) {
      r.push([i, i + f.length])
      i += f.length - 1
    }
  }
  return r
}

const INTENCOES_TAREFA = [
  ['nao', 'posso', 'esquecer', 'de'],
  ['nao', 'esquecer', 'de'],
  ['nao', 'esquecer'],
  ['me', 'lembra', 'de'],
  ['me', 'lembre', 'de'],
  ['me', 'lembrar', 'de'],
  ['lembrar', 'de'],
  ['lembra', 'de'],
  ['lembrete'],
  ['preciso', 'de'],
  ['preciso'],
  ['tenho', 'que'],
  ['tenho', 'de'],
  ['criar', 'tarefa'],
  ['nova', 'tarefa'],
  ['tarefa'],
  ['vou'],
  ['devo'],
  ['quero'],
]
const INTENCOES_EVENTO = [['marcar'], ['agendar'], ['tenho'], ['tem'], ['vai', 'ter'], ['criar', 'evento'], ['novo', 'evento']]

/** Tira ligações e pontuação das pontas (e o "preciso", "lembrar de" do começo) e põe a inicial maiúscula. */
function limpar(tks: Token[], intencoes: string[][] = []): string {
  let a = 0
  let b = tks.length
  let mudou = true
  while (mudou && a < b) {
    mudou = false
    if (ehPontuacao(tks[a]) || LIGACOES.has(tks[a].n)) {
      a++
      mudou = true
      continue
    }
    const f = intencoes.find((x) => a + x.length <= b && combina(tks, a, x))
    if (f) {
      a += f.length
      mudou = true
    }
  }
  while (b > a && (ehPontuacao(tks[b - 1]) || LIGACOES.has(tks[b - 1].n))) b--
  return capitalizar(juntar(tks.slice(a, b)))
}

// ---------------------------------------------------------------- interpretar

export function interpretar(texto: string, agora: Agora, opcoes: OpcoesInterpretar = {}): Interpretacao {
  const limpo = texto.trim()
  const t = tokenizar(limpo)
  const forcar = opcoes.forcar
  const base = { texto: limpo, valorAmbiguo: false }

  // Nota: o texto fica como foi escrito, sem procurar datas nem valores.
  if (forcar === 'nota' || (!forcar && ehNota(t))) return { ...base, tipo: 'nota', titulo: textoDaNota(limpo) }

  const usado = t.map(() => false)
  const marcar = (a: number, b: number) => {
    for (let k = a; k < b; k++) usado[k] = true
  }
  const restantes = () => t.filter((_, k) => !usado[k])

  // Hábito: tira as marcas ("todo dia", "hábito:") e o resto vira o nome, como foi dito ("Acordar às 6").
  const marcasHabito = acharMarcasHabito(t)
  if (forcar === 'habito' || (!forcar && marcasHabito.length)) {
    marcasHabito.forEach(([a, b]) => marcar(a, b))
    return { ...base, tipo: 'habito', titulo: limpar(restantes()) }
  }

  // "daqui a 2 horas": hora contada a partir de agora (e o dia, se passar da meia-noite).
  let horario: Horario | undefined
  let diasDaqui: number | undefined
  for (let i = 0; i < t.length && !horario; i++) {
    const d = lerDaqui(t, i)
    if (!d) continue
    const total = paraMinutos(agora.hora) + d.min
    diasDaqui = Math.floor(total / 1440)
    horario = { inicio: total % 1440, ini: i, ate: d.fim }
    marcar(i, d.fim)
  }

  // Durações ("por 2 horas", "30 minutos", "estudar 2h"): reservadas, para não virarem hora.
  const reservado = t.map(() => false)
  let duracao: { min: number; ini: number; fim: number } | undefined
  for (let i = 0; i < t.length; i++) {
    if (usado[i]) continue
    const d = lerDuracao(t, i)
    if (!d) continue
    duracao ??= { min: d.min, ini: i, fim: d.fim }
    for (let k = i; k < d.fim; k++) reservado[k] = true
    i = d.fim - 1
  }

  // Data (a primeira que existe) e o período colado nela ("amanhã de manhã"). "31/11" não existe: fica no título.
  let exprData: ExprData | undefined
  let periodoDoDia: Periodo | undefined
  for (let i = 0; i < t.length && !exprData; i++) {
    if (usado[i] || reservado[i]) continue
    const d = lerDataEm(t, i)
    if (!d || !dataPossivel(d.expr, agora)) continue
    exprData = d.expr
    let fim = d.fim
    const p = lerPeriodo(t, fim)
    if (p) {
      periodoDoDia = p.periodo
      fim = p.fim
    }
    marcar(inicioCadeia(t, i, CADEIA_DATA, usado), fim)
  }
  if (!exprData && diasDaqui !== undefined) exprData = { k: 'rel', dias: diasDaqui }

  // Hora (a primeira), com o fim quando é um intervalo ("das 10 às 12").
  for (let i = 0; i < t.length && !horario; i++) {
    if (usado[i] || reservado[i]) continue
    const h = lerHorario(t, i, usado, periodoDoDia)
    if (!h) continue
    horario = h
    marcar(h.ini, h.ate)
  }

  // Período solto, sem hora ("reunião à noite"): sugere a hora do período.
  if (!horario && !periodoDoDia) {
    for (let i = 0; i < t.length; i++) {
      if (usado[i] || usado[i + 1]) continue
      const p = lerPeriodo(t, i)
      if (!p || t[i].n === 'cedo') continue
      periodoDoDia = p.periodo
      marcar(i, p.fim)
      break
    }
  }

  // "no 99" é o aplicativo, não um valor.
  const naoNumero = new Set<number>()
  t.forEach((tk, k) => {
    if (tk.n === '99' && !usado[k] && ANTES_DE_99.has(t[k - 1]?.n ?? '') && !UNIDADES_DINHEIRO.has(t[k + 1]?.n ?? '')) naoNumero.add(k)
  })

  const achar = (s: Set<string>) => t.findIndex((tk, k) => !usado[k] && s.has(tk.n))
  const iGasto = achar(VERBOS_GASTO)
  const iReceita = achar(VERBOS_RECEITA)
  const iReceitaFraco = achar(VERBOS_RECEITA_FRACOS)
  const temNumero = t.some((_, k) => !usado[k] && !naoNumero.has(k) && !!lerNumero(t, k))
  const renda = t.some((tk) => PALAVRAS_RENDA.has(tk.n))
  // "lembrar de pagar 120 reais…", "pagar 50 reais de luz amanhã": é para fazer, não um gasto que já aconteceu.
  const futuro = t.some((tk, k) => !usado[k] && (INFINITIVOS_DINHEIRO.has(tk.n) || INTENCOES_FUTURAS.some((f) => combina(t, k, f))))
  const horaDita = !!horario || !!periodoDoDia

  let tipo: TipoCaptura
  if (forcar) tipo = forcar
  else if ((iReceita >= 0 && (temNumero || renda)) || (iReceitaFraco >= 0 && iGasto < 0 && temNumero)) tipo = 'receita'
  else if (iGasto >= 0 || (!futuro && temMarcadorDinheiro(t, usado, naoNumero))) tipo = 'gasto'
  else if (horaDita && t.some((tk, k) => !usado[k] && PALAVRAS_EVENTO.has(tk.n))) tipo = 'evento'
  else tipo = 'tarefa'

  if (tipo === 'gasto' || tipo === 'receita') {
    const iVerbo = tipo === 'gasto' ? iGasto : iReceita >= 0 ? iReceita : iReceitaFraco
    if (iVerbo >= 0) usado[iVerbo] = true
    const din = lerDinheiro(t, usado, iVerbo, naoNumero)
    din.marcar.forEach(([a, b]) => marcar(a, b))
    const cat = tipo === 'gasto' ? acharCategoria(t, naoNumero.size > 0) : undefined
    const categoria = cat?.categoria ?? (tipo === 'receita' ? 'Renda' : 'Outros')
    const data = (exprData && resolverData(exprData, agora, true)) ?? agora.data
    const hora = horario ? paraHhmm(horario.inicio) : data === agora.data ? agora.hora : undefined
    return {
      ...base,
      tipo,
      titulo: limpar(restantes()) || categoria,
      valorCentavos: din.centavos,
      valorAmbiguo: din.ambiguo,
      categoria,
      envelope: cat?.envelope,
      data,
      hora,
    }
  }

  const hora = horario ? paraHhmm(horario.inicio) : periodoDoDia ? HORA_DO_PERIODO[periodoDoDia] : undefined
  const dataDita = exprData && resolverData(exprData, agora, false)
  // Sem data: hoje, se a hora ainda não passou; senão, amanhã.
  const dataPelaHora = hora ? (hora > agora.hora ? agora.data : adicionarDias(agora.data, 1)) : undefined

  if (tipo === 'evento') {
    if (duracao) marcar(duracao.ini, duracao.fim)
    let horaFim: string | undefined
    if (horario?.fim !== undefined) horaFim = paraHhmm(horario.fim % 1440)
    // Sem fim nem duração ditos, o evento fica só com o início (como o Novo evento da Agenda).
    else if (hora && duracao) horaFim = paraHhmm(Math.min(paraMinutos(hora) + duracao.min, 23 * 60 + 59))
    return {
      ...base,
      tipo,
      titulo: limpar(restantes(), INTENCOES_EVENTO),
      data: dataDita ?? dataPelaHora ?? agora.data,
      hora,
      horaFim,
      duracaoMin: duracao?.min,
    }
  }

  return {
    ...base,
    tipo: 'tarefa',
    titulo: limpar(restantes(), INTENCOES_TAREFA),
    data: dataDita ?? dataPelaHora,
    hora,
    // "estudar das 14h às 16h": 120 min.
    duracaoMin: duracao?.min ?? (horario?.fim !== undefined ? horario.fim - horario.inicio : undefined),
    area: acharArea(normalizar(limpo), opcoes.areas ?? []),
  }
}
