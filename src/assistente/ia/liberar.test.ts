import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { definirRelogio, instante } from '../../dados/formato'
import { estadoInicial, reduzir, type Estado } from '../../dados/loja'
import { responderLiberacao } from '../usarAssistente'
import { esquecerEstadoIa, traduzirResposta } from './cliente'
import { ROTA_ESTADO_IA, ROTA_IA, type PedidoIa } from './protocolo'

const AGORA = new Date(instante('2026-11-17', '14:32'))
const LIBERAR = 'Pode ver os valores só nesta conversa.'

/** Um servidor local falso: a IA chama consultar_financas com os argumentos dados. */
function servidorFalso(argumentos: Record<string, unknown>) {
  const pedidos: PedidoIa[] = []
  const buscar = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === ROTA_ESTADO_IA) return new Response(JSON.stringify({ ativa: true, modelo: 'teste' }))
    if (url === ROTA_IA) {
      pedidos.push(JSON.parse(String(init!.body)))
      return new Response(JSON.stringify({ tipo: 'ferramenta', nome: 'consultar_financas', argumentos }))
    }
    return new Response('{}', { status: 404 })
  })
  vi.stubGlobal('fetch', buscar)
  return pedidos
}

/** A conversa até o pedido de permissão: a pergunta em palavras livres, a IA, a permissão, e o Liberar. */
function ateLiberar(e: Estado, perguntas: string[]): Estado {
  perguntas.forEach((texto, i) => {
    const id = `q${i}`
    e = reduzir(e, { tipo: 'assistente/enviar', mensagem: { id, autor: 'voce', tipo: 'texto', texto, em: AGORA.toISOString() } })
    const r = traduzirResposta({ tipo: 'ferramenta', nome: 'consultar_financas', argumentos: { tipo: 'gasto', periodo: 'mes' } }, e, texto, AGORA, `r${i}`)
    e = reduzir(e, { tipo: 'assistente/responder', ...r, respondeA: id })
  })
  e = reduzir(e, { tipo: 'assistente/liberarValores', valor: true })
  return reduzir(e, { tipo: 'assistente/enviar', mensagem: { id: 'lib', autor: 'voce', tipo: 'texto', texto: LIBERAR, em: AGORA.toISOString() } })
}

beforeEach(() => {
  definirRelogio(AGORA.getTime())
  esquecerEstadoIa()
})
afterEach(() => {
  vi.unstubAllGlobals()
  esquecerEstadoIa()
})

describe('Liberar só nesta conversa, com a IA ligada', () => {
  it('a IA responde a pergunta que pediu a permissão, em palavras livres', async () => {
    const pedidos = servidorFalso({ tipo: 'gasto', periodo: 'mes', categoria: 'ifood' })
    const e = ateLiberar(estadoInicial('cheio'), ['e o ifood, quanto saiu esse mês?'])
    const r = await responderLiberacao(() => e, LIBERAR)
    expect(pedidos).toHaveLength(1)
    expect(pedidos[0].pedido).toBe('e o ifood, quanto saiu esse mês?')
    expect(pedidos[0].contexto).toMatch(/Finanças do mês: saldo R\$/)
    expect(r.mensagens[0].texto).toMatch(/^Em novembro, você gastou R\$ .* em iFood/)
  })

  it('com uma pergunta antiga sobre outra coisa, responde a nova', async () => {
    const pedidos = servidorFalso({ tipo: 'gasto', periodo: 'mes', categoria: 'ifood' })
    const e = ateLiberar(estadoInicial('cheio'), ['quanto gastei no mercado?', 'e de ifood, quanto saiu?'])
    const r = await responderLiberacao(() => e, LIBERAR)
    expect(pedidos[0].pedido).toBe('e de ifood, quanto saiu?')
    expect(r.mensagens[0].texto).not.toMatch(/Mercado/)
  })

  it('IA desligada no servidor: o planejador responde como antes', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ ativa: false }))))
    const e = ateLiberar(estadoInicial('cheio'), ['quanto gastei no mercado?'])
    const r = await responderLiberacao(() => e, LIBERAR)
    expect(r.mensagens[0].texto).toMatch(/^Em novembro, você gastou R\$ .* em Mercado/)
  })
})
