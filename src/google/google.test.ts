import { describe, expect, it, vi } from 'vitest'
import { estadoInicial, reduzir } from '../dados/loja'
import { acaoDeSincronizacao, intervaloDaSincronizacao, jaSincronizou } from './cliente'
import {
  credenciaisDoEnv,
  criarLogins,
  desconectar,
  emailDoIdToken,
  estadoDoGoogle,
  eventoDoGoogle,
  lerEventos,
  trocarCodigo,
  urlDeAutorizacao,
  voltaSegura,
  type Ambiente,
  type Cofre,
  type TokenGuardado,
} from './servidor'

const CRED = { clientId: 'id-de-teste.apps.googleusercontent.com', clientSecret: 'segredo-de-teste', redirectUri: 'http://localhost:5173/api/google/retorno' }
const AGORA = Date.UTC(2026, 10, 22, 15, 0)

function cofreNaMemoria(inicial: TokenGuardado | null = null): Cofre & { valor: TokenGuardado | null } {
  const c = {
    valor: inicial,
    async ler() {
      return c.valor
    },
    async gravar(t: TokenGuardado) {
      c.valor = t
    },
    async apagar() {
      c.valor = null
    },
  }
  return c
}

const resposta = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } })
const idToken = (email: string) => `x.${btoa(JSON.stringify({ email })).replace(/=+$/, '')}.y`

