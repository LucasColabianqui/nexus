/**
 * Google Calendar, lado do servidor (roda no Node, dentro do servidor do Vite; ver vite.config.ts). Só leitura.
 *
 * - As credenciais (GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET) vêm do .env; o token de acesso fica num arquivo local
 *   fora do git (.nexus-google.json). Nada disso vai para o app: ele só recebe os eventos já convertidos.
 * - O login é o fluxo OAuth "authorization code" com `state` contra CSRF e `access_type=offline` (refresh token).
 * Nunca é importado pelo app.
 */
import type { Evento } from '../dados/agenda.ts'

export const ESCOPO_CALENDARIO = 'https://www.googleapis.com/auth/calendar.readonly'
const URL_AUTORIZAR = 'https://accounts.google.com/o/oauth2/v2/auth'
const URL_TOKEN = 'https://oauth2.googleapis.com/token'
const URL_REVOGAR = 'https://oauth2.googleapis.com/revoke'
const URL_AGENDAS = 'https://www.googleapis.com/calendar/v3/users/me/calendarList'
const urlDosEventos = (agenda: string) => `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(agenda)}/events`
/** Fuso do app (formato.ts): os horários chegam já nele. */
export const FUSO = 'America/Recife'
const PRAZO_MS = 15_000
/** O `state` do login vale por 10 minutos. */
const STATE_VALE_MS = 10 * 60_000

export interface Credenciais {
  clientId: string
  clientSecret: string
  /** Precisa bater exatamente com o cadastrado no Google Cloud. */
  redirectUri: string
}

export interface TokenGuardado {
  accessToken: string
  /** Instante (ms) em que o access token vence. */
  venceEm: number
  refreshToken: string
  email?: string
}

/** Onde o token mora (arquivo local no servidor de verdade; memória nos testes). */
export interface Cofre {
  ler(): Promise<TokenGuardado | null>
  gravar(t: TokenGuardado): Promise<void>
  apagar(): Promise<void>
}

export interface Ambiente {
  credenciais: Credenciais | null
  cofre: Cofre
  buscar?: typeof fetch
  agora?: () => number
}

export type ErroGoogle = 'sem-credenciais' | 'desconectado' | 'falha' | 'pedido-invalido'
export type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: ErroGoogle; status: number }
const falha = <T>(erro: ErroGoogle, status: number): Resultado<T> => ({ ok: false, erro, status })

/** Lê as credenciais do .env. Sem as duas, a integração fica desligada (o app segue com os dados de exemplo). */
export function credenciaisDoEnv(env: Record<string, string | undefined>): Credenciais | null {
  const clientId = env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim()
  if (!clientId || !clientSecret) return null
  return { clientId, clientSecret, redirectUri: env.GOOGLE_REDIRECT_URI?.trim() || 'http://localhost:5173/api/google/retorno' }
}

// ---------------------------------------------------------------- o login

/** Logins em andamento: state → para onde voltar no app. Um por vez é o normal; os vencidos saem. */
export function criarLogins(agora: () => number = Date.now) {
  const abertos = new Map<string, { volta: string; ate: number }>()
  const limpar = () => {
    for (const [k, v] of abertos) if (v.ate < agora()) abertos.delete(k)
  }
  return {
    abrir(volta: string): string {
      limpar()
      const state = crypto.randomUUID()
      abertos.set(state, { volta, ate: agora() + STATE_VALE_MS })
      return state
    },
    /** Devolve para onde voltar e apaga o state (vale uma vez só); null se não existe ou venceu. */
    fechar(state: string | null): string | null {
      limpar()
      if (!state) return null
      const v = abertos.get(state)
      abertos.delete(state)
      return v ? v.volta : null
    },
  }
}

/** Só rotas do próprio app (#/...): nada de mandar a pessoa para outro site depois do login. */
export function voltaSegura(v: string | null | undefined): string {
  return typeof v === 'string' && /^#\/[\w/-]{0,80}$/.test(v) ? v : '#/agenda'
}

export function urlDeAutorizacao(c: Credenciais, state: string): string {
  const q = new URLSearchParams({
    client_id: c.clientId,
    redirect_uri: c.redirectUri,
    response_type: 'code',
    scope: `openid email ${ESCOPO_CALENDARIO}`,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  })
  return `${URL_AUTORIZAR}?${q}`
}

