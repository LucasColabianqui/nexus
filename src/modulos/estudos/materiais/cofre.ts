import { persistenciaAtiva } from '../../../dados/persistencia'

/**
 * O cofre dos arquivos dos materiais: o arquivo em si, guardado com o mesmo id do material (os dados ficam na loja).
 *
 * - Uso normal: IndexedDB, banco `nexus-arquivos`. Fica neste navegador; não entra no backup de "Exportar tudo".
 * - Demonstração (?estado=, ?acesso=) e testes: só na memória desta página, como o resto da demonstração (nada é lido
 *   nem gravado de verdade).
 *
 * Apagar um material não apaga o arquivo na hora (o Desfazer o traz de volta): o id fica marcado em
 * `nexus.arquivos.apagar`, e `limparMarcados`, na abertura do app, tira os marcados há mais de um dia que nenhum
 * material usa. Só os marcados: um estado guardado ilegível (ou lido pela metade) nunca leva arquivos embora.
 */
export interface Cofre {
  guardar(id: string, arquivo: Blob): Promise<void>
  ler(id: string): Promise<Blob | undefined>
  apagar(id: string): Promise<void>
  /** Ids guardados e quando entraram (ms). */
  listar(): Promise<{ id: string; guardadoEm: number }[]>
}

interface Registro {
  id: string
  arquivo: Blob
  guardadoEm: number
}

/** Na memória (demonstração e testes). */
export function cofreNaMemoria(): Cofre {
  const m = new Map<string, Registro>()
  return {
    guardar: async (id, arquivo) => {
      m.set(id, { id, arquivo, guardadoEm: Date.now() })
    },
    ler: async (id) => m.get(id)?.arquivo,
    apagar: async (id) => {
      m.delete(id)
    },
    listar: async () => [...m.values()].map(({ id, guardadoEm }) => ({ id, guardadoEm })),
  }
}

const BANCO = 'nexus-arquivos'
const LOJA = 'arquivos'

function pedido<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, falha) => {
    r.onsuccess = () => ok(r.result)
    r.onerror = () => falha(r.error)
  })
}

/** No IndexedDB do navegador. */
export function cofreNoNavegador(idb: IDBFactory = indexedDB): Cofre {
  let banco: Promise<IDBDatabase> | null = null
  const abrir = () => {
    if (!banco) {
      banco = new Promise((ok, falha) => {
        const r = idb.open(BANCO, 1)
        r.onupgradeneeded = () => {
          if (!r.result.objectStoreNames.contains(LOJA)) r.result.createObjectStore(LOJA, { keyPath: 'id' })
        }
        r.onsuccess = () => ok(r.result)
        r.onerror = () => {
          banco = null
          falha(r.error)
        }
      })
    }
    return banco
  }
  const loja = async (modo: IDBTransactionMode) => (await abrir()).transaction(LOJA, modo).objectStore(LOJA)
  return {
    guardar: async (id, arquivo) => {
      const registro: Registro = { id, arquivo, guardadoEm: Date.now() }
      await pedido((await loja('readwrite')).put(registro))
    },
    ler: async (id) => ((await pedido((await loja('readonly')).get(id))) as Registro | undefined)?.arquivo,
    apagar: async (id) => {
      await pedido((await loja('readwrite')).delete(id))
    },
    listar: async () => ((await pedido((await loja('readonly')).getAll())) as Registro[]).map(({ id, guardadoEm }) => ({ id, guardadoEm })),
  }
}

let atual: Cofre | null = null

/** O cofre desta carga: o do navegador com a persistência ativa (e IndexedDB disponível), senão o da memória. */
export function cofre(): Cofre {
  if (!atual) atual = persistenciaAtiva() && typeof indexedDB !== 'undefined' ? cofreNoNavegador() : cofreNaMemoria()
  return atual
}

/** Para os testes: troca o cofre (null volta ao padrão). */
export function definirCofre(c: Cofre | null) {
  atual = c
}

export const UM_DIA_MS = 86_400_000
export const CHAVE_APAGAR = 'nexus.arquivos.apagar'

function lerMarcados(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE_APAGAR) ?? '{}') as unknown
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, number>) : {}
  } catch {
    return {}
  }
}

function gravarMarcados(m: Record<string, number>) {
  try {
    if (Object.keys(m).length) localStorage.setItem(CHAVE_APAGAR, JSON.stringify(m))
    else localStorage.removeItem(CHAVE_APAGAR)
  } catch {
    // Sem armazenamento: o arquivo fica (ocupa espaço, mas nada se perde).
  }
}

/** Marca os arquivos destes materiais para sair do navegador (uso normal; na demonstração não há o que marcar). */
export function marcarParaApagar(ids: readonly string[], agoraMs = Date.now()) {
  if (!persistenciaAtiva() || !ids.length) return
  const m = lerMarcados()
  for (const id of ids) m[id] = agoraMs
  gravarMarcados(m)
}

/**
 * Tira do cofre os arquivos marcados há mais de um dia que nenhum material usa (o material voltou pelo Desfazer ou por
 * outra aba: a marca só sai). Devolve quantos arquivos saíram.
 */
export async function limparMarcados(c: Cofre, idsEmUso: ReadonlySet<string>, agoraMs = Date.now()): Promise<number> {
  const marcados = lerMarcados()
  let saiu = 0
  let mudou = false
  for (const [id, em] of Object.entries(marcados)) {
    if (idsEmUso.has(id)) {
      delete marcados[id]
      mudou = true
      continue
    }
    if (typeof em === 'number' && agoraMs - em <= UM_DIA_MS) continue
    await c.apagar(id)
    delete marcados[id]
    mudou = true
    saiu++
  }
  if (mudou) gravarMarcados(marcados)
  return saiu
}

/** Espaço usado e disponível neste navegador (quando o navegador diz). */
export async function espacoNoNavegador(): Promise<{ usado: number; total: number } | null> {
  try {
    const e = await navigator.storage?.estimate?.()
    return e && typeof e.usage === 'number' && typeof e.quota === 'number' ? { usado: e.usage, total: e.quota } : null
  } catch {
    return null
  }
}

/** Pede ao navegador para não apagar os arquivos sozinho quando faltar espaço (uma vez por carga). */
let pediu = false
export function pedirArmazenamentoPersistente() {
  if (pediu || !persistenciaAtiva()) return
  pediu = true
  navigator.storage?.persist?.().catch(() => {})
}
