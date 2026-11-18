import { describe, expect, it } from 'vitest'
import { estadoDoLimite } from '../../componentes/Progresso'
import { coberturaDaReserva, financasDeExemplo, fimDoMes, reduzirFinancas, resumoDoMes, usoDosEnvelopes, type EstadoFinancas, type Lancamento } from '../../dados/financas'
import { dinheiro } from '../../dados/formato'
import { lancamentosParaImportar, prepararImportacao } from './importar'
import { mensagemDoLimite } from './textos'

const HOJE = '2026-11-17'
/** O gasto do fluxo B ("gastei 45 no mercado"), como a captura cria. */
const FLUXO_B: Lancamento = { id: 'l-b', versao: 1, descricao: 'Mercado', categoria: 'Alimentação', envelopeId: 'env-mercado', valorCentavos: -4500, data: HOJE, hora: '14:32', origem: 'voz' }

const exemplo = () => financasDeExemplo('cheio')
const comFluxoB = () => reduzirFinancas(exemplo(), { tipo: 'financas/lancar', lancamento: FLUXO_B })

describe('dados de exemplo conciliados (o resumo sai da soma dos lançamentos)', () => {
  it('antes do fluxo B: 22 lançamentos até hoje, 1 previsto', () => {
    const r = resumoDoMes(exemplo(), HOJE)
    expect(r.lancamentos).toHaveLength(22)
    expect(r.previstos.map((l) => l.id)).toEqual(['l-fatura'])
    expect(r).toMatchObject({
      mes: '2026-11',
      fim: '2026-11-30',
      receitasCentavos: 230000,
      despesasCentavos: -185240,
      nReceitas: 3,
      nDespesas: 19,
      saldoDoMesCentavos: 44760,
      anteriorCentavos: 83740,
      saldoCentavos: 128500,
      previsaoCentavos: 42500,
    })
  })

  it('depois do fluxo B: os números do Figma (Saldo R$ 1.240,00, Receitas + R$ 2.300,00, Previsão R$ 380,00, 23 lançamentos)', () => {
    const r = resumoDoMes(comFluxoB(), HOJE)
    expect(r.lancamentos).toHaveLength(23)
    expect(r.lancamentos[0].id).toBe('l-b')
    expect(dinheiro(r.saldoCentavos)).toBe('R$ 1.240,00')
    expect(dinheiro(r.receitasCentavos, { sinal: true })).toBe('+ R$ 2.300,00')
    expect(dinheiro(r.despesasCentavos)).toBe('− R$ 1.897,40')
    expect(dinheiro(r.previsaoCentavos)).toBe('R$ 380,00')
    expect(r.saldoDoMesCentavos).toBe(r.receitasCentavos + r.despesasCentavos)
    expect(r.saldoCentavos).toBe(83740 + r.saldoDoMesCentavos)
  })

  it('tabela do mais novo para o mais antigo; empate no dia mantém o mais novo antes', () => {
    const r = resumoDoMes(comFluxoB(), HOJE)
    const datas = r.lancamentos.map((l) => l.data)
    expect(datas).toEqual([...datas].sort().reverse())
    expect(r.lancamentos.slice(0, 3).map((l) => l.descricao)).toEqual(['Mercado', 'Freela · logo do brechó', 'Boliche'])
  })

  it('os ids que a captura, o assistente e os testes usam continuam lá', () => {
    const e = exemplo()
    expect(e.envelopes.map((x) => x.id)).toEqual(['env-mercado', 'env-transporte', 'env-lazer'])
    for (const id of ['l-uber', 'l-farmacia', 'l-bolsa', 'l-aluguel']) expect(e.lancamentos.some((l) => l.id === id)).toBe(true)
    expect(e.lancamentos.find((l) => l.id === 'l-uber')).toMatchObject({ descricao: 'Uber', valorCentavos: -1890, data: '2026-11-15', envelopeId: 'env-transporte' })
    // Só o Uber tem "uber" na descrição ou na categoria (a busca conta com isso).
    expect(e.lancamentos.filter((l) => `${l.descricao} ${l.categoria}`.toLowerCase().includes('uber'))).toHaveLength(1)
    // O Mercado Bom Preço de 17/11 não está nos dados: vem do fluxo B.
    expect(e.lancamentos.some((l) => l.data === HOJE)).toBe(false)
  })

  it('vazio: nenhum lançamento, resumo zerado', () => {
    const r = resumoDoMes(financasDeExemplo('vazio'), HOJE)
    expect(r).toMatchObject({ lancamentos: [], previstos: [], receitasCentavos: 0, despesasCentavos: 0, saldoCentavos: 0, previsaoCentavos: 0 })
  })

  it('saldo inicial: o que é de antes dele já está nele; lançamentos de outro mês não entram no mês', () => {
    const e: EstadoFinancas = {
      ...exemplo(),
      lancamentos: [
        { ...FLUXO_B, id: 'out', data: '2026-10-20', valorCentavos: -9999 },
        { ...FLUXO_B, id: 'dez', data: '2026-12-02', valorCentavos: -5000 },
      ],
    }
    const r = resumoDoMes(e, HOJE)
    expect(r.lancamentos).toEqual([])
    expect(r.previstos).toEqual([])
    expect(r.saldoCentavos).toBe(83740)
  })

  it('fim do mês', () => {
    expect(fimDoMes('2026-11-17')).toBe('2026-11-30')
    expect(fimDoMes('2028-02-03')).toBe('2028-02-29')
    expect(fimDoMes('2026-12-31')).toBe('2026-12-31')
  })
})

