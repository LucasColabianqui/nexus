import { describe, expect, it } from 'vitest'
import { criarTarefa, alterarTarefa } from '../../dados/alteracoes'
import type { Proposta } from '../../dados/assistente'
import { estadoInicial, reduzir, type Estado } from '../../dados/loja'
import type { Tarefa } from '../../dados/tarefas'
import { responder } from '../../assistente/simulador'
import {
  ALVO_CELULAR,
  ALVO_MINIMO,
  DESENHO_MINIMO,
  alvoDa,
  arrumarColunas,
  colunasDoDia,
  diasDaSemana,
  faixaDaGrade,
  folioDaSemana,
  folioDoDia,
  inicioDaSemana,
  intervaloDaSemana,
  itensDaGrade,
  itensDoDia,
  itensPropostos,
  larguraMinimaDoDia,
  lerRotaAgenda,
  medirBloco,
  rotuloDoDia,
  rotuloDoPeriodo,
  type Faixa,
} from './agendaDados'

const HOJE = '2026-11-17'
/** As tarefas que já existiam antes dos módulos (ids fixos): os números do teste não dependem das que o Tarefas acrescenta. */
const ORIGINAIS = ['t-lista3', 't-fisica', 't-ana', 't-jantar', 't-algo', 't-relatorio', 't-boleto', 't-estudo-qua']
const so = (e: Estado): Estado => ({ ...e, tarefas: { itens: e.tarefas.itens.filter((t) => ORIGINAIS.includes(t.id)) } })
const FAIXA: Faixa = { inicio: 8, fim: 21 }
const h = (hhmm: string) => {
  const [a, b] = hhmm.split(':').map(Number)
  return a * 60 + b
}
const bloco = (id: string, ini: string, fim: string) => ({ id, inicio: h(ini), fim: h(fim) })
/** Arruma e devolve { id: [coluna, vão, colunas] } para comparar fácil. */
const arrumar = (itens: ReturnType<typeof bloco>[]) => Object.fromEntries(arrumarColunas(itens).map((a) => [a.item.id, [a.coluna, a.vao, a.colunas]]))

describe('semana e rota', () => {
  it('a semana começa na segunda', () => {
    expect(inicioDaSemana('2026-11-17')).toBe('2026-11-16')
    expect(inicioDaSemana('2026-11-16')).toBe('2026-11-16')
    expect(inicioDaSemana('2026-11-22')).toBe('2026-11-16') // domingo fecha a semana
    expect(diasDaSemana('2026-11-19').map(rotuloDoDia)).toEqual(['seg 16', 'ter 17', 'qua 18', 'qui 19', 'sex 20', 'sáb 21', 'dom 22'])
    expect(intervaloDaSemana('2026-11-17')).toBe('16 a 22/11')
    expect(intervaloDaSemana('2026-12-01')).toBe('30/11 a 06/12')
  })

  it('lê as sub-rotas e cai em hoje com data inválida', () => {
    expect(lerRotaAgenda(['agenda'], HOJE, 'semana')).toEqual({ vista: 'semana', data: HOJE })
    expect(lerRotaAgenda(['agenda'], HOJE, 'dia')).toEqual({ vista: 'dia', data: HOJE })
    expect(lerRotaAgenda(['agenda', 'dia', '2026-11-18'], HOJE, 'semana')).toEqual({ vista: 'dia', data: '2026-11-18' })
    expect(lerRotaAgenda(['agenda', 'semana', '2026-11-24'], HOJE, 'dia')).toEqual({ vista: 'semana', data: '2026-11-24' })
    expect(lerRotaAgenda(['agenda', '2026-11-18'], HOJE, 'semana')).toEqual({ vista: 'dia', data: '2026-11-18' })
    expect(lerRotaAgenda(['agenda', 'dia', '2026-02-30'], HOJE, 'semana')).toEqual({ vista: 'dia', data: HOJE })
    expect(lerRotaAgenda(['agenda', 'qualquer'], HOJE, 'semana')).toEqual({ vista: 'semana', data: HOJE })
  })
})

