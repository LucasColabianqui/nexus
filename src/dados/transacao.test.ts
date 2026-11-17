import { describe, expect, it } from 'vitest'
import { alterarTarefa, criarTarefa } from './alteracoes'
import type { Proposta } from './assistente'
import { estadoInicial, reduzir, type Estado } from './loja'
import type { Tarefa } from './tarefas'

const EM = '2026-11-17T17:40:00.000Z'
const DEPOIS = (h: number) => new Date(Date.parse(EM) + h * 3_600_000).toISOString()

const tarefa = (e: Estado, id: string) => e.tarefas.itens.find((t) => t.id === id)!

function propostaMonteMeuDia(e: Estado): Proposta {
  const nova: Tarefa = { ...tarefa(e, 't-algo'), id: 't-nova', titulo: 'Revisar notação Big O', versao: 1, paraHoje: true, ordemHoje: 9 }
  return {
    id: 'p1',
    numero: 14,
    pedido: 'Monte meu dia.',
    resumo: '3 mudanças na sua terça',
    estado: 'aberta',
    removidas: [],
    criadaEm: EM,
    alteracoes: [
      alterarTarefa(e, 't-ana', { prazo: '2026-11-18', hora: '10:00', paraHoje: false }, 'movida', { antes: 'Ter 14:30', depois: 'Qua 10:00' }),
      criarTarefa(nova, { detalhe: 'Ter 20:30 · 30 min' }),
      alterarTarefa(e, 't-fisica', { duracaoMin: 30 }, 'alterada', { campo: 'duração', antes: '45 min', depois: '30 min' }),
    ],
    decisoes: [
      {
        id: 'd1',
        pergunta: 'Na quarta, a reunião ocupa o horário do estudo de Algoritmos.',
        opcoes: [
          { id: 'o1', rotulo: 'Mover o estudo para 16:00', alteracoes: [alterarTarefa(e, 't-estudo-qua', { hora: '16:00' }, 'movida', { antes: 'Qua 10:00', depois: 'Qua 16:00' })] },
          { id: 'o2', rotulo: 'Encurtar o estudo para 30 min', alteracoes: [alterarTarefa(e, 't-estudo-qua', { duracaoMin: 30 }, 'alterada')] },
        ],
      },
    ],
  }
}

function comProposta(e = estadoInicial('cheio')) {
  const p = propostaMonteMeuDia(e)
  return { e: reduzir(e, { tipo: 'assistente/responder', mensagens: [], proposta: p }), p }
}

const proposta = (e: Estado) => e.assistente.propostas.find((p) => p.id === 'p1')!