describe('envelopes', () => {
  const uso = (e: EstadoFinancas) => Object.fromEntries(usoDosEnvelopes(e, HOJE).map((u) => [u.envelope.nome, u.gastoCentavos]))

  it('somam os lançamentos ligados a cada um no mês: Mercado R$ 330,00 → R$ 375,00 com o fluxo B', () => {
    expect(uso(exemplo())).toEqual({ Mercado: 33000, Transporte: 18000, Lazer: 23000 })
    expect(uso(comFluxoB())).toEqual({ Mercado: 37500, Transporte: 18000, Lazer: 23000 })
  })

  it('Normal, Perto do limite (faltam R$ 20,00) e Acima do limite (em R$ 30,00)', () => {
    const textos = usoDosEnvelopes(comFluxoB(), HOJE).map(({ envelope: e, gastoCentavos: g }) => {
      const estado = estadoDoLimite(g, e.limiteCentavos)
      return [e.nome, estado, mensagemDoLimite(estado, g, e.limiteCentavos)]
    })
    expect(textos).toEqual([
      ['Mercado', 'normal', undefined],
      ['Transporte', 'perto', 'Perto do limite: faltam R$ 20,00'],
      ['Lazer', 'acima', 'Acima do limite em R$ 30,00'],
    ])
    expect(mensagemDoLimite('perto', 20000, 20000)).toBe('No limite: não sobra nada')
  })

  it('previstos e outros meses não contam; estorno desconta; nunca fica negativo', () => {
    const e = exemplo()
    const mais = (l: Partial<Lancamento>) => reduzirFinancas(e, { tipo: 'financas/lancar', lancamento: { ...FLUXO_B, id: String(Math.random()), ...l } })
    expect(uso(mais({ data: '2026-11-20' })).Mercado).toBe(33000)
    expect(uso(mais({ data: '2026-10-31' })).Mercado).toBe(33000)
    expect(uso(mais({ valorCentavos: 3000 })).Mercado).toBe(30000)
    expect(uso(mais({ valorCentavos: 99999 })).Mercado).toBe(0)
  })
})

