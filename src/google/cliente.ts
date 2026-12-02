/**
 * Google Calendar, lado do app. O app nunca vê credencial nem token: pergunta ao servidor local se está conectado,
 * pede os eventos já convertidos e manda a pessoa para o login (uma navegação para /api/google/conectar).
 */
import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { Acao } from '../dados/acoes'
import { ehDoGoogleReal, saemNaSincronizacao, type Evento } from '../dados/agenda'
import { adicionarDias, agora, emRelogioReal, horaMin, isoData, novoId } from '../dados/formato'
import { useLoja, type Estado } from '../dados/loja'
import { passarParaRelogioReal, persistenciaAtiva } from '../dados/persistencia'
import { publicado } from '../dados/chaveDeAcesso'

export interface EstadoGoogle {
  configurado: boolean
  conectado: boolean
  email?: string
  /** A última pergunta ao servidor falhou: o resto é o que se sabia antes. */
  indisponivel?: boolean
}

/** Quantos dias para trás e para frente a sincronização traz. */
export const DIAS_ANTES = 7
export const DIAS_DEPOIS = 42
/** De quanto em quanto tempo a agenda se atualiza sozinha (e ao voltar para a aba). */
const INTERVALO_MS = 10 * 60_000

/**
 * A integração vale nesta carga? Só no uso normal (persistência ativa): nos testes e na demonstração (?estado=),
 * a Agenda fica com os eventos de exemplo e nada vai à rede. No app publicado também não, por enquanto: o login do
 * Google precisa de um lugar no servidor para guardar o token, e isso ainda só existe no servidor do computador.
 */
export const googlePermitido = () => persistenciaAtiva() && !publicado()

// ---------------------------------------------------------------- o estado da conexão (vem do servidor)

let atual: EstadoGoogle | null = null
const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((o) => o())

export async function atualizarGoogle(buscar: typeof fetch = fetch): Promise<EstadoGoogle> {
  let novo: EstadoGoogle | null = null
  try {
    const r = await buscar('/api/google/estado', { cache: 'no-store' })
    const j = r.ok ? ((await r.json()) as Partial<EstadoGoogle>) : null
    if (j && typeof j.configurado === 'boolean') novo = { configurado: j.configurado, conectado: !!j.conectado, email: typeof j.email === 'string' ? j.email : undefined }
  } catch {
    novo = null
  }
  // Não deu para perguntar (servidor reiniciando, rede): fica o que se sabia, marcado como indisponível.
  if (!novo) novo = { ...(atual ?? { configurado: false, conectado: false }), indisponivel: true }
  atual = novo
  avisar()
  return novo
}

/** O estado da conexão com o Google (null enquanto não se sabe). Nos testes e na demonstração, sempre desligado. */
export function useGoogle(): EstadoGoogle | null {
  const valor = useSyncExternalStore(
    (o) => {
      ouvintes.add(o)
      return () => ouvintes.delete(o)
    },
    () => atual,
    () => null,
  )
  useEffect(() => {
    if (googlePermitido() && atual === null) void atualizarGoogle()
  }, [])
  return googlePermitido() ? valor : { configurado: false, conectado: false }
}

/** Vai para o login do Google; depois a pessoa volta para `volta` (uma rota do app, ex.: '#/agenda'). */
export function conectarGoogle(volta: string) {
  window.location.assign(`/api/google/conectar?volta=${encodeURIComponent(volta)}`)
}

