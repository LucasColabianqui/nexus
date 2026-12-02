import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Botao } from '../componentes/Botao'
import { CampoIA } from '../componentes/CampoIA'
import { Icone } from '../componentes/Icone'
import type { Mensagem, Proposta } from '../dados/assistente'
import { useLoja } from '../dados/loja'
import { CartaoProposta } from './CartaoProposta'
import { plural } from './simulador'
import { useAcoesAssistente } from './usarAssistente'
import './conversa.css'

const SUGESTOES = ['Monte meu dia.', 'Monte meu dia de amanhã.', 'Gastei 45 no mercado.']

/** Texto curto para o leitor de tela quando chega uma proposta (o cartão inteiro seria longo demais). */
function anuncioDaProposta(p: Proposta | undefined): string {
  if (!p) return ''
  const dec = p.decisoes.length ? ` e ${plural(p.decisoes.length, 'decisão', 'decisões')}` : ''
  return `Proposta nº ${p.numero}: ${plural(p.alteracoes.length, 'alteração', 'alterações')}${dec}. Nada muda antes de você confirmar.`
}

/**
 * A conversa (IA/Mensagem): sua bolha à direita, o assistente sem bolha, as propostas como cartões.
 * Alinhada embaixo e rolando até a última mensagem. Respostas novas vão para uma região aria-live, em resumo.
 */
export function Conversa() {
  const { estado } = useLoja()
  const { conversa, pensando, propostas } = estado.assistente
  const rolagem = useRef<HTMLDivElement>(null)
  const secao = useRef<HTMLElement>(null)
  // Botões que somem depois do clique (sugestões, Liberar, Agora não, Tentar de novo) devolvem o foco ao campo.
  const focarCampo = () => secao.current?.closest('.gaveta, .tela-assistente')?.querySelector<HTMLTextAreaElement>('textarea')?.focus()

  useEffect(() => {
    const r = rolagem.current
    if (r) r.scrollTop = r.scrollHeight
  }, [conversa.length, pensando])

  const ultima = conversa[conversa.length - 1]
  let anuncio = ''
  if (pensando) anuncio = 'Lendo sua agenda e suas tarefas…'
  else if (ultima?.autor === 'assistente') {
    if (ultima.tipo === 'proposta') {
      const antes = conversa[conversa.length - 2]
      anuncio = `${antes?.autor === 'assistente' ? `${antes.texto ?? ''} ` : ''}${anuncioDaProposta(propostas.find((p) => p.id === ultima.propostaId))}`
    } else anuncio = ultima.texto ?? ''
  }

  return (
    <section ref={secao} className="conversa" aria-label="Conversa com o assistente">
      <div className="conversa__rolagem" ref={rolagem} tabIndex={0} aria-label="Mensagens">
        <ol className="conversa__lista">
          {conversa.length === 0 && !pensando && (
            <li>
              <BoasVindas focarCampo={focarCampo} />
            </li>
          )}
          {conversa.map((m, i) => (
            <li key={m.id} className={m.autor === 'voce' ? 'conversa__item conversa__item--voce' : 'conversa__item'}>
              <ItemDaConversa m={m} ultima={i === conversa.length - 1} conversa={conversa} focarCampo={focarCampo} />
            </li>
          ))}
          {pensando && (
            <li className="conversa__item">
              <MensagemAssistente icone="assistente">
                <span className="mensagem__pensando">
                  <span className="mensagem__anel" aria-hidden="true" />
                  <span className="t-corpo texto-2">Lendo sua agenda e suas tarefas…</span>
                </span>
              </MensagemAssistente>
            </li>
          )}
        </ol>
      </div>
      <p className="visualmente-oculto" aria-live="polite">
        {anuncio}
      </p>
    </section>
  )
}

