import type { Acao } from './acoes'
import type { Ref } from './tipos'

/**
 * Contrato do assistente (figma/ESPECIFICACAO-V1.md, tópico 4):
 * toda mudança vira uma Proposta nº N com alterações tipadas; decisão aberta bloqueia o Confirmar;
 * Confirmar aplica tudo ou nada (com conferência de versão); cada alteração aplicada tem Desfazer por 24 h.
 * Confirmar e Desfazer são resolvidos na raiz da loja (src/dados/transacao.ts), que enxerga todas as fatias.
 */

export type TipoAlteracao = 'criada' | 'movida' | 'alterada' | 'removida'

export interface Alteracao {
  id: string
  tipo: TipoAlteracao
  /** Título do item ("Reunião de alinhamento com a Ana"). */
  rotulo: string
  /** Para movida/alterada: o que muda, antes → depois ("Ter 14:30" → "Qua 10:00"). */
  campo?: string
  antes?: string
  depois?: string
  /** Para criada: detalhe ("Ter 19:30 · 45 min"). */
  detalhe?: string
  /** Ação de domínio que aplica a alteração. */
  acao: Acao
  /** Ação de domínio que desfaz. */
  inversa: Acao
  /** Item tocado e a versão vista ao propor. Sem versão = é uma criação (o id não pode existir ainda). */
  alvo: Ref
  /** Versão do item logo depois de aplicar (para saber se mudou de novo antes do Desfazer). */
  versaoAplicada?: number
  desfeita?: boolean
}

export interface OpcaoDecisao {
  id: string
  rotulo: string
  /** Alterações que entram na proposta se esta opção for escolhida. */
  alteracoes: Alteracao[]
}

export interface Decisao {
  id: string
  pergunta: string
  opcoes: OpcaoDecisao[]
  escolhida?: string
}

export type EstadoProposta = 'aberta' | 'aplicada' | 'cancelada' | 'erro' | 'desfeita'

export interface Proposta {
  id: string
  numero: number
  /** O pedido citado ("Monte meu dia. A reunião com a Ana passou para quarta às 10h."). */
  pedido: string
  /** Frase de resumo ("3 mudanças na sua terça"). */
  resumo: string
  estado: EstadoProposta
  alteracoes: Alteracao[]
  decisoes: Decisao[]
  /** Alterações que a pessoa tirou da proposta (Editar). */
  removidas: string[]
  criadaEm: string
  aplicadaEm?: string
  /** Erro ao aplicar: o que mudou e por quê nada foi aplicado. */
  erro?: string
}

export type TipoMensagem = 'texto' | 'proposta' | 'erro' | 'voz'

export interface Mensagem {
  id: string
  autor: 'voce' | 'assistente'
  tipo: TipoMensagem
  texto?: string
  propostaId?: string
  em: string
}

export interface EstadoAssistente {
  conversa: Mensagem[]
  propostas: Proposta[]
  /** Último número de proposta usado. */
  numero: number
  /** Gerando resposta ("Lendo sua agenda e suas tarefas…"). */
  pensando: boolean
}

export type AcaoAssistente =
  | { tipo: 'assistente/enviar'; mensagem: Mensagem }
  /** Resposta do assistente: uma mensagem e, se houver, a proposta que ela traz. */
  | { tipo: 'assistente/responder'; mensagens: Mensagem[]; proposta?: Proposta }
  | { tipo: 'assistente/pensando'; valor: boolean }
  | { tipo: 'assistente/decidir'; propostaId: string; decisaoId: string; opcaoId: string }
  | { tipo: 'assistente/removerAlteracao'; propostaId: string; alteracaoId: string }
  | { tipo: 'assistente/cancelar'; propostaId: string; em: string }
  /** Resolvido na raiz: aplica tudo ou nada. */
  | { tipo: 'assistente/confirmar'; propostaId: string; em: string }
  /** Resolvido na raiz: desfaz uma alteração (alteracaoId) ou todas as que ainda valem. */
  | { tipo: 'assistente/desfazer'; propostaId: string; alteracaoId?: string; em: string }
  | { tipo: 'assistente/limparHistorico' }

export const PRAZO_DESFAZER_MS = 24 * 60 * 60 * 1000

/** Alterações que valem: as da proposta (menos as removidas) + as da opção escolhida em cada decisão. */
export function alteracoesEfetivas(p: Proposta): Alteracao[] {
  const daDecisao = p.decisoes.flatMap((d) => d.opcoes.find((o) => o.id === d.escolhida)?.alteracoes ?? [])
  return [...p.alteracoes, ...daDecisao].filter((a) => !p.removidas.includes(a.id))
}

export const decisoesAbertas = (p: Proposta) => p.decisoes.filter((d) => !d.escolhida).length

function trocarProposta(s: EstadoAssistente, id: string, fn: (p: Proposta) => Proposta): EstadoAssistente {
  return { ...s, propostas: s.propostas.map((p) => (p.id === id ? fn(p) : p)) }
}

export function reduzirAssistente(s: EstadoAssistente, a: Acao): EstadoAssistente {
  switch (a.tipo) {
    case 'assistente/enviar':
      return { ...s, conversa: [...s.conversa, a.mensagem], pensando: true }
    case 'assistente/responder':
      return {
        ...s,
        pensando: false,
        conversa: [...s.conversa, ...a.mensagens],
        propostas: a.proposta ? [...s.propostas, a.proposta] : s.propostas,
        numero: a.proposta ? Math.max(s.numero, a.proposta.numero) : s.numero,
      }
    case 'assistente/pensando':
      return { ...s, pensando: a.valor }
    case 'assistente/decidir':
      return trocarProposta(s, a.propostaId, (p) =>
        p.estado !== 'aberta' ? p : { ...p, decisoes: p.decisoes.map((d) => (d.id === a.decisaoId ? { ...d, escolhida: a.opcaoId } : d)) },
      )
    case 'assistente/removerAlteracao':
      return trocarProposta(s, a.propostaId, (p) => (p.estado !== 'aberta' || p.removidas.includes(a.alteracaoId) ? p : { ...p, removidas: [...p.removidas, a.alteracaoId] }))
    case 'assistente/cancelar':
      return trocarProposta(s, a.propostaId, (p) => (p.estado === 'aberta' ? { ...p, estado: 'cancelada' } : p))
    case 'assistente/limparHistorico':
      return { ...s, conversa: [], propostas: s.propostas.filter((p) => p.estado === 'aberta') }
    default:
      return s
  }
}

export const assistenteInicial = (): EstadoAssistente => ({ conversa: [], propostas: [], numero: 13, pensando: false })
