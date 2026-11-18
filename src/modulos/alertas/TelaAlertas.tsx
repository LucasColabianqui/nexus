import { useEffect, useRef, useState } from 'react'
import { Botao, BotaoIcone } from '../../componentes/Botao'
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina'
import { plataformaDe, type Plataforma } from '../../componentes/plataforma'
import { Segmentado } from '../../componentes/Segmentado'
import { isoData, novoId } from '../../dados/formato'
import { useLoja } from '../../dados/loja'
import { moduloLigado } from '../../dados/pequenas'
import { useAgora } from '../../dados/relogio'
import type { Ponto } from '../../ponto'
import { useRota } from '../../rotas'
import { agrupar, filtrar, FILTROS, folioAlertas, lerAlertas, textoMarcados, type AlertaNaTela, type Filtro } from './leitura'
import { AvisoAgendaAlertas, ErroAlertas, EsqueletoAlertas, ListaAlertas, SemAlertas } from './Partes'
import './alertas.css'

/** Antes de 300 ms, só o título; depois, o esqueleto; passou de 10 s, o erro com Tentar de novo (tópico 2). */
const ESQUELETO_MS = 300
const DEMOROU_MS = 10_000

/** Para onde o foco vai quando o botão usado some: o título da tela ou a opção marcada do filtro. */
type Foco = 'titulo' | 'filtro'

/**
 * Alertas (#/alertas): os da semana, saídos dos dados (contas, provas, atrasos, envelopes e propostas aplicadas),
 * agrupados em Hoje e Esta semana. Abrir a tela não marca nada como lido: tocar num alerta marca aquele e leva ao
 * módulo; "Marcar todos como lidos" marca o resto, com Desfazer.
 */
export function TelaAlertas({ ponto }: { ponto: Ponto }) {
  const { estado, despachar } = useLoja()
  const { ir } = useRota()
  const agora = useAgora(60_000)
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const raiz = useRef<HTMLDivElement>(null)
  // "Marcar todos como lidos" e "Ver todos" somem depois de usados: o foco vai a um alvo que fica, e não cai no body.
  const [foco, setFoco] = useState<{ alvo: Foco; vez: number } | null>(null)
  useEffect(() => {
    if (!foco || !raiz.current) return
    const alvo =
      foco.alvo === 'filtro'
        ? raiz.current.querySelector<HTMLElement>('.alertas__filtro [aria-checked="true"]')
        : raiz.current.querySelector<HTMLElement>('h1')
    if (!alvo) return
    if (foco.alvo === 'titulo') alvo.tabIndex = -1
    alvo.focus()
  }, [foco])
  const focarDepois = (alvo: Foco) => setFoco((f) => ({ alvo, vez: (f?.vez ?? 0) + 1 }))
  const celular = ponto === 'celular'
  const plataforma = plataformaDe(ponto)

  if (estado.demo === 'carregando') return <Carregando ponto={ponto} plataforma={plataforma} />

  const leitura = lerAlertas(estado, agora)
  const visiveis = filtrar(leitura.todos, filtro)
  const grupos = agrupar(visiveis, isoData(agora))
  const naoLidos = leitura.todos.filter((a) => !a.lido)

  function marcarTodos() {
    const ids = naoLidos.map((a) => a.id)
    if (!ids.length) return
    despachar({ tipo: 'alertas/marcarLidos', ids })
    despachar({
      tipo: 'ui/toast',
      toast: { id: novoId('toast'), mensagem: textoMarcados(ids.length), tom: 'sucesso', acao: { rotulo: 'Desfazer', despachar: { tipo: 'alertas/desmarcarLidos', ids } } },
    })
    focarDepois('titulo')
  }

  function verTodos() {
    setFiltro('todos')
    focarDepois('filtro')
  }

  function abrir(a: AlertaNaTela) {
    if (!a.lido) despachar({ tipo: 'alertas/marcarLidos', ids: [a.id] })
    ir(a.destino)
  }

  // Sem não lidos, a ação some (não fica desabilitada sem motivo): o fólio já diz "tudo lido".
  const acoes =
    naoLidos.length === 0 ? undefined : celular ? (
      <BotaoIcone icone="visto" rotulo="Marcar todos como lidos" onClick={marcarTodos} />
    ) : (
      <Botao tipo="secundario" icone="visto" onClick={marcarTodos}>
        Marcar todos como lidos
      </Botao>
    )

  const sinc = estado.agenda.sincronizacao
  const agendaComProblema = sinc.estado !== 'ok' && moduloLigado(estado.config, 'agenda') && moduloLigado(estado.config, 'estudos')

  return (
    <div ref={raiz} className={`alertas alertas--${ponto}`}>
      <CabecalhoPagina titulo="Alertas" folio={folioAlertas(leitura, celular)} acoes={acoes} plataforma={plataforma} />
      {agendaComProblema && <AvisoAgendaAlertas salvoAs={sinc.salvoAs} desconectada={sinc.estado === 'desconectado'} aoAbrirAgenda={() => ir('agenda')} />}
      {leitura.todos.length > 0 && (
        <Segmentado opcoes={FILTROS} valor={filtro} aoMudar={setFiltro} rotulo="Mostrar alertas" plataforma={plataforma} className="alertas__filtro" />
      )}
      <div className="alertas__coluna">
        {grupos.length > 0 ? (
          <ListaAlertas grupos={grupos} aoAbrir={abrir} />
        ) : (
          <SemAlertas filtro={filtro} total={leitura.todos.length} aoVoltar={() => ir('hoje')} aoVerTodos={verTodos} />
        )}
      </div>
    </div>
  )
}

/** Carregando: o título na hora, o esqueleto depois de 300 ms e, passados 10 s, o erro com Tentar de novo. */
function Carregando({ ponto, plataforma }: { ponto: Ponto; plataforma: Plataforma }) {
  const [fase, setFase] = useState<'nada' | 'esqueleto' | 'demorou'>('nada')
  const [tentativa, setTentativa] = useState(0)
  useEffect(() => {
    setFase('nada')
    const a = window.setTimeout(() => setFase('esqueleto'), ESQUELETO_MS)
    const b = window.setTimeout(() => setFase('demorou'), DEMOROU_MS)
    return () => {
      window.clearTimeout(a)
      window.clearTimeout(b)
    }
  }, [tentativa])

  const demorou = fase === 'demorou'
  const cabecalho = <CabecalhoPagina titulo="Alertas" folio={demorou ? undefined : 'carregando…'} plataforma={plataforma} />
  if (demorou) {
    return (
      <div className={`alertas alertas--${ponto}`}>
        {cabecalho}
        <div className="alertas__coluna">
          <ErroAlertas aoTentar={() => setTentativa((n) => n + 1)} />
        </div>
      </div>
    )
  }
  return (
    <div className={`alertas alertas--${ponto}`} role="status" aria-label="Carregando Alertas">
      {cabecalho}
      {fase === 'esqueleto' && (
        <div className="alertas__coluna">
          <EsqueletoAlertas celular={ponto === 'celular'} />
        </div>
      )}
    </div>
  )
}
