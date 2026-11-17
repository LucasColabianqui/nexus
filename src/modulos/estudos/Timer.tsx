import { No, type EstadoNo } from '../../componentes/Fio'
import { cronometro } from '../../dados/formato'
import './timer.css'

/** Estados do Timer do Figma: Parado, Rodando, Pausado, Pausa e Concluído. */
export type EstadoTimer = 'parado' | 'rodando' | 'pausado' | 'pausa' | 'concluido'

/** O nó na ponta do anel diz o estado pela forma: cobre rodando, vazado pausado, tracejado na pausa, cheio concluído. */
const NO: Record<EstadoTimer, EstadoNo | null> = { parado: null, rodando: 'agora', pausado: 'proximo', pausa: 'pendente', concluido: 'feito' }

const NOME: Record<EstadoTimer, string> = { parado: 'parado', rodando: 'correndo', pausado: 'pausado', pausa: 'pausa', concluido: 'concluído' }

interface Props {
  estado: EstadoTimer
  /** Segundos que faltam (com fração: o anel anda suave; o tempo escrito arredonda para cima). */
  restanteSeg: number
  totalSeg: number
  /** Legenda sob o tempo ("foco · bloco 2 de 4"). O compacto mostra só o tempo. */
  legenda?: string
  compacto?: boolean
  className?: string
}

const D = 240
const R = (D - 2) / 2
const VOLTA = 2 * Math.PI * R

/**
 * Timer circular (Pomodoro): anel de 2 px que avança a partir do topo, com o nó do estado na ponta. Tempo em
 * Número/G e a legenda do bloco. Compacto (64 px): só o tempo. Os controles ficam fora, em Botões.
 * role="timer" (não anuncia a cada segundo); quem muda de fase avisa numa região própria.
 */
export function Timer({ estado, restanteSeg, totalSeg, legenda, compacto, className = '' }: Props) {
  const restante = Math.max(0, restanteSeg)
  const p = estado === 'concluido' ? 1 : estado === 'parado' || totalSeg <= 0 ? 0 : Math.min(1, Math.max(0, 1 - restante / totalSeg))
  const tempo = cronometro(Math.ceil(restante - 1e-6))
  const no = compacto ? null : NO[estado]
  const angulo = -Math.PI / 2 + 2 * Math.PI * p
  const x = ((D / 2 + R * Math.cos(angulo)) / D) * 100
  const y = ((D / 2 + R * Math.sin(angulo)) / D) * 100
  return (
    <div className={`timer timer--${estado}${compacto ? ' timer--compacto' : ''} ${className}`} role="timer" aria-label={`${tempo}, ${legenda ?? NOME[estado]}`}>
      <svg className="timer__anel" viewBox={`0 0 ${D} ${D}`} aria-hidden="true">
        <circle className="timer__trilho" cx={D / 2} cy={D / 2} r={R} />
        {p > 0 && (
          <circle
            className="timer__arco"
            cx={D / 2}
            cy={D / 2}
            r={R}
            strokeDasharray={VOLTA}
            strokeDashoffset={VOLTA * (1 - p)}
            transform={`rotate(-90 ${D / 2} ${D / 2})`}
          />
        )}
      </svg>
      {no && (
        <span className="timer__no" style={{ left: `${x}%`, top: `${y}%` }}>
          <No estado={no} />
        </span>
      )}
      <span className="timer__leitura" aria-hidden="true">
        <span className={compacto ? 't-numero-p' : 't-numero-g'}>{tempo}</span>
        {!compacto && legenda && <span className="timer__legenda t-legenda">{legenda}</span>}
      </span>
    </div>
  )
}
