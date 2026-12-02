/**
 * A chave de acesso no app publicado (Vercel). Lá a chave é conferida no servidor (/api/acesso) e, depois de entrar,
 * fica guardada neste aparelho para ir em cada pedido à IA (cabeçalho X-Nexus-Chave): sem ela, a IA recusa e ninguém
 * gasta a cota da Groq. No `npm run dev` a chave é a de exemplo, conferida no próprio app, e a IA local não pede chave.
 */

const CHAVE_GUARDADA = 'nexus.chave'

/** Este é o app publicado? (o build do Vercel usa o modo "vercel"). */
export const publicado = () => import.meta.env.MODE === 'vercel'

function armazenamento(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export function guardarChaveDeAcesso(chave: string) {
  try {
    armazenamento()?.setItem(CHAVE_GUARDADA, chave.replace(/[\s-]+/g, '').toUpperCase())
  } catch {
    // Sem armazenamento: a IA pede de novo na próxima carga.
  }
}

export function esquecerChaveDeAcesso() {
  try {
    armazenamento()?.removeItem(CHAVE_GUARDADA)
  } catch {
    // Nada guardado para tirar.
  }
}

function chaveGuardada(): string | null {
  try {
    return armazenamento()?.getItem(CHAVE_GUARDADA) ?? null
  } catch {
    return null
  }
}

/** Os cabeçalhos dos pedidos à API: o que vier em `extra` e a chave, se houver uma guardada. */
export function cabecalhosDaApi(extra: Record<string, string> = {}): Record<string, string> {
  const chave = chaveGuardada()
  return chave ? { ...extra, 'X-Nexus-Chave': chave } : extra
}

export type Conferencia = 'certa' | 'errada' | 'sem-rede'

/** Confere a chave no servidor. 'sem-rede': não deu para perguntar (sem internet, servidor fora): não gasta tentativa. */
export async function conferirChaveNoServidor(chave: string, buscar: typeof fetch = fetch): Promise<Conferencia> {
  try {
    const r = await buscar('/api/acesso', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chave }),
      signal: AbortSignal.timeout(15_000),
    })
    if (r.status === 200) return 'certa'
    if (r.status === 401) return 'errada'
    return 'sem-rede'
  } catch {
    return 'sem-rede'
  }
}
