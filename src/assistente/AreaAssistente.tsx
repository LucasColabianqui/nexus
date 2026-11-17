import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent, type RefObject } from 'react'
import { BotaoIcone } from '../componentes/Botao'
import { Icone } from '../componentes/Icone'
import { decisoesAbertas } from '../dados/assistente'
import { useLoja } from '../dados/loja'
import type { Ponto } from '../ponto'
import { irPara } from '../rotas'
import { CampoAssistente, Conversa } from './Conversa'
import { useAcoesAssistente, useRespondedor } from './usarAssistente'
import './gaveta.css'

/** A partir de 1440 px a gaveta é fixa e empurra o conteúdo; abaixo, sobreposta com véu. */
const CONSULTA_FIXA = '(min-width: 1440px)'

function assinarLargura(aviso: () => void) {
  const m = window.matchMedia(CONSULTA_FIXA)
  m.addEventListener('change', aviso)
  return () => m.removeEventListener('change', aviso)
}

function useGavetaFixa(): boolean {
  return useSyncExternalStore(
    assinarLargura,
    () => window.matchMedia(CONSULTA_FIXA).matches,
    () => true,
  )
}

/** Seletores do que recebe foco pelo Tab, para prender o foco na gaveta sobreposta. */
const FOCAVEIS = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Sempre montada na Moldura, depois do <main>.
 *  - Roda o respondedor (também no celular, onde a conversa é a tela #/assistente).
 *  - Computador, com ui.assistenteAberto: a gaveta (fixa a partir de 1440 px; sobreposta abaixo disso).
 *  - Demonstração (só em desenvolvimento): ?pedido=<texto> abre o assistente e envia o pedido; &passo=decidir escolhe
 *    a primeira opção de cada decisão; &passo=aplicar também confirma. Ex.: /?pedido=Monte%20meu%20dia&passo=aplicar
 */
export function AreaAssistente({ ponto }: { ponto: Ponto }) {
  const { estado, despachar } = useLoja()
  const fixa = useGavetaFixa()
  const celular = ponto === 'celular'
  const aberta = estado.ui.assistenteAberto && !celular
  const gaveta = useRef<HTMLDivElement>(null)
  const quemAbriu = useRef<HTMLElement | null>(null)
  const estavaAberta = useRef(aberta)

  useRespondedor()
  useDemonstracao(celular)

  // Lembra quem tinha o foco fora da gaveta, para devolver ao fechar.
  useEffect(() => {
    const aoFocar = (ev: FocusEvent) => {
      const alvo = ev.target
      if (alvo instanceof HTMLElement && !gaveta.current?.contains(alvo)) quemAbriu.current = alvo
    }
    document.addEventListener('focusin', aoFocar)
    return () => document.removeEventListener('focusin', aoFocar)
  }, [])

  // Abriu: foco no campo. Fechou: o foco volta para quem abriu (ou para o conteúdo).
  useEffect(() => {
    if (aberta && !estavaAberta.current) gaveta.current?.querySelector<HTMLElement>('textarea')?.focus()
    if (!aberta && estavaAberta.current) {
      const volta = quemAbriu.current
      if (volta?.isConnected) volta.focus()
      else document.getElementById('conteudo')?.focus()
    }
    estavaAberta.current = aberta
  }, [aberta])

  const fechar = useCallback(() => despachar({ tipo: 'ui/fecharAssistente' }), [despachar])
  if (!aberta) return null
  return <Gaveta ref={gaveta} fixa={fixa} aoFechar={fechar} />
}

function Gaveta({ ref, fixa, aoFechar }: { ref: RefObject<HTMLDivElement | null>; fixa: boolean; aoFechar: () => void }) {
  const [expandida, setExpandida] = useState(false)
  const idTitulo = useId()
  const modal = !fixa || expandida

  // Sobreposta: a página atrás não rola.
  useEffect(() => {
    if (!modal) return
    const html = document.documentElement
    const antes = html.style.overflow
    html.style.overflow = 'hidden'
    return () => {
      html.style.overflow = antes
    }
  }, [modal])

  // Modal (sobreposta ou em tela cheia): Esc e Tab são ouvidos no documento, para valer mesmo se o foco cair fora
  // (ex.: um botão que sumiu). Um <dialog> aberto por cima (a captura) cuida das próprias teclas.
  useEffect(() => {
    if (!modal) return
    const aoTeclar = (ev: globalThis.KeyboardEvent) => {
      const g = ref.current
      if (!g || document.querySelector('dialog[open]')) return
      if (ev.key === 'Escape') {
        ev.preventDefault()
        if (expandida) setExpandida(false)
        else aoFechar()
        return
      }
      if (ev.key !== 'Tab') return
      const focaveis = [...g.querySelectorAll<HTMLElement>(FOCAVEIS)].filter((el) => el.getClientRects().length > 0 || el === document.activeElement)
      if (!focaveis.length) return
      const primeiro = focaveis[0]
      const ultimo = focaveis[focaveis.length - 1]
      const ativo = document.activeElement
      if (!g.contains(ativo)) {
        ev.preventDefault()
        ;(ev.shiftKey ? ultimo : primeiro).focus()
      } else if (ev.shiftKey && ativo === primeiro) {
        ev.preventDefault()
        ultimo.focus()
      } else if (!ev.shiftKey && ativo === ultimo) {
        ev.preventDefault()
        primeiro.focus()
      }
    }
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [modal, expandida, aoFechar, ref])

  // Fixa (não modal): Esc com o foco dentro da gaveta fecha.
  const aoTeclar = (ev: KeyboardEvent<HTMLDivElement>) => {
    if (modal || ev.key !== 'Escape') return
    ev.stopPropagation()
    aoFechar()
  }

  const classe = `gaveta gaveta--${fixa ? 'fixa' : 'sobreposta'}${expandida ? ' gaveta--expandida' : ''}`
  return (
    <>
      {!fixa && !expandida && <div className="gaveta-veu" aria-hidden="true" onClick={aoFechar} />}
      <div ref={ref} className={classe} role={modal ? 'dialog' : 'region'} aria-modal={modal || undefined} aria-labelledby={idTitulo} onKeyDown={aoTeclar}>
        <header className="gaveta__cabecalho">
          <Icone nome="assistente" />
          <h2 id={idTitulo} className="gaveta__titulo t-subtitulo">
            Assistente
          </h2>
          <BotaoIcone
            icone={expandida ? 'seta-direita' : 'externo'}
            rotulo={expandida ? 'Voltar para a gaveta' : 'Abrir em tela cheia'}
            aria-pressed={expandida}
            onClick={() => setExpandida((x) => !x)}
          />
          <BotaoIcone icone="fechar" rotulo="Fechar o assistente" onClick={aoFechar} />
        </header>
        <Conversa />
        <div className="gaveta__rodape">
          <CampoAssistente />
        </div>
      </div>
    </>
  )
}

/** Uma vez por carregamento da página (o StrictMode roda os efeitos duas vezes). */
let pedidoDaUrlEnviado = false

/**
 * ?pedido=…&passo=decidir|aplicar: SÓ em desenvolvimento, para demonstração e capturas (em produção, nada acontece:
 * um link nunca decide nem confirma por você). Depois de lidos, os parâmetros saem da URL (o hash fica).
 */
function useDemonstracao(celular: boolean) {
  const { estado, despachar } = useLoja()
  const { enviar, confirmar } = useAcoesAssistente()
  const passo = useRef<string | null>(null)

  useEffect(() => {
    if (!import.meta.env.DEV || pedidoDaUrlEnviado) return
    const url = new URL(window.location.href)
    const pedido = url.searchParams.get('pedido')
    if (!pedido) return
    pedidoDaUrlEnviado = true
    const p = url.searchParams.get('passo')
    passo.current = p === 'decidir' || p === 'aplicar' ? p : null
    url.searchParams.delete('pedido')
    url.searchParams.delete('passo')
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    if (celular) irPara('assistente')
    else despachar({ tipo: 'ui/abrirAssistente' })
    enviar(pedido)
  }, [celular, despachar, enviar])

  const propostas = estado.assistente.propostas
  useEffect(() => {
    const alvo = passo.current
    const p = propostas[propostas.length - 1]
    if (!import.meta.env.DEV || !alvo || !p || p.estado !== 'aberta') return
    if (decisoesAbertas(p) > 0) {
      for (const d of p.decisoes) if (!d.escolhida) despachar({ tipo: 'assistente/decidir', propostaId: p.id, decisaoId: d.id, opcaoId: d.opcoes[0].id })
      return
    }
    passo.current = null
    if (alvo === 'aplicar') confirmar(p.id)
  }, [propostas, despachar, confirmar])
}
