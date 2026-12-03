import { describe, expect, it } from 'vitest'
import { estadoInicial, reduzir } from '../dados/loja'
import { confirmarRascunho, editar, faltando, novoRascunho, quando, resumoDe, trocarTipo } from './rascunho'

const AG = { data: '2026-11-17', hora: '14:32' }
const CTX = { em: '2026-11-17T17:32:00.000Z', hoje: '2026-11-17' }

describe('rascunho da captura', () => {
  it('gasto do fluxo B: linhas do cartão como no Figma', () => {
    const e = estadoInicial('cheio')
    const r = novoRascunho('gastei 45 no mercado', 'voz', AG, e)
    expect(r).toMatchObject({ tipo: 'gasto', titulo: 'Mercado', valor: '45,00', categoria: 'Alimentação', envelopeId: 'env-mercado', data: '2026-11-17', hora: '14:32' })
    expect(resumoDe(r, e.financas.envelopes, AG.data)).toEqual([
      { icone: 'carteira', titulo: 'Mercado', descricao: 'Alimentação · envelope Mercado', valor: '− R$ 45,00' },
      { icone: 'relogio', titulo: 'Hoje, 14:32', descricao: 'terça, 17/11' },
    ])
    expect(faltando(r)).toBeUndefined()
  })

  it('envelope pela categoria quando a palavra não pede um (uber → Transporte)', () => {
    expect(novoRascunho('gastei 30 de uber', 'texto', AG, estadoInicial('cheio')).envelopeId).toBe('env-transporte')
    expect(novoRascunho('gastei 30 no ifood', 'texto', AG, estadoInicial('cheio')).envelopeId).toBe('')
  })

  it('valor vago: falta o valor, com o motivo', () => {
    const r = novoRascunho('gastei quarenta e poucos no mercado', 'voz', AG, estadoInicial('cheio'))
    expect(r.valor).toBe('')
    expect(r.valorAmbiguo).toBe(true)
    expect(faltando(r)).toEqual({ campo: 'valor', motivo: 'Falta o valor para confirmar.' })
    expect(faltando({ ...r, valor: 'abc' })?.motivo).toBe('Escreva o valor só com números, como 45,90.')
  })

  it('evento precisa de início e de fim depois do início', () => {
    const r = novoRascunho('almoço com a mãe', 'texto', AG, estadoInicial('cheio'), 'evento')
    expect(faltando(r)?.campo).toBe('hora')
    expect(faltando({ ...r, hora: '12:00', horaFim: '11:00' })?.motivo).toBe('O fim precisa ser depois do início.')
  })

  it('confirmar cria o item e o Desfazer apaga só ele, para cada tipo', () => {
    const casos: [string, (e: ReturnType<typeof estadoInicial>) => number][] = [
      ['gastei 45 no mercado', (e) => e.financas.lancamentos.length],
      ['comprar pão amanhã', (e) => e.tarefas.itens.length],
      ['reunião com a Ana amanhã às 10', (e) => e.agenda.eventos.length],
      ['nota: levar o carregador', (e) => e.notas.itens.length],
      ['beber água todo dia', (e) => e.habitos.itens.length],
      ['recebi 1600 da bolsa', (e) => e.financas.lancamentos.length],
    ]
    for (const [texto, contar] of casos) {
      const e0 = estadoInicial('cheio')
      const c = confirmarRascunho(novoRascunho(texto, 'texto', AG, e0), CTX)
      const e1 = reduzir(e0, c.acao)
      expect(contar(e1), texto).toBe(contar(e0) + 1)
      expect(contar(reduzir(e1, c.desfazer)), texto).toBe(contar(e0))
    }
  })

  it('mensagens do toast', () => {
    const e = estadoInicial('cheio')
    const msg = (texto: string) => confirmarRascunho(novoRascunho(texto, 'texto', AG, e), CTX).mensagem
    expect(msg('gastei 45 no mercado')).toBe('Gasto registrado: − R$ 45,00 em Mercado.')
    expect(msg('recebi 1600 da bolsa')).toBe('Receita registrada: + R$ 1.600,00 de Bolsa.')
    expect(msg('comprar pão amanhã')).toBe('Tarefa criada: “Comprar pão”, para amanhã.')
    expect(msg('reunião com a Ana amanhã às 10')).toBe('Evento criado: “Reunião com a Ana”, amanhã às 10:00.')
    expect(msg('nota: levar o carregador')).toBe('Nota guardada.')
  })

  it('o evento da captura é do Nexus (o Google é só leitura); a tarefa de hoje entra no Hoje', () => {
    const e = estadoInicial('cheio')
    const ev = confirmarRascunho(novoRascunho('reunião às 16h', 'texto', AG, e), CTX).acao
    expect(ev.tipo === 'agenda/criar' && ev.evento.origem).toBe('nexus')
    const t = confirmarRascunho(novoRascunho('comprar pão hoje', 'texto', AG, e), CTX).acao
    expect(t.tipo === 'tarefas/criar' && t.tarefa).toMatchObject({ prazo: '2026-11-17', paraHoje: true, criadaPor: 'captura', area: 'Pessoal' })
  })

  it('evento sem fim dito fica só com o início; com intervalo, guarda o fim', () => {
    const e = estadoInicial('cheio')
    const so = confirmarRascunho(novoRascunho('reunião às 16h', 'texto', AG, e), CTX).acao
    expect(so.tipo === 'agenda/criar' && so.evento).toMatchObject({ inicio: '16:00', fim: '16:30', semFim: true })
    const com = confirmarRascunho(novoRascunho('aula das 10 às 12 na quinta', 'texto', AG, e), CTX).acao
    expect(com.tipo === 'agenda/criar' && com.evento).toMatchObject({ inicio: '10:00', fim: '12:00' })
    expect(com.tipo === 'agenda/criar' && com.evento.semFim).toBeUndefined()
  })

  it('trocar o tipo na edição mantém o que a pessoa editou', () => {
    const e = estadoInicial('cheio')
    const r = editar(novoRascunho('gastei 45 no mercado', 'texto', AG, e), { titulo: 'Feira do bairro', data: '2026-11-16' })
    const tarefa = trocarTipo(r, 'tarefa', AG, e)
    expect(tarefa).toMatchObject({ tipo: 'tarefa', titulo: 'Feira do bairro', data: '2026-11-16', area: 'Pessoal' })
    const gasto = trocarTipo(tarefa, 'gasto', AG, e)
    expect(gasto).toMatchObject({ tipo: 'gasto', titulo: 'Feira do bairro', valor: '45,00', data: '2026-11-16', envelopeId: 'env-mercado' })
    // O Rádio gasto/receita só troca o sinal, a categoria padrão e o envelope.
    const receita = trocarTipo(editar(gasto, { valor: '50' }), 'receita', AG, e)
    expect(receita).toMatchObject({ tipo: 'receita', valor: '50', titulo: 'Feira do bairro', categoria: 'Renda', envelopeId: '' })
    expect(trocarTipo(receita, 'gasto', AG, e)).toMatchObject({ tipo: 'gasto', valor: '50', categoria: 'Alimentação', envelopeId: 'env-mercado' })
  })

  it('o chip Gasto num texto de receita vira receita', () => {
    const e = estadoInicial('cheio')
    expect(trocarTipo(novoRascunho('recebi 1600 da bolsa', 'texto', AG, e, 'tarefa'), 'gasto', AG, e).tipo).toBe('receita')
  })

  it('evento que termina à meia-noite pode ser confirmado', () => {
    const r = novoRascunho('reunião amanhã das 22h à meia-noite', 'texto', AG, estadoInicial('cheio'))
    expect(r.horaFim).toBe('00:00')
    expect(faltando(r)).toBeUndefined()
  })

  it('quando: relativo perto de hoje, data por extenso longe', () => {
    expect(quando('2026-11-18', '2026-11-17', '10:00', '11:00')).toEqual({ titulo: 'Amanhã, 10:00–11:00', descricao: 'quarta, 18/11' })
    expect(quando('2026-11-27', '2026-11-17')).toEqual({ titulo: 'Sexta, 27/11', descricao: 'daqui a 10 dias' })
  })
})
