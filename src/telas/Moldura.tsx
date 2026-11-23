import { useState, type CSSProperties, type ReactNode } from 'react'
import { AreaAssistente } from '../assistente/AreaAssistente'
import { CapturaGlobal } from '../captura/CapturaGlobal'
import { BarraInferior, NavLateral } from '../componentes/Navegacao'
import { Toasts } from '../componentes/Toasts'
import { useLoja } from '../dados/loja'
import type { Ponto } from '../ponto'
import './moldura.css'

interface Props {
  ponto: Ponto
  ativo: string
  aoNavegar: (id: string) => void
  children: ReactNode
}

/**
 * Moldura da aplicação, por largura:
 *  celular: barra inferior · tablet e notebook: trilho recolhido (abre por cima) · desktop: sidebar, recolhível.
 * Também monta o que vale em qualquer tela: a captura (+ e Ctrl K), o assistente e os toasts.
 */
export function Moldura({ ponto, ativo, aoNavegar, children }: Props) {
  const { estado, despachar } = useLoja()
  const [recolhidoNoDesktop, setRecolhidoNoDesktop] = useState(false)
  const [abertoNoTrilho, setAbertoNoTrilho] = useState(false)
  const celular = ponto === 'celular'
  const trilho = ponto === 'tablet' || ponto === 'notebook'
  const recolhido = trilho ? !abertoNoTrilho : recolhidoNoDesktop
  const larguraNav = celular ? 0 : recolhido || trilho ? 64 : 248

  const navegar = (id: string) => {
    setAbertoNoTrilho(false)
    // No computador o assistente é uma gaveta ao lado da tela atual (o item abre e fecha); no celular, uma tela.
    if (id === 'assistente' && !celular) despachar({ tipo: estado.ui.assistenteAberto ? 'ui/fecharAssistente' : 'ui/abrirAssistente' })
    else aoNavegar(id)
  }

  return (
    <div
      className={`moldura moldura--${ponto}${estado.ui.assistenteAberto && !celular ? ' moldura--gaveta' : ''}`}
      style={{ '--largura-nav': `${larguraNav}px` } as CSSProperties}
    >
      <a href="#conteudo" className="pular">
        Pular para o conteúdo
      </a>
      {!celular && (
        <>
          {trilho && abertoNoTrilho && <div className="moldura__veu" onClick={() => setAbertoNoTrilho(false)} aria-hidden="true" />}
          {trilho && abertoNoTrilho && <div className="moldura__reserva" aria-hidden="true" />}
          <NavLateral
            // A página atual continua marcada com a gaveta aberta; o Assistente ganha o estado "aberto" à parte.
            ativo={ativo}
            assistenteAberto={estado.ui.assistenteAberto}
            recolhido={recolhido}
            sobreposta={trilho && abertoNoTrilho}
            aoNavegar={navegar}
            aoAlternarModo={() => (trilho ? setAbertoNoTrilho((a) => !a) : setRecolhidoNoDesktop((r) => !r))}
          />
        </>
      )}
      <main id="conteudo" className="moldura__conteudo" tabIndex={-1}>
        {children}
      </main>
      <AreaAssistente ponto={ponto} />
      {celular && <BarraInferior ativo={ativo} aoNavegar={navegar} />}
      <CapturaGlobal ponto={ponto} />
      <Toasts />
    </div>
  )
}