describe('reserva de emergência', () => {
  it('R$ 2.400,00 ÷ gastos fixos de R$ 1.000,00 (aluguel, internet e luz) = 2,4 de 6 meses', () => {
    expect(coberturaDaReserva(exemplo(), HOJE)).toEqual({ guardadoCentavos: 240000, fixosCentavos: 100000, meses: 2.4, metaMeses: 6 })
  })

  it('arredonda para baixo; sem gasto fixo, não há meses', () => {
    const e = { ...exemplo(), reserva: { guardadoCentavos: 299999, metaMeses: 6 } }
    expect(coberturaDaReserva(e, HOJE).meses).toBe(2.9)
    expect(coberturaDaReserva(financasDeExemplo('vazio'), HOJE).meses).toBeUndefined()
  })
})

describe('ações da fatia', () => {
  it('lancar e excluir (o Desfazer da captura e do assistente) continuam iguais', () => {
    const e = comFluxoB()
    expect(e.lancamentos[0]).toBe(FLUXO_B)
    expect(reduzirFinancas(e, { tipo: 'financas/lancar', lancamento: FLUXO_B })).toBe(e)
    expect(reduzirFinancas(e, { tipo: 'financas/excluir', id: 'l-b' }).lancamentos).toEqual(exemplo().lancamentos)
  })

  it('importar põe todos de uma vez, sem repetir id, e marca a hora; desfazer tira e volta a importação de antes', () => {
    const e = financasDeExemplo('erro')
    const novos: Lancamento[] = [
      { ...FLUXO_B, id: 'i1', origem: 'importacao' },
      { ...FLUXO_B, id: 'l-uber', origem: 'importacao' },
    ]
    const depois = reduzirFinancas(e, { tipo: 'financas/importar', lancamentos: novos, arquivo: 'extrato.ofx', em: '2026-11-17T17:40:00.000Z' })
    expect(depois.lancamentos).toHaveLength(e.lancamentos.length + 1)
    expect(depois.importacao).toEqual({ estado: 'ok', arquivo: 'extrato.ofx', em: '2026-11-17T17:40:00.000Z' })
    const volta = reduzirFinancas(depois, { tipo: 'financas/desfazerImportacao', ids: ['i1'], anterior: e.importacao })
    expect(volta.lancamentos).toEqual(e.lancamentos)
    expect(volta.importacao).toEqual(e.importacao)
  })

  it('arquivo ruim marca o erro e mantém a hora da última importação que deu certo', () => {
    const e = reduzirFinancas(exemplo(), { tipo: 'financas/importacao', estado: 'erro', arquivo: 'x.csv', mensagem: 'O arquivo x.csv não tem lançamentos legíveis.' })
    expect(e.importacao).toEqual({ estado: 'erro', arquivo: 'x.csv', mensagem: 'O arquivo x.csv não tem lançamentos legíveis.', em: '2026-11-17T12:12:00.000Z' })
  })

  it('?estado=erro já começa com a importação falha (e com os lançamentos)', () => {
    const e = financasDeExemplo('erro')
    expect(e.importacao).toMatchObject({ estado: 'erro', arquivo: 'extrato-outubro.ofx', mensagem: 'O arquivo extrato-outubro.ofx não tem lançamentos legíveis.' })
    expect(e.lancamentos).toHaveLength(exemplo().lancamentos.length)
  })
})

