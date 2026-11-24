import { describe, expect, it } from 'vitest'
import { instante } from '../../dados/formato'
import { estadoInicial, reduzir, type Estado } from '../../dados/loja'
import { frasePlanejado, planoDoDia } from '../tempo'
import type { Tarefa } from '../../dados/tarefas'
import { contextoParaIa, diaDito, traduzirResposta } from './cliente'
import type { RespostaIa } from './protocolo'

/** Terça, 17/11, 14:32 (o exemplo). A próxima segunda é 23/11. */
const AGORA = new Date(instante('2026-11-17', '14:32'))
const mover = (args: Record<string, unknown>): RespostaIa => ({ tipo: 'ferramenta', nome: 'mover_tarefa', argumentos: args })
const atualizacao = (r: ReturnType<typeof traduzirResposta>, id: string) =>
  r.proposta!.alteracoes.find((a) => a.alvo.id === id)?.acao as { patch: Partial<Tarefa> } | undefined
const comFala = (e: Estado, ...falas: string[]): Estado => ({
  ...e,
  assistente: { ...e.assistente, conversa: falas.map((texto, i) => ({ id: `f${i}`, autor: 'voce' as const, tipo: 'texto' as const, texto, em: AGORA.toISOString() })) },
})

describe('mover tarefa: o dia dito vale, não o palpite da IA', () => {
  it('"segunda às 20" vai para a segunda, mesmo que a IA mande sexta', () => {
    const e = estadoInicial('cheio')
    const r = traduzirResposta(mover({ tarefa: 'Wireframe da página inicial', dia: '2026-11-20', hora: '20:00' }), e, 'mude o Wireframe da página inicial para segunda as 20', AGORA, 'c1')
    const id = e.tarefas.itens.find((t) => t.titulo === 'Wireframe da página inicial')!.id
    expect(atualizacao(r, id)!.patch).toMatchObject({ prazo: '2026-11-23', hora: '20:00' })
  })

  it('sem dia na frase ("na parte da noite"), vale o dia da fala anterior ("deixe na segunda")', () => {
    const e = comFala(estadoInicial('cheio'), 'reagende a tarefa de comprar ingredientes', 'deixe na segunda', 'na parte da noite')
    expect(diaDito('na parte da noite', e, '2026-11-17')).toBe('2026-11-23')
    // Sem dia em nenhuma fala, fica o da IA.
    expect(diaDito('vc decide', comFala(estadoInicial('cheio'), 'vc decide'), '2026-11-17')).toBeUndefined()
  })

  it('na própria segunda, "segunda" é hoje; "segunda que vem" é a próxima', () => {
    const e = estadoInicial('cheio')
    expect(diaDito('deixe na segunda', e, '2026-11-23')).toBe('2026-11-23')
    expect(diaDito('deixe na segunda que vem', e, '2026-11-23')).toBe('2026-11-30')
  })

  it('"4 de janeiro" é janeiro (do ano que vem, se já passou)', () => {
    expect(diaDito('passa pro dia 4 de janeiro', estadoInicial('cheio'), '2026-11-17')).toBe('2027-01-04')
  })

  it('o contexto da IA leva o calendário com o dia da semana de cada data', () => {
    const c = contextoParaIa(estadoInicial('cheio'), AGORA)
    expect(c).toContain('hoje: terça 2026-11-17')
    expect(c).toContain('segunda 2026-11-23')
  })
})

describe('mover tarefa: só os conflitos que a mudança cria', () => {
  it('não traz choques antigos de outros dias; a proposta fala do dia para onde a tarefa vai', () => {
    const e = estadoInicial('cheio')
    const r = traduzirResposta(mover({ tarefa: 'Wireframe da página inicial', dia: '2026-11-23', hora: '20:00' }), e, 'mude o Wireframe para segunda as 20', AGORA, 'c2')
    const p = r.proposta!
    expect(p.alteracoes.map((a) => a.rotulo)).toEqual(['Wireframe da página inicial'])
    expect(p.decisoes).toEqual([])
    expect(p.dia).toBe('2026-11-23')
    // A frase do "Pronto" fala da segunda; sem duração marcada, diz quantas tarefas são (não "0 min planejadas").
    expect(frasePlanejado(planoDoDia(reduzir(e, p.alteracoes[0].acao), '2026-11-23', '2026-11-17'))).toBe('1 tarefa sem duração marcada')
    // Lê o dia de onde a tarefa sai (quarta) e o de destino (segunda); hoje (terça) não entra.
    expect(r.mensagens[0].texto).toMatch(/^Li sua agenda e as tarefas de quarta e segunda\./)
  })

  it('o choque com a tarefa movida vira decisão, no dia dela', () => {
    const base = estadoInicial('cheio')
    const outra: Tarefa = { ...base.tarefas.itens[0], id: 't-ler', titulo: 'Ler capítulo 5', prazo: '2026-11-23', hora: '19:30', duracaoMin: 45, paraHoje: false, etapa: 'pendente', eventoId: undefined, feitaEm: undefined }
    const e: Estado = { ...base, tarefas: { ...base.tarefas, itens: [...base.tarefas.itens, outra] } }
    const r = traduzirResposta(mover({ tarefa: 'Wireframe da página inicial', dia: '2026-11-23', hora: '20:00' }), e, 'mude o Wireframe para segunda as 20', AGORA, 'c3')
    expect(r.proposta!.decisoes).toHaveLength(1)
    expect(r.proposta!.decisoes[0].pergunta).toContain('Ler capítulo 5')
  })

  it('dois dias com o mesmo nome aparecem com a data', () => {
    const base = estadoInicial('cheio')
    const id = base.tarefas.itens.find((t) => t.titulo === 'Wireframe da página inicial')!.id
    const e: Estado = { ...base, tarefas: { ...base.tarefas, itens: base.tarefas.itens.map((t) => (t.id === id ? { ...t, prazo: '2026-11-23', hora: '08:00' } : t)) } }
    const r = traduzirResposta(mover({ tarefa: 'Wireframe da página inicial', dia: '2026-11-30', hora: '08:00' }), e, 'passa o wireframe pro dia 30/11', AGORA, 'c4')
    const alt = r.proposta!.alteracoes[0]
    expect(alt.antes).toBe('Seg 23/11 08:00')
    expect(alt.depois).toBe('Seg 30/11 08:00')
  })
})
