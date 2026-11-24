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
  /** Dias da agenda que a alteração toca ('YYYY-MM-DD'), para a frase "3 mudanças na sua terça e na quarta". */
  dias?: string[]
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
  /** Dia que a proposta organiza ('YYYY-MM-DD'), quando é um "Monte meu dia": para dizer como o dia ficou depois de aplicar. */
  dia?: string
  /** Texto do aviso (toast) depois de aplicar, quando o genérico não serve ("Gasto registrado: − R$ 45,00 em Mercado."). */
  avisoAplicada?: string
}

/** 'permissao': o assistente pede para ler algo que está fechado para ele (valores de Finanças), com Liberar e Agora não. */
export type TipoMensagem = 'texto' | 'proposta' | 'erro' | 'voz' | 'permissao'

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
  /** Gerando resposta ("Lendo sua agenda e suas tarefas…"): ligado enquanto houver mensagem sua na fila. */
  pensando: boolean
  /** Mensagens suas esperando resposta, na ordem em que chegaram (o respondedor responde uma por vez). */
  fila?: string[]
  /** A pessoa liberou os valores de Finanças só nesta conversa (some ao apagar a conversa). */
  valoresLiberados?: boolean
}

export type AcaoAssistente =
  | { tipo: 'assistente/enviar'; mensagem: Mensagem }
  /**
   * Resposta do assistente: uma mensagem e, se houver, a proposta que ela traz.
   * respondeA = id da mensagem respondida (sai da fila). Sem ele, a fila inteira é dada como respondida.
   */
  | { tipo: 'assistente/responder'; mensagens: Mensagem[]; proposta?: Proposta; respondeA?: string }
  | { tipo: 'assistente/pensando'; valor: boolean }
  | { tipo: 'assistente/decidir'; propostaId: string; decisaoId: string; opcaoId: string }
  | { tipo: 'assistente/removerAlteracao'; propostaId: string; alteracaoId: string }
  | { tipo: 'assistente/cancelar'; propostaId: string; em: string }
  /** Resolvido na raiz: aplica tudo ou nada. */
  | { tipo: 'assistente/confirmar'; propostaId: string; em: string }
  /** Resolvido na raiz: desfaz uma alteração (alteracaoId) ou todas as que ainda valem. */
  | { tipo: 'assistente/desfazer'; propostaId: string; alteracaoId?: string; em: string }
  /**
   * Apagar a conversa: some com as mensagens e descarta as propostas abertas. As aplicadas que ainda podem ser
   * desfeitas (24 h contadas de `em`; sem `em`, todas as aplicadas) ficam, com o cartão, para o Desfazer continuar valendo.
   */
  | { tipo: 'assistente/limparHistorico'; em?: string }
  /** Uma mensagem do assistente fora de uma resposta (ex.: "Pronto: apliquei…" depois do Confirmar). Não mexe em "pensando". */
  | { tipo: 'assistente/anotar'; mensagem: Mensagem }
  /** Editar: devolve à proposta uma alteração que a pessoa tinha tirado. */
  | { tipo: 'assistente/devolverAlteracao'; propostaId: string; alteracaoId: string }
  /** Liberar (ou fechar de novo) os valores de Finanças só nesta conversa. */
  | { tipo: 'assistente/liberarValores'; valor: boolean }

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
      return { ...s, conversa: [...s.conversa, a.mensagem], fila: [...(s.fila ?? []), a.mensagem.id], pensando: true }
    case 'assistente/responder': {
      const fila = a.respondeA ? (s.fila ?? []).filter((id) => id !== a.respondeA) : []
      return {
        ...s,
        fila,
        pensando: fila.length > 0,
        conversa: [...s.conversa, ...a.mensagens],
        propostas: a.proposta ? [...s.propostas, a.proposta] : s.propostas,
        numero: a.proposta ? Math.max(s.numero, a.proposta.numero) : s.numero,
      }
    }
    case 'assistente/pensando':
      return { ...s, pensando: a.valor, fila: a.valor ? s.fila : [] }
    case 'assistente/decidir':
      return trocarProposta(s, a.propostaId, (p) =>
        p.estado !== 'aberta' ? p : { ...p, decisoes: p.decisoes.map((d) => (d.id === a.decisaoId ? { ...d, escolhida: a.opcaoId } : d)) },
      )
    case 'assistente/removerAlteracao':
      return trocarProposta(s, a.propostaId, (p) => (p.estado !== 'aberta' || p.removidas.includes(a.alteracaoId) ? p : { ...p, removidas: [...p.removidas, a.alteracaoId] }))
    case 'assistente/cancelar':
      return trocarProposta(s, a.propostaId, (p) => (p.estado === 'aberta' ? { ...p, estado: 'cancelada' } : p))
    case 'assistente/limparHistorico': {
      const desfaziveis = s.propostas.filter(
        (p) => p.estado === 'aplicada' && (!a.em || !p.aplicadaEm || Date.parse(a.em) - Date.parse(p.aplicadaEm) <= PRAZO_DESFAZER_MS),
      )
      const ficam = new Set(desfaziveis.map((p) => p.id))
      return {
        ...s,
        conversa: s.conversa.filter((m) => m.tipo === 'proposta' && m.propostaId !== undefined && ficam.has(m.propostaId)),
        propostas: desfaziveis,
        fila: [],
        pensando: false,
        valoresLiberados: false,
      }
    }
    case 'assistente/anotar':
      return { ...s, conversa: [...s.conversa, a.mensagem] }
    case 'assistente/devolverAlteracao':
      return trocarProposta(s, a.propostaId, (p) => (p.estado !== 'aberta' || !p.removidas.includes(a.alteracaoId) ? p : { ...p, removidas: p.removidas.filter((id) => id !== a.alteracaoId) }))
    case 'assistente/liberarValores':
      return { ...s, valoresLiberados: a.valor }
    default:
      return s
  }
}

export const assistenteInicial = (): EstadoAssistente => ({ conversa: [], propostas: [], numero: 13, pensando: false })

/**
 * A proposta que está esperando a pessoa agora: aberta (ou com erro ao aplicar) e da última conversa, sem nenhuma
 * mensagem dela depois. Uma proposta antiga, esquecida mais acima, não conta: a pessoa já seguiu em frente.
 * (Com ela, o Primário da tela é o Confirmar da gaveta, e o Concluir do Hoje fica Secundário.)
 */
export function propostaEsperando(s: EstadoAssistente): Proposta | undefined {
  const ultimaFala = s.conversa.map((m) => m.autor).lastIndexOf('voce')
  const cartao = [...s.conversa].reverse().find((m) => m.tipo === 'proposta' && m.propostaId)
  if (!cartao || s.conversa.indexOf(cartao) < ultimaFala) return undefined
  const p = s.propostas.find((x) => x.id === cartao.propostaId)
  return p && (p.estado === 'aberta' || p.estado === 'erro') ? p : undefined
}
