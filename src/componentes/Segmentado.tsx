import { useRef, type KeyboardEvent } from 'react'
import { classePlataforma, type Plataforma } from './plataforma'
import { indiceDaTecla, SETAS_HORIZONTAIS, SETAS_TODAS } from './teclado'
import './segmentado.css'

export interface OpcaoSegmentado<T extends string = string> {
  valor: T
  rotulo: string
  desabilitada?: boolean
}

interface Props<T extends string> {
  /** 2 a 4 opções. */
  opcoes: readonly OpcaoSegmentado<T>[]
  valor: T
  aoMudar: (v: T) => void
  /** Nome acessível do grupo (ex.: "Vista da agenda"). */
  rotulo: string
  /**
   * Papel ARIA:
   * - 'radiogroup' (padrão): escolha exclusiva de como ver o mesmo conteúdo (Dia, Semana, Mês; Lista, Grade).
   *   Itens com role="radio" e aria-checked; as quatro setas mudam a escolha, como no rádio nativo.
   * - 'tablist': quando cada opção mostra um painel próprio e você tem o id dele (prop `controla`).
   *   Itens com role="tab", aria-selected e aria-controls; só as setas esquerda e direita.
   */
  papel?: 'radiogroup' | 'tablist'
  /** Com papel 'tablist': id do painel que a opção escolhida mostra (aria-controls). */
  controla?: string
  /** Ocupa a largura toda, com as opções do mesmo tamanho. */
  largo?: boolean
  plataforma?: Plataforma
  className?: string
}

/**
 * Segmentado: troca a vista do mesmo conteúdo (2 a 4 opções). Para trocar de conteúdo, use Abas.
 * Contêiner de 44 em superfície 2 com itens de 40 (48 e 44 no celular): a área de toque inclui o respiro de 2 px.
 * Selecionado = fundo do app, borda forte e peso 600, sem cobre. Setas, Home e End movem a escolha (o foco vai junto).
 */
export function Segmentado<T extends string>({ opcoes, valor, aoMudar, rotulo, papel = 'radiogroup', controla, largo, plataforma, className = '' }: Props<T>) {
  const botoes = useRef<(HTMLButtonElement | null)[]>([])
  const radio = papel === 'radiogroup'
  const focavel = opcoes.some((o) => o.valor === valor && !o.desabilitada) ? valor : opcoes.find((o) => !o.desabilitada)?.valor

  function aoTecla(ev: KeyboardEvent<HTMLButtonElement>, i: number) {
    const j = indiceDaTecla(
      ev.key,
      i,
      opcoes.map((o) => !o.desabilitada),
      radio ? SETAS_TODAS : SETAS_HORIZONTAIS,
    )
    if (j === undefined) return
    ev.preventDefault()
    botoes.current[j]?.focus()
    if (opcoes[j].valor !== valor) aoMudar(opcoes[j].valor)
  }

  return (
    <div
      role={papel}
      aria-label={rotulo}
      aria-orientation={radio ? undefined : 'horizontal'}
      className={`segmentado${largo ? ' segmentado--largo' : ''}${classePlataforma('segmentado', plataforma)} ${className}`}
    >
      {opcoes.map((o, i) => {
        const sel = o.valor === valor
        return (
          <button
            key={o.valor}
            ref={(el) => {
              botoes.current[i] = el
            }}
            type="button"
            role={radio ? 'radio' : 'tab'}
            aria-checked={radio ? sel : undefined}
            aria-selected={radio ? undefined : sel}
            aria-controls={!radio && sel ? controla : undefined}
            tabIndex={o.valor === focavel ? 0 : -1}
            disabled={o.desabilitada}
            className={`segmentado__item${sel ? ' segmentado__item--selecionado t-rotulo' : ' t-rotulo-medio'}`}
            onClick={() => {
              if (!sel) aoMudar(o.valor)
            }}
            onKeyDown={(ev) => aoTecla(ev, i)}
          >
            {o.rotulo}
          </button>
        )
      })}
    </div>
  )
}
