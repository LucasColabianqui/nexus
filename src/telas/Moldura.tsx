import { useState, type ReactNode } from 'react'
import { BarraInferior, NavLateral } from '../componentes/Navegacao'
import type { Ponto } from '../ponto'
import './moldura.css'

interface Props {
  ponto: Ponto
  ativo: string
  alertas: number
  aoNavegar: (id: string) => void
  children: ReactNode
}

/**
 * Moldura da aplicação, por largura:
 *  celular: barra inferior · tablet e notebook: trilho recolhido (abre por cima) · desktop: sidebar, recolhível.
 */
export function Moldura({ ponto, ativo, alertas, aoNavegar, children }: Props) {
  const [recolhidoNoDesktop, setRecolhidoNoDesktop] = useState(false)
  const [abertoNoTrilho, setAbertoNoTrilho] = useState(false)
  const celular = ponto === 'celular'
  const trilho = ponto === 'tablet' || ponto === 'notebook'
  const recolhido = trilho ? !abertoNoTrilho : recolhidoNoDesktop

  const navegar = (id: string) => {
    setAbertoNoTrilho(false)
    aoNavegar(id)
  }

  return (
    <div className={`moldura moldura--${ponto}`}>
      <a href="#conteudo" className="pular">
        Pular para o conteúdo
      </a>
      {!celular && (
        <>
          {trilho && abertoNoTrilho && <div className="moldura__veu" onClick={() => setAbertoNoTrilho(false)} aria-hidden="true" />}
          {trilho && abertoNoTrilho && <div className="moldura__reserva" aria-hidden="true" />}
          <NavLateral
            ativo={ativo}
            recolhido={recolhido}
            sobreposta={trilho && abertoNoTrilho}
            alertas={alertas}
            aoNavegar={navegar}
            aoAlternarModo={() => (trilho ? setAbertoNoTrilho((a) => !a) : setRecolhidoNoDesktop((r) => !r))}
          />
        </>
      )}
      <main id="conteudo" className="moldura__conteudo" tabIndex={-1}>
        {children}
      </main>
      {celular && <BarraInferior ativo={ativo} aoNavegar={aoNavegar} />}
    </div>
  )
}
