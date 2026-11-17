import type { ReactNode } from 'react'
import { Icone } from './Icone'
import './escolha.css'

interface PropsRadio<T extends string> {
  nome: string
  valor: T
  atual: T | undefined
  rotulo: ReactNode
  aoEscolher: (v: T) => void
  desabilitado?: boolean
}

/** Rádio: círculo de 20 numa linha de 44; selecionado = anel e ponto em texto 1. Sem cobre. */
export function Radio<T extends string>({ nome, valor, atual, rotulo, aoEscolher, desabilitado }: PropsRadio<T>) {
  return (
    <label className={`radio${desabilitado ? ' radio--desabilitado' : ''}`}>
      <input type="radio" className="visualmente-oculto" name={nome} value={valor} checked={atual === valor} disabled={desabilitado} onChange={() => aoEscolher(valor)} />
      <span className="radio__circulo" aria-hidden="true" />
      <span className="t-corpo">{rotulo}</span>
    </label>
  )
}

interface PropsToggle {
  ligado: boolean
  aoAlternar: (v: boolean) => void
  rotulo: ReactNode
  /** Texto de apoio logo abaixo (o que muda ao desligar). */
  ajuda?: ReactNode
  desabilitado?: boolean
}

/** Toggle: liga e desliga na hora, com o rótulo à esquerda e o trilho à direita (linha de 44). */
export function Toggle({ ligado, aoAlternar, rotulo, ajuda, desabilitado }: PropsToggle) {
  return (
    <div className="toggle-bloco">
      <label className={`toggle${desabilitado ? ' toggle--desabilitado' : ''}`}>
        <span className="t-corpo">{rotulo}</span>
        <input type="checkbox" role="switch" className="visualmente-oculto" checked={ligado} disabled={desabilitado} onChange={(ev) => aoAlternar(ev.target.checked)} />
        <span className="toggle__trilho" aria-hidden="true">
          <span className="toggle__bola" />
        </span>
      </label>
      {ajuda && <p className="t-corpo-pequeno texto-2">{ajuda}</p>}
    </div>
  )
}

interface PropsChip {
  selecionado: boolean
  aoAlternar: () => void
  icone?: string
  contagem?: number
  children: ReactNode
  desabilitado?: boolean
}

/** Chip: pílula de 32 dentro de alvo de 44. Selecionado = superfície 2, visto e peso 600, sem cor. */
export function Chip({ selecionado, aoAlternar, icone, contagem, children, desabilitado }: PropsChip) {
  return (
    <button type="button" className={`chip${selecionado ? ' chip--selecionado' : ''}`} aria-pressed={selecionado} disabled={desabilitado} onClick={aoAlternar}>
      <span className="chip__pilula">
        {selecionado ? <Icone nome="visto" tamanho={16} /> : icone && <Icone nome={icone} tamanho={16} />}
        <span className={selecionado ? 't-rotulo' : 't-rotulo-medio'}>{children}</span>
        {contagem !== undefined && <span className="t-numero-p texto-3">{contagem}</span>}
      </span>
    </button>
  )
}