describe('credenciais e login', () => {
  it('sem as duas credenciais no .env, a integração fica desligada', () => {
    expect(credenciaisDoEnv({})).toBeNull()
    expect(credenciaisDoEnv({ GOOGLE_CLIENT_ID: 'x' })).toBeNull()
    expect(credenciaisDoEnv({ GOOGLE_CLIENT_ID: ' x ', GOOGLE_CLIENT_SECRET: 'y' })).toEqual({ clientId: 'x', clientSecret: 'y', redirectUri: 'http://localhost:5173/api/google/retorno' })
  })

  it('o endereço do login pede só leitura da agenda, offline, com state', () => {
    const u = new URL(urlDeAutorizacao(CRED, 'st-1'))
    expect(u.origin + u.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth')
    expect(u.searchParams.get('scope')).toBe('openid email https://www.googleapis.com/auth/calendar.readonly')
    expect(u.searchParams.get('access_type')).toBe('offline')
    expect(u.searchParams.get('state')).toBe('st-1')
    expect(u.searchParams.get('redirect_uri')).toBe(CRED.redirectUri)
    expect(u.toString()).not.toContain(CRED.clientSecret)
  })

  it('o state vale uma vez e vence em 10 minutos', () => {
    let t = 0
    const logins = criarLogins(() => t)
    const s = logins.abrir('#/agenda')
    expect(logins.fechar(s)).toBe('#/agenda')
    expect(logins.fechar(s)).toBeNull()
    const s2 = logins.abrir('#/agenda')
    t = 11 * 60_000
    expect(logins.fechar(s2)).toBeNull()
    expect(logins.fechar(null)).toBeNull()
  })

  it('a volta só aceita rotas do app', () => {
    expect(voltaSegura('#/onboarding/3')).toBe('#/onboarding/3')
    expect(voltaSegura('https://outro.site')).toBe('#/agenda')
    expect(voltaSegura('#/x?y=<script>')).toBe('#/agenda')
    expect(voltaSegura(null)).toBe('#/agenda')
  })

  it('o e-mail sai do id_token; lixo dá undefined', () => {
    expect(emailDoIdToken(idToken('bia@exemplo.com'))).toBe('bia@exemplo.com')
    expect(emailDoIdToken('lixo')).toBeUndefined()
    expect(emailDoIdToken(undefined)).toBeUndefined()
  })
})

describe('troca do código e token', () => {
  it('guarda o token e o e-mail; o segredo vai só no corpo para o Google', async () => {
    const cofre = cofreNaMemoria()
    const buscar = vi.fn(async () =>
      resposta({ access_token: 'at', expires_in: 3600, refresh_token: 'rt', scope: 'openid email https://www.googleapis.com/auth/calendar.readonly', id_token: idToken('bia@exemplo.com') }),
    ) as unknown as typeof fetch
    const r = await trocarCodigo('codigo', { credenciais: CRED, cofre, buscar, agora: () => AGORA })
    expect(r).toEqual({ ok: true, valor: { email: 'bia@exemplo.com' } })
    expect(cofre.valor).toEqual({ accessToken: 'at', venceEm: AGORA + 3_600_000, refreshToken: 'rt', email: 'bia@exemplo.com' })
    const [url, init] = (buscar as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(url).toBe('https://oauth2.googleapis.com/token')
    expect(String(init.body)).toContain('grant_type=authorization_code')
  })

  it('sem acesso à agenda (a pessoa desmarcou), recusa e não guarda nada', async () => {
    const cofre = cofreNaMemoria()
    const buscar = vi.fn(async () => resposta({ access_token: 'at', refresh_token: 'rt', scope: 'openid email' })) as unknown as typeof fetch
    expect(await trocarCodigo('c', { credenciais: CRED, cofre, buscar })).toMatchObject({ ok: false, erro: 'pedido-invalido' })
    expect(cofre.valor).toBeNull()
  })

  it('estado: configurado ou não, conectado ou não', async () => {
    expect(await estadoDoGoogle({ credenciais: null, cofre: cofreNaMemoria() })).toEqual({ configurado: false, conectado: false })
    expect(await estadoDoGoogle({ credenciais: CRED, cofre: cofreNaMemoria() })).toEqual({ configurado: true, conectado: false })
    const t: TokenGuardado = { accessToken: 'a', venceEm: AGORA, refreshToken: 'r', email: 'bia@exemplo.com' }
    expect(await estadoDoGoogle({ credenciais: CRED, cofre: cofreNaMemoria(t) })).toEqual({ configurado: true, conectado: true, email: 'bia@exemplo.com' })
  })

  it('desconectar apaga o token local e revoga no Google', async () => {
    const cofre = cofreNaMemoria({ accessToken: 'a', venceEm: AGORA, refreshToken: 'r' })
    const buscar = vi.fn(async () => resposta({})) as unknown as typeof fetch
    await desconectar({ credenciais: CRED, cofre, buscar })
    expect(cofre.valor).toBeNull()
    expect((buscar as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0]).toBe('https://oauth2.googleapis.com/revoke')
  })
})

describe('eventos', () => {
  it('converte o evento do Google no do Nexus, no fuso que veio', () => {
    expect(
      eventoDoGoogle({ id: 'abc', summary: ' Dentista ', location: 'Rua X', start: { dateTime: '2026-11-24T09:30:00-03:00' }, end: { dateTime: '2026-11-24T10:15:00-03:00' } }),
    ).toEqual({ id: 'g-abc', versao: 1, titulo: 'Dentista', data: '2026-11-24', inicio: '09:30', fim: '10:15', origem: 'google', local: 'Rua X' })
  })

  it('fora: cancelado, dia inteiro, sem id; sem título vira "(sem título)"; noite que vira o dia vai até 23:59', () => {
    expect(eventoDoGoogle({ id: 'a', status: 'cancelled', start: { dateTime: '2026-11-24T09:00:00-03:00' }, end: { dateTime: '2026-11-24T10:00:00-03:00' } })).toBeNull()
    expect(eventoDoGoogle({ id: 'a', start: { date: '2026-11-24' }, end: { date: '2026-11-25' } })).toBeNull()
    expect(eventoDoGoogle({ start: { dateTime: '2026-11-24T09:00:00-03:00' }, end: { dateTime: '2026-11-24T10:00:00-03:00' } })).toBeNull()
    expect(eventoDoGoogle({ id: 'a', start: { dateTime: '2026-11-24T09:00:00-03:00' }, end: { dateTime: '2026-11-24T10:00:00-03:00' } })!.titulo).toBe('(sem título)')
    expect(eventoDoGoogle({ id: 'a', summary: 'Festa', start: { dateTime: '2026-11-24T22:00:00-03:00' }, end: { dateTime: '2026-11-25T02:00:00-03:00' } })!.fim).toBe('23:59')
  })

  const amb = (token: TokenGuardado | null, buscar: typeof fetch): Ambiente => ({ credenciais: CRED, cofre: cofreNaMemoria(token), buscar, agora: () => AGORA })
  const valido: TokenGuardado = { accessToken: 'at', venceEm: AGORA + 3_600_000, refreshToken: 'rt' }

  it('lê a agenda principal no intervalo, no fuso do app, juntando as páginas', async () => {
    const buscar = vi.fn(async (url: string) => {
      const u = new URL(url)
      return u.searchParams.get('pageToken')
        ? resposta({ items: [{ id: '2', summary: 'B', start: { dateTime: '2026-11-25T10:00:00-03:00' }, end: { dateTime: '2026-11-25T11:00:00-03:00' } }] })
        : resposta({ items: [{ id: '1', summary: 'A', start: { dateTime: '2026-11-24T10:00:00-03:00' }, end: { dateTime: '2026-11-24T11:00:00-03:00' } }], nextPageToken: 'p2' })
    }) as unknown as typeof fetch
    const r = await lerEventos('2026-11-15', '2026-12-31', amb(valido, buscar))
    expect(r.ok && r.valor.map((e) => e.id)).toEqual(['g-1', 'g-2'])
    const u = new URL((buscar as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0])
    expect(u.searchParams.get('timeMin')).toBe('2026-11-15T00:00:00-03:00')
    expect(u.searchParams.get('timeZone')).toBe('America/Recife')
    expect(u.searchParams.get('singleEvents')).toBe('true')
  })

  it('token vencido: renova com o refresh token antes de ler', async () => {
    const vencido = { ...valido, venceEm: AGORA - 1 }
    const a = amb(vencido, vi.fn(async (url: string) => (url.includes('oauth2') ? resposta({ access_token: 'novo', expires_in: 3600 }) : resposta({ items: [] }))) as unknown as typeof fetch)
    expect(await lerEventos('2026-11-15', '2026-11-30', a)).toEqual({ ok: true, valor: [] })
    expect((await a.cofre.ler())!.accessToken).toBe('novo')
  })

  it('acesso revogado (invalid_grant): apaga o token e diz desconectado', async () => {
    const a = amb({ ...valido, venceEm: AGORA - 1 }, vi.fn(async () => resposta({ error: 'invalid_grant' }, 400)) as unknown as typeof fetch)
    expect(await lerEventos('2026-11-15', '2026-11-30', a)).toMatchObject({ ok: false, erro: 'desconectado' })
    expect(await a.cofre.ler()).toBeNull()
  })

  it('sem conexão, sem credenciais ou datas ruins', async () => {
    const buscar = vi.fn() as unknown as typeof fetch
    expect(await lerEventos('2026-11-15', '2026-11-30', amb(null, buscar))).toMatchObject({ ok: false, erro: 'desconectado' })
    expect(await lerEventos('2026-11-15', '2026-11-30', { credenciais: null, cofre: cofreNaMemoria(valido), buscar })).toMatchObject({ ok: false, erro: 'sem-credenciais' })
    expect(await lerEventos('ontem', '2026-11-30', amb(valido, buscar))).toMatchObject({ ok: false, erro: 'pedido-invalido' })
    expect(buscar).not.toHaveBeenCalled()
  })
})

describe('a Agenda recebe os eventos de verdade', () => {
  const real = (id: string, data: string, inicio = '10:00') => ({ id: `g-${id}`, versao: 1, titulo: `Evento ${id}`, data, inicio, fim: '11:00', origem: 'google' as const })

  it('os de exemplo saem, os do Nexus ficam, e as tarefas ligadas aos de exemplo perdem o vínculo', () => {
    const e = estadoInicial('cheio')
    const nexus = { id: 'n-1', versao: 1, titulo: 'Meu', data: '2026-11-18', inicio: '08:00', fim: '09:00', origem: 'nexus' as const }
    const e1 = reduzir(e, { tipo: 'agenda/criar', evento: nexus })
    const { de, ate } = intervaloDaSincronizacao('2026-11-22')
    const depois = reduzir(e1, acaoDeSincronizacao(e1, [real('1', '2026-11-24')], de, ate, '15:00'))
    expect(depois.agenda.eventos.map((x) => x.id).sort()).toEqual(['g-1', 'n-1'])
    expect(depois.agenda.sincronizacao).toEqual({ estado: 'ok', salvoAs: '15:00' })
    expect(depois.tarefas.itens.some((t) => t.eventoId === 'e-ana-ter')).toBe(false)
    expect(jaSincronizou(depois)).toBe(true)
  })

  it('a próxima sincronização troca só o intervalo: o que saiu do Google some, o resto fica', () => {
    let e = estadoInicial('cheio')
    e = reduzir(e, acaoDeSincronizacao(e, [real('velho', '2026-10-01'), real('1', '2026-11-24'), real('2', '2026-11-25')], '2026-09-01', '2026-12-31', '14:00'))
    e = reduzir(e, acaoDeSincronizacao(e, [real('1', '2026-11-24', '11:00')], '2026-11-15', '2026-12-31', '15:00'))
    expect(e.agenda.eventos.filter((x) => x.origem === 'google').map((x) => `${x.id} ${x.inicio}`).sort()).toEqual(['g-1 11:00', 'g-velho 10:00'])
  })
})

describe('o relógio segue a conexão', () => {
  it('a sincronização com o Google conectado passa o app para o relógio real, mesmo sem a volta do login nesta aba', async () => {
    const { sincronizarAgora } = await import('./cliente')
    const { emRelogioReal, definirRelogio } = await import('../dados/formato')
    definirRelogio(Date.UTC(2026, 10, 17, 17, 32))
    expect(emRelogioReal()).toBe(false)
    const buscar = vi.fn(async (url: string) =>
      url.startsWith('/api/google/estado') ? resposta({ configurado: true, conectado: true }) : resposta({ eventos: [] }),
    ) as unknown as typeof fetch
    const acoes: unknown[] = []
    await sincronizarAgora(() => estadoInicial('cheio'), (a) => acoes.push(a), buscar)
    expect(emRelogioReal()).toBe(true)
    expect(acoes).toHaveLength(1)
    definirRelogio(Date.UTC(2026, 10, 17, 17, 32))
  })
})