export async function desconectarGoogle(buscar: typeof fetch = fetch): Promise<boolean> {
  try {
    const r = await buscar('/api/google/desconectar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
    await atualizarGoogle(buscar)
    return r.ok
  } catch {
    return false
  }
}

// ---------------------------------------------------------------- a sincronização

export type ResultadoEventos = { ok: true; eventos: Evento[] } | { ok: false; erro: 'desconectado' | 'falha' }

export async function buscarEventos(de: string, ate: string, buscar: typeof fetch = fetch, agendas?: string[]): Promise<ResultadoEventos> {
  try {
    const q = new URLSearchParams({ de, ate })
    if (agendas?.length) q.set('agendas', agendas.join(','))
    const r = await buscar(`/api/google/eventos?${q}`, { cache: 'no-store' })
    const j = (await r.json().catch(() => null)) as { eventos?: unknown; erro?: string } | null
    if (r.ok && j && Array.isArray(j.eventos)) return { ok: true, eventos: j.eventos.filter(ehEvento) }
    return { ok: false, erro: j?.erro === 'desconectado' ? 'desconectado' : 'falha' }
  } catch {
    return { ok: false, erro: 'falha' }
  }
}

const HORA = /^\d{2}:\d{2}$/
function ehEvento(v: unknown): v is Evento {
  const e = v as Evento
  return (
    !!e &&
    typeof e.id === 'string' &&
    e.id.startsWith('g-') &&
    e.origem === 'google' &&
    typeof e.titulo === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(e.data) &&
    HORA.test(e.inicio) &&
    HORA.test(e.fim) &&
    e.versao === 1 &&
    (e.local === undefined || typeof e.local === 'string') &&
    (e.diaInteiro === undefined || typeof e.diaInteiro === 'boolean')
  )
}

export interface AgendaDaConta {
  id: string
  nome: string
  principal: boolean
}

/** As agendas da conta Google conectada (para escolher quais entram). null = não deu para ler. */
export async function buscarAgendas(buscar: typeof fetch = fetch): Promise<AgendaDaConta[] | null> {
  try {
    const r = await buscar('/api/google/agendas', { cache: 'no-store' })
    const j = (await r.json().catch(() => null)) as { agendas?: AgendaDaConta[] } | null
    if (!r.ok || !j || !Array.isArray(j.agendas)) return null
    return j.agendas.filter((a) => typeof a?.id === 'string' && typeof a.nome === 'string').map((a) => ({ id: a.id, nome: a.nome, principal: !!a.principal }))
  } catch {
    return null
  }
}

/** Quais agendas estão escolhidas: as da configuração, ou só a principal. */
export function agendasEscolhidas(config: { googleAgendas?: string[] }, contas: AgendaDaConta[]): Set<string> {
  if (config.googleAgendas?.length) return new Set(config.googleAgendas)
  return new Set(contas.filter((a) => a.principal).map((a) => a.id))
}

/** O intervalo que a sincronização traz, a partir de hoje (no relógio do app). */
export function intervaloDaSincronizacao(hoje: string): { de: string; ate: string } {
  return { de: adicionarDias(hoje, -DIAS_ANTES), ate: adicionarDias(hoje, DIAS_DEPOIS) }
}

/** A ação que põe os eventos de verdade na Agenda (e solta as tarefas ligadas aos que saem). */
export function acaoDeSincronizacao(e: Estado, eventos: Evento[], de: string, ate: string, salvoAs: string): Acao {
  const removidos = saemNaSincronizacao(e.agenda, de, ate).map((x) => x.id)
  return { tipo: 'agenda/receberGoogle', eventos, de, ate, salvoAs, removidos }
}

/** Já houve uma sincronização de verdade (há eventos reais do Google na Agenda)? */
export const jaSincronizou = (e: Estado) => e.agenda.sincronizacao.real === true || e.agenda.eventos.some(ehDoGoogleReal)

/** Uma rodada: com o Google conectado, traz os eventos; se a conexão caiu, marca a Agenda como desconectada. */
export async function sincronizarAgora(lerEstado: () => Estado, despachar: (a: Acao) => void, buscar: typeof fetch = fetch, agendas?: string[]): Promise<void> {
  const g = await atualizarGoogle(buscar)
  const e0 = lerEstado()
  if (g.indisponivel) {
    // O servidor não respondeu: se a Agenda já é de verdade, ela está sem resposta (não volta a ser "de exemplo").
    if (jaSincronizou(e0)) despachar({ tipo: 'agenda/sincronizar', estado: 'sem-resposta' })
    return
  }
  if (!g.configurado) return
  if (!g.conectado) {
    // Já esteve conectado e não está mais (revogado, ou o login de 7 dias do modo Teste venceu).
    if (jaSincronizou(e0) && e0.agenda.sincronizacao.estado !== 'desconectado') despachar({ tipo: 'agenda/sincronizar', estado: 'desconectado' })
    return
  }
  // Conectado (nesta aba, noutra ou noutro navegador): com os eventos de verdade, o "hoje" tem de ser o real.
  if (!emRelogioReal()) passarParaRelogioReal()
  const { de, ate } = intervaloDaSincronizacao(isoData(agora()))
  const r = await buscarEventos(de, ate, buscar, agendas ?? e0.config.googleAgendas)
  const e = lerEstado()
  if (r.ok) despachar(acaoDeSincronizacao(e, r.eventos, de, ate, horaMin(agora())))
  else if (r.erro === 'desconectado') {
    await atualizarGoogle(buscar)
    despachar({ tipo: 'agenda/sincronizar', estado: 'desconectado' })
  } else despachar({ tipo: 'agenda/sincronizar', estado: 'sem-resposta' })
}

/**
 * Montado no App (uso normal): sincroniza ao abrir, a cada 10 minutos e ao voltar para a aba. Também trata a volta do
 * login (?google=…): avisa, marca o passo da Agenda do Onboarding e tira o parâmetro da URL.
 */
export function SincronizadorGoogle() {
  const { estado, despachar } = useLoja()
  const ref = useRef(estado)
  ref.current = estado

  useEffect(() => {
    if (!googlePermitido()) return
    let vivo = true
    let rodando = false
    const rodar = async () => {
      if (rodando || !vivo) return
      rodando = true
      try {
        await sincronizarAgora(() => ref.current, (a) => vivo && despachar(a))
      } finally {
        rodando = false
      }
    }
    const retorno = lerRetorno()
    const avisarRetorno = async () => {
      if (!retorno) return
      // "Conectado" só vale se o servidor confirmar (um link com ?google=conectado não basta).
      if (retorno === 'conectado') {
        const g = await atualizarGoogle()
        if (!vivo || !g.conectado) return
        despachar({ tipo: 'acesso/agenda', escolha: 'conectada' })
      }
      despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), tom: retorno === 'conectado' ? 'sucesso' : 'perigo', mensagem: TEXTOS_RETORNO[retorno] } })
    }
    void avisarRetorno().then(rodar)
    const t = window.setInterval(rodar, INTERVALO_MS)
    const aoVoltar = () => document.visibilityState === 'visible' && void rodar()
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      vivo = false
      window.clearInterval(t)
      document.removeEventListener('visibilitychange', aoVoltar)
    }
  }, [despachar, ref])

  return null
}

