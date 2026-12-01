/**
 * Lado do servidor (roda no Node, dentro do servidor do Vite; ver vite.config.ts). Nunca é importado pelo app:
 * a chave da Groq fica só aqui, lida do .env.
 */
import { FERRAMENTAS, instrucoes, NOMES_FERRAMENTAS, type ErroIa, type NomeFerramenta, type PedidoIa, type RespostaIa } from './protocolo.ts'
import { instrucoesMaterial, lerRespostaMaterial, mensagemDoPedido, type PedidoMaterialIa, type RespostaMaterialIa } from './materiais.ts'
import { instrucoesCartoes, lerRespostaCartoes, mensagemDoPedidoCartoes, type CartaoProposto, type PedidoCartoesIa } from './cartoesMaterial.ts'

export const URL_GROQ = 'https://api.groq.com/openai/v1/chat/completions'
/**
 * Modelo padrão (troque com GROQ_MODELO no .env). Testado em 18/11/2026 com as ferramentas do Nexus: acertou os 5
 * pedidos de prova (montar o dia, pergunta da agenda, mover tarefa com dia e hora, gasto de ontem, consulta de valores).
 * O gpt-oss-20b errou a data de "quinta"; os Llama não estavam liberados para a chave.
 */
export const MODELO_PADRAO = 'openai/gpt-oss-120b'
/** Prazo para a Groq responder. */
export const PRAZO_MS = 20_000

export interface OpcoesGroq {
  chave: string | undefined
  modelo?: string
  /** Para os testes trocarem a rede. */
  buscar?: typeof fetch
  prazoMs?: number
}

export type ResultadoIa = { ok: true; resposta: RespostaIa } | { ok: false; erro: ErroIa; status: number }

const falhou = (erro: ErroIa, status: number): ResultadoIa => ({ ok: false, erro, status })

/** Chama a Groq com o pedido e devolve um texto ou UMA chamada de ferramenta. */
export async function responderComGroq(p: PedidoIa, o: OpcoesGroq): Promise<ResultadoIa> {
  if (!o.chave) return falhou('sem-chave', 503)
  const buscar = o.buscar ?? fetch
  const mensagens = [
    { role: 'system', content: instrucoes(p) },
    ...p.historico.map((f) => ({ role: f.autor === 'voce' ? 'user' : 'assistant', content: f.texto })),
    { role: 'user', content: p.pedido },
  ]
  let r: Response
  try {
    r = await buscar(URL_GROQ, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${o.chave}` },
      body: JSON.stringify({
        model: o.modelo || MODELO_PADRAO,
        messages: mensagens,
        tools: FERRAMENTAS,
        tool_choice: 'auto',
        temperature: 0.2,
        // Os modelos gpt-oss pensam antes de responder e o pensamento conta aqui: com 600, uma resposta mais longa
        // (listar o dia com as horas) saía cortada ou vazia, e o app caía no modo simples.
        max_tokens: 2_000,
        ...((o.modelo || MODELO_PADRAO).startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
      }),
      signal: AbortSignal.timeout(o.prazoMs ?? PRAZO_MS),
    })
  } catch {
    return falhou('falha', 504)
  }
  if (r.status === 401 || r.status === 403) return falhou('chave-invalida', 502)
  if (r.status === 429) return falhou('limite', 429)
  if (!r.ok) return falhou('falha', 502)
  let corpo: unknown
  try {
    corpo = await r.json()
  } catch {
    return falhou('falha', 502)
  }
  const resposta = lerRespostaGroq(corpo)
  return resposta ? { ok: true, resposta } : falhou('falha', 502)
}

export type ResultadoMaterial = { ok: true; resposta: RespostaMaterialIa } | { ok: false; erro: ErroIa; status: number }

/**
 * Sugestão de matéria para um material de estudo: um pedido curto, sem ferramentas, com a resposta em JSON. Os modelos
 * gpt-oss pensam antes de responder: com esforço baixo, sobra espaço para o JSON.
 */
export async function sugerirMaterialComGroq(p: PedidoMaterialIa, o: OpcoesGroq): Promise<ResultadoMaterial> {
  if (!o.chave) return { ok: false, erro: 'sem-chave', status: 503 }
  const modelo = o.modelo || MODELO_PADRAO
  let r: Response
  try {
    r = await (o.buscar ?? fetch)(URL_GROQ, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${o.chave}` },
      body: JSON.stringify({
        model: modelo,
        messages: [
          { role: 'system', content: instrucoesMaterial() },
          { role: 'user', content: mensagemDoPedido(p) },
        ],
        temperature: 0,
        max_tokens: 500,
        ...(modelo.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
      }),
      signal: AbortSignal.timeout(o.prazoMs ?? PRAZO_MS),
    })
  } catch {
    return { ok: false, erro: 'falha', status: 504 }
  }
  if (r.status === 401 || r.status === 403) return { ok: false, erro: 'chave-invalida', status: 502 }
  if (r.status === 429) return { ok: false, erro: 'limite', status: 429 }
  if (!r.ok) return { ok: false, erro: 'falha', status: 502 }
  const corpo = (await r.json().catch(() => null)) as { choices?: { message?: { content?: unknown } }[] } | null
  const resposta = lerRespostaMaterial(corpo?.choices?.[0]?.message?.content, p.materias)
  return resposta ? { ok: true, resposta } : { ok: false, erro: 'falha', status: 502 }
}

