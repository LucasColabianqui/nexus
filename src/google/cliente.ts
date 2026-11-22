/**
 * Google Calendar, lado do app. O app nunca vê credencial nem token: pergunta ao servidor local se está conectado,
 * pede os eventos já convertidos e manda a pessoa para o login (uma navegação para /api/google/conectar).
 */
import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { Acao } from '../dados/acoes'
import { ehDoGoogleReal, saemNaSincronizacao, type Evento } from '../dados/agenda'
import { adicionarDias, agora, emRelogioReal, horaMin, isoData, novoId } from '../dados/formato'
import { useLoja, type Estado } from '../dados/loja'
import { CHAVE_RELOGIO, ehDemonstracao, passarParaRelogioReal, persistenciaAtiva, RELOGIO_REAL } from '../dados/persistencia'

export interface EstadoGoogle {
  configurado: boolean
  conectado: boolean
  email?: string
}

/** Quantos dias para trás e para frente a sincronização traz. */
export const DIAS_ANTES = 7
export const DIAS_DEPOIS = 42
/** De quanto em quanto tempo a agenda se atualiza sozinha (e ao voltar para a aba). */
const INTERVALO_MS = 10 * 60_000

/**
 * A integração vale nesta carga? Só no uso normal (persistência ativa): nos testes e na demonstração (?estado=),
 * a Agenda fica com os eventos de exemplo e nada vai à rede.
 */
export const googlePermitido = () => persistenciaAtiva()

// ---------------------------------------------------------------- o estado da conexão (vem do servidor)

let atual: EstadoGoogle | null = null
const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((o) => o())

export async function atualizarGoogle(buscar: typeof fetch = fetch): Promise<EstadoGoogle> {
  let novo: EstadoGoogle = { configurado: false, conectado: false }
  try {
    const r = await buscar('/api/google/estado', { cache: 'no-store' })
    const j = r.ok ? ((await r.json()) as Partial<EstadoGoogle>) : null
    if (j && typeof j.configurado === 'boolean') novo = { configurado: j.configurado, conectado: !!j.conectado, email: typeof j.email === 'string' ? j.email : undefined }
  } catch {
    // Sem servidor (build estático): fica como não configurado.
  }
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

export async function buscarEventos(de: string, ate: string, buscar: typeof fetch = fetch): Promise<ResultadoEventos> {
  try {
    const r = await buscar(`/api/google/eventos?de=${de}&ate=${ate}`, { cache: 'no-store' })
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
    (e.local === undefined || typeof e.local === 'string')
  )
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
export const jaSincronizou = (e: Estado) => e.agenda.eventos.some(ehDoGoogleReal)

/** Uma rodada: com o Google conectado, traz os eventos; se a conexão caiu, marca a Agenda como desconectada. */
export async function sincronizarAgora(lerEstado: () => Estado, despachar: (a: Acao) => void, buscar: typeof fetch = fetch): Promise<void> {
  const g = await atualizarGoogle(buscar)
  const e0 = lerEstado()
  if (!g.configurado) return
  if (!g.conectado) {
    // Já esteve conectado e não está mais (revogado, ou o login de 7 dias do modo Teste venceu).
    if (jaSincronizou(e0) && e0.agenda.sincronizacao.estado !== 'desconectado') despachar({ tipo: 'agenda/sincronizar', estado: 'desconectado' })
    return
  }
  // Conectado (nesta aba, noutra ou noutro navegador): com os eventos de verdade, o "hoje" tem de ser o real.
  if (!emRelogioReal()) passarParaRelogioReal()
  const { de, ate } = intervaloDaSincronizacao(isoData(agora()))
  const r = await buscarEventos(de, ate, buscar)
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
    if (retorno) {
      const t = TEXTOS_RETORNO[retorno]
      despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), tom: retorno === 'conectado' ? 'sucesso' : 'perigo', mensagem: t } })
      if (retorno === 'conectado') despachar({ tipo: 'acesso/agenda', escolha: 'conectada' })
    }
    void rodar()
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

/**
 * Chamado pelo main.tsx ANTES de preparar a persistência: a volta de um login bem-sucedido (?google=conectado) passa o
 * app para o relógio real (marca `real` em nexus.relogio), porque com os eventos de verdade o "hoje" tem de ser o real.
 * Na demonstração nada muda.
 */
export function marcarRelogioRealSeConectou() {
  if (ehDemonstracao() || new URLSearchParams(window.location.search).get('google') !== 'conectado') return
  try {
    window.localStorage.setItem(CHAVE_RELOGIO, RELOGIO_REAL)
  } catch {
    // Sem armazenamento: o app segue no relógio de demonstração.
  }
}
