import type { ReactNode } from 'react'
import { Icone } from './Icone'
import './etiquetas.css'

export type TomTag = 'neutro' | 'sucesso' | 'alerta' | 'perigo' | 'info'

/** Forma própria por tom: etiqueta (neutro), círculo com visto, triângulo, octógono e círculo com i. */
const ICONE_TAG: Record<TomTag, string> = { neutro: 'etiqueta', sucesso: 'sucesso', alerta: 'alerta', perigo: 'erro', info: 'info' }

interface PropsTag {
  tom?: TomTag
  /** Troca o ícone do tom (ex.: 'livro' numa tag neutra de Estudos). Nos tons de estado, mantenha a forma padrão. */
  icone?: string
  /** O texto diz o estado ("Atrasada", "Vence hoje"): nunca só a cor. */
  children: ReactNode
  className?: string
}

/** Tag: etiqueta de estado de 24 px, não clicável: ícone de 16 + texto em Legenda, fundo tingido do tom. */
export function Tag({ tom = 'neutro', icone, children, className = '' }: PropsTag) {
  return (
    <span className={`tag tag--${tom} t-legenda ${className}`}>
      <Icone nome={icone ?? ICONE_TAG[tom]} tamanho={16} />
      <span>{children}</span>
    </span>
  )
}

export type NivelPrioridade = 'baixa' | 'media' | 'alta' | 'urgente'

const NOME_NIVEL: Record<NivelPrioridade, string> = { baixa: 'Baixa', media: 'Média', alta: 'Alta', urgente: 'Urgente' }
const BARRAS: Record<Exclude<NivelPrioridade, 'urgente'>, number> = { baixa: 1, media: 2, alta: 3 }

/**
 * Prioridade pela forma: barras crescentes (1, 2 ou 3 cheias) + o nome do nível, sempre escrito.
 * Só Urgente usa a cor de perigo, e troca as barras pelo triângulo de alerta.
 */
export function Prioridade({ nivel, className = '' }: { nivel: NivelPrioridade; className?: string }) {
  return (
    <span className={`prioridade prioridade--${nivel} t-corpo-pequeno ${className}`}>
      {nivel === 'urgente' ? (
        <Icone nome="alerta" tamanho={16} />
      ) : (
        <span className="prioridade__barras" aria-hidden="true">
          {[1, 2, 3].map((b) => (
            <span key={b} className={`prioridade__barra${b <= BARRAS[nivel] ? ' prioridade__barra--cheia' : ''}`} />
          ))}
        </span>
      )}
      <span>
        <span className="visualmente-oculto">Prioridade </span>
        {NOME_NIVEL[nivel]}
      </span>
    </span>
  )
}
