import { describe, expect, it } from 'vitest'
import { instante } from '../dados/formato'
import { estadoInicial, reduzir, type Estado } from '../dados/loja'
import type { Tarefa } from '../dados/tarefas'
import { traduzirResposta } from './ia/cliente'
import { lerReplanejar, pedeReplanejar, responder } from './simulador'
import { intervaloDaTarefa, lacunas, planejado, sobrepoe } from './tempo'
import { normalizar } from './entender'

/** Terça, 17/11, 14:32 (o exemplo). */
const AGORA = new Date(instante('2026-11-17', '14:32'))
const HOJE = '2026-11-17'

/** O estado depois de confirmar todas as alterações da proposta. */
function aplicar(e: Estado, r: ReturnType<typeof responder>): Estado {
  return r.proposta!.alteracoes.reduce((v, a) => reduzir(v, a.acao), e)
}

/** Nenhuma tarefa com hora bate com outra tarefa ou evento no mesmo dia, e nenhum dia passa do tempo livre. */
function semConflitoEDentroDoLivre(e: Estado, dias: string[]) {
  for (const d of dias) {
    expect(planejado(e, d, HOJE), `planejado de ${d}`).toBeLessThanOrEqual(e.config.livreMin)
    const doDia = e.tarefas.itens.filter((t) => !t.removidaEm && t.etapa === 'pendente' && t.hora && !t.eventoId && (d === HOJE ? t.paraHoje : t.prazo === d && !t.paraHoje))
    for (const t of doDia) {
      const i = intervaloDaTarefa(t)!
      const outros = e.tarefas.itens.filter((x) => x !== t && x.hora && !x.removidaEm && x.etapa !== 'concluida' && (d === HOJE ? x.paraHoje : x.prazo === d && !x.paraHoje))
      for (const o of outros) expect(sobrepoe(i, intervaloDaTarefa(o)!), `${t.titulo} × ${o.titulo}`).toBe(false)
      for (const ev of e.agenda.eventos.filter((x) => x.data === d && !x.diaInteiro)) {
        const [h1, m1] = ev.inicio.split(':').map(Number)
        const [h2, m2] = ev.fim.split(':').map(Number)
        expect(sobrepoe(i, { ini: h1 * 60 + m1, fim: h2 * 60 + m2 }), `${t.titulo} × ${ev.titulo}`).toBe(false)
      }
    }
  }
}

const SEMANA = Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2026, 10, 17 + i)).toISOString().slice(0, 10))

describe('replanejar: várias tarefas em vários dias', () => {
  it('"refaça minhas tarefas da semana" vira uma proposta só, sem conflitos e dentro do tempo livre', () => {
    const e = estadoInicial('cheio')
    const r = responder(e, 'refaça minhas tarefas da semana', AGORA, 'rp1')
    expect(r.proposta).toBeDefined()
    expect(r.proposta!.alteracoes.length).toBeGreaterThan(1)
    expect(r.mensagens[0].texto).toMatch(/^Li sua agenda e as tarefas de .+\. Proponho \d+ mudanças de terça \(17\/11\) a segunda \(23\/11\)/)
    semConflitoEDentroDoLivre(aplicar(e, r), SEMANA)
  })

  it('"ajustar" só mexe no que precisa: as atrasadas saem do passado', () => {
    const e = estadoInicial('cheio')
    const r = responder(e, 'reagende as tarefas atrasadas', AGORA, 'rp2')
    const depois = aplicar(e, r)
    const atrasadas = e.tarefas.itens.filter((t) => !t.removidaEm && t.etapa === 'pendente' && !t.eventoId && t.prazo && t.prazo < HOJE)
    expect(atrasadas.length).toBeGreaterThan(0)
    for (const t of atrasadas) {
      const x = depois.tarefas.itens.find((y) => y.id === t.id)!
      expect(x.prazo! >= HOJE || x.paraHoje, t.titulo).toBe(true)
      // O atraso continua contando para o Jogador (vencidaEm guarda o primeiro prazo).
      expect(x.vencidaEm ?? x.prazo, t.titulo).toBeDefined()
    }
  })

  it('a tarefa do agora e as ligadas a evento ficam onde estão', () => {
    const e = estadoInicial('cheio')
    const r = responder(e, 'refaça minhas tarefas da semana', AGORA, 'rp3')
    const movidas = new Set(r.proposta!.alteracoes.map((a) => a.alvo.id))
    for (const t of e.tarefas.itens) {
      if (t.etapa === 'andamento' || t.eventoId) expect(movidas.has(t.id), t.titulo).toBe(false)
    }
  })

  it('hoje, nada antes de agora; e o que não cabe é dito, não encaixado à força', () => {
    const base = estadoInicial('cheio')
    // Um dia só (hoje) com uma tarefa enorme: não cabe.
    const grande: Tarefa = { ...base.tarefas.itens[0], id: 't-enorme', titulo: 'Maratona de estudos', etapa: 'pendente', prazo: HOJE, hora: undefined, duracaoMin: 600, paraHoje: false, eventoId: undefined, feitaEm: undefined, prioridade: 'baixa' }
    const e: Estado = { ...base, tarefas: { ...base.tarefas, itens: [...base.tarefas.itens, grande] } }
    const r = responder(e, 'reorganize minhas tarefas de hoje', AGORA, 'rp4')
    expect(r.mensagens[0].texto).toContain('Não coube no tempo livre: “Maratona de estudos”')
    const depois = r.proposta ? aplicar(e, r) : e
    for (const a of r.proposta?.alteracoes ?? []) {
      const t = depois.tarefas.itens.find((x) => x.id === a.alvo.id)!
      if (t.prazo === HOJE && t.hora) expect(t.hora >= '14:32', t.titulo).toBe(true)
    }
    expect(lacunas(depois, HOJE, AGORA).length).toBeGreaterThanOrEqual(0)
  })

  it('sem nada a fazer, diz que está em ordem', () => {
    const vazio = estadoInicial('vazio')
    const e: Estado = { ...vazio, tarefas: { itens: [] } }
    const r = responder(e, 'reorganize minha semana', AGORA, 'rp5')
    expect(r.proposta).toBeUndefined()
    expect(r.mensagens[0].texto).toMatch(/está tudo em ordem/)
  })
})

