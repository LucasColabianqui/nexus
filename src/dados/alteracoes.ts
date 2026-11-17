/**
 * Fábrica de alterações para propostas do assistente. Cada uma já sai com a ação, a inversa (para o Desfazer)
 * e o alvo com a versão vista agora (para o Confirmar conferir se nada mudou).
 */
import type { Alteracao } from './assistente'
import { novoId } from './formato'
import type { Estado } from './loja'
import type { Tarefa } from './tarefas'

interface Meta {
  campo?: string
  antes?: string
  depois?: string
  detalhe?: string
}

function anterior<T extends object>(item: T, patch: Partial<T>): Partial<T> {
  const volta: Partial<T> = {}
  for (const k of Object.keys(patch) as (keyof T)[]) volta[k] = item[k]
  return volta
}

/** Mudar uma tarefa existente: "movida" (dia ou hora) ou "alterada" (outro campo). */
export function alterarTarefa(e: Estado, id: string, patch: Partial<Tarefa>, tipo: 'movida' | 'alterada', meta: Meta = {}): Alteracao {
  const t = e.tarefas.itens.find((x) => x.id === id)
  if (!t) throw new Error(`Tarefa ${id} não existe`)
  return {
    id: novoId('alt'),
    tipo,
    rotulo: t.titulo,
    ...meta,
    acao: { tipo: 'tarefas/atualizar', id, patch },
    inversa: { tipo: 'tarefas/atualizar', id, patch: anterior(t, patch) },
    alvo: { colecao: 'tarefas', id, versao: t.versao },
  }
}

/** Criar uma tarefa nova. Desfazer apaga de vez (ela nunca existiu para você). */
export function criarTarefa(tarefa: Tarefa, meta: Meta = {}): Alteracao {
  return {
    id: novoId('alt'),
    tipo: 'criada',
    rotulo: tarefa.titulo,
    ...meta,
    acao: { tipo: 'tarefas/criar', tarefa },
    inversa: { tipo: 'tarefas/excluir', id: tarefa.id },
    alvo: { colecao: 'tarefas', id: tarefa.id },
  }
}

/** Remover uma tarefa: vai para a lixeira por 30 dias. Desfazer restaura. */
export function removerTarefa(e: Estado, id: string, em: string, meta: Meta = {}): Alteracao {
  const t = e.tarefas.itens.find((x) => x.id === id)
  if (!t) throw new Error(`Tarefa ${id} não existe`)
  return {
    id: novoId('alt'),
    tipo: 'removida',
    rotulo: t.titulo,
    ...meta,
    acao: { tipo: 'tarefas/remover', id, em },
    inversa: { tipo: 'tarefas/restaurar', id },
    alvo: { colecao: 'tarefas', id, versao: t.versao },
  }
}
