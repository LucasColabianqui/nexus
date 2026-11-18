import type { Acao } from './acoes'
import { atualizarItem, type Demo, type Versionado } from './tipos'

export interface Envelope {
  id: string
  nome: string
  limiteCentavos: number
}

export interface Lancamento extends Versionado {
  descricao: string
  categoria: string
  envelopeId?: string
  /** Negativo = gasto. */
  valorCentavos: number
  data: string
  hora?: string
  origem: 'manual' | 'voz' | 'importacao' | 'assistente'
  /** Identificador do banco (FITID do OFX): o mesmo lançamento não entra duas vezes. */
  idExterno?: string
  /** Quando foi lançado no Nexus (ISO). O Jogador só dá XP ao gasto lançado no próprio dia. */
  criadoEm?: string
  /**
   * 'cartao': compra no cartão de crédito (veio da fatura importada). É gasto, entra em Despesas e nos envelopes,
   * mas o dinheiro só sai da conta quando a fatura é paga: não mexe no Saldo.
   */
  meio?: 'cartao'
}

/** Categoria do pagamento da fatura (o previsto e o que sai da conta). */
export const CATEGORIA_FATURA = 'Cartão de crédito'
const ehPagamentoDeFatura = (l: Lancamento) => l.categoria === CATEGORIA_FATURA && l.meio !== 'cartao' && l.valorCentavos < 0

export interface EstadoFinancas {
  lancamentos: Lancamento[]
  envelopes: Envelope[]
  /** Última importação de extrato. `em` (ISO) é a hora da última que deu certo: o "atualizado em" do fólio. */
  importacao: { estado: 'ok' | 'erro'; arquivo?: string; mensagem?: string; em?: string }
  /** Saldo da conta no fim de um dia (o fechamento do mês anterior). O Saldo de hoje soma os lançamentos depois dele. */
  saldoInicial: { valorCentavos: number; data: string }
  /** Reserva de emergência: quanto está guardado e a meta, em meses de gastos fixos. */
  reserva: { guardadoCentavos: number; metaMeses: number }
}

export type AcaoFinancas =
  | { tipo: 'financas/lancar'; lancamento: Lancamento }
  | { tipo: 'financas/atualizar'; id: string; patch: Partial<Lancamento> }
  /** Apaga de vez. Só para desfazer um lançamento recém-criado. */
  | { tipo: 'financas/excluir'; id: string }
  | { tipo: 'financas/importacao'; estado: EstadoFinancas['importacao']['estado']; arquivo?: string; mensagem?: string }
  /**
   * Extrato confirmado: entram todos os lançamentos de uma vez (os ids que já existem ficam de fora) e a importação fica ok.
   * Não é "gasto registrado no dia": o Jogador não deve dar XP por ela.
   */
  | { tipo: 'financas/importar'; lancamentos: Lancamento[]; arquivo: string; em: string }
  /** Desfazer da importação: tira os lançamentos que ela trouxe e volta a importação de antes. */
  | { tipo: 'financas/desfazerImportacao'; ids: string[]; anterior: EstadoFinancas['importacao'] }

export function reduzirFinancas(s: EstadoFinancas, a: Acao): EstadoFinancas {
  switch (a.tipo) {
    case 'financas/lancar':
      return s.lancamentos.some((l) => l.id === a.lancamento.id) ? s : { ...s, lancamentos: [a.lancamento, ...s.lancamentos] }
    case 'financas/atualizar':
      return { ...s, lancamentos: atualizarItem(s.lancamentos, a.id, a.patch) }
    case 'financas/excluir':
      return { ...s, lancamentos: s.lancamentos.filter((l) => l.id !== a.id) }
    case 'financas/importacao':
      // A hora da última importação que deu certo continua valendo depois de um arquivo ruim.
      return { ...s, importacao: { estado: a.estado, arquivo: a.arquivo, mensagem: a.mensagem, em: s.importacao.em } }
    case 'financas/importar': {
      const ids = new Set(s.lancamentos.map((l) => l.id))
      const novos = a.lancamentos.filter((l) => !ids.has(l.id))
      return { ...s, lancamentos: [...novos, ...s.lancamentos], importacao: { estado: 'ok', arquivo: a.arquivo, em: a.em } }
    }
    case 'financas/desfazerImportacao': {
      const ids = new Set(a.ids)
      return { ...s, lancamentos: s.lancamentos.filter((l) => !ids.has(l.id)), importacao: a.anterior }
    }
    default:
      return s
  }
}

