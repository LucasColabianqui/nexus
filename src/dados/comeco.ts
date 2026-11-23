/**
 * "Começar do zero": troca os dados de exemplo pelo app vazio, com o nome da pessoa, e passa para o relógio real
 * (os dados agora são dela, no tempo dela). Usado em Configurações > Dados e backup e no fim do Onboarding.
 */
import type { Acao } from './acoes'
import { agora, isoData } from './formato'
import { estadoNovo, type Estado } from './loja'
import { passarParaRelogioReal } from './persistencia'
import { marcarParaApagar } from '../modulos/estudos/materiais/cofre'

export function comecarDoZero(atual: Estado, nome: string, despachar: (a: Acao) => void) {
  passarParaRelogioReal()
  // Os arquivos dos materiais saem do navegador no dia seguinte (os dados já saem agora).
  marcarParaApagar((atual.estudos.materiais ?? []).map((m) => m.id))
  despachar({ tipo: 'sistema/carregar', estado: estadoNovo(atual, nome, isoData(agora())) })
}