describe('prévia da importação', () => {
  let n = 0
  const id = () => `n${++n}`

  it('categoria e envelope pelas palavras; repetidos (FITID ou data + valor + descrição) e outros meses ficam escritos', () => {
    const e: EstadoFinancas = { ...exemplo(), lancamentos: [...exemplo().lancamentos, { ...FLUXO_B, id: 'com-fitid', idExterno: 'F9' }] }
    const p = prepararImportacao(
      e,
      'extrato.csv',
      [
        { data: '2026-11-15', descricao: 'Uber', valorCentavos: -1890 },
        { data: '2026-11-16', descricao: 'Uber *Trip', valorCentavos: -2200 },
        { data: '2026-11-16', descricao: 'Supermercado Bom Preço', valorCentavos: -6290 },
        { data: '2026-11-16', descricao: 'Bar do Cuscuz', valorCentavos: -3000 },
        { data: '2026-11-16', descricao: 'Pix recebido monitoria', valorCentavos: 12000 },
        { data: '2026-11-17', descricao: 'Qualquer coisa', valorCentavos: -100, idExterno: 'F9' },
        { data: '2026-10-30', descricao: 'Farmácia', valorCentavos: -1400 },
      ],
      2,
      '2026-11',
      id,
    )
    expect(p).toMatchObject({ lidos: 7, repetidos: 2, ignorados: 2, deOutrosMeses: 1, periodo: { de: '2026-10-30', ate: '2026-11-16' }, entradasCentavos: 12000, saidasCentavos: -12890 })
    const resumo = p.novos.map((l) => [l.descricao, l.categoria, l.envelopeId, l.origem])
    expect(resumo).toEqual([
      ['Pix recebido monitoria', 'Renda', undefined, 'importacao'],
      ['Bar do Cuscuz', 'Lazer', 'env-lazer', 'importacao'],
      ['Supermercado Bom Preço', 'Alimentação', 'env-mercado', 'importacao'],
      ['Uber *Trip', 'Transporte', 'env-transporte', 'importacao'],
      ['Farmácia', 'Saúde', undefined, 'importacao'],
    ])
  })

  it('duas linhas iguais no mesmo dia são dois lançamentos: só o que já existe uma vez fica de fora uma vez', () => {
    const recarga = { data: '2026-11-03', descricao: 'Recarga VEM', valorCentavos: -6000 }
    const p = prepararImportacao(exemplo(), 'x.csv', [recarga, recarga], 0, '2026-11', id)
    expect(p.repetidos).toBe(1)
    expect(p.novos).toHaveLength(1)
  })

  it('fluxo B e depois o extrato: o "Compra com cartão" de R$ 45 do mesmo dia parece o "Mercado" já registrado e fica de fora', () => {
    const p = prepararImportacao(
      comFluxoB(),
      'extrato.csv',
      [
        { data: HOJE, descricao: 'Compra com cartão', valorCentavos: -4500 },
        { data: HOJE, descricao: 'Padaria', valorCentavos: -1200 },
      ],
      0,
      '2026-11',
      id,
    )
    expect(p.novos.map((l) => l.descricao)).toEqual(['Padaria'])
    expect(p.parecidos).toHaveLength(1)
    expect(p.parecidos[0].jaRegistrado.id).toBe('l-b')
    expect(p.parecidos[0].lancamento).toMatchObject({ descricao: 'Compra com cartão', valorCentavos: -4500, origem: 'importacao' })
    expect(p).toMatchObject({ repetidos: 0, saidasCentavos: -1200 })

    // Confirmado assim, o mês continua com os números do Figma (mais a padaria): o gasto não conta duas vezes.
    const depois = reduzirFinancas(comFluxoB(), { tipo: 'financas/importar', lancamentos: lancamentosParaImportar(p, false), arquivo: 'extrato.csv', em: 'x' })
    expect(resumoDoMes(depois, HOJE).saldoCentavos).toBe(124000 - 1200)
    expect(usoDosEnvelopes(depois, HOJE).find((u) => u.envelope.id === 'env-mercado')!.gastoCentavos).toBe(37500)
    // Se a pessoa pedir, entra também.
    expect(lancamentosParaImportar(p, true).map((l) => l.descricao).sort()).toEqual(['Compra com cartão', 'Padaria'])
  })

  it('parecido: um dia de diferença conta; dois não; outro valor não; o que veio do banco não; cada registro absorve um só', () => {
    const p = prepararImportacao(
      comFluxoB(),
      'extrato.csv',
      [
        { data: '2026-11-18', descricao: 'Compra 1', valorCentavos: -4500 },
        { data: '2026-11-18', descricao: 'Compra 2', valorCentavos: -4500 },
        { data: '2026-11-17', descricao: 'Outro valor', valorCentavos: -4600 },
        // Boliche (16/11, manual, − R$ 40,00) está a 3 dias: não é o mesmo.
        { data: '2026-11-19', descricao: 'Pagamento', valorCentavos: -4000 },
        // Atacadão (14/11, importado, − R$ 103,60): o que veio do banco só se repete pela descrição.
        { data: '2026-11-14', descricao: 'Compra Atacadao', valorCentavos: -10360 },
      ],
      0,
      '2026-11',
      id,
    )
    expect(p.parecidos.map((x) => x.lancamento.descricao)).toEqual(['Compra 1'])
    expect(p.novos.map((l) => l.descricao).sort()).toEqual(['Compra 2', 'Compra Atacadao', 'Outro valor', 'Pagamento'])
  })

  it('o que é igual de verdade (mesma descrição) continua "repetido", não "parecido"', () => {
    const p = prepararImportacao(comFluxoB(), 'x.csv', [{ data: HOJE, descricao: 'Mercado', valorCentavos: -4500 }], 0, '2026-11', id)
    expect(p).toMatchObject({ repetidos: 1, novos: [], parecidos: [] })
  })

  it('nada toca a loja: a prévia é só leitura', () => {
    const e = exemplo()
    const antes = JSON.stringify(e)
    prepararImportacao(e, 'x.csv', [{ data: HOJE, descricao: 'Café', valorCentavos: -700 }], 0, '2026-11', id)
    expect(JSON.stringify(e)).toBe(antes)
  })
})