/** Envelope sugerido para uma categoria (o mesmo nome, quando existe). */
export function envelopeDaCategoria(s: EstadoFinancas, categoria: string): Envelope | undefined {
  const c = categoria.toLowerCase()
  return s.envelopes.find((e) => e.nome.toLowerCase() === c)
}

// ---------------------------------------------------------------- contas do mês (o resumo, os envelopes e a reserva saem daqui)

/** Categorias que contam como gasto fixo (a base da reserva de emergência). */
export const CATEGORIAS_FIXAS = ['Moradia']

/** 'YYYY-MM' de uma data 'YYYY-MM-DD'. */
export const mesDe = (iso: string) => iso.slice(0, 7)

/** Último dia do mês de uma data: '2026-11-17' → '2026-11-30'. */
export function fimDoMes(iso: string): string {
  const [a, m] = iso.split('-').map(Number)
  return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10)
}

/** Do mais novo para o mais antigo (data e hora); empates mantêm a ordem da lista, em que o mais novo vem antes. */
export function ordenarLancamentos(lista: Lancamento[]): Lancamento[] {
  return [...lista].sort((a, b) => b.data.localeCompare(a.data) || (b.hora ?? '').localeCompare(a.hora ?? ''))
}

export interface ResumoDoMes {
  /** 'YYYY-MM' */
  mes: string
  /** 'YYYY-MM-DD' do último dia do mês (a data da Previsão). */
  fim: string
  /** Lançamentos do mês até hoje, do mais novo para o mais antigo. */
  lancamentos: Lancamento[]
  /** Lançamentos depois de hoje até o fim do mês (fatura, contas agendadas), do mais próximo para o mais distante. */
  previstos: Lancamento[]
  /** Soma das entradas do mês até hoje (positiva). */
  receitasCentavos: number
  /** Soma das saídas do mês até hoje (negativa). */
  despesasCentavos: number
  nReceitas: number
  nDespesas: number
  /** Receitas + despesas do mês: o total da tabela. */
  saldoDoMesCentavos: number
  /** O que veio de antes do mês (o saldo inicial e o que aconteceu entre ele e o dia 1º). */
  anteriorCentavos: number
  /** Disponível hoje: o saldo inicial mais tudo o que aconteceu depois dele até hoje. */
  saldoCentavos: number
  /** Saldo de hoje mais os previstos até o fim do mês. */
  previsaoCentavos: number
}

export function resumoDoMes(s: EstadoFinancas, hoje: string): ResumoDoMes {
  const mes = mesDe(hoje)
  const fim = fimDoMes(hoje)
  const doMes = s.lancamentos.filter((l) => mesDe(l.data) === mes)
  const ate = doMes.filter((l) => l.data <= hoje)
  // A fatura prevista sai da previsão quando o pagamento de verdade do mês já entrou (pelo extrato da conta).
  const faturaPaga = ate.some(ehPagamentoDeFatura)
  const previstos = [...doMes.filter((l) => l.data > hoje && !(faturaPaga && ehPagamentoDeFatura(l)))].sort((a, b) => a.data.localeCompare(b.data))
  // Com as compras do cartão importadas, elas são o gasto; pagar a fatura é só levar o dinheiro da conta ao cartão.
  // Contar as duas coisas em Despesas seria contar as mesmas compras duas vezes.
  const temComprasNoCartao = s.lancamentos.some((l) => l.meio === 'cartao')
  const receitas = ate.filter((l) => l.valorCentavos > 0)
  const despesas = ate.filter((l) => l.valorCentavos < 0 && !(temComprasNoCartao && ehPagamentoDeFatura(l)))
  const soma = (lista: Lancamento[]) => lista.reduce((t, l) => t + l.valorCentavos, 0)
  const receitasCentavos = soma(receitas)
  const despesasCentavos = soma(despesas)
  // O Saldo é o dinheiro da conta: a compra no cartão só sai dele na fatura.
  const desdeOInicial = s.lancamentos.filter((l) => l.data > s.saldoInicial.data && l.data <= hoje && l.meio !== 'cartao')
  const saldoCentavos = s.saldoInicial.valorCentavos + soma(desdeOInicial)
  const saldoDoMesCentavos = receitasCentavos + despesasCentavos
  return {
    mes,
    fim,
    lancamentos: ordenarLancamentos(ate),
    previstos,
    receitasCentavos,
    despesasCentavos,
    nReceitas: receitas.length,
    nDespesas: despesas.length,
    saldoDoMesCentavos,
    // O que veio de antes: o saldo menos o que o mês moveu na conta (as compras no cartão não moveram).
    anteriorCentavos: saldoCentavos - soma(ate.filter((l) => l.meio !== 'cartao')),
    saldoCentavos,
    previsaoCentavos: saldoCentavos + soma(previstos),
  }
}

