/**
 * As rotas da API do Nexus publicado (Vercel), num módulo puro: recebe o pedido já lido (método, caminho, cabeçalhos,
 * corpo) e devolve status + corpo. O servidor do Vercel (vercel.ts) só lê e escreve HTTP; o `npm run dev` continua com
 * o servidor local do vite.config.ts, que só aceita pedidos desta máquina e não pede chave.
 *
 * Publicado, a rota fica aberta na internet: toda rota, menos a de conferir a chave, pede a chave de acesso no
 * cabeçalho X-Nexus-Chave. A chave mora só no servidor (NEXUS_CHAVE_ACESSO); sem ela configurada, tudo é recusado.
 */
import { lerPedidoCartoes } from '../assistente/ia/cartoesMaterial'
import { lerPedidoMaterial } from '../assistente/ia/materiais'
import { lerPedidoIa, ROTA_ESTADO_IA, ROTA_IA } from '../assistente/ia/protocolo'
import { ROTA_MATERIAL_IA } from '../assistente/ia/materiais'
import { ROTA_CARTOES_IA } from '../assistente/ia/cartoesMaterial'
import { cartoesDoMaterialComGroq, recusaDoPedido, responderComGroq, sugerirMaterialComGroq } from '../assistente/ia/servidor'

export const ROTA_ACESSO = '/api/acesso'
export const CABECALHO_CHAVE = 'x-nexus-chave'

export interface PedidoApi {
  metodo: string
  /** Só o caminho, sem a query ("/api/assistente"). */
  caminho: string
  cabecalhos: Record<string, string | string[] | undefined>
  corpo: string
}

export interface RespostaApi {
  status: number
  corpo: unknown
}

export interface AmbienteApi {
  chaveGroq?: string
  modelo?: string
  /** A chave de acesso de verdade. Sem ela, nada passa (falha fechada). */
  chaveAcesso?: string
  /** Pedidos por janela de tempo (protege a cota da Groq de um laço). `true` = pode seguir. */
  podeSeguir: () => boolean
  /** Para os testes trocarem a rede. */
  buscar?: typeof fetch
}

/** Como a chave é comparada: sem espaços e hífens, em maiúsculas (igual ao app). */
export const normalizarChaveDeAcesso = (t: string) => t.replace(/[\s-]+/g, '').toUpperCase()

/** Compara sem sair na primeira diferença (o tempo da resposta não diz quantas letras acertou). */
export function chaveIgual(digitada: string, certa: string): boolean {
  const a = normalizarChaveDeAcesso(digitada)
  const b = normalizarChaveDeAcesso(certa)
  let dif = a.length ^ b.length
  for (let i = 0; i < Math.max(a.length, b.length); i++) dif |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0)
  return dif === 0 && b.length > 0
}

const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

function lerJson(corpo: string): unknown {
  try {
    return JSON.parse(corpo)
  } catch {
    return undefined
  }
}

export async function responderApi(p: PedidoApi, a: AmbienteApi): Promise<RespostaApi> {
  const rotas = [ROTA_ACESSO, ROTA_ESTADO_IA, ROTA_IA, ROTA_MATERIAL_IA, ROTA_CARTOES_IA]
  if (!rotas.includes(p.caminho)) return { status: 404, corpo: { erro: 'pedido-invalido' } }
  if (!a.chaveAcesso) return { status: 503, corpo: { erro: 'sem-acesso' } }

  const opcoesGroq = { chave: a.chaveGroq, modelo: a.modelo, buscar: a.buscar }

  // O estado é o único GET; o resto é POST com JSON, do próprio site.
  if (p.caminho === ROTA_ESTADO_IA) {
    if (p.metodo !== 'GET') return { status: 405, corpo: { erro: 'pedido-invalido' } }
    if (!chaveIgual(um(p.cabecalhos[CABECALHO_CHAVE]) ?? '', a.chaveAcesso)) return { status: 401, corpo: { erro: 'sem-acesso' } }
    return {
      status: 200,
      corpo: a.chaveGroq ? { ativa: true, modelo: a.modelo } : { ativa: false },
    }
  }
  if (p.metodo !== 'POST') return { status: 405, corpo: { erro: 'pedido-invalido' } }
  const recusa = recusaDoPedido(p.cabecalhos)
  if (recusa) return { status: recusa, corpo: { erro: 'pedido-invalido' } }
  if (!a.podeSeguir()) return { status: 429, corpo: { erro: 'limite' } }

  if (p.caminho === ROTA_ACESSO) {
    const c = lerJson(p.corpo) as { chave?: unknown } | undefined
    const chave = typeof c?.chave === 'string' ? c.chave.slice(0, 80) : ''
    return chaveIgual(chave, a.chaveAcesso) ? { status: 200, corpo: { ok: true } } : { status: 401, corpo: { ok: false } }
  }

  if (!chaveIgual(um(p.cabecalhos[CABECALHO_CHAVE]) ?? '', a.chaveAcesso)) return { status: 401, corpo: { erro: 'sem-acesso' } }
  const json = lerJson(p.corpo)

  if (p.caminho === ROTA_MATERIAL_IA) {
    const pedido = lerPedidoMaterial(json)
    if (!pedido) return { status: 400, corpo: { erro: 'pedido-invalido' } }
    const r = await sugerirMaterialComGroq(pedido, opcoesGroq)
    return r.ok ? { status: 200, corpo: r.resposta } : { status: r.status, corpo: { erro: r.erro } }
  }
  if (p.caminho === ROTA_CARTOES_IA) {
    const pedido = lerPedidoCartoes(json)
    if (!pedido) return { status: 400, corpo: { erro: 'pedido-invalido' } }
    const r = await cartoesDoMaterialComGroq(pedido, opcoesGroq)
    return r.ok ? { status: 200, corpo: { cartoes: r.cartoes } } : { status: r.status, corpo: { erro: r.erro } }
  }
  const pedido = lerPedidoIa(json)
  if (!pedido) return { status: 400, corpo: { erro: 'pedido-invalido' } }
  const r = await responderComGroq(pedido, opcoesGroq)
  return r.ok ? { status: 200, corpo: r.resposta } : { status: r.status, corpo: { erro: r.erro } }
}
