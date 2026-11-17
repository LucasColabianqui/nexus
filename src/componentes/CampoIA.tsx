import { useEffect, useRef, type KeyboardEvent } from 'react'
import { useLoja } from '../dados/loja'
import { cronometro } from '../dados/formato'
import { useVoz } from '../voz'
import { BotaoIcone } from './Botao'
import { Icone } from './Icone'
import './campo-ia.css'

interface Props {
  valor: string
  aoMudar: (v: string) => void
  /** Envia o texto digitado ou a transcrição concluída. */
  aoEnviar: (texto: string, origem: 'texto' | 'voz') => void
  /** Nome acessível do campo. */
  rotulo: string
  exemplo: string
  /** Desabilitado, com o motivo escrito (ex.: sem conexão). */
  motivoDesabilitado?: string
  autoFoco?: boolean
  /** Começa já gravando (toque longo no +). Só vale ao montar: quem usa decide se monta de novo gravando. */
  comecarGravando?: boolean
  /** Avisa quem usa quando a gravação começa ou termina e o que já foi transcrito (para não descartar em silêncio). */
  aoMudarGravacao?: (gravando: boolean, transcricao: string) => void
  className?: string
}

/**
 * Campo do assistente e da captura: escrever, falar e enviar. O microfone fica sempre visível.
 * Enviar só ativa com texto. Gravando: rótulo com ícone + tempo em mono e a transcrição ao vivo; ✓ conclui, x descarta.
 */
export function CampoIA({ valor, aoMudar, aoEnviar, rotulo, exemplo, motivoDesabilitado, autoFoco, comecarGravando, aoMudarGravacao, className = '' }: Props) {
  const { estado } = useLoja()
  const voz = useVoz({ local: estado.config.assistente.transcricao === 'aparelho' })
  const area = useRef<HTMLTextAreaElement>(null)
  const concluirRef = useRef<HTMLButtonElement>(null)
  const desabilitado = !!motivoDesabilitado
  const { iniciar: iniciarVoz, cancelar: cancelarVoz } = voz
  const gravando = voz.estado === 'gravando'
  const avisoGravacao = useRef(aoMudarGravacao)
  avisoGravacao.current = aoMudarGravacao

  // Só ao montar. A limpeza cancela o pedido em andamento (no StrictMode o efeito roda duas vezes).
  useEffect(() => {
    if (!comecarGravando) return
    void iniciarVoz()
    return () => cancelarVoz()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Quem usa sabe que há uma gravação (com ou sem texto) e pode pedir confirmação antes de fechar.
  useEffect(() => {
    avisoGravacao.current?.(gravando, voz.texto)
  }, [gravando, voz.texto])

  // Foco: ao começar a gravar vai para "Concluir gravação"; ao terminar, volta ao campo de texto.
  const gravavaAntes = useRef(false)
  useEffect(() => {
    if (gravando) concluirRef.current?.focus()
    else if (gravavaAntes.current) area.current?.focus()
    gravavaAntes.current = gravando
  }, [gravando])

  useEffect(() => {
    const a = area.current
    if (!a) return
    a.style.height = 'auto'
    a.style.height = `${Math.min(a.scrollHeight, 120)}px`
  }, [valor])

  const enviar = () => {
    const t = valor.trim()
    if (t && !desabilitado) aoEnviar(t, 'texto')
  }

  const aoTeclar = (ev: KeyboardEvent<HTMLTextAreaElement>) => {
    if (ev.key === 'Enter' && !ev.shiftKey && !ev.nativeEvent.isComposing) {
      ev.preventDefault()
      enviar()
    }
  }

  if (gravando) {
    return (
      <div className={`campo-ia campo-ia--gravando ${className}`}>
        <BotaoIcone icone="fechar" rotulo="Descartar gravação" onClick={voz.cancelar} />
        <div className="campo-ia__gravacao">
          <span className="campo-ia__estado t-legenda-forte">
            <Icone nome="microfone" tamanho={16} />
            Gravando
            <span className="t-numero-p">{cronometro(voz.segundos)}</span>
          </span>
          <span className="campo-ia__transcricao t-corpo" aria-live="polite">
            {voz.texto || <span className="texto-3">Fale do seu jeito…</span>}
          </span>
        </div>
        <BotaoIcone
          ref={concluirRef}
          icone="visto"
          rotulo="Concluir gravação"
          tipo="secundario"
          onClick={() => {
            const t = voz.concluir().trim()
            if (t) aoEnviar(t, 'voz')
          }}
        />
      </div>
    )
  }

  const avisoVoz = voz.estado === 'indisponivel' || voz.estado === 'erro' ? voz.motivo : undefined

  return (
    <div className={`campo-ia-bloco ${className}`}>
      <div className={`campo-ia${desabilitado ? ' campo-ia--desabilitado' : ''}`}>
        <textarea
          ref={area}
          className="campo-ia__texto t-corpo"
          rows={1}
          value={valor}
          aria-label={rotulo}
          placeholder={exemplo}
          disabled={desabilitado}
          autoFocus={autoFoco}
          onChange={(ev) => aoMudar(ev.target.value)}
          onKeyDown={aoTeclar}
        />
        <BotaoIcone
          icone="microfone"
          rotulo={voz.estado === 'preparando' ? 'Preparando a transcrição no aparelho…' : 'Falar'}
          disabled={desabilitado || voz.estado === 'preparando'}
          onClick={() => void voz.iniciar()}
        />
        <BotaoIcone icone="enviar" rotulo="Enviar" tipo="secundario" className="campo-ia__enviar" disabled={desabilitado || !valor.trim()} onClick={enviar} />
      </div>
      {(motivoDesabilitado || avisoVoz) && (
        <p className="campo-ia__motivo t-corpo-pequeno texto-2" role="status">
          {motivoDesabilitado ?? avisoVoz}
        </p>
      )}
    </div>
  )
}