/** O e-mail que veio no id_token (só para mostrar "conectado como…"; o token veio direto do Google, por TLS). */
export function emailDoIdToken(idToken: unknown): string | undefined {
  if (typeof idToken !== 'string') return undefined
  try {
    const meio = idToken.split('.')[1]
    const json = JSON.parse(atob(meio.replace(/-/g, '+').replace(/_/g, '/')))
    return typeof json.email === 'string' ? json.email : undefined
  } catch {
    return undefined
  }
}

const formulario = (dados: Record<string, string>) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams(dados).toString(),
  signal: AbortSignal.timeout(PRAZO_MS),
})

/** Troca o código do retorno pelo token e guarda. Recusa se a pessoa não deu acesso à agenda. */
export async function trocarCodigo(code: string, a: Ambiente): Promise<Resultado<{ email?: string }>> {
  if (!a.credenciais) return falha('sem-credenciais', 503)
  const buscar = a.buscar ?? fetch
  const agora = a.agora ?? Date.now
  const c = a.credenciais
  let r: Response
  try {
    r = await buscar(URL_TOKEN, formulario({ code, client_id: c.clientId, client_secret: c.clientSecret, redirect_uri: c.redirectUri, grant_type: 'authorization_code' }))
  } catch {
    return falha('falha', 504)
  }
  const j = (await r.json().catch(() => null)) as Record<string, unknown> | null
  if (!r.ok || !j || typeof j.access_token !== 'string') return falha('falha', 502)
  if (typeof j.scope === 'string' && !j.scope.split(' ').includes(ESCOPO_CALENDARIO)) return falha('pedido-invalido', 403)
  if (typeof j.refresh_token !== 'string') return falha('falha', 502)
  const email = emailDoIdToken(j.id_token)
  await a.cofre.gravar({ accessToken: j.access_token, venceEm: agora() + Number(j.expires_in ?? 3600) * 1000, refreshToken: j.refresh_token, email })
  return { ok: true, valor: { email } }
}

/** Um access token que vale agora: renova com o refresh token se faltar menos de 1 minuto. */
async function tokenValido(a: Ambiente): Promise<Resultado<TokenGuardado>> {
  if (!a.credenciais) return falha('sem-credenciais', 503)
  const t = await a.cofre.ler()
  if (!t) return falha('desconectado', 401)
  const agora = (a.agora ?? Date.now)()
  if (t.venceEm - agora > 60_000) return { ok: true, valor: t }
  const buscar = a.buscar ?? fetch
  let r: Response
  try {
    r = await buscar(URL_TOKEN, formulario({ refresh_token: t.refreshToken, client_id: a.credenciais.clientId, client_secret: a.credenciais.clientSecret, grant_type: 'refresh_token' }))
  } catch {
    return falha('falha', 504)
  }
  const j = (await r.json().catch(() => null)) as Record<string, unknown> | null
  // Acesso revogado ou vencido (no modo Teste do Google, a cada 7 dias): precisa conectar de novo.
  // Acesso revogado ou vencido (no modo Teste do Google, a cada 7 dias): só aí o token sai. Um invalid_client (o
  // segredo do .env errado) não apaga nada: o refresh token ainda vale quando o .env for corrigido.
  if (j?.error === 'invalid_grant') {
    await a.cofre.apagar()
    return falha('desconectado', 401)
  }
  if (!r.ok || !j || typeof j.access_token !== 'string') return falha('falha', 502)
  const novo: TokenGuardado = { ...t, accessToken: j.access_token, venceEm: agora + Number(j.expires_in ?? 3600) * 1000 }
  if (typeof j.refresh_token === 'string') novo.refreshToken = j.refresh_token
  await a.cofre.gravar(novo)
  return { ok: true, valor: novo }
}

export async function estadoDoGoogle(a: Ambiente): Promise<{ configurado: boolean; conectado: boolean; email?: string }> {
  if (!a.credenciais) return { configurado: false, conectado: false }
  const t = await a.cofre.ler().catch(() => null)
  return t ? { configurado: true, conectado: true, email: t.email } : { configurado: true, conectado: false }
}

