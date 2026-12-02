/**
 * A função do Vercel (Node): lê o pedido HTTP, chama a API (api.ts) e escreve a resposta. O build do Vercel
 * (scripts/saida-vercel.mjs) empacota este arquivo com tudo o que ele usa num só .mjs, uma cópia por rota.
 * Os segredos vêm das variáveis do projeto no Vercel: GROQ_API_KEY, GROQ_MODELO (opcional) e NEXUS_CHAVE_ACESSO.
 */
import { criarLimitador, MODELO_PADRAO } from '../assistente/ia/servidor'
import { responderApi } from './api'

/** Tamanho máximo do corpo aceito (o texto de um material cabe com folga). */
const CORPO_MAX = 64 * 1024

/** O que a função usa do pedido e da resposta do Node (sem depender dos tipos do Node). */
interface PedidoNode extends AsyncIterable<Uint8Array> {
  url?: string
  method?: string
  headers: Record<string, string | string[] | undefined>
}
interface RespostaNode {
  statusCode: number
  setHeader(nome: string, valor: string): void
  end(texto: string): void
}

const ambiente = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}
const valor = (nome: string) => ambiente[nome]?.trim() || undefined

// Por instância da função: segura um laço que gastaria a cota da Groq (e tentativas de adivinhar a chave).
const podeSeguir = criarLimitador(60, 60_000)

function escrever(res: RespostaNode, status: number, corpo: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(corpo))
}

export default async function nexusApi(req: PedidoNode, res: RespostaNode) {
  const partes: Uint8Array[] = []
  let tamanho = 0
  for await (const p of req) {
    tamanho += p.length
    if (tamanho > CORPO_MAX) return escrever(res, 413, { erro: 'pedido-invalido' })
    partes.push(p)
  }
  const tudo = new Uint8Array(tamanho)
  let i = 0
  for (const p of partes) {
    tudo.set(p, i)
    i += p.length
  }
  const r = await responderApi(
    {
      metodo: req.method ?? 'GET',
      caminho: String(req.url ?? '').split('?')[0],
      cabecalhos: req.headers,
      corpo: new TextDecoder().decode(tudo),
    },
    {
      chaveGroq: valor('GROQ_API_KEY'),
      modelo: valor('GROQ_MODELO') ?? MODELO_PADRAO,
      chaveAcesso: valor('NEXUS_CHAVE_ACESSO'),
      podeSeguir,
    },
  )
  escrever(res, r.status, r.corpo)
}
