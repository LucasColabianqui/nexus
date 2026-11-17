import type { Ponto } from '../ponto'

/**
 * Plataforma dos componentes com alvo de toque: computador (44 px; 36 no compacto com mouse) ou celular (48 px).
 * Nos campos, no Segmentado e nas Abas a prop é opcional: sem ela, o tamanho segue a moldura (`.moldura--celular`).
 * Passe a prop quando precisar forçar (vitrine, folha do celular mostrada no computador).
 */
export type Plataforma = 'computador' | 'celular'

/** Converte o ponto de quebra da tela (celular, tablet, notebook, desktop) na plataforma dos componentes. */
export function plataformaDe(ponto: Ponto): Plataforma {
  return ponto === 'celular' ? 'celular' : 'computador'
}

/** Classe de modificador da plataforma (vazia quando a prop não veio e o CSS segue a moldura). */
export function classePlataforma(bloco: string, plataforma: Plataforma | undefined): string {
  return plataforma ? ` ${bloco}--${plataforma}` : ''
}
