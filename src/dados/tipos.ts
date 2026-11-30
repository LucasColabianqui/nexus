/** Tipos compartilhados entre as fatias de dados. Os tipos de cada módulo ficam no arquivo da fatia. */

/** Toda entidade que o assistente pode mudar tem versão: cada mudança soma 1. */
export interface Versionado {
  id: string
  versao: number
}

/** Coleções que uma proposta do assistente pode tocar. */
export type Colecao = 'tarefas' | 'eventos' | 'lancamentos' | 'notas' | 'habitos' | 'cartoes'

/** Referência a uma entidade numa versão conhecida. versao ausente = a entidade ainda não pode existir (criação). */
export interface Ref {
  colecao: Colecao
  id: string
  versao?: number
}

/** Estado de demonstração, escolhido por ?estado= na URL. */
export type Demo = 'cheio' | 'vazio' | 'concluido' | 'carregando' | 'erro'

/** Atualiza um item de uma lista versionada, somando 1 na versão. */
export function atualizarItem<T extends Versionado>(lista: T[], id: string, patch: Partial<T> | ((item: T) => Partial<T>)): T[] {
  let mudou = false
  const nova = lista.map((item) => {
    if (item.id !== id) return item
    mudou = true
    const p = typeof patch === 'function' ? patch(item) : patch
    return { ...item, ...p, id: item.id, versao: item.versao + 1 }
  })
  return mudou ? nova : lista
}
