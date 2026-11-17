import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { momento, novoId } from '../dados/formato'
import { useLoja } from '../dados/loja'
import type { Ponto } from '../ponto'
import { irPara } from '../rotas'
import type { ItemPaleta } from './busca'
import { JanelaCaptura, type Semente } from './JanelaCaptura'
import { DialogoPaleta } from './Paleta'

/**
 * "Buscar ou capturar": Ctrl K / Cmd K e o campo de busca abrem a paleta; o + abre a captura
 * (toque longo: já gravando). Modal no computador, folha no celular. Fica sempre montada na Moldura
 * e abre com ui.captura.aberta; ao fechar, o foco volta a quem abriu.
 *
 * Demonstração (lida uma vez, ao carregar):
 *  ?capturar=gastei%2045%20no%20mercado  abre direto no cartão de confirmação, como fala (fluxo B);
 *                                        com &origem=texto, como texto digitado;
 *  ?digitar=<texto>                      abre a captura com o texto no campo;
 *  ?buscar=<texto>                       abre a paleta com a busca (vazio: sugestões).
 */
export function CapturaGlobal({ ponto }: { ponto: Ponto }) {
  const { estado, despachar } = useLoja()
  const { aberta, modo } = estado.ui.captura
  const celular = ponto === 'celular'
  const [semente, setSemente] = useState<Semente | null>(null)
  const [consultaInicial, setConsultaInicial] = useState('')
  const quemAbriu = useRef<HTMLElement | null>(null)
  const demoLida = useRef(false)

  const fechar = () => {
    despachar({ tipo: 'ui/fecharCaptura' })
    setSemente(null)
    setConsultaInicial('')
  }

  // Ctrl K / Cmd K. Não rouba o atalho de quem já o usa (editor rico, ou data-atalho-proprio="ctrl-k").
  useEffect(() => {
    const aoTeclar = (ev: KeyboardEvent) => {
      if (ev.key.toLowerCase() !== 'k' || !(ev.ctrlKey || ev.metaKey) || ev.altKey || ev.shiftKey || ev.defaultPrevented || ev.repeat) return
      const alvo = ev.target instanceof HTMLElement ? ev.target : null
      if (alvo?.isContentEditable || alvo?.closest('[data-atalho-proprio~="ctrl-k"]')) return
      ev.preventDefault()
      if (!aberta) despachar({ tipo: 'ui/abrirCaptura', modo: 'busca' })
      else if (modo === 'busca') {
        despachar({ tipo: 'ui/fecharCaptura' })
        setConsultaInicial('')
      }
      // Com a captura aberta, o atalho não faz nada: o que foi escrito não se perde.
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [aberta, modo, despachar])

  // Parâmetros de demonstração.
  useEffect(() => {
    if (demoLida.current) return
    demoLida.current = true
    const q = new URLSearchParams(window.location.search)
    const capturar = q.get('capturar')
    const digitar = q.get('digitar')
    const buscar = q.get('buscar')
    if (capturar?.trim()) {
      setSemente({ texto: capturar, confirmar: true, origem: q.get('origem') === 'texto' ? 'texto' : 'voz' })
      despachar({ tipo: 'ui/abrirCaptura', modo: 'digitar' })
    } else if (digitar !== null) {
      setSemente({ texto: digitar, confirmar: false, origem: 'texto' })
      despachar({ tipo: 'ui/abrirCaptura', modo: 'digitar' })
    } else if (buscar !== null) {
      setConsultaInicial(buscar)
      despachar({ tipo: 'ui/abrirCaptura', modo: 'busca' })
    }
  }, [despachar])

  // Quem abriu recebe o foco de volta ao fechar (o <dialog> some da página, então não dá para contar com o navegador).
  useLayoutEffect(() => {
    if (aberta) {
      if (!quemAbriu.current) {
        const a = document.activeElement
        quemAbriu.current = a instanceof HTMLElement && a !== document.body ? a : null
      }
      return
    }
    const q = quemAbriu.current
    quemAbriu.current = null
    if (q?.isConnected && (!document.activeElement || document.activeElement === document.body)) q.focus()
  }, [aberta])

  const perguntar = (texto?: string) => {
    if (celular) irPara('assistente')
    else despachar({ tipo: 'ui/abrirAssistente' })
    if (texto) despachar({ tipo: 'assistente/enviar', mensagem: { id: novoId('msg'), autor: 'voce', tipo: 'texto', texto, em: momento() } })
  }

  const executar = (item: ItemPaleta) => {
    const ex = item.execucao
    if (ex.k === 'ir') {
      fechar()
      irPara(ex.destino)
    } else if (ex.k === 'capturar') {
      setSemente({ texto: ex.texto, tipo: ex.tipo, confirmar: ex.confirmar, origem: 'texto' })
      despachar({ tipo: 'ui/abrirCaptura', modo: 'digitar' })
    } else if (ex.k === 'falar') {
      setSemente(null)
      despachar({ tipo: 'ui/abrirCaptura', modo: 'voz' })
    } else {
      fechar()
      perguntar(ex.texto)
    }
  }

  if (!aberta) return null
  return modo === 'busca' ? (
    <DialogoPaleta celular={celular} consultaInicial={consultaInicial} aoFechar={fechar} aoExecutar={executar} />
  ) : (
    <JanelaCaptura ponto={ponto} modo={modo} semente={semente} aoFechar={fechar} />
  )
}
