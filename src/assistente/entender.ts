/**
 * Leitura de texto em pt-BR para o simulador do assistente: valores, dias, horas e palavras-chave.
 * Tudo puro. (A Captura tem o seu próprio interpretador; aqui fica só o que o assistente precisa.)
 */
import { adicionarDias, diaDaSemana } from '../dados/formato'

/** Minúsculas e sem acento, com o mesmo comprimento do original (os índices batem com o texto de verdade). */
export function normalizar(s: string): string {
  let r = ''
  for (const c of s) {
    const n = c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    r += n.length === c.length ? n : c.toLowerCase()
  }
  return r
}

const PALAVRAS_VAZIAS = new Set(['a', 'o', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'com', 'para', 'pra', 'e', 'em', 'no', 'na', 'nos', 'nas', 'um', 'uma', 'que', 'meu', 'minha', 'sua', 'seu', 'ao', 'aos'])

/** Palavras que contam para comparar títulos ("reunião com a Ana" → reuniao, ana). */
export function palavras(s: string): string[] {
  return normalizar(s)
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length >= 3 && !PALAVRAS_VAZIAS.has(p))
}

// ---------------------------------------------------------------- valores

const NUMEROS: Record<string, number> = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
  cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900,
  mil: 1000,
}

/** Marcas de valor aproximado: "quarenta e poucos", "uns 40", "mais ou menos 50". */
const APROXIMADO = /\b(e poucos?|e pouquinho|e tanto|uns|umas|mais ou menos|cerca de|aproximadamente|quase|por ai)\b/

/** Número por extenso a partir das palavras ("cento e vinte", "dois mil e quinhentos"). */
function porExtenso(n: string): number | undefined {
  const tokens = n.split(/[^a-z]+/).filter(Boolean)
  let i = tokens.findIndex((t) => t in NUMEROS && t !== 'um' && t !== 'uma')
  // "um" e "uma" sozinhos são artigo ("uma pizza"); só contam no meio de um número.
  if (i < 0) return undefined
  let total = 0
  let atual = 0
  for (; i < tokens.length; i++) {
    const t = tokens[i]
    if (t === 'e' && tokens[i + 1] in NUMEROS) continue
    if (!(t in NUMEROS)) break
    if (t === 'mil') {
      total += (atual || 1) * 1000
      atual = 0
    } else atual += NUMEROS[t]
  }
  return total + atual
}

/** Valor em centavos ("45", "45,90", "R$ 1.200", "quarenta e cinco") e se ele é aproximado. */
export function lerValor(texto: string): { centavos?: number; aproximado: boolean } {
  const n = normalizar(texto)
  const aproximado = APROXIMADO.test(n)
  // Números com dígitos que não são hora (10h, 10:30) nem data (20/11).
  const re = /(\d+(?:[.,]\d+)*)(\s*(?:h\b|horas?\b|:\d|\/\d|º))?/g
  for (const m of n.matchAll(re)) {
    const antes = n[(m.index ?? 0) - 1]
    if (m[2] || antes === ':' || antes === '/') continue
    const bruto = m[1]
    let valor: number
    if (bruto.includes(',')) valor = Number(bruto.replace(/\./g, '').replace(',', '.'))
    else if (/\.\d{3}$/.test(bruto)) valor = Number(bruto.replace(/\./g, ''))
    else valor = Number(bruto)
    if (Number.isFinite(valor) && valor > 0) return { centavos: Math.round(valor * 100), aproximado }
  }
  const ext = porExtenso(n)
  return { centavos: ext && ext > 0 ? ext * 100 : undefined, aproximado }
}

// ---------------------------------------------------------------- dias e horas

const DIAS: Record<string, number> = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 }

/** Dia citado no texto ('YYYY-MM-DD'), a partir de hoje: hoje, amanhã, depois de amanhã, dia da semana, "dia 20", "20/11". */
export function lerDia(texto: string, hoje: string): string | undefined {
  const n = normalizar(texto)
  if (/\bdepois de amanha\b/.test(n)) return adicionarDias(hoje, 2)
  if (/\bamanha\b/.test(n)) return adicionarDias(hoje, 1)
  if (/\bhoje\b/.test(n)) return hoje
  const sem = n.match(/\b(segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/)
  if (sem) {
    const alvo = DIAS[sem[1]]
    let d = (alvo - diaDaSemana(hoje) + 7) % 7
    if (d === 0 && /\b(que vem|proxim[oa])\b/.test(n)) d = 7
    return adicionarDias(hoje, d)
  }
  const barra = n.match(/\b(\d{1,2})\/(\d{1,2})\b/)
  if (barra) {
    const [dd, mm] = [Number(barra[1]), Number(barra[2])]
    if (dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12) return `${hoje.slice(0, 4)}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`
  }
  const dia = n.match(/\bdia (\d{1,2})\b/)
  if (dia) {
    const dd = Number(dia[1])
    if (dd >= 1 && dd <= 31) {
      let [a, m] = [Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7))]
      if (dd < Number(hoje.slice(8, 10))) [a, m] = m === 12 ? [a + 1, 1] : [a, m + 1]
      return `${a}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`
    }
  }
  return undefined
}

const HORAS_EXTENSO: Record<string, number> = { uma: 1, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12 }

