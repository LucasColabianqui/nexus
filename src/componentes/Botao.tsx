import type { ButtonHTMLAttributes, Ref } from 'react'
import { Icone } from './Icone'
import './botao.css'

export type TipoBotao = 'primario' | 'secundario' | 'texto' | 'perigo'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Um único primário por tela, cartão, modal ou folha. */
  tipo?: TipoBotao
  icone?: string
  carregando?: boolean
  largo?: boolean
  ref?: Ref<HTMLButtonElement>
}

/** Botão do Fio do Dia: 44 px (36 no modo compacto com mouse). Desabilitado sempre vem com o motivo escrito ao lado. */
export function Botao({ tipo = 'secundario', icone, carregando, largo, className = '', children, disabled, ...resto }: Props) {
  return (
    <button
      type="button"
      className={`botao botao--${tipo} t-rotulo${largo ? ' botao--largo' : ''} ${className}`}
      disabled={disabled || carregando}
      aria-busy={carregando || undefined}
      {...resto}
    >
      {carregando ? <span className="botao__anel" aria-hidden="true" /> : icone && <Icone nome={icone} />}
      <span>{children}</span>
    </button>
  )
}

interface PropsIcone extends ButtonHTMLAttributes<HTMLButtonElement> {
  icone: string
  /** Nome acessível obrigatório: vira aria-label e dica. */
  rotulo: string
  tipo?: 'secundario' | 'texto'
  ref?: Ref<HTMLButtonElement>
}

/** Botão só com ícone, 44 × 44, sempre com nome acessível. */
export function BotaoIcone({ icone, rotulo, tipo = 'texto', className = '', ...resto }: PropsIcone) {
  return (
    <button type="button" className={`botao-icone botao-icone--${tipo} ${className}`} aria-label={rotulo} title={rotulo} {...resto}>
      <Icone nome={icone} />
    </button>
  )
}
