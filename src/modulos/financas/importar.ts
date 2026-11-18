/**
 * Do extrato lido à prévia que pede confirmação: categoria e envelope sugeridos, o que já existe fica de fora
 * e nada toca a loja. Só o Confirmar despacha `financas/importar`.
 */
import { lerCategoria } from '../../assistente/entender'
import { CATEGORIA_FATURA, envelopeDaCategoria, mesDe, ordenarLancamentos, type EstadoFinancas, type Lancamento } from '../../dados/financas'
import { novoId } from '../../dados/formato'
import type { LancamentoLido } from './extrato'

export interface PreviaImportacao {
  arquivo: string
  /** O que entra, do mais novo para o mais antigo, já com categoria e envelope. */
  novos: Lancamento[]
  /**
   * Parecem o mesmo gasto que a pessoa já registrou à mão, por voz ou pelo assistente (mesmo valor, até 1 dia de
   * diferença): o banco escreve "Compra com cartão" onde ela disse "mercado". Ficam de fora, a não ser que ela peça.
   */
  parecidos: { lancamento: Lancamento; jaRegistrado: Lancamento }[]
  /** Lidos no arquivo (com os repetidos). */
  lidos: number
  /** Já estavam no Nexus (mesmo FITID, ou mesma data, valor e descrição). */
  repetidos: number
  /** Linhas com cara de lançamento que não deu para ler. */
  ignorados: number
  /** Dos novos, quantos são de outros meses (ficam guardados; a tela mostra só o mês atual). */
  deOutrosMeses: number
  /** Primeira e última data dos novos. */
  periodo?: { de: string; ate: string }
  entradasCentavos: number
  saidasCentavos: number
}

/** Até quantos dias entre o registro à mão e o lançamento do banco ainda contam como o mesmo gasto. */
export const DIAS_DE_TOLERANCIA = 1

const normalizar = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim()
const chave = (l: { data: string; valorCentavos: number; descricao: string }) => `${l.data}|${l.valorCentavos}|${normalizar(l.descricao)}`

/** Categoria e envelope de um lançamento do banco, pelas mesmas palavras que o assistente entende ("uber", "mercado"). */
export function classificar(estado: EstadoFinancas, descricao: string, valorCentavos: number): { categoria: string; envelopeId?: string } {
  const receita = valorCentavos > 0
  // Na conta, o pagamento da fatura: não é gasto novo (as compras dela são), fica na categoria da fatura, sem envelope.
  if (!receita && /\bfatura\b|pag(amento|to)?\.? (do |de )?cartao/.test(normalizar(descricao))) return { categoria: CATEGORIA_FATURA }
  const cat = lerCategoria(descricao, receita)
  if (receita) return { categoria: cat.categoria }
  const envelope = cat.envelope ? estado.envelopes.find((e) => e.nome === cat.envelope) : envelopeDaCategoria(estado, cat.categoria)
  return { categoria: cat.categoria, envelopeId: envelope?.id }
}

const diasEntre = (a: string, b: string) => Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000

export function prepararImportacao(
  estado: EstadoFinancas,
  arquivo: string,
  lidos: LancamentoLido[],
  ignorados: number,
  mes: string,
  criarId: () => string = () => novoId('l'),
): PreviaImportacao {
  // Cada lançamento que já existe só "absorve" um do arquivo: dois cafés iguais no mesmo dia são dois lançamentos.
  const livres = new Set(estado.lancamentos)
  const porExterno = new Map<string, Lancamento>()
  const porChave = new Map<string, Lancamento[]>()
  for (const l of estado.lancamentos) {
    if (l.idExterno) porExterno.set(l.idExterno, l)
    porChave.set(chave(l), [...(porChave.get(chave(l)) ?? []), l])
  }
  const externosNovos = new Set<string>()

  // 1ª passada: o que é exatamente o mesmo (FITID, ou data + valor + descrição).
  const restantes: LancamentoLido[] = []
  let repetidos = 0
  for (const x of lidos) {
    const porId = x.idExterno ? porExterno.get(x.idExterno) : undefined
    if (porId || (x.idExterno && externosNovos.has(x.idExterno))) {
      repetidos++
      if (porId) livres.delete(porId)
      continue
    }
    const mesmo = (porChave.get(chave(x)) ?? []).find((l) => livres.has(l))
    if (mesmo) {
      repetidos++
      livres.delete(mesmo)
      continue
    }
    if (x.idExterno) externosNovos.add(x.idExterno)
    restantes.push(x)
  }

  // 2ª passada: o mesmo valor que a pessoa registrou sem o banco (à mão, voz ou assistente), no mesmo dia ou perto.
  const novos: Lancamento[] = []
  const parecidos: PreviaImportacao['parecidos'] = []
  for (const x of restantes) {
    const lancamento: Lancamento = {
      id: criarId(),
      versao: 1,
      descricao: x.descricao,
      valorCentavos: x.valorCentavos,
      data: x.data,
      origem: 'importacao',
      ...classificar(estado, x.descricao, x.valorCentavos),
      ...(x.cartao ? { meio: 'cartao' as const } : {}),
      ...(x.idExterno ? { idExterno: x.idExterno } : {}),
    }
    const jaRegistrado = [...livres]
      .filter((l) => l.origem !== 'importacao' && l.valorCentavos === x.valorCentavos && diasEntre(l.data, x.data) <= DIAS_DE_TOLERANCIA)
      .sort((a, b) => diasEntre(a.data, x.data) - diasEntre(b.data, x.data))[0]
    if (jaRegistrado) {
      livres.delete(jaRegistrado)
      parecidos.push({ lancamento, jaRegistrado })
    } else novos.push(lancamento)
  }

  return {
    arquivo,
    // O banco manda do mais antigo para o mais novo: invertido, o empate no mesmo dia também fica do mais novo para o mais antigo.
    novos: ordenarLancamentos([...novos].reverse()),
    parecidos,
    lidos: lidos.length,
    repetidos,
    ignorados,
    ...resumirImportacao(novos, mes),
  }
}

/** Período, entradas, saídas e quantos são de outros meses de uma lista que vai entrar. */
export function resumirImportacao(
  lista: Lancamento[],
  mes: string,
): Pick<PreviaImportacao, 'deOutrosMeses' | 'periodo' | 'entradasCentavos' | 'saidasCentavos'> {
  const datas = lista.map((l) => l.data).sort()
  return {
    deOutrosMeses: lista.filter((l) => mesDe(l.data) !== mes).length,
    periodo: datas.length ? { de: datas[0], ate: datas[datas.length - 1] } : undefined,
    entradasCentavos: lista.filter((l) => l.valorCentavos > 0).reduce((t, l) => t + l.valorCentavos, 0),
    saidasCentavos: lista.filter((l) => l.valorCentavos < 0).reduce((t, l) => t + l.valorCentavos, 0),
  }
}

/** O que o Confirmar importa: os novos e, se a pessoa pediu, também os parecidos (do mais novo para o mais antigo). */
export function lancamentosParaImportar(p: PreviaImportacao, comParecidos: boolean): Lancamento[] {
  return comParecidos && p.parecidos.length ? ordenarLancamentos([...p.novos, ...p.parecidos.map((x) => x.lancamento)]) : p.novos
}
