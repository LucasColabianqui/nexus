import type { ReactNode } from 'react'
import { Calha, No } from './Fio'
import { Icone } from './Icone'
import './lista.css'

/** Vínculo com outro módulo (disciplina, projeto, cliente). */
export function Elo({ children }: { children: ReactNode }) {
  return (
    <span className="elo t-corpo-pequeno">
      <span className="elo__ponto" aria-hidden="true" />
      {children}
    </span>
  )
}

/** Cabeçalho de seção: nó vazado na calha, rótulo em caixa normal, contagem em mono e o fio horizontal até o fim. */
export function Secao({ titulo, contagem, id, idTitulo }: { titulo: string; contagem?: string; id?: string; /** Id só do texto do título (sem a contagem): para dar nome a um grupo. */ idTitulo?: string }) {
  return (
    <h2 className="secao" id={id}>
      <Calha fio="nenhum">
        <No estado="proximo" pequeno />
      </Calha>
      <span className="t-rotulo" id={idTitulo}>
        {titulo}
      </span>
      {contagem && <span className="t-numero-p texto-3">{contagem}</span>}
      <span className="secao__fio" aria-hidden="true" />
    </h2>
  )
}

interface PropsLinha {
  icone?: string
  titulo: string
  descricao?: string
  valor?: string
  seta?: boolean
}

/** Linha de lista sem sequência (agenda do Hoje, Mais, Configurações). Valor em mono à direita. */
export function LinhaLista({ icone, titulo, descricao, valor, seta }: PropsLinha) {
  return (
    <li className="linha-lista">
      {icone && <Icone nome={icone} className="texto-2" />}
      <span className="linha-lista__texto">
        <span className="t-corpo-forte">{titulo}</span>
        {descricao && <span className="t-corpo-pequeno texto-2">{descricao}</span>}
      </span>
      {valor && <span className="t-numero-p texto-2">{valor}</span>}
      {seta && <Icone nome="chevron-direita" className="texto-2" />}
    </li>
  )
}

/** Marcador de agora na agenda: a hora em mono, o nó cobre e uma linha fina. É o fio, deitado. */
export function MarcadorAgora({ hora }: { hora: string }) {
  return (
    <li className="marcador-agora">
      <span className="t-numero-p">{hora}</span>
      <span className="visualmente-oculto">agora</span>
      <span className="marcador-agora__no" aria-hidden="true" />
      <span className="marcador-agora__linha" aria-hidden="true" />
    </li>
  )
}
