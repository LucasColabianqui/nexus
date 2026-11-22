import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { lerPedidoIa, ROTA_ESTADO_IA, ROTA_IA } from './src/assistente/ia/protocolo.ts'
import { criarLimitador, MODELO_PADRAO, recusaDoPedido, responderComGroq } from './src/assistente/ia/servidor.ts'
import { readFile, rm, writeFile } from 'node:fs/promises'
import {
  credenciaisDoEnv,
  criarLogins,
  desconectar,
  estadoDoGoogle,
  lerEventos,
  trocarCodigo,
  urlDeAutorizacao,
  voltaSegura,
  type Ambiente,
  type Cofre,
  type TokenGuardado,
} from './src/google/servidor.ts'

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
  // req e res são do Node (http), soltos aqui como no resto dos middlewares do Vite.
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

/** O token do Google mora aqui, na raiz do projeto, fora do git (.gitignore). Só o servidor lê. */
const ARQUIVO_TOKEN = '.nexus-google.json'

const cofreEmArquivo: Cofre = {
  async ler() {
    try {
      const t = JSON.parse(await readFile(ARQUIVO_TOKEN, 'utf-8')) as TokenGuardado
      return typeof t?.accessToken === 'string' && typeof t.refreshToken === 'string' ? t : null
    } catch {
      return null
    }
  },
  async gravar(t) {
    await writeFile(ARQUIVO_TOKEN, JSON.stringify(t), { encoding: 'utf-8', mode: 0o600 })
  },
  async apagar() {
    await rm(ARQUIVO_TOKEN, { force: true })
  },
}

/** Pedido de outro site (Sec-Fetch-Site cross-site/same-site, ou Origin de outro host)? */
function deOutroSite(h: Record<string, string | string[] | undefined>): boolean {
  const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim()
  const site = um(h['sec-fetch-site'])
  if (site && site !== 'same-origin' && site !== 'none') return true
  const origem = um(h.origin)
  const host = um(h.host)
  return !!origem && origem !== `http://${host}` && origem !== `https://${host}`
}

/**
 * Google Calendar (só leitura) no servidor local. Rotas:
 * - GET  /api/google/estado      → { configurado, conectado, email? }
 * - GET  /api/google/conectar    → leva ao login do Google (?volta=#/agenda diz para onde voltar)
 * - GET  /api/google/retorno     → o Google volta aqui; guarda o token e devolve a pessoa ao app
 * - GET  /api/google/eventos     → ?de=AAAA-MM-DD&ate=AAAA-MM-DD, os eventos já no formato do Nexus
 * - POST /api/google/desconectar → apaga o token local e revoga no Google
 */
function apiGoogle(env: Record<string, string>): Plugin {
  const ambiente: Ambiente = { credenciais: credenciaisDoEnv(env), cofre: cofreEmArquivo }
  const logins = criarLogins()
  const rotas = async (req: any, res: any, next: () => void) => {
    const [caminho, busca = ''] = String(req.url ?? '').split('?')
    if (!caminho.startsWith('/api/google/')) return next()
    const q = new URLSearchParams(busca)
    const json = (status: number, corpo: unknown) => {
      res.statusCode = status
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('Cache-Control', 'no-store')
      res.end(JSON.stringify(corpo))
    }
    const irPara = (url: string) => {
      res.statusCode = 302
      res.setHeader('Location', url)
      res.setHeader('Cache-Control', 'no-store')
      res.end()
    }
    const rota = caminho.slice('/api/google/'.length)
    // O retorno vem do Google (outro site, protegido pelo state); o resto só do próprio app.
    if (rota !== 'retorno' && deOutroSite(req.headers ?? {})) return json(403, { erro: 'pedido-invalido' })
    try {
      if (rota === 'estado' && req.method === 'GET') return json(200, await estadoDoGoogle(ambiente))
      if (rota === 'conectar' && req.method === 'GET') {
        if (!ambiente.credenciais) return irPara(`/?google=sem-credenciais${voltaSegura(q.get('volta'))}`)
        return irPara(urlDeAutorizacao(ambiente.credenciais, logins.abrir(voltaSegura(q.get('volta')))))
      }
      if (rota === 'retorno' && req.method === 'GET') {
        const volta = logins.fechar(q.get('state'))
        if (!volta) return irPara('/?google=erro#/agenda')
        if (q.get('error')) return irPara(`/?google=negado${volta}`)
        const code = q.get('code')
        if (!code) return irPara(`/?google=erro${volta}`)
        const r = await trocarCodigo(code, ambiente)
        if (r.ok) return irPara(`/?google=conectado${volta}`)
        return irPara(`/?google=${r.erro === 'pedido-invalido' ? 'sem-agenda' : 'erro'}${volta}`)
      }
      if (rota === 'eventos' && req.method === 'GET') {
        const r = await lerEventos(q.get('de') ?? '', q.get('ate') ?? '', ambiente)
        return r.ok ? json(200, { eventos: r.valor }) : json(r.status, { erro: r.erro })
      }
      if (rota === 'desconectar' && req.method === 'POST') {
        if (recusaDoPedido(req.headers ?? {})) return json(403, { erro: 'pedido-invalido' })
        await desconectar(ambiente)
        return json(200, { ok: true })
      }
      return json(404, { erro: 'pedido-invalido' })
    } catch {
      return json(500, { erro: 'falha' })
    }
  }
  return {
    name: 'nexus-api-google',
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
    plugins: [react(), apiAssistente(env), apiGoogle(env)],
    server: { port: 5173, strictPort: true },
    test: {
      include: ['src/**/*.test.{ts,tsx}'],
      environment: 'node',
    },
  }
})
