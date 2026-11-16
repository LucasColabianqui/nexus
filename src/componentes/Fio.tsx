import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icone } from './Icone'
import './fio.css'

/** Estado pela forma, nunca só pela cor: próximo (vazado), agora (cobre), feito (cheio com visto), pendente (tracejado). */
export type EstadoNo = 'proximo' | 'agora' | 'feito' | 'pendente'
/** Tracejado = ainda não aconteceu ou não foi confirmado. Início e fim abrem e fecham um grupo. */
export type TipoFio = 'continuo' | 'tracejado' | 'inicio' | 'fim' | 'nenhum'

export function No({ estado, pequeno }: { estado: EstadoNo; pequeno?: boolean }) {
  return (
    <span className={`no no--${estado}${pequeno ? ' no--pequeno' : ''}`} aria-hidden="true">
      {estado === 'feito' && <Icone nome="visto" tamanho={16} />}
    </span>
  )
}

/** Coluna de 32 px que leva o fio e o nó de cada linha. Empilhe as linhas sem intervalo para o fio emendar. */
export function Calha({ fio = 'continuo', children }: { fio?: TipoFio; children?: ReactNode }) {
  return (
    <span className={`calha calha--${fio}`}>
      <span className="calha__seg calha__seg--cima" />
      {children}
      <span className="calha__seg calha__seg--baixo" />
    </span>
  )
}

interface PropsNoAcao extends ButtonHTMLAttributes<HTMLButtonElement> {
  estado: EstadoNo
  rotulo: string
}

/** O nó como caixa de marcar: o nó desenha 20 px, mas o alvo de toque tem 44 × 44. */
export function NoAcao({ estado, rotulo, ...resto }: PropsNoAcao) {
  return (
    <button type="button" className="no-acao" aria-label={rotulo} title={rotulo} {...resto}>
      <No estado={estado} />
    </button>
  )
}