export async function desconectar(a: Ambiente): Promise<void> {
  const t = await a.cofre.ler().catch(() => null)
  await a.cofre.apagar()
  if (!t) return
  try {
    await (a.buscar ?? fetch)(URL_REVOGAR, formulario({ token: t.refreshToken }))
  } catch {
    // O token local já saiu; a revogação no Google é um extra.
  }
}

// ---------------------------------------------------------------- os eventos

const DATA = /^\d{4}-\d{2}-\d{2}$/

interface ItemGoogle {
  id?: string
  attendees?: { self?: boolean; responseStatus?: string }[]
  recurringEventId?: string
  status?: string
  summary?: string
  location?: string
  start?: { dateTime?: string; date?: string }
  end?: { dateTime?: string; date?: string }
}

/** No máximo quantos dias um evento de dia inteiro (uma viagem, férias) ocupa na faixa. */
const DIAS_INTEIROS_MAX = 31

/**
 * Evento de dia inteiro: um Evento por dia que ele cobre dentro de [de, ate] (o fim do Google é exclusivo). O id leva a
 * data, para cada dia ser um item próprio.
 */
export function eventosDeDiaInteiro(i: ItemGoogle, de: string, ate: string): Evento[] {
  const ini = i.start?.date
  const fimExclusivo = i.end?.date ?? ini
  if (!i.id || i.status === 'cancelled' || recusado(i) || !ini || !DATA.test(ini) || !fimExclusivo || !DATA.test(fimExclusivo)) return []
  const res: Evento[] = []
  let d = ini
  for (let n = 0; n < DIAS_INTEIROS_MAX && (d < fimExclusivo || n === 0); n++) {
    if (d >= de && d <= ate) {
      res.push({
        id: `g-${i.id}@${d}`,
        versao: 1,
        titulo: (i.summary ?? '').trim().slice(0, 200) || '(sem título)',
        data: d,
        inicio: '00:00',
        fim: '23:59',
        origem: 'google',
        diaInteiro: true,
        ...(i.location?.trim() ? { local: i.location.trim().slice(0, 200) } : {}),
      })
    }
    d = proximoDia(d)
  }
  return res
}

function proximoDia(iso: string): string {
  const t = Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)) + 1)
  return new Date(t).toISOString().slice(0, 10)
}

/**
 * Converte um evento do Google no Evento do Nexus. Os horários já vêm no fuso do app (pedimos timeZone=America/Recife),
 * então a data e a hora saem do próprio texto ("2026-11-17T15:00:00-03:00"). Ficam de fora: cancelados, eventos de
 * dia inteiro (aniversários, feriados; na v1 a grade é por horário) e os sem id.
 */
const recusado = (i: ItemGoogle) => !!i.attendees?.some((p) => p.self && p.responseStatus === 'declined')

export function eventoDoGoogle(i: ItemGoogle): Evento | null {
  if (!i.id || i.status === 'cancelled' || recusado(i)) return null
  const ini = i.start?.dateTime
  const fim = i.end?.dateTime
  if (!ini || !fim) return null
  const data = ini.slice(0, 10)
  if (!DATA.test(data)) return null
  const inicio = ini.slice(11, 16)
  // Termina noutro dia: na grade, vai até o fim do dia em que começou.
  const termina = fim.slice(0, 10) === data ? fim.slice(11, 16) : '23:59'
  if (!/^\d{2}:\d{2}$/.test(inicio) || !/^\d{2}:\d{2}$/.test(termina)) return null
  return {
    id: `g-${i.id}`,
    versao: 1,
    titulo: (i.summary ?? '').trim().slice(0, 200) || '(sem título)',
    data,
    inicio,
    fim: termina < inicio ? inicio : termina,
    origem: 'google',
    ...(i.location?.trim() ? { local: i.location.trim().slice(0, 200) } : {}),
  }
}

// ---------------------------------------------------------------- as agendas da conta

export interface AgendaGoogle {
  id: string
  nome: string
  principal: boolean
  /** owner, writer, reader ou freeBusyReader (este último não mostra títulos: fica de fora). */
  acesso: string
}

