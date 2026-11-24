import { describe, expect, it } from 'vitest'
import { instante } from './formato'
import { estadoInicial, reduzir } from './loja'
import { propostaEsperando } from './assistente'
import { responder } from '../assistente/simulador'

const AGORA = new Date(instante('2026-11-17', '14:32'))
const fala = (id: string, texto: string) => ({ tipo: 'assistente/enviar' as const, mensagem: { id, autor: 'voce' as const, tipo: 'texto' as const, texto, em: AGORA.toISOString() } })

/** A conversa com uma proposta aberta de "Monte meu dia" respondida pelo planejador. */
function comProposta() {
  let e = reduzir(estadoInicial('cheio'), fala('f1', 'Monte meu dia.'))
  const r = responder(e, 'Monte meu dia.', AGORA, 'pe')
  e = reduzir(e, { tipo: 'assistente/responder', ...r, respondeA: 'f1' })
  return { e, id: r.proposta!.id }
}

describe('a proposta que está esperando você', () => {
  it('a proposta aberta da última conversa conta', () => {
    const { e, id } = comProposta()
    expect(propostaEsperando(e.assistente)?.id).toBe(id)
  })

  it('depois que você falou outra coisa, a proposta antiga não conta mais', () => {
    const { e } = comProposta()
    const depois = reduzir(e, fala('f2', 'quanto gastei este mês?'))
    expect(propostaEsperando(depois.assistente)).toBeUndefined()
  })

  it('confirmada ou cancelada, não conta', () => {
    const { e, id } = comProposta()
    const cancelada = reduzir(e, { tipo: 'assistente/cancelar', propostaId: id, em: AGORA.toISOString() })
    expect(propostaEsperando(cancelada.assistente)).toBeUndefined()
  })
})
