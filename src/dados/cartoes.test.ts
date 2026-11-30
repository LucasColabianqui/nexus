import { describe, expect, it } from 'vitest'
import { cartoesParaHoje, depoisDaResposta, notaDoSimulado, type Cartao } from './cartoes'
import { eventosDeXp } from './jogador'
import { estadoInicial, reduzir, type Estado } from './loja'

const HOJE = '2026-11-17'
const EM = '2026-11-17T17:32:00.000Z'
const cartao = (id: string, caixa: Cartao['caixa'], proxima: string, materiaId = 'm-calculo'): Cartao => ({ id, materiaId, frente: `P ${id}`, verso: `R ${id}`, caixa, proxima, criadoEm: '2026-11-10T12:00:00.000Z' })
const com = (cartoes: Cartao[]): Estado => {
  const e = estadoInicial('cheio')
  return { ...e, estudos: { ...e.estudos, cartoes } }
}

describe('flashcards: as caixas', () => {
  it('acertar sobe uma caixa e o cartão volta mais tarde; errar volta para a 1 e ele vem amanhã', () => {
    expect(depoisDaResposta(cartao('a', 1, HOJE), true, HOJE)).toEqual({ caixa: 2, proxima: '2026-11-20' })
    expect(depoisDaResposta(cartao('a', 4, HOJE), true, HOJE)).toEqual({ caixa: 5, proxima: '2026-12-17' })
    expect(depoisDaResposta(cartao('a', 5, HOJE), true, HOJE)).toEqual({ caixa: 5, proxima: '2026-12-17' })
    expect(depoisDaResposta(cartao('a', 4, HOJE), false, HOJE)).toEqual({ caixa: 1, proxima: '2026-11-18' })
  })

  it('para hoje: os de hoje e os vencidos, a caixa mais baixa primeiro; os de amanhã ficam de fora', () => {
    const e = com([cartao('c3', 3, HOJE), cartao('c1', 1, '2026-11-15'), cartao('amanha', 1, '2026-11-18'), cartao('f', 2, HOJE, 'm-fisica')])
    expect(cartoesParaHoje(e.estudos, HOJE).map((c) => c.id)).toEqual(['c1', 'f', 'c3'])
    expect(cartoesParaHoje(e.estudos, HOJE, 'm-fisica').map((c) => c.id)).toEqual(['f'])
  })

  it('responder guarda a resposta e muda a caixa; criar, editar, excluir e restaurar no mesmo lugar', () => {
    let e = com([cartao('a', 1, HOJE), cartao('b', 2, HOJE)])
    e = reduzir(e, { tipo: 'estudos/responderCartao', id: 'a', acertou: true, em: EM, hoje: HOJE })
    expect(e.estudos.cartoes![0]).toMatchObject({ caixa: 2, proxima: '2026-11-20', respostas: [{ em: EM, acertou: true }] })
    e = reduzir(e, { tipo: 'estudos/editarCartao', id: 'b', patch: { frente: 'Nova pergunta' } })
    expect(e.estudos.cartoes![1].frente).toBe('Nova pergunta')
    const a = e.estudos.cartoes![0]
    e = reduzir(e, { tipo: 'estudos/excluirCartao', id: 'a' })
    expect(e.estudos.cartoes!.map((c) => c.id)).toEqual(['b'])
    e = reduzir(e, { tipo: 'estudos/restaurarCartao', cartao: a, posicao: 0 })
    expect(e.estudos.cartoes!.map((c) => c.id)).toEqual(['a', 'b'])
  })
})

describe('flashcards e simulado no Jogador', () => {
  it('+1 XP por cartão respondido, até 15 por dia; +10 por simulado', () => {
    let e = com(Array.from({ length: 20 }, (_, i) => cartao(`c${i}`, 1, HOJE)))
    for (let i = 0; i < 20; i++) e = reduzir(e, { tipo: 'estudos/responderCartao', id: `c${i}`, acertou: i % 2 === 0, em: new Date(Date.parse(EM) + i * 1000).toISOString(), hoje: HOJE })
    const agora = new Date(Date.parse(EM) + 60_000)
    expect(eventosDeXp(e, agora).filter((x) => x.fonte === 'cartao').reduce((s, x) => s + x.xp, 0)).toBe(15)
    e = reduzir(e, {
      tipo: 'estudos/registrarSimulado',
      simulado: { id: 'sim1', materiaId: 'm-calculo', feitoEm: EM, total: 10, acertos: 7, duracaoSeg: 400, tempoSeg: 600 },
      errados: [],
      hoje: HOJE,
    })
    expect(eventosDeXp(e, agora).filter((x) => x.fonte === 'simulado').map((x) => x.xp)).toEqual([10])
  })
})

describe('simulado', () => {
  it('a nota de 0 a 10 vira o último simulado da matéria; os errados voltam para a caixa 1; Desfazer volta tudo', () => {
    const antes = com([cartao('a', 3, '2026-11-24'), cartao('b', 4, '2026-11-30'), cartao('c', 2, '2026-11-19')])
    const materiaAntes = antes.estudos.materias.find((m) => m.id === 'm-calculo')!
    let e = reduzir(antes, {
      tipo: 'estudos/registrarSimulado',
      simulado: { id: 'sim1', materiaId: 'm-calculo', feitoEm: EM, total: 3, acertos: 2, duracaoSeg: 100, tempoSeg: 180 },
      errados: ['b'],
      hoje: HOJE,
      observacao: '2 de 3.',
    })
    expect(e.estudos.materias.find((m) => m.id === 'm-calculo')!.ultimoSimulado).toEqual({ nota: 6.7, total: 10, observacao: '2 de 3.' })
    expect(e.estudos.cartoes!.find((c) => c.id === 'b')).toMatchObject({ caixa: 1, proxima: '2026-11-18' })
    expect(e.estudos.cartoes!.find((c) => c.id === 'a')).toMatchObject({ caixa: 3, proxima: '2026-11-24' })
    e = reduzir(e, { tipo: 'estudos/desfazerSimulado', id: 'sim1', materiaAntes, cartoesAntes: antes.estudos.cartoes! })
    expect(e.estudos.simulados).toEqual([])
    expect(e.estudos.materias.find((m) => m.id === 'm-calculo')).toEqual(materiaAntes)
    expect(e.estudos.cartoes).toEqual(antes.estudos.cartoes)
  })

  it('nota com uma casa', () => {
    expect([notaDoSimulado(7, 10), notaDoSimulado(2, 3), notaDoSimulado(0, 0)]).toEqual([7, 6.7, 0])
  })
})
