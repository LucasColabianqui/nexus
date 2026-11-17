import type { ReactNode } from 'react'
import { Botao, BotaoIcone } from './Botao'
import { Icone } from './Icone'
import './aviso.css'

export type TomAviso = 'info' | 'sucesso' | 'alerta' | 'perigo'

/** Cada tom tem um ícone de forma própria: círculo com i, círculo com visto, triângulo e octógono. */
const ICONE: Record<TomAviso, string> = { info: 'info', sucesso: 'sucesso', alerta: 'alerta', perigo: 'erro' }
const NOME: Record<TomAviso, string> = { info: 'Informação', sucesso: 'Sucesso', alerta: 'Alerta', perigo: 'Erro' }

interface Props {
  tom: TomAviso
  /** O fato, curto (ex.: "Google Calendar desconectado"). */
  titulo: string
  /** A consequência e o próximo passo. */
  descricao?: ReactNode
  /** Ação em texto à direita (ex.: "Reconectar"). */
  acao?: string
  aoAgir?: () => void
  /** Com aoFechar, aparece o x de fechar. */
  aoFechar?: () => void
  rotuloFechar?: string
  className?: string
}

/**
 * Aviso: faixa dentro da página (integração caiu, importação, backup). Único lugar, com a Tag, de fundo tingido.
 * Ícone de forma própria + título que diz o fato + descrição com a consequência; ação em texto e fechar opcionais.
 * Perigo entra como role="alert" (anuncia na hora); os outros tons, como role="status".
 */
export function Aviso({ tom, titulo, descricao, acao, aoAgir, aoFechar, rotuloFechar = 'Fechar aviso', className = '' }: Props) {
  const comBotoes = !!acao || !!aoFechar
  return (
    <div className={`aviso aviso--${tom}${comBotoes ? '' : ' aviso--sem-botoes'} ${className}`} role={tom === 'perigo' ? 'alert' : 'status'}>
      <span className="aviso__moldura-icone">
        <Icone nome={ICONE[tom]} className="aviso__icone" />
      </span>
      <div className="aviso__textos">
        <p className="t-rotulo">
          <span className="visualmente-oculto">{NOME[tom]}: </span>
          {titulo}
        </p>
        {descricao && <p className="aviso__descricao t-corpo-pequeno">{descricao}</p>}
      </div>
      {acao && (
        <Botao tipo="texto" onClick={aoAgir}>
          {acao}
        </Botao>
      )}
      {aoFechar && <BotaoIcone icone="fechar" rotulo={rotuloFechar} onClick={aoFechar} />}
    </div>
  )
}
