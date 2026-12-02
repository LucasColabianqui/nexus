import { describe, expect, it } from 'vitest'
import { chaveIgual, responderApi, type AmbienteApi, type PedidoApi } from './api'

const CHAVE = 'ABCD-1234-EFGH'
const JSON_DO_SITE = {
  'content-type': 'application/json',
  'sec-fetch-site': 'same-origin',
}

function groqFalsa(conteudo: string): {
  buscar: typeof fetch
  chamadas: number
} {
  const r = { chamadas: 0, buscar: undefined as unknown as typeof fetch }
  r.buscar = (async () => {
    r.chamadas++
    return new Response(JSON.stringify({ choices: [{ message: { content: conteudo } }] }))
  }) as unknown as typeof fetch
  return r
}

const ambiente = (extra: Partial<AmbienteApi> = {}): AmbienteApi => ({
  chaveGroq: 'gsk-teste',
  modelo: 'm',
  chaveAcesso: CHAVE,
  podeSeguir: () => true,
  ...extra,
})
const post = (caminho: string, corpo: unknown, chave?: string): PedidoApi => ({
  metodo: 'POST',
  caminho,
  cabecalhos: { ...JSON_DO_SITE, ...(chave ? { 'x-nexus-chave': chave } : {}) },
  corpo: JSON.stringify(corpo),
})
const CARTOES = {
  materia: 'Algoritmos',
  nome: 'a.md',
  texto: 'Notação Big O descreve o crescimento do tempo de um algoritmo.',
  existentes: [],
  quantos: 3,
}

describe('API publicada', () => {
  it('compara a chave sem hífens, espaços nem caixa; vazia nunca vale', () => {
    expect(chaveIgual('abcd 1234 efgh', CHAVE)).toBe(true)
    expect(chaveIgual('ABCD-1234-EFGX', CHAVE)).toBe(false)
    expect(chaveIgual('ABCD-1234', CHAVE)).toBe(false)
    expect(chaveIgual('', '')).toBe(false)
  })

  it('sem a chave de acesso configurada no servidor, recusa tudo (falha fechada)', async () => {
    const r = await responderApi(post('/api/acesso', { chave: CHAVE }), ambiente({ chaveAcesso: undefined }))
    expect(r).toEqual({ status: 503, corpo: { erro: 'sem-acesso' } })
  })

  it('/api/acesso confere a chave no servidor', async () => {
    expect(await responderApi(post('/api/acesso', { chave: 'abcd-1234-efgh' }), ambiente())).toEqual({ status: 200, corpo: { ok: true } })
    expect(await responderApi(post('/api/acesso', { chave: 'errada' }), ambiente())).toEqual({ status: 401, corpo: { ok: false } })
  })

  it('a IA pede a chave no cabeçalho: sem ela ou errada, 401 e a Groq nem é chamada', async () => {
    const g = groqFalsa('{"cartoes":[{"frente":"Q","verso":"R"}]}')
    expect((await responderApi(post('/api/assistente/cartoes', CARTOES), ambiente({ buscar: g.buscar }))).status).toBe(401)
    expect((await responderApi(post('/api/assistente/cartoes', CARTOES, 'outra'), ambiente({ buscar: g.buscar }))).status).toBe(401)
    expect(g.chamadas).toBe(0)
    const ok = await responderApi(post('/api/assistente/cartoes', CARTOES, CHAVE), ambiente({ buscar: g.buscar }))
    expect(ok).toEqual({
      status: 200,
      corpo: { cartoes: [{ frente: 'Q', verso: 'R' }] },
    })
    expect(g.chamadas).toBe(1)
  })

  it('o estado da IA também pede a chave; com ela, diz se a Groq está configurada', async () => {
    const get = (chave?: string): PedidoApi => ({
      metodo: 'GET',
      caminho: '/api/assistente/estado',
      cabecalhos: chave ? { 'x-nexus-chave': chave } : {},
      corpo: '',
    })
    expect((await responderApi(get(), ambiente())).status).toBe(401)
    expect(await responderApi(get(CHAVE), ambiente())).toEqual({
      status: 200,
      corpo: { ativa: true, modelo: 'm' },
    })
    expect(await responderApi(get(CHAVE), ambiente({ chaveGroq: undefined }))).toEqual({ status: 200, corpo: { ativa: false } })
  })

  it('pedido de outro site, sem JSON, método errado, rota desconhecida e o limite de pedidos', async () => {
    const deFora = {
      ...post('/api/acesso', { chave: CHAVE }),
      cabecalhos: {
        'content-type': 'application/json',
        'sec-fetch-site': 'cross-site',
      },
    }
    expect((await responderApi(deFora, ambiente())).status).toBe(403)
    const semJson = {
      ...post('/api/acesso', { chave: CHAVE }),
      cabecalhos: {
        'sec-fetch-site': 'same-origin',
        'content-type': 'text/plain',
      },
    }
    expect((await responderApi(semJson, ambiente())).status).toBe(415)
    expect((await responderApi({ ...post('/api/acesso', {}), metodo: 'GET' }, ambiente())).status).toBe(405)
    expect((await responderApi(post('/api/outra', {}), ambiente())).status).toBe(404)
    expect((await responderApi(post('/api/acesso', { chave: CHAVE }), ambiente({ podeSeguir: () => false }))).status).toBe(429)
  })

  it('corpo inválido para a rota: 400, sem chamar a Groq', async () => {
    const g = groqFalsa('{}')
    expect((await responderApi(post('/api/assistente', { qualquer: 1 }, CHAVE), ambiente({ buscar: g.buscar }))).status).toBe(400)
    expect(g.chamadas).toBe(0)
  })
})