describe('replanejar: entender o pedido', () => {
  it('reconhece os jeitos de pedir', () => {
    for (const t of ['refaça minhas tarefas', 'reorganize minha semana', 'reagende as atrasadas', 'quero que remarque todas as tarefas', 'remarcar minhas tarefas da semana', 'redistribua tudo até sexta', 'planeje minha semana', 'replaneje os próximos dias']) {
      expect(pedeReplanejar(normalizar(t)), t).toBe(true)
    }
    for (const t of ['monte meu dia', 'mova a reunião para quinta', 'o que tenho na segunda?']) {
      expect(pedeReplanejar(normalizar(t)), t).toBe(false)
    }
  })

  it('lê o período e o modo', () => {
    expect(lerReplanejar('reorganize minha semana', HOJE)).toEqual({ de: HOJE, ate: '2026-11-23', modo: 'ajustar' })
    expect(lerReplanejar('refaça tudo até sexta', HOJE)).toEqual({ de: HOJE, ate: '2026-11-20', modo: 'tudo' })
    expect(lerReplanejar('reorganize as tarefas de amanhã', HOJE)).toEqual({ de: '2026-11-18', ate: '2026-11-18', modo: 'ajustar' })
    expect(lerReplanejar('reagende as atrasadas', HOJE).modo).toBe('ajustar')
  })

  it('pela IA: a ferramenta replanejar vira a mesma proposta, com a prioridade pedida na frente', () => {
    const e = estadoInicial('cheio')
    const r = traduzirResposta(
      { tipo: 'ferramenta', nome: 'replanejar', argumentos: { de: HOJE, ate: '2026-11-23', modo: 'tudo', prioridade: ['Entregar resumo de Física II'] } },
      e,
      'refaça minhas tarefas da semana, começando pelo resumo de física',
      AGORA,
      'rp6',
    )
    expect(r.proposta).toBeDefined()
    const fisica = e.tarefas.itens.find((t) => t.titulo === 'Entregar resumo de Física II')!
    expect(r.proposta!.alteracoes[0].alvo.id).toBe(fisica.id)
    semConflitoEDentroDoLivre(aplicar(e, r), SEMANA)
  })
})

describe('replanejar: "remarque todas as tarefas"', () => {
  it('vira a proposta de replanejar (e não pedido de evento nem "uma tarefa por vez")', () => {
    const e = estadoInicial('cheio')
    const r = responder(e, 'quero que remarque todas as tarefas', AGORA, 'rm1')
    expect(r.mensagens[0].texto).toMatch(/^Li sua agenda e as tarefas de .+\. Proponho \d+ mudanças/)
    expect(r.proposta).toBeDefined()
  })
})
