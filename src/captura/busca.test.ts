import { describe, expect, it } from 'vitest'
import { estadoInicial } from '../dados/loja'
import { montarPaleta } from './busca'

const AG = { data: '2026-11-17', hora: '14:32' }

describe('paleta "Buscar ou capturar"', () => {
  it('sem texto: ações rápidas e recentes', () => {
    const p = montarPaleta(estadoInicial('cheio'), '  ', AG)
    expect(p.grupos.map((g) => g.rotulo)).toEqual(['Ações rápidas', 'Recentes'])
    expect(p.grupos[0].itens.map((i) => i.titulo)).toEqual(['Criar tarefa', 'Registrar gasto', 'Criar nota', 'Falar', 'Perguntar ao assistente'])
    expect(p.grupos[1].itens[0]).toMatchObject({ titulo: 'Revisar lista 3 de Cálculo II', contexto: 'Tarefas · vence hoje · 08:00' })
    expect(p.semResultados).toBe(false)
  })

  it('com texto: resultados por módulo com contagem, capturar e, por último, perguntar ao assistente', () => {
    const p = montarPaleta(estadoInicial('cheio'), 'física', AG)
    expect(p.grupos.map((g) => [g.rotulo, g.contagem])).toEqual([
      ['Tarefas', 1],
      ['Agenda', 2],
      ['Ações', undefined],
    ])
    expect(p.grupos[0].itens[0]).toMatchObject({ titulo: 'Entregar resumo de Física II', contexto: 'atrasada há 2 dias', execucao: { k: 'ir', destino: 'hoje' } })
    expect(p.grupos[1].itens.map((i) => i.contexto)).toEqual(['qui 19/11 · 09:00', 'sex 20/11 · 08:00'])
    const acoes = p.grupos[2].itens.map((i) => i.titulo)
    expect(acoes).toEqual(['Capturar “física” como tarefa', 'Perguntar ao assistente sobre “física”'])
    expect(p.itens.at(-1)?.execucao).toEqual({ k: 'perguntar', texto: 'física' })
  })

  it('busca lançamentos pela descrição ou categoria, com o valor', () => {
    const p = montarPaleta(estadoInicial('cheio'), 'uber', AG)
    expect(p.grupos[0]).toMatchObject({ rotulo: 'Finanças', contagem: 1 })
    expect(p.grupos[0].itens[0].contexto).toBe('− R$ 18,90 · 15/11')
  })

  it('sem resultados: oferece criar com o próprio texto, pelo tipo detectado', () => {
    const p = montarPaleta(estadoInicial('cheio'), 'fisica quantica', AG)
    expect(p.semResultados).toBe(true)
    expect(p.itens.map((i) => i.titulo)).toEqual(['Criar tarefa “fisica quantica”', 'Perguntar ao assistente'])
    expect(montarPaleta(estadoInicial('cheio'), 'gastei 45 no mercado', AG).itens[0]).toMatchObject({
      titulo: 'Registrar gasto “gastei 45 no mercado”',
      execucao: { k: 'capturar', texto: 'gastei 45 no mercado', confirmar: true },
    })
  })
})