export interface UsoDoEnvelope {
  envelope: Envelope
  /** Quanto saiu do envelope no mês até hoje (positivo; estornos descontam). */
  gastoCentavos: number
}

/** Gasto de cada envelope no mês, somando os lançamentos ligados a ele (envelopeId). */
export function usoDosEnvelopes(s: EstadoFinancas, hoje: string): UsoDoEnvelope[] {
  const mes = mesDe(hoje)
  return s.envelopes.map((envelope) => {
    const saidas = s.lancamentos
      .filter((l) => l.envelopeId === envelope.id && mesDe(l.data) === mes && l.data <= hoje)
      .reduce((t, l) => t - l.valorCentavos, 0)
    return { envelope, gastoCentavos: Math.max(0, saidas) }
  })
}

export interface CoberturaDaReserva {
  guardadoCentavos: number
  /** Gastos fixos do mês (categorias de CATEGORIAS_FIXAS, o mês inteiro, previstos incluídos). */
  fixosCentavos: number
  /** Meses que o guardado cobre, com uma casa decimal para baixo (nunca promete mais do que tem). Indefinido sem gasto fixo. */
  meses?: number
  metaMeses: number
}

export function coberturaDaReserva(s: EstadoFinancas, hoje: string): CoberturaDaReserva {
  const mes = mesDe(hoje)
  const fixosCentavos = s.lancamentos
    .filter((l) => mesDe(l.data) === mes && l.valorCentavos < 0 && CATEGORIAS_FIXAS.includes(l.categoria))
    .reduce((t, l) => t - l.valorCentavos, 0)
  const { guardadoCentavos, metaMeses } = s.reserva
  const meses = fixosCentavos > 0 ? Math.floor((guardadoCentavos / fixosCentavos) * 10 + 1e-9) / 10 : undefined
  return { guardadoCentavos, fixosCentavos, meses, metaMeses }
}

// ---------------------------------------------------------------- dados de exemplo (Figma, página 05 · Finanças)
//
// Os números do Figma não fecham entre si (Despesas de R$ 1.060,00 com R$ 850,00 de aluguel e R$ 785,00 nos envelopes).
// Aqui tudo sai da soma dos lançamentos. Os números do Figma valem DEPOIS do fluxo B ("gastei 45 no mercado", 17/11),
// que não está nos dados: ele entra pela captura.
//   Lançamentos   22 até hoje (23 com o do fluxo B, como no Figma) + 1 previsto (fatura, 25/11)
//   Receitas      + R$ 2.300,00  bolsa 1.600 + freelas 450 e 250 (Figma: igual)
//   Despesas      − R$ 1.852,40  (− R$ 1.897,40 com o fluxo B; Figma: − R$ 1.060,00, que não cabe)
//   Saldo do mês  R$ 447,60      receitas + despesas (R$ 402,60 com o fluxo B)
//   Saldo         R$ 1.285,00    R$ 837,40 de outubro + saldo do mês (R$ 1.240,00 com o fluxo B, como no Figma)
//   Previsão      R$ 425,00      saldo − fatura de R$ 860,00 em 25/11 (R$ 380,00 com o fluxo B, como no Figma)
//   Envelopes     Mercado R$ 330,00 de R$ 500,00 (R$ 375,00 com o fluxo B, como no Figma),
//                 Transporte R$ 180,00 de R$ 200,00 (perto do limite), Lazer R$ 230,00 de R$ 200,00 (acima)
//   Reserva       R$ 2.400,00 ÷ gastos fixos de R$ 1.000,00 (aluguel, internet e luz) = 2,4 de 6 meses
//                 (Figma: R$ 4.800,00 para os mesmos 2,4 meses, o que pediria R$ 2.000,00 de gastos fixos)

const l = (
  id: string,
  descricao: string,
  categoria: string,
  valorCentavos: number,
  data: string,
  envelopeId?: string,
  origem: Lancamento['origem'] = 'manual',
): Lancamento => ({
  id,
  versao: 1,
  descricao,
  categoria,
  valorCentavos,
  data,
  envelopeId,
  origem,
})

/** 17/11 às 09:12 em Recife: a última importação do extrato ("atualizado em 17/11 às 09:12"). */
const IMPORTADO_EM = '2026-11-17T12:12:00.000Z'