describe('o que entra na agenda', () => {
  const e = so(estadoInicial('cheio'))

  it('terça: os eventos do Google e as tarefas com hora, sem repetir a tarefa ligada a um evento', () => {
    const itens = itensDoDia(e, HOJE, HOJE)
    expect(itens.map((i) => [i.tipo, i.titulo])).toEqual([
      ['tarefa', 'Revisar lista 3 de Cálculo II'],
      ['evento', 'Reunião com a Ana'],
      ['evento', 'Plantão de dúvidas de Cálculo'],
      ['tarefa', 'Ler capítulo 4 de Algoritmos'],
    ])
    // "Reunião de alinhamento com a Ana" está ligada ao evento: só o evento aparece. As concluídas e as sem hora, não.
    expect(itens.some((i) => i.tarefaId === 't-ana' || i.tarefaId === 't-relatorio' || i.tarefaId === 't-jantar')).toBe(false)
  })

  it('a tarefa sem hora não entra; a do Hoje entra hoje mesmo com o prazo de outro dia', () => {
    let s = reduzir(e, { tipo: 'tarefas/atualizar', id: 't-fisica', patch: { hora: '15:45' } })
    expect(itensDoDia(s, HOJE, HOJE).some((i) => i.tarefaId === 't-fisica')).toBe(true)
    expect(itensDoDia(s, '2026-11-15', HOJE).some((i) => i.tarefaId === 't-fisica')).toBe(false)
    s = reduzir(s, { tipo: 'tarefas/concluir', id: 't-fisica', em: '2026-11-17T17:40:00.000Z' })
    expect(itensDoDia(s, HOJE, HOJE).some((i) => i.tarefaId === 't-fisica')).toBe(false)
  })

  it('fólio da semana e do dia (os números saem dos dados, não do Figma)', () => {
    expect(folioDaSemana(e, HOJE, HOJE)).toBe('16 a 22/11 · 9 compromissos · 3 tarefas com hora')
    expect(folioDoDia(e, HOJE, HOJE)).toBe('terça, 17/11 · 2 compromissos · 2 tarefas')
    expect(folioDoDia(e, '2026-11-18', HOJE)).toBe('quarta, 18/11 · 2 compromissos · 1 tarefa')
    expect(folioDaSemana(e, '2026-11-24', HOJE)).toBe('23 a 29/11 · nada marcado')
  })
})

describe('posição dos blocos (08 às 21h, 52 px por hora)', () => {
  it('o topo e a altura seguem o horário, com 2 px de respiro', () => {
    expect(medirBloco({ inicio: h('08:00'), fim: h('09:30') }, FAIXA)).toMatchObject({ topo: 2, altura: 74, alvoTopo: 2, alvoAltura: 74, modo: 'cheio' })
    expect(medirBloco({ inicio: h('09:00'), fim: h('11:00') }, FAIXA)).toMatchObject({ topo: 54, altura: 100 })
    expect(medirBloco({ inicio: h('14:30'), fim: h('15:30') }, FAIXA)).toMatchObject({ topo: 340, altura: 48 })
  })

  it('blocos de até 1 h escondem o horário', () => {
    expect(medirBloco({ inicio: h('14:30'), fim: h('15:30') }, FAIXA).mostraHorario).toBe(false)
    expect(medirBloco({ inicio: h('19:30'), fim: h('20:15') }, FAIXA).mostraHorario).toBe(false)
    expect(medirBloco({ inicio: h('08:00'), fim: h('09:30') }, FAIXA).mostraHorario).toBe(true)
  })

  it('uma tarefa de 15 min desenha 22 px (o título cabe dentro) e o alvo tem 44', () => {
    const m = medirBloco({ inicio: h('10:00'), fim: h('10:15') }, FAIXA)
    expect(m.topo).toBe(106)
    expect(m.altura).toBe(DESENHO_MINIMO)
    expect(m.alvoAltura).toBe(ALVO_MINIMO)
    expect(m.alvoTopo).toBe(106)
    expect(m.modo).toBe('compacto')
    // No fim da grade, o desenho sobe para não passar das 21:00.
    const fim = medirBloco({ inicio: h('20:45'), fim: h('21:00') }, FAIXA)
    expect(fim.topo + fim.altura).toBeLessThanOrEqual(13 * 52)
    expect(medirBloco({ inicio: h('10:00'), fim: h('10:45') }, FAIXA).modo).toBe('compacto')
  })

  it('no fim da grade, o alvo sobe para não passar das 21:00', () => {
    const m = medirBloco({ inicio: h('20:45'), fim: h('21:00') }, FAIXA)
    // O desenho mínimo (22 px) sobe para acabar 2 px antes das 21:00; o alvo de 44, para acabar nas 21:00.
    expect(m.topo).toBe(13 * 52 - DESENHO_MINIMO - 2)
    expect(m.alvoTopo + m.alvoAltura).toBe(13 * 52)
    expect(m.alvoTopo).toBeLessThan(m.topo)
  })

  it('a grade cresce até a hora cheia quando algo cai fora das 08–21h', () => {
    expect(faixaDaGrade([])).toEqual({ inicio: 8, fim: 21 })
    expect(faixaDaGrade([{ inicio: h('07:30'), fim: h('08:30') } as never, { inicio: h('21:00'), fim: h('22:10') } as never])).toEqual({ inicio: 7, fim: 23 })
  })
})

