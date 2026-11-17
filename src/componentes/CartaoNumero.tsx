import type { ReactNode } from 'react'
import './cartao-numero.css'

interface Props {
  /** O que o número mede (ex.: "Saldo", "Despesas"). */
  rotulo: string
  /** O número já formatado (ex.: "R$ 1.240,00", "− R$ 1.060,00", "5h20"), em Número/G. */
  valor: string
  /** Uma linha de contexto (ex.: "disponível hoje", "23 lançamentos"). */
  detalhe?: ReactNode
  className?: string
}

/**
 * Cartão de número (Finanças, Estudos, Jogador): superfície com borda de 1 px, sem sombra, 16 px de respiro;
 * rótulo em Rótulo, número em Número/G e detalhe em Corpo pequeno. Não é clicável; sem cor no número.
 */
export function CartaoNumero({ rotulo, valor, detalhe, className = '' }: Props) {
  return (
    <div className={`cartao-numero ${className}`}>
      <p className="cartao-numero__rotulo t-rotulo">{rotulo}</p>
      <p className="cartao-numero__valor t-numero-g">{valor}</p>
      {detalhe && <p className="cartao-numero__detalhe t-corpo-pequeno">{detalhe}</p>}
    </div>
  )
}
