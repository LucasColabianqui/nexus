import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { lerPedidoIa, ROTA_ESTADO_IA, ROTA_IA } from './src/assistente/ia/protocolo.ts'
import { criarLimitador, MODELO_PADRAO, recusaDoPedido, responderComGroq } from './src/assistente/ia/servidor.ts'

/** Tamanho máximo do corpo aceito na rota da IA. */
const CORPO_MAX = 64 * 1024

/**
 * O servidor local do assistente, dentro do servidor do Vite (npm run dev e npm run preview).
 * A chave da Groq vem do .env (GROQ_API_KEY, sem o prefixo VITE_): fica só aqui e nunca vai para o app.
 */
function apiAssistente(env: Record<string, string>): Plugin {
  const chave = env.GROQ_API_KEY?.trim() || undefined
  const modelo = env.GROQ_MODELO?.trim() || MODELO_PADRAO
  const podeSeguir = criarLimitador()
  // req e res são do Node (http); o projeto não tem @types/node, então ficam soltos aqui.
  const rotas = (req: any, res: any, next: () => void) => {
    const url = String(req.url ?? '').split('?')[0]
    const json = (status: number, corpo: unknown) => {
      res.statusCode = status
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('Cache-Control', 'no-store')
      res.end(JSON.stringify(corpo))
    }
    if (url === ROTA_ESTADO_IA && req.method === 'GET') return json(200, chave ? { ativa: true, modelo } : { ativa: false })
    if (url !== ROTA_IA) return next()
    if (req.method !== 'POST') return json(405, { erro: 'pedido-invalido' })
    // Só o próprio app usa a rota (ela gasta a chave): nada de outro site nem de POST simples sem JSON.
    const recusa = recusaDoPedido(req.headers ?? {})
    if (recusa) return json(recusa, { erro: 'pedido-invalido' })
    if (!podeSeguir()) return json(429, { erro: 'limite' })
    let tamanho = 0
    const partes: Uint8Array[] = []
    let estourou = false
    req.on('data', (p: Uint8Array) => {
      tamanho += p.length
      if (tamanho > CORPO_MAX) estourou = true
      else partes.push(p)
    })
    req.on('end', async () => {
      if (estourou) return json(413, { erro: 'pedido-invalido' })
      let pedido = null
      try {
        pedido = lerPedidoIa(JSON.parse(new TextDecoder().decode(concatenar(partes))))
      } catch {
        pedido = null
      }
      if (!pedido) return json(400, { erro: 'pedido-invalido' })
      const r = await responderComGroq(pedido, { chave, modelo })
      if (r.ok) json(200, r.resposta)
      else json(r.status, { erro: r.erro })
    })
  }
  return {
    name: 'nexus-api-assistente',
    configureServer: (s) => void s.middlewares.use(rotas),
    configurePreviewServer: (s) => void s.middlewares.use(rotas),
  }
}

function concatenar(partes: Uint8Array[]): Uint8Array {
  const tudo = new Uint8Array(partes.reduce((n, p) => n + p.length, 0))
  let i = 0
  for (const p of partes) {
    tudo.set(p, i)
    i += p.length
  }
  return tudo
}

export default defineConfig(({ mode }) => {
  // '' = lê todas as variáveis do .env, não só as VITE_ (estas iriam para o app; a chave não pode ir).
  const env = loadEnv(mode, '.', '')
  return {
    plugins: [react(), apiAssistente(env)],
    server: { port: 5173, strictPort: true },
    test: {
      include: ['src/**/*.test.{ts,tsx}'],
      environment: 'node',
    },
  }
})