describe('sobreposição: blocos lado a lado', () => {
  it('sem sobreposição, cada bloco ocupa o dia inteiro', () => {
    expect(arrumar([bloco('a', '09:00', '11:00'), bloco('b', '14:00', '18:00')])).toEqual({ a: [0, 1, 1], b: [0, 1, 1] })
  })

  it('dois ao mesmo tempo ficam lado a lado, meio a meio', () => {
    expect(arrumar([bloco('ana', '10:00', '11:00'), bloco('estudo', '10:00', '11:00')])).toEqual({ ana: [0, 1, 2], estudo: [1, 1, 2] })
  })

  it('a quarta dos dados de exemplo: Reunião com a Ana e Estudar Algoritmos, às 10:00', () => {
    const qua = arrumarColunas(itensDoDia(so(estadoInicial('cheio')), '2026-11-18', HOJE))
    const as10 = qua.filter((a) => a.item.inicio === h('10:00'))
    expect(as10.map((a) => a.item.titulo).sort()).toEqual(['Estudar Algoritmos', 'Reunião com a Ana'])
    expect(as10.map((a) => [a.coluna, a.colunas]).sort()).toEqual([
      [0, 2],
      [1, 2],
    ])
    expect(qua.find((a) => a.item.titulo === 'Estágio')).toMatchObject({ coluna: 0, vao: 1, colunas: 1 })
  })

  it('em cadeia, a coluna liberada é reaproveitada e o grupo inteiro divide a largura', () => {
    // A 09–11, B 10–12, C 11–13: C cabe embaixo de A.
    expect(arrumar([bloco('a', '09:00', '11:00'), bloco('b', '10:00', '12:00'), bloco('c', '11:00', '13:00')])).toEqual({ a: [0, 1, 2], b: [1, 1, 2], c: [0, 1, 2] })
  })

  it('três ao mesmo tempo dividem em três; quem não bate em ninguém à direita estica', () => {
    expect(arrumar([bloco('a', '09:00', '12:00'), bloco('b', '09:00', '10:00'), bloco('c', '09:00', '10:00'), bloco('d', '10:30', '11:30')])).toEqual({
      a: [0, 1, 3],
      b: [1, 1, 3],
      c: [2, 1, 3],
      d: [1, 2, 3], // a coluna 2 está livre das 10:30 às 11:30
    })
  })

  it('um bloco curto reserva o alvo de 44 px: o que começa logo depois vai para o lado', () => {
    expect(arrumar([bloco('curta', '10:00', '10:15'), bloco('depois', '10:30', '11:30')])).toEqual({ curta: [0, 1, 2], depois: [1, 1, 2] })
    // O alvo de 44 px das 10:00 vai até 10:50 e pouco: às 10:50 ainda bate, às 10:51 já fica embaixo.
    expect(arrumar([bloco('curta', '10:00', '10:15'), bloco('depois', '10:50', '11:30')])).toEqual({ curta: [0, 1, 2], depois: [1, 1, 2] })
    expect(arrumar([bloco('curta', '10:00', '10:15'), bloco('depois', '10:51', '11:30')])).toEqual({ curta: [0, 1, 1], depois: [0, 1, 1] })
    expect(arrumar([bloco('curta', '10:00', '10:15'), bloco('depois', '11:00', '11:30')])).toEqual({ curta: [0, 1, 1], depois: [0, 1, 1] })
  })

  it('no fim da grade, o alvo que sobe para não passar das 21:00 não fica por cima do anterior', () => {
    // 19:30–20:15 e 20:45–21:00: os horários não se tocam, mas o alvo da curta sobe para 20:09 e bate no outro.
    const itens = [bloco('evento', '19:30', '20:15'), bloco('curta', '20:45', '21:00')]
    expect(arrumar(itens)).toEqual({ evento: [0, 1, 2], curta: [1, 1, 2] })
    const [a, b] = itens.map((i) => medirBloco(i, FAIXA))
    expect(a.alvoTopo + a.alvoAltura).toBeGreaterThan(b.alvoTopo) // é por isso que ficam lado a lado
    // Com espaço para o alvo inteiro antes das 21:00, cada um fica com o dia todo.
    expect(arrumar([bloco('evento', '19:00', '19:45'), bloco('curta', '20:45', '21:00')])).toEqual({ evento: [0, 1, 1], curta: [0, 1, 1] })
  })

  it('no celular o alvo é de 48 px, na altura e na arrumação', () => {
    expect(alvoDa('celular')).toBe(ALVO_CELULAR)
    expect(alvoDa('computador')).toBe(ALVO_MINIMO)
    const m = medirBloco({ inicio: h('16:00'), fim: h('16:30') }, FAIXA, ALVO_CELULAR)
    expect(m.altura).toBe(22)
    expect(m.alvoAltura).toBe(48)
    // 10:00 (15 min) e 10:52: no computador o alvo de 44 já acabou; no celular, o de 48 ainda não.
    const itens = [bloco('curta', '10:00', '10:15'), bloco('depois', '10:52', '11:30')]
    expect(Object.fromEntries(arrumarColunas(itens, FAIXA).map((x) => [x.item.id, x.colunas]))).toEqual({ curta: 1, depois: 1 })
    expect(Object.fromEntries(arrumarColunas(itens, FAIXA, ALVO_CELULAR).map((x) => [x.item.id, x.colunas]))).toEqual({ curta: 2, depois: 2 })
  })

  it('a largura mínima do dia dá a cada bloco lado a lado pelo menos o alvo de largura', () => {
    expect(larguraMinimaDoDia(1)).toBe(80)
    expect(larguraMinimaDoDia(2)).toBe(104) // 2 × (44 + 8)
    expect(larguraMinimaDoDia(3)).toBe(156)
    expect(larguraMinimaDoDia(2, ALVO_CELULAR)).toBe(112)
    // Cada bloco tem (mínimo / colunas) - 8 px: nunca menos que o alvo.
    for (const n of [1, 2, 3, 4]) expect(larguraMinimaDoDia(n) / n - 8).toBeGreaterThanOrEqual(ALVO_MINIMO)
    expect(colunasDoDia([])).toBe(1)
    expect(colunasDoDia(arrumarColunas([bloco('a', '09:00', '12:00'), bloco('b', '09:00', '10:00'), bloco('c', '09:00', '10:00')]))).toBe(3)
  })
})