export function financasDeExemplo(demo: Demo): EstadoFinancas {
  const banco: Lancamento['origem'] = 'importacao'
  return {
    envelopes: [
      { id: 'env-mercado', nome: 'Mercado', limiteCentavos: 50000 },
      { id: 'env-transporte', nome: 'Transporte', limiteCentavos: 20000 },
      { id: 'env-lazer', nome: 'Lazer', limiteCentavos: 20000 },
    ],
    lancamentos:
      demo === 'vazio'
        ? []
        : [
            l('l-uber', 'Uber', 'Transporte', -1890, '2026-11-15', 'env-transporte'),
            l('l-farmacia', 'Farmácia São João', 'Saúde', -6240, '2026-11-12'),
            l('l-bolsa', 'Estágio · bolsa', 'Renda', 160000, '2026-11-05'),
            l('l-aluguel', 'Aluguel', 'Moradia', -85000, '2026-11-03'),
            // Receitas: "bolsa e freelas".
            l('l-freela-padaria', 'Freela · site da padaria', 'Renda', 45000, '2026-11-10', undefined, banco),
            l('l-freela-brecho', 'Freela · logo do brechó', 'Renda', 25000, '2026-11-16'),
            // Gastos fixos (Moradia): R$ 1.000,00 no mês, a base da reserva.
            l('l-internet', 'Internet', 'Moradia', -9990, '2026-11-10', undefined, banco),
            l('l-luz', 'Conta de luz', 'Moradia', -5010, '2026-11-12', undefined, banco),
            // Envelope Transporte: R$ 180,00 de R$ 200,00 (com o Uber).
            l('l-vem-1', 'Recarga VEM', 'Transporte', -6000, '2026-11-03', 'env-transporte', banco),
            l('l-99-1', '99 · corrida', 'Transporte', -1930, '2026-11-07', 'env-transporte', banco),
            l('l-vem-2', 'Recarga VEM', 'Transporte', -6000, '2026-11-11', 'env-transporte', banco),
            l('l-99-2', '99 · corrida', 'Transporte', -2180, '2026-11-14', 'env-transporte', banco),
            // Envelope Lazer: R$ 230,00 de R$ 200,00.
            l('l-cinema', 'Cinema', 'Lazer', -3800, '2026-11-01', 'env-lazer', banco),
            l('l-show', 'Show no Marco Zero', 'Lazer', -8000, '2026-11-07', 'env-lazer', banco),
            l('l-bar', 'Bar com a turma', 'Lazer', -7200, '2026-11-13', 'env-lazer', banco),
            l('l-boliche', 'Boliche', 'Lazer', -4000, '2026-11-16', 'env-lazer'),
            // Envelope Mercado: R$ 330,00 de R$ 500,00 (R$ 375,00 depois do fluxo B).
            l('l-atacadao-1', 'Atacadão', 'Alimentação', -14870, '2026-11-02', 'env-mercado', banco),
            l('l-hortifruti', 'Hortifruti', 'Alimentação', -3640, '2026-11-06', 'env-mercado', banco),
            l('l-feira', 'Feira de Casa Amarela', 'Alimentação', -4130, '2026-11-08', 'env-mercado', banco),
            l('l-atacadao-2', 'Atacadão', 'Alimentação', -10360, '2026-11-14', 'env-mercado', banco),
            // Sem envelope.
            l('l-ru', 'Restaurante universitário', 'Alimentação', -3200, '2026-11-04', undefined, banco),
            l('l-xerox', 'Xerox · listas de exercícios', 'Educação', -1800, '2026-11-09', undefined, banco),
            // Previsto: entra na Previsão em 30/11, não no Saldo de hoje.
            l('l-fatura', 'Fatura do cartão', 'Cartão de crédito', -86000, '2026-11-25'),
          ],
    importacao:
      demo === 'erro'
        ? { estado: 'erro', arquivo: 'extrato-outubro.ofx', mensagem: 'O arquivo extrato-outubro.ofx não tem lançamentos legíveis.', em: IMPORTADO_EM }
        : demo === 'vazio'
          ? { estado: 'ok' }
          : { estado: 'ok', arquivo: 'extrato-novembro.ofx', em: IMPORTADO_EM },
    saldoInicial: { valorCentavos: demo === 'vazio' ? 0 : 83740, data: '2026-10-31' },
    reserva: { guardadoCentavos: 240000, metaMeses: 6 },
  }
}
