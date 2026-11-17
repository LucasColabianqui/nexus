import { useEffect, useId, useRef, useState } from 'react'
import { Botao, BotaoIcone } from '../componentes/Botao'
import { Icone } from '../componentes/Icone'
import { Sobreposicao } from '../componentes/Sobreposicao'
import { PRAZO_DESFAZER_MS } from '../dados/assistente'
import { agora } from '../dados/formato'
import { useLoja } from '../dados/loja'
import type { Ponto } from '../ponto'
import { irPara } from '../rotas'
import { CampoAssistente, Conversa } from './Conversa'
import { plural } from './simulador'
import { useAcoesAssistente } from './usarAssistente'
import './gaveta.css'

/**
 * O assistente em tela cheia (rota #/assistente, usada no celular): cabeçalho "Assistente", a conversa
 * e o campo logo acima da barra inferior. O respondedor roda na AreaAssistente, que fica sempre montada.
 * A classe .tela-assistente no contêiner raiz é usada pela Moldura/toasts para subir os avisos acima do campo.
 */
export function TelaAssistente(_props: { ponto: Ponto }) {
  return (
    <div className="tela-assistente">
      <header className="tela-assistente__cabecalho">
        <h1 className="t-titulo">Assistente</h1>
        <MenuMais />
      </header>
      <Conversa />
      <div className="tela-assistente__campo">
        <CampoAssistente />
      </div>
    </div>
  )
}

/** "Mais opções": apagar a conversa (pede confirmação) e a privacidade do assistente. */
function MenuMais() {
  const { estado } = useLoja()
  const { apagarConversa } = useAcoesAssistente()
  const [aberto, setAberto] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const idMenu = useId()
  const caixa = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!aberto) return
    const fora = (ev: PointerEvent) => {
      if (!caixa.current?.contains(ev.target as Node)) setAberto(false)
    }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
  }, [aberto])

  const focarBotao = () => caixa.current?.querySelector<HTMLElement>('button')?.focus()
  const fechar = () => {
    setAberto(false)
    focarBotao()
  }

  const { propostas } = estado.assistente
  const abertas = propostas.filter((p) => p.estado === 'aberta').length
  const agoraMs = agora().getTime()
  const desfaziveis = propostas.filter((p) => p.estado === 'aplicada' && p.aplicadaEm && agoraMs - Date.parse(p.aplicadaEm) <= PRAZO_DESFAZER_MS).length

  return (
    <div
      ref={caixa}
      onKeyDown={(ev) => {
        if (ev.key === 'Escape' && aberto) {
          ev.stopPropagation()
          fechar()
        }
      }}
    >
      <BotaoIcone icone="mais-opcoes" rotulo="Mais opções" aria-expanded={aberto} aria-controls={idMenu} onClick={() => setAberto((a) => !a)} />
      {aberto && (
        <ul id={idMenu} className="menu-mais" aria-label="Mais opções do assistente">
          <li>
            <button
              type="button"
              className="menu-mais__item t-rotulo-medio"
              onClick={() => {
                setAberto(false)
                setConfirmando(true)
              }}
            >
              <Icone nome="lixeira" />
              Apagar a conversa
            </button>
          </li>
          <li>
            <button type="button" className="menu-mais__item t-rotulo-medio" onClick={() => irPara('configuracoes/assistente')}>
              <Icone nome="cadeado" />
              Privacidade do assistente
            </button>
          </li>
        </ul>
      )}
      <Sobreposicao
        aberto={confirmando}
        variante="folha"
        titulo="Apagar a conversa?"
        aoFechar={() => {
          setConfirmando(false)
          focarBotao()
        }}
      >
        <p className="t-corpo texto-2">
          As mensagens somem{abertas ? ` e ${abertas === 1 ? 'a proposta aberta é descartada' : `as ${abertas} propostas abertas são descartadas`}` : ''}.
          {desfaziveis
            ? ` ${plural(desfaziveis, 'proposta aplicada continua', 'propostas aplicadas continuam')} aqui, com o Desfazer, até completar 24 horas.`
            : ' Nada nos seus dados muda.'}
        </p>
        <div className="tela-assistente__confirmar">
          <Botao
            tipo="perigo"
            icone="lixeira"
            onClick={() => {
              apagarConversa()
              setConfirmando(false)
              focarBotao()
            }}
          >
            Apagar a conversa
          </Botao>
          <Botao
            tipo="secundario"
            onClick={() => {
              setConfirmando(false)
              focarBotao()
            }}
          >
            Manter
          </Botao>
        </div>
      </Sobreposicao>
    </div>
  )
}
