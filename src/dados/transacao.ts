/**
 * Confirmar e Desfazer do assistente (contrato da ESPECIFICACAO-V1, tópico 4.2):
 *  - Confirmar aplica todas as alterações efetivas ou nenhuma. Antes, confere a versão de cada item:
 *    se algo mudou desde a proposta (ou sumiu, ou uma criação já existe), nada é aplicado e a proposta vai para erro.
 *  - Desfazer vale por 24 h e só se o item não mudou de novo depois de aplicado. "Desfazer tudo" também é tudo ou nada.
 */
import type { Acao } from './acoes'
import { alteracoesEfetivas, decisoesAbertas, PRAZO_DESFAZER_MS, type Alteracao, type Proposta } from './assistente'
import { novoId } from './formato'
import type { Estado } from './loja'
import type { Ref } from './tipos'

type Redutor = (e: Estado, a: Acao) => Estado

/** Versão atual de um item, ou undefined se ele não existe (ou está na lixeira). */
export function versaoDe(e: Estado, ref: Pick<Ref, 'colecao' | 'id'>): number | undefined {
  switch (ref.colecao) {
    case 'tarefas':
      return e.tarefas.itens.find((t) => t.id === ref.id && !t.removidaEm)?.versao
    case 'eventos':
      return e.agenda.eventos.find((x) => x.id === ref.id)?.versao
    case 'lancamentos':
      return e.financas.lancamentos.find((x) => x.id === ref.id)?.versao
    case 'notas':
      return e.notas.itens.find((x) => x.id === ref.id)?.versao
    case 'habitos':
      return e.habitos.itens.find((x) => x.id === ref.id)?.versao
    // Cartões não têm versão: existe (1) ou não existe.
    case 'cartoes':
      return (e.estudos.cartoes ?? []).some((x) => x.id === ref.id) ? 1 : undefined
  }
}

/** Por que uma alteração não pode ser aplicada agora, ou null se pode. */
function conflito(e: Estado, alt: Alteracao): string | null {
  const atual = versaoDe(e, alt.alvo)
  if (alt.tipo === 'criada') return atual === undefined ? null : `“${alt.rotulo}” já existe.`
  if (atual === undefined) return `“${alt.rotulo}” foi apagado enquanto você revisava.`
  if (atual !== alt.alvo.versao) return `“${alt.rotulo}” mudou enquanto você revisava.`
  return null
}

function trocarProposta(e: Estado, id: string, fn: (p: Proposta) => Proposta): Estado {
  return { ...e, assistente: { ...e.assistente, propostas: e.assistente.propostas.map((p) => (p.id === id ? fn(p) : p)) } }
}

function aviso(e: Estado, mensagem: string): Estado {
  return { ...e, ui: { ...e.ui, toasts: [...e.ui.toasts, { id: novoId('toast'), mensagem, tom: 'perigo' as const }].slice(-3) } }
}

export function confirmarProposta(e: Estado, propostaId: string, em: string, reduzir: Redutor): Estado {
  const p = e.assistente.propostas.find((x) => x.id === propostaId)
  if (!p || p.estado !== 'aberta' || decisoesAbertas(p) > 0) return e
  const alteracoes = alteracoesEfetivas(p)
  if (alteracoes.length === 0) return e

  const motivos = alteracoes.map((a) => conflito(e, a)).filter((m): m is string => m !== null)
  if (motivos.length) {
    return trocarProposta(e, p.id, (x) => ({ ...x, estado: 'erro', erro: `${motivos.join(' ')} Nada foi aplicado.` }))
  }

  let novo = e
  for (const alt of alteracoes) novo = reduzir(novo, alt.acao)
  const aplicadas = new Map(alteracoes.map((a) => [a.id, versaoDe(novo, a.alvo)]))
  const marcar = (a: Alteracao): Alteracao => (aplicadas.has(a.id) ? { ...a, versaoAplicada: aplicadas.get(a.id) } : a)
  return trocarProposta(novo, p.id, (x) => ({
    ...x,
    estado: 'aplicada',
    aplicadaEm: em,
    alteracoes: x.alteracoes.map(marcar),
    decisoes: x.decisoes.map((d) => ({ ...d, opcoes: d.opcoes.map((o) => ({ ...o, alteracoes: o.alteracoes.map(marcar) })) })),
  }))
}

/** Por que uma alteração aplicada não pode mais ser desfeita, ou null se pode. */
function impedimentoDesfazer(e: Estado, p: Proposta, alt: Alteracao, em: string): string | null {
  if (!p.aplicadaEm || Date.parse(em) - Date.parse(p.aplicadaEm) > PRAZO_DESFAZER_MS) return 'O prazo de 24 horas para desfazer passou.'
  if (alt.desfeita) return null
  const atual = versaoDe(e, alt.alvo)
  if (atual === undefined || atual !== alt.versaoAplicada) return `“${alt.rotulo}” mudou depois de aplicado.`
  return null
}

export function desfazer(e: Estado, propostaId: string, alteracaoId: string | undefined, em: string, reduzir: Redutor): Estado {
  const p = e.assistente.propostas.find((x) => x.id === propostaId)
  if (!p || p.estado !== 'aplicada') return e
  const efetivas = alteracoesEfetivas(p)
  const alvo = (alteracaoId ? efetivas.filter((a) => a.id === alteracaoId) : efetivas).filter((a) => !a.desfeita)
  if (alvo.length === 0) return e

  const motivos = alvo.map((a) => impedimentoDesfazer(e, p, a, em)).filter((m): m is string => m !== null)
  if (motivos.length) return aviso(e, `Não deu para desfazer: ${motivos[0]}`)

  // Desfaz na ordem inversa da aplicação.
  let novo = e
  for (const alt of [...alvo].reverse()) novo = reduzir(novo, alt.inversa)
  const desfeitas = new Set(alvo.map((a) => a.id))
  const marcar = (a: Alteracao): Alteracao => (desfeitas.has(a.id) ? { ...a, desfeita: true } : a)
  return trocarProposta(novo, p.id, (x) => {
    const y: Proposta = {
      ...x,
      alteracoes: x.alteracoes.map(marcar),
      decisoes: x.decisoes.map((d) => ({ ...d, opcoes: d.opcoes.map((o) => ({ ...o, alteracoes: o.alteracoes.map(marcar) })) })),
    }
    return alteracoesEfetivas(y).every((a) => a.desfeita) ? { ...y, estado: 'desfeita' } : y
  })
}