describe('fatura do cartão e extrato da conta juntos (sem contar as compras duas vezes)', () => {
  const importar = (s: EstadoFinancas, arquivo: string, lidos: Parameters<typeof prepararImportacao>[2]) => {
    let n = 0
    const p = prepararImportacao(s, arquivo, lidos, 0, '2026-11', () => `l-imp-${arquivo}-${n++}`)
    return reduzirFinancas(s, { tipo: 'financas/importar', lancamentos: lancamentosParaImportar(p, true), arquivo, em: `${HOJE}T15:00:00.000Z` })
  }

  it('as compras do cartão entram em Despesas e nos envelopes, mas o Saldo só muda com a fatura', () => {
    const antes = resumoDoMes(exemplo(), HOJE)
    const e = importar(exemplo(), 'cartao.csv', [{ data: '2026-11-10', descricao: 'Uber Trip', valorCentavos: -2000, cartao: true }])
    const r = resumoDoMes(e, HOJE)
    expect(e.lancamentos.find((l) => l.descricao === 'Uber Trip')?.meio).toBe('cartao')
    expect(r.despesasCentavos).toBe(antes.despesasCentavos - 2000)
    expect(r.saldoCentavos).toBe(antes.saldoCentavos)
    // A fatura prevista continua na Previsão: é quando o dinheiro sai da conta.
    expect(r.previsaoCentavos).toBe(antes.previsaoCentavos)
    expect(r.anteriorCentavos).toBe(antes.anteriorCentavos)
  })

  it('o pagamento da fatura no extrato da conta não é gasto novo e tira a fatura prevista da Previsão', () => {
    const comCartao = importar(exemplo(), 'cartao.csv', [{ data: '2026-11-10', descricao: 'Uber Trip', valorCentavos: -2000, cartao: true }])
    const antes = resumoDoMes(comCartao, HOJE)
    const e = importar(comCartao, 'conta.ofx', [{ data: '2026-11-16', descricao: 'PAGAMENTO DE FATURA', valorCentavos: -86000 }])
    const pago = e.lancamentos.find((l) => l.descricao.toLowerCase().includes('fatura') && l.origem === 'importacao')!
    expect(pago.categoria).toBe('Cartão de crédito')
    expect(pago.envelopeId).toBeUndefined()
    const r = resumoDoMes(e, HOJE)
    expect(r.despesasCentavos).toBe(antes.despesasCentavos)
    expect(r.saldoCentavos).toBe(antes.saldoCentavos - 86000)
    expect(r.previstos.map((l) => l.id)).toEqual([])
    expect(r.previsaoCentavos).toBe(antes.previsaoCentavos)
  })
})
