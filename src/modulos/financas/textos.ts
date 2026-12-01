/** Textos de Finanças montados a partir das contas (valores sempre por dinheiro(), de src/dados/formato.ts). */
import type { EstadoLimite } from '../../componentes/Progresso'
import { dataCurta, dinheiro, horaMin, isoData } from '../../dados/formato'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** '2026-11' → 'novembro' */
export function nomeDoMes(mes: string): string {
  return MESES[Number(mes.slice(5, 7)) - 1] ?? mes
}

/** '2026-11' → 'outubro' */
export function nomeDoMesAnterior(mes: string): string {
  return MESES[(Number(mes.slice(5, 7)) + 10) % 12]
}

/** '2026-11', +1 → '2026-12'; '2026-01', −1 → '2025-12'. */
export function mesVizinho(mes: string, passo: number): string {
  const [a, m] = mes.split('-').map(Number)
  const d = new Date(Date.UTC(a, m - 1 + passo, 1))
  return d.toISOString().slice(0, 7)
}

export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

const umaCasa = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
/** 2.4 → '2,4'; 3 → '3' */
export const decimal = (n: number) => umaCasa.format(n)

/** "atualizado em 17/11 às 09:12" a partir do momento ISO da última importação. */
export function atualizadoEm(iso: string): string {
  const d = new Date(iso)
  return `atualizado em ${dataCurta(isoData(d))} às ${horaMin(d)}`
}

/** Mensagem de Perto e Acima do limite de um envelope, com quanto falta ou passou. */
export function mensagemDoLimite(estado: EstadoLimite, gastoCentavos: number, limiteCentavos: number): string | undefined {
  if (estado === 'acima') return `Acima do limite em ${dinheiro(gastoCentavos - limiteCentavos)}`
  if (estado === 'perto') return gastoCentavos === limiteCentavos ? 'No limite: não sobra nada' : `Perto do limite: faltam ${dinheiro(limiteCentavos - gastoCentavos)}`
  return undefined
}

/** "R$ 375,00 de R$ 500,00" */
export const fracaoDinheiro = (valor: number, limite: number) => `${dinheiro(valor)} de ${dinheiro(limite)}`

/** Valor do lançamento como na tabela: − R$ 45,00 · + R$ 1.600,00 (sinal escrito, sem cor). */
export const valorComSinal = (centavos: number) => dinheiro(centavos, { sinal: true })

/** Primeira letra minúscula ("Fatura do cartão" → "fatura do cartão"). */
export const minuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