/** As agendas da conta que dá para ler (a principal primeiro). */
export async function lerAgendas(a: Ambiente): Promise<Resultado<AgendaGoogle[]>> {
  const t = await tokenValido(a)
  if (!t.ok) return t
  let r: Response
  try {
    r = await (a.buscar ?? fetch)(URL_AGENDAS, { headers: { Authorization: `Bearer ${t.valor.accessToken}` }, signal: AbortSignal.timeout(PRAZO_MS) })
  } catch {
    return falha('falha', 504)
  }
  if (r.status === 401) {
    await a.cofre.apagar()
    return falha('desconectado', 401)
  }
  const j = (await r.json().catch(() => null)) as { items?: { id?: string; summary?: string; summaryOverride?: string; primary?: boolean; accessRole?: string; deleted?: boolean }[] } | null
  if (!r.ok || !j) return falha('falha', 502)
  const agendas = (j.items ?? [])
    .filter((c) => typeof c.id === 'string' && !c.deleted && c.accessRole !== 'freeBusyReader')
    .map((c) => ({ id: c.id!, nome: (c.summaryOverride ?? c.summary ?? c.id!).slice(0, 120), principal: !!c.primary, acesso: c.accessRole ?? 'reader' }))
    .sort((x, y) => Number(y.principal) - Number(x.principal) || x.nome.localeCompare(y.nome))
  return { ok: true, valor: agendas }
}

/** Ids de agenda vindos do app: só texto curto e sem nada estranho; no máximo 10. Vazio = a principal. */
export function agendasDoPedido(texto: string | null): string[] {
  const ids = (texto ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter((x) => x.length > 0 && x.length <= 200 && /^[\w.@#:+-]+$/.test(x))
  return ids.length ? [...new Set(ids)].slice(0, 10) : ['primary']
}

/**
 * Os eventos das agendas escolhidas entre `de` e `ate` (datas AAAA-MM-DD, inclusive). O mesmo evento em duas agendas
 * (um convite que está nas duas) entra uma vez só.
 */
export async function lerEventos(de: string, ate: string, a: Ambiente, agendas: string[] = ['primary']): Promise<Resultado<Evento[]>> {
  if (!DATA.test(de) || !DATA.test(ate) || de > ate) return falha('pedido-invalido', 400)
  const t = await tokenValido(a)
  if (!t.ok) return t
  const vistos = new Set<string>()
  const eventos: Evento[] = []
  for (const agenda of agendas) {
    const r = await lerEventosDaAgenda(agenda, de, ate, a, t.valor.accessToken)
    if (!r.ok) return r
    for (const ev of r.valor) {
      if (vistos.has(ev.id)) continue
      vistos.add(ev.id)
      eventos.push(ev)
    }
  }
  return { ok: true, valor: eventos }
}

async function lerEventosDaAgenda(agenda: string, de: string, ate: string, a: Ambiente, accessToken: string): Promise<Resultado<Evento[]>> {
  const buscar = a.buscar ?? fetch
  const eventos: Evento[] = []
  let pagina: string | undefined
  // No máximo 4 páginas de 250: uma agenda pessoal em 6 semanas cabe com folga.
  for (let n = 0; n < 4; n++) {
    const q = new URLSearchParams({
      timeMin: `${de}T00:00:00-03:00`,
      timeMax: `${ate}T23:59:59-03:00`,
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '250',
      timeZone: FUSO,
    })
    if (pagina) q.set('pageToken', pagina)
    let r: Response
    try {
      r = await buscar(`${urlDosEventos(agenda)}?${q}`, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(PRAZO_MS) })
    } catch {
      return falha('falha', 504)
    }
    if (r.status === 401) {
      await a.cofre.apagar()
      return falha('desconectado', 401)
    }
    const j = (await r.json().catch(() => null)) as { items?: ItemGoogle[]; nextPageToken?: string } | null
    if (!r.ok || !j) return falha('falha', 502)
    for (const i of j.items ?? []) {
      if (i.start?.date) eventos.push(...eventosDeDiaInteiro(i, de, ate))
      else {
        const ev = eventoDoGoogle(i)
        if (ev) eventos.push(ev)
      }
    }
    pagina = j.nextPageToken
    if (!pagina) return { ok: true, valor: eventos }
  }
  // Passou do limite de páginas: uma lista pela metade faria a Agenda apagar o que não veio. Melhor não trocar nada.
  return falha('falha', 502)
}
