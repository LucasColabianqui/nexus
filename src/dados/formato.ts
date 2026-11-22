/**
 * Datas, horas, dinheiro e durações no formato do Nexus (pt-BR, Recife):
 * R$ 1.240,00 · − R$ 45,00 · 14:32 · 5h20 · 45 min · 17/11 · Terça-feira, 17/11.
 */

const FUSO = 'America/Recife'

/**
 * Relógio de demonstração: começa na terça, 17/11/2026, 14:32 em Recife (o "agora" do Figma)
 * e anda em tempo real. Os testes trocam o relógio com definirRelogio().
 */
const INICIO_DEMO = Date.UTC(2026, 10, 17, 17, 32) // 14:32 em Recife (UTC−3)
const partida = Date.now()
let relogio: () => number = () => INICIO_DEMO + (Date.now() - partida)

export function agora(): Date {
  return new Date(relogio())
}

/**
 * O relógio de demonstração parte de quando a pessoa abriu o app pela primeira vez neste navegador (e não de cada
 * carga): com os dados guardados, o tempo continua de onde estava. Chamado pelo main.tsx antes de montar o app.
 */
export function ancorarRelogio(partidaReal: number) {
  relogio = () => INICIO_DEMO + (Date.now() - partidaReal)
}

let real = false

/**
 * Relógio real (Date.now()): vale depois que a pessoa conecta o Google Calendar, porque com os eventos de verdade o
 * "hoje" e o "agora" precisam ser os de verdade. Chamado pelo main.tsx (marca `real` em nexus.relogio) e pela outra aba.
 */
export function usarRelogioReal() {
  real = true
  relogio = () => Date.now()
}

/** O app está no relógio real (e não no de demonstração)? */
export const emRelogioReal = () => real

/** A partida real (Date.now()) que faz o relógio de demonstração marcar `instanteDemo` no instante real `real`. */
export function partidaPara(instanteDemo: number, real = Date.now()): number {
  return real - (instanteDemo - INICIO_DEMO)
}

/**
 * Adianta o relógio de demonstração até `instanteMs`, se ele estiver antes (um backup importado de dias depois não
 * pode ficar no futuro). Nunca volta. Devolve quanto adiantou, em ms (0 se nada mudou).
 */
export function adiantarRelogio(instanteMs: number): number {
  // O relógio real não se adianta: ele já é o de verdade.
  if (real) return 0
  const delta = instanteMs - relogio()
  if (!(delta > 0)) return 0
  const antes = relogio
  relogio = () => antes() + delta
  return delta
}

/** Só para testes: fixa o relógio num instante (ms) ou numa função. */
export function definirRelogio(r: number | (() => number)) {
  real = false
  relogio = typeof r === 'number' ? () => r : r
}

const formatoPartes = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

function partes(d: Date) {
  const p: Record<string, string> = {}
  for (const { type, value } of formatoPartes.formatToParts(d)) p[type] = value
  return p
}

/** 'YYYY-MM-DD' no fuso de Recife. */
export function isoData(d: Date = agora()): string {
  const p = partes(d)
  return `${p.year}-${p.month}-${p.day}`
}

/** 'HH:MM' no fuso de Recife. */
export function horaMin(d: Date = agora()): string {
  const p = partes(d)
  return `${p.hour}:${p.minute}`
}

/** Momento em ISO (UTC), para guardar. */
export function momento(d: Date = agora()): string {
  return d.toISOString()
}

/** Instante (ms) de uma data 'YYYY-MM-DD' e hora 'HH:MM' em Recife. */
export function instante(data: string, hora = '00:00'): number {
  const [a, m, d] = data.split('-').map(Number)
  const [h, mi] = hora.split(':').map(Number)
  return Date.UTC(a, m - 1, d, h + 3, mi)
}

export function adicionarDias(iso: string, n: number): string {
  const [a, m, d] = iso.split('-').map(Number)
  const t = new Date(Date.UTC(a, m - 1, d + n))
  return t.toISOString().slice(0, 10)
}

/** Dias de a até b (positivo se b é depois). */
export function diasEntre(a: string, b: string): number {
  return Math.round((instante(b) - instante(a)) / 86_400_000)
}

/** 0 = domingo … 6 = sábado. */
export function diaDaSemana(iso: string): number {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay()
}

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const DIAS_ABREV = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** '17/11' */
export function dataCurta(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
}

/** 'Terça-feira, 17/11' (sábado e domingo sem "-feira"). */
export function dataLonga(iso: string): string {
  const w = diaDaSemana(iso)
  const nome = w === 0 || w === 6 ? DIAS[w] : `${DIAS[w]}-feira`
  return `${maiuscula(nome)}, ${dataCurta(iso)}`
}

/** 'Terça, 17/11' */
export function dataMedia(iso: string): string {
  return `${maiuscula(DIAS[diaDaSemana(iso)])}, ${dataCurta(iso)}`
}

/** 'ter' ou 'Ter' */
export function diaAbrev(iso: string, inicialMaiuscula = false): string {
  const s = DIAS_ABREV[diaDaSemana(iso)]
  return inicialMaiuscula ? maiuscula(s) : s
}

export function paraMinutos(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export function paraHhmm(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** '45 min', '1h', '5h20' */
export function duracao(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}

/** Contagem regressiva 'MM:SS' (ou 'H:MM:SS' acima de uma hora). */
export function cronometro(segundos: number): string {
  const s = Math.max(0, Math.round(segundos))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`
}

const numero = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** 'R$ 1.240,00'; negativos com o menos tipográfico: '− R$ 45,00'. Com sinal: '+ R$ 1.600,00'. */
export function dinheiro(centavos: number, opcoes: { sinal?: boolean } = {}): string {
  const valor = `R$ ${numero.format(Math.abs(centavos) / 100)}`
  if (centavos < 0) return `− ${valor}`
  return opcoes.sinal && centavos > 0 ? `+ ${valor}` : valor
}

/** 'há 1 dia', 'há 2 dias' */
export function atraso(dias: number): string {
  return dias === 1 ? 'há 1 dia' : `há ${dias} dias`
}

let contador = 0
/** Id local único (os dados reais terão id do servidor). */
export function novoId(prefixo: string): string {
  contador += 1
  return `${prefixo}-${contador.toString(36)}${Math.random().toString(36).slice(2, 6)}`
}