function BoasVindas({ focarCampo }: { focarCampo: () => void }) {
  const { estado } = useLoja()
  const { enviar } = useAcoesAssistente()
  return (
    <MensagemAssistente icone="assistente">
      <p className="t-corpo">
        Oi{estado.config.nome ? `, ${estado.config.nome}` : ''}. Eu leio sua agenda e suas tarefas e proponho mudanças; nada muda nos seus dados antes de você confirmar.
      </p>
      <div className="mensagem__sugestoes">
        {SUGESTOES.map((s) => (
          <Botao
            key={s}
            tipo="secundario"
            onClick={() => {
              enviar(s)
              focarCampo()
            }}
          >
            {s.replace(/\.$/, '')}
          </Botao>
        ))}
      </div>
    </MensagemAssistente>
  )
}

function ItemDaConversa({ m, ultima, conversa, focarCampo }: { m: Mensagem; ultima: boolean; conversa: Mensagem[]; focarCampo: () => void }) {
  const { estado } = useLoja()
  const acoes = useAcoesAssistente()

  if (m.autor === 'voce') {
    return (
      <div className="mensagem-voce">
        <span className="visualmente-oculto">Você:</span>
        {m.tipo === 'voz' && (
          <span className="mensagem-voce__voz t-corpo-pequeno texto-2">
            <Icone nome="microfone" tamanho={16} />
            Falado · transcrito {estado.config.assistente.transcricao === 'aparelho' ? 'no aparelho' : 'na nuvem'}
          </span>
        )}
        <p className="t-corpo">{m.texto}</p>
      </div>
    )
  }

  if (m.tipo === 'proposta' && m.propostaId) return <CartaoProposta propostaId={m.propostaId} />

  if (m.tipo === 'erro') {
    const pedido = [...conversa.slice(0, conversa.indexOf(m))].reverse().find((x) => x.autor === 'voce')
    return (
      <MensagemAssistente icone="erro" erro>
        <p className="t-corpo">{m.texto}</p>
        {ultima && pedido?.texto && (
          <Botao
            tipo="texto"
            icone="repetir"
            className="mensagem__acao"
            onClick={() => {
              acoes.enviar(pedido.texto!)
              focarCampo()
            }}
          >
            Tentar de novo
          </Botao>
        )}
      </MensagemAssistente>
    )
  }

  const pedeLiberar = m.tipo === 'permissao' && ultima && !estado.assistente.valoresLiberados
  return (
    <MensagemAssistente icone={m.tipo === 'permissao' ? 'cadeado' : 'assistente'}>
      <p className="t-corpo">{m.texto}</p>
      {pedeLiberar && (
        <div className="mensagem__sugestoes">
          <Botao
            tipo="secundario"
            icone="olho"
            onClick={() => {
              acoes.liberarValores()
              focarCampo()
            }}
          >
            Liberar só nesta conversa
          </Botao>
          <Botao
            tipo="texto"
            onClick={() => {
              acoes.recusarValores()
              focarCampo()
            }}
          >
            Agora não
          </Botao>
        </div>
      )}
    </MensagemAssistente>
  )
}

function MensagemAssistente({ icone, erro, children }: { icone: string; erro?: boolean; children: ReactNode }) {
  return (
    <div className={`mensagem-assistente${erro ? ' mensagem-assistente--erro' : ''}`}>
      <Icone nome={icone} className="mensagem-assistente__icone" />
      <div className="mensagem-assistente__corpo">
        <p className="t-legenda texto-3">{erro ? 'Assistente · erro' : 'Assistente'}</p>
        {children}
      </div>
    </div>
  )
}

/** IA/Campo: o CampoIA ligado ao assistente. Enviar despacha assistente/enviar. */
export function CampoAssistente({ autoFoco }: { autoFoco?: boolean }) {
  const [valor, setValor] = useState('')
  const { enviar } = useAcoesAssistente()
  return (
    <CampoIA
      valor={valor}
      aoMudar={setValor}
      aoEnviar={(texto, origem) => {
        enviar(texto, origem)
        setValor('')
      }}
      rotulo="Mensagem para o assistente"
      exemplo="Peça ao assistente"
      autoFoco={autoFoco}
      className="campo-assistente"
    />
  )
}
