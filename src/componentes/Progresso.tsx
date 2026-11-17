import { useId } from 'react'
import { Icone } from './Icone'
import './progresso.css'

/** Estado de uma barra com limite (envelope de gastos): a cor só reforça o ícone e a mensagem. */
export type EstadoLimite = 'normal' | 'perto' | 'acima'

/**
 * Estado de um valor contra um limite: acima quando passa, perto a partir de `perto` (padrão 90%).
 * Use só quando passar do máximo é ruim (gasto x envelope). Para metas (XP, horas de estudo, água), deixe 'normal'.
 */
export function estadoDoLimite(valor: number, limite: number, perto = 0.9): EstadoLimite {
  if (valor > limite) return 'acima'
  if (limite > 0 && valor / limite >= perto) return 'perto'
  return 'normal'
}

const MENSAGEM_PADRAO: Record<Exclude<EstadoLimite, 'normal'>, string> = {
  perto: 'Perto do limite',
  acima: 'Acima do limite',
}

const proporcao = (valor: number, maximo: number) => (maximo > 0 ? Math.min(1, Math.max(0, valor / maximo)) : 0)

interface PropsBarra {
  rotulo: string
  valor: number
  maximo: number
  /** A fração já formatada, sempre escrita acima do trilho (ex.: "R$ 375,00 de R$ 500,00", "12 de 20 cartões"). */
  fracao: string
  estado?: EstadoLimite
  /** Mensagem de Perto/Acima do limite, com o quanto falta ou passou (ex.: "Perto do limite: faltam R$ 20,00"). */
  mensagem?: string
  className?: string
}

/**
 * Progresso com meta (envelope, horas de estudo, XP): rótulo e fração em mono acima do trilho de 4 px.
 * Perto e Acima do limite somam ícone + mensagem embaixo; a cor só reforça.
 * Acessível como role="progressbar" com o rótulo como nome e a fração como aria-valuetext
 * (aria-valuenow fica no máximo quando passa do limite; a mensagem diz quanto passou).
 */
export function ProgressoBarra({ rotulo, valor, maximo, fracao, estado = 'normal', mensagem, className = '' }: PropsBarra) {
  const id = useId()
  const p = proporcao(valor, maximo)
  return (
    <div className={`progresso-barra progresso-barra--${estado} ${className}`}>
      <div className="progresso-barra__topo" aria-hidden="true">
        <span id={`${id}-rotulo`} className="progresso-barra__rotulo t-corpo-pequeno">
          {rotulo}
        </span>
        <span className="progresso-barra__fracao t-numero-p">{fracao}</span>
      </div>
      <div
        className="progresso-barra__trilho"
        role="progressbar"
        aria-labelledby={`${id}-rotulo`}
        aria-valuemin={0}
        aria-valuemax={maximo}
        aria-valuenow={Math.min(maximo, Math.max(0, valor))}
        aria-valuetext={fracao}
      >
        <span className="progresso-barra__cheio" style={{ width: `${p * 100}%` }} />
      </div>
      {estado !== 'normal' && (
        <p className="progresso-barra__estado t-corpo-pequeno">
          <Icone nome={estado === 'perto' ? 'alerta' : 'erro'} tamanho={16} />
          <span>{mensagem ?? MENSAGEM_PADRAO[estado]}</span>
        </p>
      )}
    </div>
  )
}

interface PropsAnel {
  valor: number
  total: number
  /** Nome acessível (ex.: "Subtarefas", "Etapas da meta"). */
  rotulo: string
  /** 16 em linhas, 24 em cartões. */
  tamanho?: 16 | 24
  /** Fração escrita ao lado; padrão "3 de 4". */
  fracao?: string
  mostrarFracao?: boolean
  className?: string
}

/**
 * Progresso sem meta de valor (subtarefas, etapas): anel de traço 2 ao lado da fração em mono.
 * 16 px em linhas (Número/P), 24 em cartões (Número/M). role="progressbar" com a fração como aria-valuetext.
 */
export function ProgressoAnel({ valor, total, rotulo, tamanho = 16, fracao, mostrarFracao = true, className = '' }: PropsAnel) {
  const texto = fracao ?? `${valor} de ${total}`
  const r = (tamanho - 2) / 2
  const volta = 2 * Math.PI * r
  const p = proporcao(valor, total)
  return (
    <span
      className={`progresso-anel ${className}`}
      role="progressbar"
      aria-label={rotulo}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={Math.min(total, Math.max(0, valor))}
      aria-valuetext={texto}
    >
      <svg width={tamanho} height={tamanho} viewBox={`0 0 ${tamanho} ${tamanho}`} aria-hidden="true">
        <circle className="progresso-anel__trilho" cx={tamanho / 2} cy={tamanho / 2} r={r} />
        {p > 0 && (
          <circle
            className="progresso-anel__arco"
            cx={tamanho / 2}
            cy={tamanho / 2}
            r={r}
            strokeDasharray={volta}
            strokeDashoffset={volta * (1 - p)}
            transform={`rotate(-90 ${tamanho / 2} ${tamanho / 2})`}
          />
        )}
      </svg>
      {mostrarFracao && <span className={tamanho === 16 ? 't-numero-p' : 't-numero-m'}>{texto}</span>}
    </span>
  )
}
