import { Children, Fragment, isValidElement, type ReactNode } from 'react'
import { BotaoIcone } from './Botao'
import type { Plataforma } from './plataforma'
import './cabecalho-pagina.css'

interface Props {
  /** O único título da tela (h1): Display no computador, Título (22 px) no celular. */
  titulo: string
  /** Linha de contexto em Número/P logo abaixo (ex.: "12 abertas · 3 vencem hoje · 1 atrasada"). */
  folio?: ReactNode
  /**
   * Ações do contexto, à direita. **No máximo um Botão primário** (a ação principal da tela, ex.: "Nova tarefa");
   * o resto é secundário, texto ou BotaoIcone. No celular, prefira BotaoIcone (busca, alertas). Em
   * desenvolvimento, mais de um primário gera um aviso no console.
   */
  acoes?: ReactNode
  /** Página interna: mostra o Voltar à esquerda. */
  aoVoltar?: () => void
  rotuloVoltar?: string
  /** Página interna no computador: o nível de cima, em Corpo pequeno acima do título (ex.: "Projetos"). */
  caminho?: string
  /** Obrigatória: decide o estilo do título. Nas telas, use `plataformaDe(ponto)`. */
  plataforma: Plataforma
  className?: string
}

function contarPrimarios(no: ReactNode): number {
  let n = 0
  Children.forEach(no, (filho) => {
    if (!isValidElement<{ tipo?: string; children?: ReactNode }>(filho)) return
    if (filho.type === Fragment) n += contarPrimarios(filho.props.children)
    else if (filho.props.tipo === 'primario') n++
  })
  return n
}

/**
 * Cabeçalho de página. Raiz: título + fólio em mono, ações à direita (um Primário no máximo).
 * Interna: Voltar, caminho e título. Celular: título em 22 px, ações em botões de 48 px.
 */
export function CabecalhoPagina({ titulo, folio, acoes, aoVoltar, rotuloVoltar = 'Voltar', caminho, plataforma, className = '' }: Props) {
  if (import.meta.env.DEV && contarPrimarios(acoes) > 1) {
    console.warn(`CabecalhoPagina "${titulo}": mais de um Botão primário nas ações. Deixe só a ação principal como primário.`)
  }
  const celular = plataforma === 'celular'
  return (
    <header className={`cabecalho-pagina cabecalho-pagina--${plataforma} ${className}`}>
      {aoVoltar && <BotaoIcone icone="chevron-esquerda" rotulo={rotuloVoltar} onClick={aoVoltar} className="cabecalho-pagina__voltar" />}
      <div className="cabecalho-pagina__titulos">
        {caminho && !celular && <p className="cabecalho-pagina__caminho t-corpo-pequeno">{caminho}</p>}
        <h1 className={celular ? 't-titulo' : 't-display'}>{titulo}</h1>
        {folio && <p className="cabecalho-pagina__folio t-numero-p">{folio}</p>}
      </div>
      {acoes && <div className="cabecalho-pagina__acoes">{acoes}</div>}
    </header>
  )
}