describe('Confirmar: tudo ou nada', () => {
  it('não confirma com decisão aberta', () => {
    const { e } = comProposta()
    const depois = reduzir(e, { tipo: 'assistente/confirmar', propostaId: 'p1', em: EM })
    expect(depois).toBe(e)
  })

  it('aplica todas as alterações e a opção escolhida', () => {
    let { e } = comProposta()
    e = reduzir(e, { tipo: 'assistente/decidir', propostaId: 'p1', decisaoId: 'd1', opcaoId: 'o1' })
    e = reduzir(e, { tipo: 'assistente/confirmar', propostaId: 'p1', em: EM })
    expect(proposta(e).estado).toBe('aplicada')
    expect(tarefa(e, 't-ana')).toMatchObject({ prazo: '2026-11-18', hora: '10:00', paraHoje: false, versao: 2 })
    expect(tarefa(e, 't-nova')).toBeDefined()
    expect(tarefa(e, 't-fisica').duracaoMin).toBe(30)
    expect(tarefa(e, 't-estudo-qua').hora).toBe('16:00')
    expect(tarefa(e, 't-estudo-qua').duracaoMin).toBe(60)
  })

  it('se um item mudou enquanto a pessoa revisava, nada é aplicado', () => {
    let { e } = comProposta()
    e = reduzir(e, { tipo: 'assistente/decidir', propostaId: 'p1', decisaoId: 'd1', opcaoId: 'o2' })
    e = reduzir(e, { tipo: 'tarefas/atualizar', id: 't-fisica', patch: { titulo: 'Entregar resumo de Física II (v2)' } })
    const antes = e.tarefas
    e = reduzir(e, { tipo: 'assistente/confirmar', propostaId: 'p1', em: EM })
    expect(proposta(e).estado).toBe('erro')
    expect(proposta(e).erro).toMatch(/mudou enquanto você revisava/)
    expect(e.tarefas).toBe(antes)
  })

  it('se um item foi apagado, nada é aplicado', () => {
    let { e } = comProposta()
    e = reduzir(e, { tipo: 'assistente/decidir', propostaId: 'p1', decisaoId: 'd1', opcaoId: 'o1' })
    e = reduzir(e, { tipo: 'tarefas/remover', id: 't-ana', em: EM })
    e = reduzir(e, { tipo: 'assistente/confirmar', propostaId: 'p1', em: EM })
    expect(proposta(e).estado).toBe('erro')
    expect(tarefa(e, 't-fisica').duracaoMin).toBe(45)
  })

  it('alteração removida pela pessoa (Editar) não é aplicada', () => {
    let { e, p } = comProposta()
    e = reduzir(e, { tipo: 'assistente/decidir', propostaId: 'p1', decisaoId: 'd1', opcaoId: 'o1' })
    e = reduzir(e, { tipo: 'assistente/removerAlteracao', propostaId: 'p1', alteracaoId: p.alteracoes[2].id })
    e = reduzir(e, { tipo: 'assistente/confirmar', propostaId: 'p1', em: EM })
    expect(proposta(e).estado).toBe('aplicada')
    expect(tarefa(e, 't-fisica').duracaoMin).toBe(45)
  })

  it('cancelar não muda nada e impede confirmar depois', () => {
    let { e } = comProposta()
    const tarefas = e.tarefas
    e = reduzir(e, { tipo: 'assistente/cancelar', propostaId: 'p1', em: EM })
    e = reduzir(e, { tipo: 'assistente/decidir', propostaId: 'p1', decisaoId: 'd1', opcaoId: 'o1' })
    e = reduzir(e, { tipo: 'assistente/confirmar', propostaId: 'p1', em: EM })
    expect(proposta(e).estado).toBe('cancelada')
    expect(e.tarefas).toBe(tarefas)
  })
})

describe('Desfazer: 24 h e só se nada mudou depois', () => {
  function aplicada() {
    let { e, p } = comProposta()
    e = reduzir(e, { tipo: 'assistente/decidir', propostaId: 'p1', decisaoId: 'd1', opcaoId: 'o1' })
    e = reduzir(e, { tipo: 'assistente/confirmar', propostaId: 'p1', em: EM })
    return { e, p }
  }

  it('desfaz uma alteração', () => {
    let { e, p } = aplicada()
    e = reduzir(e, { tipo: 'assistente/desfazer', propostaId: 'p1', alteracaoId: p.alteracoes[0].id, em: DEPOIS(1) })
    expect(tarefa(e, 't-ana')).toMatchObject({ prazo: '2026-11-17', hora: '14:30', paraHoje: true })
    expect(tarefa(e, 't-nova')).toBeDefined()
    expect(proposta(e).estado).toBe('aplicada')
    expect(proposta(e).alteracoes[0].desfeita).toBe(true)
  })

  it('desfaz tudo, inclusive a opção da decisão e a criação', () => {
    let { e } = aplicada()
    e = reduzir(e, { tipo: 'assistente/desfazer', propostaId: 'p1', em: DEPOIS(2) })
    expect(proposta(e).estado).toBe('desfeita')
    expect(e.tarefas.itens.find((t) => t.id === 't-nova')).toBeUndefined()
    expect(tarefa(e, 't-estudo-qua').hora).toBe('10:00')
    expect(tarefa(e, 't-fisica').duracaoMin).toBe(45)
  })

  it('depois de 24 h não desfaz e avisa', () => {
    let { e } = aplicada()
    const tarefas = e.tarefas
    e = reduzir(e, { tipo: 'assistente/desfazer', propostaId: 'p1', em: DEPOIS(25) })
    expect(e.tarefas).toBe(tarefas)
    expect(e.ui.toasts.at(-1)?.mensagem).toMatch(/24 horas/)
  })

  it('não desfaz um item que mudou depois de aplicado (e não desfaz nada do lote)', () => {
    let { e } = aplicada()
    e = reduzir(e, { tipo: 'tarefas/atualizar', id: 't-fisica', patch: { motivo: 'professor pediu hoje' } })
    const tarefas = e.tarefas
    e = reduzir(e, { tipo: 'assistente/desfazer', propostaId: 'p1', em: DEPOIS(1) })
    expect(e.tarefas).toBe(tarefas)
    expect(e.ui.toasts.at(-1)?.mensagem).toMatch(/mudou depois de aplicado/)
  })
})
