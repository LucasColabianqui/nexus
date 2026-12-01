import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { lerPedidoIa, ROTA_ESTADO_IA, ROTA_IA } from './src/assistente/ia/protocolo.ts'
import { cartoesDoMaterialComGroq, criarLimitador, MODELO_PADRAO, recusaDoPedido, responderComGroq, sugerirMaterialComGroq } from './src/assistente/ia/servidor.ts'
import { lerPedidoMaterial, ROTA_MATERIAL_IA } from './src/assistente/ia/materiais.ts'
import { lerPedidoCartoes, ROTA_CARTOES_IA } from './src/assistente/ia/cartoesMaterial.ts'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import {
  credenciaisDoEnv,
  criarLogins,
  desconectar,
  estadoDoGoogle,
  agendasDoPedido,
  lerAgendas,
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
    if (url !== ROTA_ESTADO_IA && url !== ROTA_IA && url !== ROTA_MATERIAL_IA && url !== ROTA_CARTOES_IA) return next()
    if (!daMaquina(req)) return json(403, { erro: 'pedido-invalido' })
    if (url === ROTA_ESTADO_IA && req.method === 'GET') return json(200, chave ? { ativa: true, modelo } : { ativa: false })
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
      if (url === ROTA_MATERIAL_IA) {
        let p = null
        try {
          p = lerPedidoMaterial(JSON.parse(new TextDecoder().decode(concatenar(partes))))
        } catch {
          p = null
        }
        if (!p) return json(400, { erro: 'pedido-invalido' })
        const r = await sugerirMaterialComGroq(p, { chave, modelo })
        return r.ok ? json(200, r.resposta) : json(r.status, { erro: r.erro })
      }
      if (url === ROTA_CARTOES_IA) {
        let p = null
        try {
          p = lerPedidoCartoes(JSON.parse(new TextDecoder().decode(concatenar(partes))))
        } catch {
          p = null
        }
        if (!p) return json(400, { erro: 'pedido-invalido' })
        const r = await cartoesDoMaterialComGroq(p, { chave, modelo })
        return r.ok ? json(200, { cartoes: r.cartoes }) : json(r.status, { erro: r.erro })
      }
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

/**
 * O token do Google mora FORA do projeto (~/.nexus/google.json): o servidor do Vite entrega como arquivo estático o que
 * está na raiz do projeto, então um token ali poderia ser lido por qualquer página em localhost. Só o servidor lê.
 */
const ARQUIVO_TOKEN = join(homedir(), '.nexus', 'google.json')
/** Onde o token ficava antes (na raiz do projeto): é movido para o lugar novo na primeira leitura. */
const ARQUIVO_TOKEN_ANTIGO = '.nexus-google.json'

const cofreEmArquivo: Cofre = {
  async ler() {
    try {
      await mkdir(dirname(ARQUIVO_TOKEN), { recursive: true })
      await rename(ARQUIVO_TOKEN_ANTIGO, ARQUIVO_TOKEN)
    } catch {
      // Não havia token no lugar antigo (o normal).
    }
    try {
      const t = JSON.parse(await readFile(ARQUIVO_TOKEN, 'utf-8')) as TokenGuardado
      return typeof t?.accessToken === 'string' && typeof t.refreshToken === 'string' ? t : null
    } catch {
      return null
    }
  },
  async gravar(t) {
    await mkdir(dirname(ARQUIVO_TOKEN), { recursive: true })
    await writeFile(ARQUIVO_TOKEN, JSON.stringify(t), { encoding: 'utf-8', mode: 0o600 })
  },
  async apagar() {
    await rm(ARQUIVO_TOKEN, { force: true })
  },
}

/** O pedido veio desta máquina? Com `vite --host`, outra máquina da rede não usa as chaves nem lê a agenda. */
function daMaquina(req: any): boolean {
  const remoto = String(req.socket?.remoteAddress ?? '')
  return remoto === '127.0.0.1' || remoto === '::1' || remoto === '::ffff:127.0.0.1'
}

/** O valor de um cookie do pedido. */
function cookie(req: any, nome: string): string | undefined {
  const bruto = String(req.headers?.cookie ?? '')
  for (const parte of bruto.split(';')) {
    const [k, ...v] = parte.trim().split('=')
    if (k === nome) return decodeURIComponent(v.join('='))
  }
  return undefined
}
const COOKIE_STATE = 'nexus_google_state'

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
 * - GET  /api/google/agendas     → as agendas da conta que dá para ler
 * - GET  /api/google/eventos     → ?de=AAAA-MM-DD&ate=AAAA-MM-DD&agendas=id1,id2, os eventos já no formato do Nexus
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
    // Só desta máquina; o retorno vem do Google (outro site, protegido pelo state e pelo cookie); o resto, só do app.
    if (!daMaquina(req)) return json(403, { erro: 'pedido-invalido' })
    if (rota !== 'retorno' && deOutroSite(req.headers ?? {})) return json(403, { erro: 'pedido-invalido' })
    try {
      if (rota === 'estado' && req.method === 'GET') return json(200, await estadoDoGoogle(ambiente))
      if (rota === 'conectar' && req.method === 'GET') {
        if (!ambiente.credenciais) return irPara(`/?google=sem-credenciais${voltaSegura(q.get('volta'))}`)
        const state = logins.abrir(voltaSegura(q.get('volta')))
        // O state também fica num cookie deste navegador: um retorno com o state de outro navegador não vale.
        res.setHeader('Set-Cookie', `${COOKIE_STATE}=${encodeURIComponent(state)}; HttpOnly; SameSite=Lax; Path=/api/google; Max-Age=600`)
        return irPara(urlDeAutorizacao(ambiente.credenciais, state))
      }
      if (rota === 'retorno' && req.method === 'GET') {
        const state = q.get('state')
        const doNavegador = cookie(req, COOKIE_STATE)
        res.setHeader('Set-Cookie', `${COOKIE_STATE}=; HttpOnly; SameSite=Lax; Path=/api/google; Max-Age=0`)
        const volta = state && doNavegador === state ? logins.fechar(state) : null
        if (!volta) return irPara('/?google=erro#/agenda')
        if (q.get('error')) return irPara(`/?google=negado${volta}`)
        const code = q.get('code')
        if (!code) return irPara(`/?google=erro${volta}`)
        const r = await trocarCodigo(code, ambiente)
        if (r.ok) return irPara(`/?google=conectado${volta}`)
        return irPara(`/?google=${r.erro === 'pedido-invalido' ? 'sem-agenda' : 'erro'}${volta}`)
      }
      if (rota === 'eventos' && req.method === 'GET') {
        const r = await lerEventos(q.get('de') ?? '', q.get('ate') ?? '', ambiente, agendasDoPedido(q.get('agendas')))
        return r.ok ? json(200, { eventos: r.valor }) : json(r.status, { erro: r.erro })
      }
      if (rota === 'agendas' && req.method === 'GET') {
        const r = await lerAgendas(ambiente)
        return r.ok ? json(200, { agendas: r.valor }) : json(r.status, { erro: r.erro })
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

/**
 * O app instalável abre sem internet: o build escreve casco.json com todos os arquivos de /assets/ (inclusive os que
 * carregam depois, como o 3D do Jogador e o leitor de PDF), e o service worker (public/sw.js) guarda todos.
 */
function listaDoCasco(): Plugin {
  return {
    name: 'nexus-lista-do-casco',
    apply: 'build',
    generateBundle(_opcoes, pacote) {
      const arquivos = Object.keys(pacote)
        .filter((f) => f.startsWith('assets/'))
        .map((f) => `/${f}`)
        .sort()
      this.emitFile({ type: 'asset', fileName: 'casco.json', source: JSON.stringify(arquivos) })
    },
  }
}

export default defineConfig(({ mode }) => {
  // '' = lê todas as variáveis do .env, não só as VITE_ (estas iriam para o app; a chave não pode ir).
  const env = loadEnv(mode, '.', '')
  return {
    plugins: [react(), apiAssistente(env), apiGoogle(env), listaDoCasco()],
    server: {
      port: 5173,
      strictPort: true,
      // A lista padrão do Vite (repetida aqui, porque esta opção a substitui) mais o token antigo do Google.
      fs: { deny: ['.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**', '.nexus-google.json'] },
    },
    // O login do Google volta para localhost:5173: o preview usa a mesma porta.
    preview: { port: 5173, strictPort: true },
    test: {
      include: ['src/**/*.test.{ts,tsx}'],
      environment: 'node',
    },
  }
})