// ---------------------------------------------------------------- a volta do login

export type Retorno = 'conectado' | 'negado' | 'sem-agenda' | 'erro' | 'sem-credenciais'

export const TEXTOS_RETORNO: Record<Retorno, string> = {
  conectado: 'Google Calendar conectado. Seus eventos de verdade aparecem na Agenda e no Hoje, e o app passou a usar o relógio real.',
  negado: 'Você não deu acesso ao Google Calendar. Nada mudou; dá para conectar depois pela Agenda.',
  'sem-agenda': 'O Google não liberou a leitura da agenda (a caixa da agenda ficou desmarcada). Tente conectar de novo e marque o acesso à agenda.',
  erro: 'Não deu para conectar o Google Calendar agora. Tente de novo pela Agenda.',
  'sem-credenciais': 'O Google Calendar ainda não está configurado no servidor (faltam GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no .env).',
}

let retornoLido: Retorno | null | undefined

/** Lê ?google=… uma vez por carga (o StrictMode monta duas vezes) e tira o parâmetro da URL, mantendo o hash. */
export function lerRetorno(): Retorno | null {
  if (retornoLido !== undefined) return retornoLido
  retornoLido = null
  const url = new URL(window.location.href)
  const v = url.searchParams.get('google')
  if (v === null) return null
  url.searchParams.delete('google')
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  if (v in TEXTOS_RETORNO) retornoLido = v as Retorno
  return retornoLido
}