describe('propostas do assistente na agenda (tracejadas)', () => {
  const AGORA = new Date(Date.UTC(2026, 10, 17, 17, 32))
  const EM = AGORA.toISOString()

  function comProposta(e: Estado, alteracoes: Proposta['alteracoes'], estado: Proposta['estado'] = 'aberta'): Estado {
    const p: Proposta = { id: 'p-teste', numero: 7, pedido: 'teste', resumo: 'teste', estado, alteracoes, decisoes: [], removidas: [], criadaEm: EM }
    return { ...e, assistente: { ...e.assistente, propostas: [...e.assistente.propostas, p] } }
  }

  it('uma tarefa criada com hora aparece como proposta; o resto da agenda não muda', () => {
    const base = so(estadoInicial('cheio'))
    const nova: Tarefa = { id: 't-nova', versao: 1, titulo: 'Estudar para a prova de Física II', area: 'Física II', etapa: 'pendente', prazo: '2026-11-18', hora: '15:00', duracaoMin: 45, paraHoje: false, subtarefas: [], criadaPor: 'assistente', criadaEm: EM }
    const e = comProposta(base, [criarTarefa(nova)])
    expect(itensPropostos(e, HOJE)).toMatchObject([{ tipo: 'proposta', titulo: 'Estudar para a prova de Física II', data: '2026-11-18', inicio: h('15:00'), fim: h('15:45'), numeroProposta: 7 }])
    expect(itensDaGrade(e, '2026-11-18', HOJE).filter((i) => i.tipo !== 'proposta')).toEqual(itensDaGrade(base, '2026-11-18', HOJE))
    expect(folioDoDia(e, '2026-11-18', HOJE)).toBe('quarta, 18/11 · 2 compromissos · 1 tarefa · 1 proposta')
  })

  it('mover uma tarefa: o original fica no lugar e o novo horário aparece tracejado', () => {
    const base = estadoInicial('cheio')
    const e = comProposta(base, [alterarTarefa(base, 't-estudo-qua', { hora: '11:00' }, 'movida')])
    const qua = itensDaGrade(e, '2026-11-18', HOJE)
    expect(qua.filter((i) => i.tarefaId === 't-estudo-qua').map((i) => [i.tipo, i.inicio])).toEqual([
      ['tarefa', h('10:00')],
      ['proposta', h('11:00')],
    ])
  })

  it('aplicada ou cancelada não é mais proposta', () => {
    const base = estadoInicial('cheio')
    const alt = [alterarTarefa(base, 't-estudo-qua', { hora: '11:00' }, 'movida')]
    expect(itensPropostos(comProposta(base, alt, 'aplicada'), HOJE)).toEqual([])
    expect(itensPropostos(comProposta(base, alt, 'cancelada'), HOJE)).toEqual([])
  })

  it('o "Monte meu dia" de verdade: tudo o que ele propõe com hora aparece tracejado, no dia certo', () => {
    let e = estadoInicial('cheio')
    e = reduzir(e, { tipo: 'assistente/enviar', mensagem: { id: 'm', autor: 'voce', tipo: 'texto', texto: 'Monte meu dia.', em: EM } })
    e = reduzir(e, { tipo: 'assistente/responder', ...responder(e, 'Monte meu dia.', AGORA, 'agenda') })
    const p = e.assistente.propostas.at(-1)!
    for (const d of p.decisoes) e = reduzir(e, { tipo: 'assistente/decidir', propostaId: p.id, decisaoId: d.id, opcaoId: d.opcoes[0].id })
    const propostos = itensPropostos(e, HOJE)
    expect(propostos.length).toBeGreaterThan(0)
    expect(propostos.every((i) => i.tipo === 'proposta' && i.numeroProposta === p.numero)).toBe(true)
    // Depois de confirmar, cada proposta vira o item de verdade, no mesmo lugar.
    const aplicado = reduzir(e, { tipo: 'assistente/confirmar', propostaId: p.id, em: EM })
    expect(itensPropostos(aplicado, HOJE)).toEqual([])
    for (const pr of propostos) {
      const real = itensDaGrade(aplicado, pr.data, HOJE).find((i) => i.tarefaId === pr.tarefaId)
      expect(real, pr.titulo).toMatchObject({ tipo: 'tarefa', inicio: pr.inicio, fim: pr.fim })
    }
  })
})

