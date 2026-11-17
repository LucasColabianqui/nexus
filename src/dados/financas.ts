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
}

export interface EstadoFinancas {
  lancamentos: Lancamento[]
  envelopes: Envelope[]
  importacao: { estado: 'ok' | 'erro'; arquivo?: string; mensagem?: string }
}

export type AcaoFinancas =
  | { tipo: 'financas/lancar'; lancamento: Lancamento }
  | { tipo: 'financas/atualizar'; id: string; patch: Partial<Lancamento> }
  /** Apaga de vez. Só para desfazer um lançamento recém-criado. */
  | { tipo: 'financas/excluir'; id: string }
  | { tipo: 'financas/importacao'; estado: EstadoFinancas['importacao']['estado']; arquivo?: string; mensagem?: string }

export function reduzirFinancas(s: EstadoFinancas, a: Acao): EstadoFinancas {
  switch (a.tipo) {
    case 'financas/lancar':
      return s.lancamentos.some((l) => l.id === a.lancamento.id) ? s : { ...s, lancamentos: [a.lancamento, ...s.lancamentos] }
    case 'financas/atualizar':
      return { ...s, lancamentos: atualizarItem(s.lancamentos, a.id, a.patch) }
    case 'financas/excluir':
      return { ...s, lancamentos: s.lancamentos.filter((l) => l.id !== a.id) }
    case 'financas/importacao':
      return { ...s, importacao: { estado: a.estado, arquivo: a.arquivo, mensagem: a.mensagem } }
    default:
      return s
  }
}

/** Envelope sugerido para uma categoria (o mesmo nome, quando existe). */
export function envelopeDaCategoria(s: EstadoFinancas, categoria: string): Envelope | undefined {
  const c = categoria.toLowerCase()
  return s.envelopes.find((e) => e.nome.toLowerCase() === c)
}

// ---------------------------------------------------------------- dados de exemplo (Figma, página 05 · Finanças)
// O módulo Finanças ainda não foi construído: aqui só o necessário para a captura de gasto.

const l = (id: string, descricao: string, categoria: string, valorCentavos: number, data: string, envelopeId?: string): Lancamento => ({
  id,
  versao: 1,
  descricao,
  categoria,
  valorCentavos,
  data,
  envelopeId,
  origem: 'manual',
})

export function financasDeExemplo(demo: Demo): EstadoFinancas {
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
          ],
    importacao: demo === 'erro' ? { estado: 'erro', arquivo: 'extrato-outubro.ofx', mensagem: 'O arquivo não tem lançamentos legíveis.' } : { estado: 'ok' },
  }
}
