import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Voz por Web Speech API. Por padrão a transcrição é feita NO APARELHO (Configurações > Assistente):
 * se o navegador não faz isso, a voz fica indisponível com o motivo escrito, em vez de mandar o áudio para a nuvem.
 * O áudio nunca é guardado; só o texto.
 */

interface ResultadoFala {
  isFinal: boolean
  0: { transcript: string }
}
interface EventoResultado {
  resultIndex: number
  results: ArrayLike<ResultadoFala>
}
interface ReconhecimentoFala {
  lang: string
  continuous: boolean
  interimResults: boolean
  processLocally?: boolean
  start(): void
  stop(): void
  abort(): void
  onresult: ((ev: EventoResultado) => void) | null
  onerror: ((ev: { error: string }) => void) | null
  onend: (() => void) | null
}
interface OpcoesDisponibilidade {
  langs: string[]
  processLocally: boolean
}
interface ConstrutorFala {
  new (): ReconhecimentoFala
  available?: (o: OpcoesDisponibilidade) => Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>
  install?: (o: OpcoesDisponibilidade) => Promise<boolean>
}

function construtor(): ConstrutorFala | undefined {
  const w = window as unknown as { SpeechRecognition?: ConstrutorFala; webkitSpeechRecognition?: ConstrutorFala }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

export type EstadoVoz = 'ocioso' | 'preparando' | 'gravando' | 'indisponivel' | 'erro'

const SEM_LOCAL = 'Este navegador não transcreve no aparelho. Escreva, ou escolha “na nuvem” em Configurações > Assistente.'

export function useVoz({ local }: { local: boolean }) {
  const [estado, setEstado] = useState<EstadoVoz>('ocioso')
  const [texto, setTexto] = useState('')
  const [segundos, setSegundos] = useState(0)
  const [motivo, setMotivo] = useState<string>()
  const rec = useRef<ReconhecimentoFala | null>(null)
  const final = useRef('')
  const textoAtual = useRef('')

  useEffect(() => {
    if (estado !== 'gravando') return
    const t = window.setInterval(() => setSegundos((s) => s + 1), 1000)
    return () => window.clearInterval(t)
  }, [estado])

  useEffect(() => () => rec.current?.abort(), [])

  const iniciar = useCallback(async () => {
    setMotivo(undefined)
    const C = construtor()
    if (!C) {
      setEstado('indisponivel')
      setMotivo('Este navegador não transcreve voz. Escreva o que quiser.')
      return
    }
    if (local) {
      if (!C.available) {
        setEstado('indisponivel')
        setMotivo(SEM_LOCAL)
        return
      }
      setEstado('preparando')
      const opcoes = { langs: ['pt-BR'], processLocally: true }
      const disp = await C.available(opcoes).catch(() => 'unavailable' as const)
      if (disp === 'unavailable' || ((disp === 'downloadable' || disp === 'downloading') && !(await C.install?.(opcoes).catch(() => false)))) {
        setEstado('indisponivel')
        setMotivo(SEM_LOCAL)
        return
      }
    }
    const r = new C()
    r.lang = 'pt-BR'
    r.continuous = true
    r.interimResults = true
    if (local) r.processLocally = true
    r.onresult = (ev) => {
      let interino = ''
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i]
        if (res.isFinal) final.current += res[0].transcript
        else interino += res[0].transcript
      }
      textoAtual.current = (final.current + interino).trim()
      setTexto(textoAtual.current)
    }
    r.onerror = (ev) => {
      if (ev.error === 'aborted') return
      setEstado('erro')
      setMotivo(
        ev.error === 'not-allowed' || ev.error === 'service-not-allowed'
          ? 'Sem permissão para o microfone. Libere nas configurações do navegador, ou escreva.'
          : ev.error === 'no-speech'
            ? 'Não ouvi nada. Tente de novo ou escreva.'
            : 'A transcrição falhou. Tente de novo ou escreva.',
      )
    }
    r.onend = () => setEstado((e) => (e === 'gravando' ? 'ocioso' : e))
    final.current = ''
    textoAtual.current = ''
    setTexto('')
    setSegundos(0)
    rec.current = r
    try {
      r.start()
      setEstado('gravando')
    } catch {
      setEstado('erro')
      setMotivo('Não deu para abrir o microfone. Tente de novo ou escreva.')
    }
  }, [local])

  /** Para de gravar e devolve o texto transcrito até aqui. */
  const concluir = useCallback(() => {
    rec.current?.stop()
    rec.current = null
    setEstado('ocioso')
    return textoAtual.current
  }, [])

  const cancelar = useCallback(() => {
    rec.current?.abort()
    rec.current = null
    textoAtual.current = ''
    setTexto('')
    setEstado('ocioso')
  }, [])

  return { estado, texto, segundos, motivo, iniciar, concluir, cancelar }
}