describe('rótulo entre as setas', () => {
  const H = '2026-11-17' // terça
  it('no Dia: Hoje, Amanhã, Ontem, o nome do dia, "Há N dias" e a data', () => {
    expect(rotuloDoPeriodo('dia', H, H)).toBe('Hoje')
    expect(rotuloDoPeriodo('dia', '2026-11-18', H)).toBe('Amanhã')
    expect(rotuloDoPeriodo('dia', '2026-11-16', H)).toBe('Ontem')
    expect(rotuloDoPeriodo('dia', '2026-11-20', H)).toBe('Sexta')
    expect(rotuloDoPeriodo('dia', '2026-11-14', H)).toBe('Há 3 dias')
    expect(rotuloDoPeriodo('dia', '2026-11-25', H)).toBe('25/11')
    expect(rotuloDoPeriodo('dia', '2026-11-03', H)).toBe('03/11')
  })
  it('na Semana: Esta semana, Próxima semana, Semana passada e a distância em semanas', () => {
    expect(rotuloDoPeriodo('semana', '2026-11-22', H)).toBe('Esta semana')
    expect(rotuloDoPeriodo('semana', '2026-11-23', H)).toBe('Próxima semana')
    expect(rotuloDoPeriodo('semana', '2026-11-09', H)).toBe('Semana passada')
    expect(rotuloDoPeriodo('semana', '2026-12-01', H)).toBe('Em 2 semanas')
    expect(rotuloDoPeriodo('semana', '2026-10-27', H)).toBe('Há 3 semanas')
  })
})

it('no celular, a semana usa a forma curta (a linha divide espaço com o Novo evento)', () => {
  expect(rotuloDoPeriodo('semana', '2026-11-23', '2026-11-17', true)).toBe('Próx. semana')
  expect(rotuloDoPeriodo('semana', '2026-11-09', '2026-11-17', true)).toBe('Sem. passada')
  expect(rotuloDoPeriodo('semana', '2026-12-01', '2026-11-17', true)).toBe('Em 2 sem.')
  expect(rotuloDoPeriodo('semana', '2026-11-17', '2026-11-17', true)).toBe('Esta semana')
})