const hhmm = (h: number, m = 0) => (h >= 0 && h <= 23 && m >= 0 && m <= 59 ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` : undefined)

/** Hora citada ('HH:MM'): "10h", "10:30", "às 14", "14h30", "meio-dia", "duas da tarde". */
export function lerHora(texto: string): string | undefined {
  const n = normalizar(texto)
  let m = n.match(/\b(\d{1,2}):(\d{2})\b/)
  if (m) return hhmm(Number(m[1]), Number(m[2]))
  m = n.match(/\b(\d{1,2})\s?h(?:oras?)?\s?(\d{2})?\b/)
  if (m) return hhmm(Number(m[1]), m[2] ? Number(m[2]) : 0)
  if (/\bmeio[- ]dia e meia\b/.test(n)) return '12:30'
  if (/\bmeio[- ]dia\b/.test(n)) return '12:00'
  m = n.match(/\b(uma|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze)( e meia)? da (manha|tarde|noite)\b/)
  if (m) {
    const h = HORAS_EXTENSO[m[1]] + (m[3] !== 'manha' && HORAS_EXTENSO[m[1]] < 12 ? 12 : 0)
    return hhmm(h, m[2] ? 30 : 0)
  }
  m = n.match(/\b(?:as|a partir das)\s+(\d{1,2})\b/)
  if (m) return hhmm(Number(m[1]))
  return undefined
}

// ---------------------------------------------------------------- categorias de dinheiro

export interface Categoria {
  descricao: string
  categoria: string
  /** Envelope sugerido pelo nome, quando a categoria não tem envelope com o mesmo nome. */
  envelope?: string
}

const CATEGORIAS: [RegExp, Categoria][] = [
  [/\b(super)?mercado\b/, { descricao: 'Mercado', categoria: 'Alimentação', envelope: 'Mercado' }],
  [/\bfeira\b/, { descricao: 'Feira', categoria: 'Alimentação', envelope: 'Mercado' }],
  [/\bifood\b/, { descricao: 'iFood', categoria: 'Alimentação' }],
  [/\brestaurante\b/, { descricao: 'Restaurante', categoria: 'Alimentação' }],
  [/\buber\b/, { descricao: 'Uber', categoria: 'Transporte' }],
  [/\b(?:no|de|do|o) 99\b/, { descricao: '99', categoria: 'Transporte' }],
  [/\bonibus\b/, { descricao: 'Ônibus', categoria: 'Transporte' }],
  [/\b(gasolina|combustivel)\b/, { descricao: 'Gasolina', categoria: 'Transporte' }],
  [/\bfarmacia\b/, { descricao: 'Farmácia', categoria: 'Saúde' }],
  [/\bcinema\b/, { descricao: 'Cinema', categoria: 'Lazer' }],
  [/\bbar\b/, { descricao: 'Bar', categoria: 'Lazer' }],
  [/\baluguel\b/, { descricao: 'Aluguel', categoria: 'Moradia' }],
  [/\bbolsa\b/, { descricao: 'Estágio · bolsa', categoria: 'Renda' }],
  [/\bsalario\b/, { descricao: 'Salário', categoria: 'Renda' }],
]

/** Categoria pelo que foi dito; sem palavra conhecida, a descrição sai do "no/na/com …". */
export function lerCategoria(texto: string, receita: boolean): Categoria {
  const n = normalizar(texto)
  for (const [re, c] of CATEGORIAS) if (re.test(n)) return c
  const m = texto.match(/\b(?:no|na|em|com|de|da|do)\s+([\p{L}][\p{L}\s]*?)(?=[,.;!?]|\s+(?:hoje|ontem|anteontem|por|de|às|as)\b|$)/iu)
  const descricao = m ? m[1].trim().replace(/^\p{L}/u, (c) => c.toUpperCase()) : receita ? 'Receita' : 'Gasto'
  return { descricao, categoria: receita ? 'Renda' : 'Outros' }
}

/** Palavra-chave de uma pergunta sobre valores ("quanto gastei no mercado?" → a categoria de Mercado). */
export function categoriaDaPergunta(texto: string): Categoria | undefined {
  const n = normalizar(texto)
  for (const [re, c] of CATEGORIAS) if (re.test(n)) return c
  return undefined
}

// ---------------------------------------------------------------- compromissos

const COMPROMISSOS = /\b(reuniao|consulta|aula|encontro|entrevista|dentista|medic[oa]|jantar|almoco|aniversario|call|chamada)\b/
const PARADA = /\s+(?:hoje|amanha|depois de amanha|na|no|nas|nos|para|pra|as|às|a partir|dia|segunda|terca|quarta|quinta|sexta|sabado|domingo|\d)\b|\s+\d|[,.;!?]/

/** Título de um compromisso no texto ("Marca uma reunião com o João na sexta" → "Reunião com o João"). */
export function lerCompromisso(texto: string): string | undefined {
  const n = normalizar(texto)
  const m = n.match(COMPROMISSOS)
  if (!m || m.index === undefined) return undefined
  const resto = n.slice(m.index + m[0].length)
  const p = resto.search(PARADA)
  const fim = m.index + m[0].length + (p < 0 ? resto.length : p)
  const titulo = texto.slice(m.index, fim).trim()
  return titulo.charAt(0).toUpperCase() + titulo.slice(1)
}
