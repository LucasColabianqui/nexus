import { describe, expect, it } from 'vitest'
import { semMarcacao } from './ia/cliente'
import { instante } from '../dados/formato'
import { estadoInicial, type Estado } from '../dados/loja'
import { lerHoje } from '../telas/hojeDados'
import { responder } from './simulador'
import { frasePlanejado, planejado, planoDoDia, textoDoPlano } from './tempo'

const HOJE = '2026-11-17'
const AGORA = new Date(instante(HOJE, '14:32'))

/** O exemplo com uma tarefa do Hoje já feita (como na conversa do dono: 3 de 7 feitas). */
function comUmaFeita(): Estado {
  const e = estadoInicial('cheio')
  const alvo = e.tarefas.itens.find((t) => t.paraHoje && t.etapa === 'pendente' && t.duracaoMin)!
  return { ...e, tarefas: { itens: e.tarefas.itens.map((t) => (t.id === alvo.id ? { ...t, etapa: 'concluida' as const, feitaEm: AGORA.toISOString() } : t)) } }
}

describe('plano do dia (a conta única da tela e do assistente)', () => {
  it('o planejado soma as tarefas do dia; o que falta tira as feitas; bate com o Hoje', () => {
    const e = comUmaFeita()
    const p = planoDoDia(e, HOJE, HOJE)
    const h = lerHoje(e, AGORA)
    expect(p.tarefasMin).toBe(planejado(e, HOJE, HOJE))
    expect(p.tarefasMin).toBe(h.planejadoMin)
    expect(p.feitasMin).toBeGreaterThan(0)
    expect(p.faltaMin).toBe(h.faltaMin)
    expect(p.faltaMin).toBe(p.tarefasMin - p.feitasMin)
    // O que falta é a soma das tarefas abertas que a lista mostra.
    expect(p.faltaMin).toBe([...h.pendentes, ...(h.agora ? [h.agora] : [])].reduce((s, t) => s + (t.duracaoMin ?? 0), 0))
  })

  it('a frase diz o total e, com algo feito, quanto falta', () => {
    const p = planoDoDia(comUmaFeita(), HOJE, HOJE)
    expect(frasePlanejado(p)).toMatch(/^\d+h\d* planejadas \(.+ feitas, faltam .+\)$/)
    expect(frasePlanejado(planoDoDia(estadoInicial('cheio'), '2026-11-19', HOJE))).not.toContain('feitas')
  })

  it('o compromisso ligado a uma tarefa não conta duas vezes; os compromissos ficam fora do planejado', () => {
    const e = estadoInicial('cheio')
    const p = planoDoDia(e, HOJE, HOJE)
    const titulos = p.itens.map((i) => i.titulo)
    expect(new Set(titulos).size).toBe(titulos.length)
    expect(p.tarefasMin).toBe(p.itens.filter((i) => i.tipo === 'tarefa').reduce((s, i) => s + i.minutos, 0))
  })

  it('o texto lista cada atividade com horário e duração, em ordem, e fecha com as contas', () => {
    const e = comUmaFeita()
    const t = textoDoPlano(planoDoDia(e, HOJE, HOJE), HOJE, e.config.livreMin)
    const linhas = t.split('\n')
    expect(linhas[0]).toBe('Hoje, 17/11:')
    expect(linhas.slice(1, -1).every((l) => l.startsWith('• '))).toBe(true)
    expect(t).toContain('(feita)')
    expect(linhas.at(-1)).toMatch(/^Tarefas: .+ no total, .+ já feitas, faltam .+, de 6h livres\./)
  })
})

describe('assistente no modo simples: "o que tenho no dia"', () => {
  const pergunta = (texto: string, e: Estado = estadoInicial('cheio')) => responder(e, texto, AGORA, 'r').mensagens[0].texto!

  it('a pergunta do dono lista o dia com as horas e não muda nada', () => {
    const r = responder(estadoInicial('cheio'), 'aponte tudo que farei na segunda, e faça a contagem das horas dessas atividades', AGORA, 'r')
    expect(r.proposta).toBeUndefined()
    // No exemplo (terça, 17/11), a segunda seguinte ainda está vazia: a resposta diz isso, sem inventar.
    expect(r.mensagens[0].texto).toMatch(/^Segunda, 23\/11: nada marcado ainda/)
    expect(pergunta('aponte tudo que farei hoje e faça a contagem das horas')).toContain('Tarefas:')
  })

  it('outras formas de perguntar', () => {
    expect(pergunta('o que vou fazer hoje?')).toMatch(/^Hoje, 17\/11:/)
    expect(pergunta('quantas horas tenho amanhã')).toMatch(/^Quarta, 18\/11:/)
    expect(pergunta('o que está fazendo eu gastar 5:20?')).toMatch(/^Hoje, 17\/11:/)
  })

  it('pedido de mudança não vira lista', () => {
    expect(pergunta('mova a reunião para quinta')).not.toMatch(/^(Hoje|Quinta),/)
    expect(pergunta('monte meu dia')).not.toMatch(/^Hoje, 17\/11:/)
  })
})

describe('texto da IA na conversa', () => {
  it('tira o markdown que a conversa não desenha', () => {
    expect(semMarcacao('Total: **5h20** em _tarefas_.\n- 08:00 Revisar\n* 14:30 Reunião\n## Título')).toBe('Total: 5h20 em _tarefas_.\n• 08:00 Revisar\n• 14:30 Reunião\nTítulo')
  })
})