export type ResultadoCartoes = { ok: true; cartoes: CartaoProposto[] } | { ok: false; erro: ErroIa; status: number }

/**
 * Flashcards de um material: o texto (já extraído no navegador) vira cartões em JSON. Sem ferramentas; com espaço para
 * o modelo pensar um pouco e ainda escrever até 12 cartões.
 */
export async function cartoesDoMaterialComGroq(p: PedidoCartoesIa, o: OpcoesGroq): Promise<ResultadoCartoes> {
  if (!o.chave) return { ok: false, erro: 'sem-chave', status: 503 }
  const modelo = o.modelo || MODELO_PADRAO
  let r: Response
  try {
    r = await (o.buscar ?? fetch)(URL_GROQ, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${o.chave}` },
      body: JSON.stringify({
        model: modelo,
        messages: [
          { role: 'system', content: instrucoesCartoes() },
          { role: 'user', content: mensagemDoPedidoCartoes(p) },
        ],
        temperature: 0.3,
        max_tokens: 4000,
        ...(modelo.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
      }),
      signal: AbortSignal.timeout(Math.max(o.prazoMs ?? PRAZO_MS, 45_000)),
    })
  } catch {
    return { ok: false, erro: 'falha', status: 504 }
  }
  if (r.status === 401 || r.status === 403) return { ok: false, erro: 'chave-invalida', status: 502 }
  if (r.status === 429) return { ok: false, erro: 'limite', status: 429 }
  if (!r.ok) return { ok: false, erro: 'falha', status: 502 }
  const corpo = (await r.json().catch(() => null)) as { choices?: { message?: { content?: unknown } }[] } | null
  const cartoes = lerRespostaCartoes(corpo?.choices?.[0]?.message?.content, p.existentes)
  return cartoes ? { ok: true, cartoes: cartoes.slice(0, p.quantos) } : { ok: false, erro: 'falha', status: 502 }
}

/** Lê a resposta da Groq (formato OpenAI). A primeira chamada de ferramenta conhecida vence; senão, o texto. */
export function lerRespostaGroq(corpo: unknown): RespostaIa | null {
  const msg = (corpo as { choices?: { message?: { content?: unknown; tool_calls?: unknown } }[] })?.choices?.[0]?.message
  if (!msg) return null
  if (Array.isArray(msg.tool_calls)) {
    for (const c of msg.tool_calls) {
      const nome = c?.function?.name
      if (!NOMES_FERRAMENTAS.includes(nome)) continue
      let argumentos: Record<string, unknown> = {}
      const bruto = c.function.arguments
      if (typeof bruto === 'string' && bruto.trim()) {
        try {
          const lido: unknown = JSON.parse(bruto)
          if (typeof lido === 'object' && lido !== null && !Array.isArray(lido)) argumentos = lido as Record<string, unknown>
        } catch {
          continue
        }
      }
      return { tipo: 'ferramenta', nome: nome as NomeFerramenta, argumentos }
    }
  }
  if (typeof msg.content === 'string' && msg.content.trim()) return { tipo: 'texto', texto: msg.content.trim().slice(0, 2_000) }
  return null
}

// ---------------------------------------------------------------- a rota local

/** Cabeçalhos HTTP como o Node entrega (nomes em minúsculas). */
export type Cabecalhos = Record<string, string | string[] | undefined>

const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim()

/**
 * Confere se o pedido à rota da IA veio do próprio app. A rota gasta a chave da pessoa: um site aberto em outra aba
 * não pode usá-la (um POST simples, com text/plain, nem passa por preflight). Recusa:
 * - Sec-Fetch-Site presente e diferente de same-origin;
 * - Origin presente e diferente de http(s)://<Host>;
 * - Content-Type que não seja application/json (o que força o preflight de outras origens, que o Vite não libera).
 * Devolve o status da recusa, ou null se está tudo certo.
 */
export function recusaDoPedido(h: Cabecalhos): 403 | 415 | null {
  const site = um(h['sec-fetch-site'])
  if (site && site !== 'same-origin') return 403
  const origem = um(h.origin)
  const host = um(h.host)
  if (origem && (!host || (origem !== `http://${host}` && origem !== `https://${host}`))) return 403
  const tipo = um(h['content-type'])?.toLowerCase() ?? ''
  if (!/^application\/json\s*(;|$)/.test(tipo)) return 415
  return null
}

/** Limite simples de pedidos por janela de tempo (protege a cota da Groq de um laço). `true` = pode seguir. */
export function criarLimitador(maximo = 30, janelaMs = 60_000, relogio: () => number = Date.now): () => boolean {
  let horarios: number[] = []
  return () => {
    const agora = relogio()
    horarios = horarios.filter((t) => agora - t < janelaMs)
    if (horarios.length >= maximo) return false
    horarios.push(agora)
    return true
  }
}
