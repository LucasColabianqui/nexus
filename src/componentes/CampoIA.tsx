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
  /** Começa já gravando (toque longo no +). */
  comecarGravando?: boolean
  className?: string
}

/**
 * Campo do assistente e da captura: escrever, falar e enviar. O microfone fica sempre visível.
 * Enviar só ativa com texto. Gravando: rótulo com ícone + tempo em mono e a transcrição ao vivo; ✓ conclui, x descarta.
 */
export function CampoIA({ valor, aoMudar, aoEnviar, rotulo, exemplo, motivoDesabilitado, autoFoco, comecarGravando, className = '' }: Props) {
  const { estado } = useLoja()
  const voz = useVoz({ local: estado.config.assistente.transcricao === 'aparelho' })
  const area = useRef<HTMLTextAreaElement>(null)
  const desabilitado = !!motivoDesabilitado
  const iniciarVoz = voz.iniciar

  useEffect(() => {
    if (comecarGravando) void iniciarVoz()
  }, [comecarGravando, iniciarVoz])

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

  if (voz.estado === 'gravando') {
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
