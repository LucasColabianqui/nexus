import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Aviso } from '../../componentes/Aviso'
import { Botao, BotaoIcone } from '../../componentes/Botao'
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina'
import { LinhaLista, MarcadorAgora, Secao } from '../../componentes/Lista'
import { plataformaDe } from '../../componentes/plataforma'
import { Segmentado } from '../../componentes/Segmentado'
import { EstadoVazio } from '../../componentes/Estados'
import { Sobreposicao } from '../../componentes/Sobreposicao'
import type { Acao } from '../../dados/acoes'
import { RESERVA_SEM_FIM_MIN, type Evento } from '../../dados/agenda'
import { adicionarDias, agora as agoraDoRelogio, dataMedia, horaMin, isoData, novoId, paraHhmm, paraMinutos } from '../../dados/formato'
import { useLoja } from '../../dados/loja'
import { useAgora } from '../../dados/relogio'
import type { Ponto } from '../../ponto'
import { useRota } from '../../rotas'
import { conectarGoogle, googlePermitido, jaSincronizou, sincronizarAgora, useGoogle } from '../../google/cliente'
import {
  alvoDa,
  diaPorExtenso,
  diasDaSemana,
  diaInteiroDoDia,
  rotuloDoPeriodo,
  folioDaSemana,
  folioDoDia,
  ICONE_ORIGEM,
  intervaloDaSemana,
  itensDaGrade,
  itensDoDia,
  itensPropostos,
  lerRotaAgenda,
  linhaDoItem,
  rotaAgenda,
  type ItemDaAgenda,
  type Vista,
} from './agendaDados'
import { DetalheItem } from './DetalheItem'
import { FormEvento, type ValoresEvento } from './FormEvento'
import { Grade } from './Grade'
import './agenda.css'

const VISTAS = [
  { valor: 'dia', rotulo: 'Dia' },
  { valor: 'semana', rotulo: 'Semana' },
] as const

/** Tempo da nova tentativa de falar com o Google (demonstração: depois disso, ele responde). */
export const TEMPO_RECONEXAO_MS = 800
/** Carregando (especificação, tópico 2): o esqueleto só depois de 300 ms; passou de 10 s, o erro com Tentar de novo. */
export const ESQUELETO_MS = 300
export const DEMOROU_MS = 10_000

/**
 * Valores iniciais do Novo evento: o dia em foco, na próxima hora cheia (hoje) ou às 09:00, só com o início (o fim
 * vem desligado; ligando, ele sugere 1 h depois).
 */
function novoEventoEm(dia: string, hoje: string, agoraMin: number): ValoresEvento {
  // Hoje: a próxima hora cheia (mínimo 08:00); depois das 23h, os próximos 5 min (nunca no passado).
  const cheia = Math.max(8 * 60, Math.ceil((agoraMin + 1) / 60) * 60)
  const ini = dia !== hoje ? 9 * 60 : cheia <= 23 * 60 ? cheia : Math.min(Math.ceil((agoraMin + 1) / 5) * 5, 23 * 60 + 55)
  return { titulo: '', data: dia, inicio: paraHhmm(ini), fim: paraHhmm(ini + 60), comFim: false, local: '' }
}

/** O fim que vai para o evento: o escolhido, ou a reserva de um evento só com início (sem passar de 23:59). */
const fimGuardado = (v: ValoresEvento) => (v.comFim ? v.fim : paraHhmm(Math.min(paraMinutos(v.inicio) + RESERVA_SEM_FIM_MIN, 23 * 60 + 59)))

/**
 * Agenda (#/agenda): Semana no computador, Dia no celular, com o Segmentado para trocar. Eventos do Google Calendar
 * (só leitura) ao lado das tarefas com hora; propostas do assistente tracejadas. Sub-rotas em agendaDados.lerRotaAgenda.
 */
export function TelaAgenda({ ponto }: { ponto: Ponto }) {
  const { estado, despachar } = useLoja()
  const { caminho, ir } = useRota()
  const agora = useAgora(5000)
  const hoje = isoData(agora)
  const agoraMin = paraMinutos(horaMin(agora))
  const celular = ponto === 'celular'
  const plataforma = plataformaDe(ponto)
  const { vista, data } = lerRotaAgenda(caminho, hoje, celular ? 'dia' : 'semana')
  const dias = vista === 'semana' ? diasDaSemana(data) : [data]
  /** Dia em foco: o da rota no Dia; na semana, hoje se ela contém hoje, senão a segunda. */
  const diaEmFoco = vista === 'dia' ? data : dias.includes(hoje) ? hoje : dias[0]

  const [chaveAberta, setChaveAberta] = useState<string | null>(null)
  const [formulario, setFormulario] = useState<{ modo: 'criar' | 'editar'; valores: ValoresEvento; id?: string } | null>(null)
  const [reconectando, setReconectando] = useState<'tentar' | 'reconectar' | null>(null)
  // Google de verdade (credenciais no .env): os botões conectam e sincronizam de fato; sem ele, seguem simulados.
  const google = useGoogle()
  const estadoAtual = useRef(estado)
  estadoAtual.current = estado
  const temporizador = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(temporizador.current), [])

  // O detalhe e o formulário saem da árvore ao fechar: o foco volta à mão para quem abriu (o bloco ou o Novo evento).
  // Se quem abriu saiu da grade (o evento foi excluído ou mudou de dia), o foco vai para a coluna do dia dele; sem ela,
  // para a grade inteira. Nunca fica perdido no body.
  const raiz = useRef<HTMLDivElement>(null)
  const quemAbriu = useRef<{ el: HTMLElement; dia?: string } | null>(null)
  const algoAberto = chaveAberta !== null || formulario !== null
  const lembrarQuemAbriu = (dia?: string) => {
    if (!algoAberto && document.activeElement instanceof HTMLElement) quemAbriu.current = { el: document.activeElement, dia }
  }
  useEffect(() => {
    if (algoAberto) return
    const lembrado = quemAbriu.current
    quemAbriu.current = null
    if (!lembrado) return
    const r = raiz.current
    const coluna = lembrado.dia ? r?.querySelector<HTMLElement>(`.grade__coluna[data-dia="${lembrado.dia}"]`) : null
    const destino = lembrado.el.isConnected ? lembrado.el : (coluna ?? r?.querySelector<HTMLElement>('.grade__coluna'))
    destino?.focus()
  }, [algoAberto])

  const propostas = useMemo(() => itensPropostos(estado, hoje), [estado, hoje])
  const itensDe = (d: string) => itensDaGrade(estado, d, hoje, propostas)
  const diaInteiroDe = (d: string) => diaInteiroDoDia(estado, d)
  const aberto = chaveAberta ? dias.flatMap((d) => [...diaInteiroDe(d), ...itensDe(d)]).find((i) => i.chave === chaveAberta) : undefined

  const avisar = (mensagem: string, desfazer?: Acao, tom: 'sucesso' | 'neutro' = 'sucesso') =>
    despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), mensagem, tom, acao: desfazer ? { rotulo: 'Desfazer', despachar: desfazer } : undefined } })

  const irPara = (v: Vista, d: string) => ir(rotaAgenda(v, d))
  const passo = vista === 'semana' ? 7 : 1

  // ------------------------------------------------------------ eventos do Nexus: criar, editar, excluir

  const salvar = (v: ValoresEvento) => {
    if (!formulario) return
    const dados = { titulo: v.titulo, data: v.data, inicio: v.inicio, fim: fimGuardado(v), semFim: v.comFim ? undefined : true, local: v.local || undefined }
    if (formulario.modo === 'criar') {
      const evento: Evento = { id: novoId('ev'), versao: 1, origem: 'nexus', ...dados }
      despachar({ tipo: 'agenda/criar', evento })
      avisar(`“${evento.titulo}” entrou na agenda: ${dataMedia(evento.data)}, ${evento.inicio}.`, { tipo: 'agenda/excluir', id: evento.id })
      if (!dias.includes(evento.data)) irPara(vista, evento.data)
    } else if (formulario.id) {
      const antes = estado.agenda.eventos.find((e) => e.id === formulario.id)
      if (antes) {
        despachar({ tipo: 'agenda/atualizar', id: antes.id, patch: dados })
        avisar(`“${dados.titulo}” atualizado.`, { tipo: 'agenda/atualizar', id: antes.id, patch: { titulo: antes.titulo, data: antes.data, inicio: antes.inicio, fim: antes.fim, semFim: antes.semFim, local: antes.local } })
        if (!dias.includes(dados.data)) irPara(vista, dados.data)
      }
    }
    setFormulario(null)
  }

  const excluir = (id: string) => {
    const antes = estado.agenda.eventos.find((e) => e.id === id)
    if (!antes || antes.origem !== 'nexus') return
    setChaveAberta(null)
    despachar({ tipo: 'agenda/excluir', id })
    avisar(`“${antes.titulo}” saiu da agenda.`, { tipo: 'agenda/criar', evento: antes })
  }

  const editar = (id: string) => {
    const ev = estado.agenda.eventos.find((e) => e.id === id)
    if (!ev) return
    setChaveAberta(null)
    setFormulario({
      modo: 'editar',
      id,
      valores: {
        titulo: ev.titulo,
        data: ev.data,
        inicio: ev.inicio,
        // Só com início: o fim guardado é a reserva da grade; ligando o fim, a sugestão é 1 h depois (como no novo).
        fim: ev.semFim ? paraHhmm(Math.min(paraMinutos(ev.inicio) + 60, 23 * 60 + 55)) : ev.fim,
        comFim: !ev.semFim,
        local: ev.local ?? '',
      },
    })
  }

  const verProposta = () => {
    setChaveAberta(null)
    if (celular) ir('assistente')
    else despachar({ tipo: 'ui/abrirAssistente' })
  }

  // ------------------------------------------------------------ Google sem resposta: tentar de novo ou reconectar

  const sinc = estado.agenda.sincronizacao
  const reconectar = (modo: 'tentar' | 'reconectar') => {
    if (reconectando) return
    // Uso normal: só o Google de verdade (sem credenciais, não há o que reconectar). O simulado é da demonstração.
    if (googlePermitido()) {
      if (!google?.configurado) return
      if (modo === 'reconectar' || !google.conectado) {
        setReconectando('reconectar')
        conectarGoogle('#/agenda')
        return
      }
      setReconectando('tentar')
      void sincronizarAgora(() => estadoAtual.current, despachar).finally(() => setReconectando(null))
      return
    }
    setReconectando(modo)
    temporizador.current = window.setTimeout(() => {
      const hora = horaMin(agoraDoRelogio())
      despachar({ tipo: 'agenda/sincronizar', estado: 'ok', salvoAs: hora })
      avisar(modo === 'tentar' ? `O Google Calendar respondeu. Agenda atualizada às ${hora}.` : `Google Calendar conectado de novo. Agenda atualizada às ${hora}.`)
      setReconectando(null)
    }, TEMPO_RECONEXAO_MS)
  }

  const abrirNovo = () => {
    lembrarQuemAbriu()
    setFormulario({ modo: 'criar', valores: novoEventoEm(diaEmFoco, hoje, agoraMin) })
  }

  const sobreposicoes = (
    <>
      {formulario && (
        <Sobreposicao
          aberto
          titulo={formulario.modo === 'criar' ? 'Novo evento' : 'Editar evento'}
          variante={celular ? 'folha' : 'modal'}
          largura={celular ? undefined : 480}
          aoFechar={() => setFormulario(null)}
        >
          <FormEvento
            inicial={formulario.valores}
            modo={formulario.modo}
            plataforma={plataforma}
            aoSalvar={salvar}
            aoCancelar={() => setFormulario(null)}
            agora={formulario.modo === 'criar' ? { data: hoje, hora: paraHhmm(agoraMin) } : undefined}
          />
        </Sobreposicao>
      )}
      {aberto && (
        <Sobreposicao aberto titulo={aberto.titulo} variante={celular ? 'folha' : 'modal'} largura={celular ? undefined : 480} aoFechar={() => setChaveAberta(null)}>
          <DetalheItem
            item={aberto}
            tarefa={estado.tarefas.itens.find((t) => (aberto.tarefaId ? t.id === aberto.tarefaId : !!aberto.eventoId && t.eventoId === aberto.eventoId && !t.removidaEm))}
            plataforma={plataforma}
            aoAbrirTarefa={(id) => {
              setChaveAberta(null)
              ir(`tarefas/${id}`)
            }}
            aoEditar={() => editar(aberto.eventoId!)}
            aoExcluir={() => excluir(aberto.eventoId!)}
            aoVerProposta={verProposta}
          />
        </Sobreposicao>
      )}
    </>
  )

  // ------------------------------------------------------------ carregando

  if (estado.demo === 'carregando') {
    return (
      <Carregando
        folio={`${vista === 'semana' ? intervaloDaSemana(data) : diaPorExtenso(data)} · carregando…`}
        plataforma={plataforma}
        grade={(esqueleto) => <Grade dias={dias} itensDe={() => []} hoje={hoje} agoraMin={agoraMin} rotulo="Agenda carregando" carregando esqueleto={esqueleto} alvo={alvoDa(plataforma)} />}
      />
    )
  }

  // ------------------------------------------------------------ sem resposta do Google: o que estava salvo, em lista

  if (sinc.estado === 'sem-resposta') {
    const salvos = itensDoDia(estado, diaEmFoco, hoje)
    const comecou = (i: ItemDaAgenda) => diaEmFoco === hoje && i.inicio <= agoraMin
    const ultimoQueComecou = salvos.map(comecou).lastIndexOf(true)
    const marcador = diaEmFoco === hoje && salvos.length > 0
    return (
      <div className="agenda">
        <CabecalhoPagina
          titulo="Agenda"
          folio={celular ? diaPorExtenso(diaEmFoco) : folioDoDia(estado, diaEmFoco, hoje)}
          acoes={
            celular ? undefined : (
              <Botao tipo="secundario" icone="mais" onClick={abrirNovo}>
                Novo evento
              </Botao>
            )
          }
          plataforma={plataforma}
        />
        <div className="agenda__aviso">
          <Aviso
            tom="alerta"
            titulo={`Google Calendar sem resposta${sinc.salvoAs ? ` desde ${sinc.salvoAs}` : ''}`}
            descricao="Mostrando o que estava salvo até lá. Eventos criados ou mudados depois disso podem não aparecer."
            acao={reconectando === 'reconectar' ? 'Conectando…' : 'Reconectar'}
            aoAgir={() => reconectar('reconectar')}
          />
          <div className="agenda__aviso-acoes">
            <Botao tipo="primario" icone="repetir" carregando={reconectando === 'tentar'} disabled={reconectando === 'reconectar'} onClick={() => reconectar('tentar')}>
              Tentar de novo
            </Botao>
          </div>
        </div>
        <section className="agenda__salvo" aria-labelledby="agenda-salvo">
          <Secao id="agenda-salvo" titulo={`${dataMedia(diaEmFoco)}${sinc.salvoAs ? ` · salvo às ${sinc.salvoAs}` : ''}`} contagem={String(salvos.length)} />
          {salvos.length === 0 ? (
            <p className="agenda__nada t-corpo texto-2">Nada salvo para este dia.</p>
          ) : (
            <ul>
              {marcador && ultimoQueComecou === -1 && <MarcadorAgora hora={horaMin(agora)} />}
              {salvos.map((i, k) => (
                <Fragment key={i.chave}>
                  <LinhaLista icone={ICONE_ORIGEM[i.origem]} titulo={i.titulo} descricao={linhaDoItem(i)} valor={paraHhmm(i.inicio)} />
                  {marcador && k === ultimoQueComecou && <MarcadorAgora hora={horaMin(agora)} />}
                </Fragment>
              ))}
            </ul>
          )}
        </section>
        {sobreposicoes}
      </div>
    )
  }

  // ------------------------------------------------------------ semana e dia

  const periodo = rotuloDoPeriodo(vista, data, hoje, celular)
  const noPeriodoDeHoje = periodo === 'Hoje' || periodo === 'Esta semana'
  const navegacao = (
    <div className="agenda__navegacao" role="group" aria-label={vista === 'semana' ? 'Trocar de semana' : 'Trocar de dia'}>
      <BotaoIcone icone="chevron-esquerda" rotulo={vista === 'semana' ? 'Semana anterior' : 'Dia anterior'} onClick={() => irPara(vista, adicionarDias(data, -passo))} />
      <Botao
        tipo="texto"
        className="agenda__periodo"
        onClick={() => irPara(vista, hoje)}
        aria-label={noPeriodoDeHoje ? (vista === 'semana' ? 'Esta semana' : 'Hoje') : `${periodo}. Voltar para ${vista === 'semana' ? 'a semana de hoje' : 'hoje'}`}
        title={noPeriodoDeHoje ? undefined : `Voltar para ${vista === 'semana' ? 'a semana de hoje' : 'hoje'}`}
      >
        {periodo}
      </Botao>
      <BotaoIcone icone="chevron-direita" rotulo={vista === 'semana' ? 'Próxima semana' : 'Próximo dia'} onClick={() => irPara(vista, adicionarDias(data, passo))} />
    </div>
  )
  const segmentado = <Segmentado rotulo="Vista da agenda" opcoes={VISTAS} valor={vista} aoMudar={(v) => irPara(v, data)} plataforma={plataforma} />
  const botaoNovo = (
    <Botao tipo="primario" icone="mais" onClick={abrirNovo}>
      Novo evento
    </Botao>
  )
  const folio = vista === 'semana' ? folioDaSemana(estado, data, hoje) : folioDoDia(estado, data, hoje)

  return (
    <div className={`agenda agenda--${vista}`} ref={raiz}>
      <CabecalhoPagina
        titulo="Agenda"
        folio={folio}
        acoes={
          celular ? (
            segmentado
          ) : (
            <>
              {navegacao}
              {segmentado}
              {botaoNovo}
            </>
          )
        }
        plataforma={plataforma}
      />
      {celular && (
        <div className="agenda__barra">
          {navegacao}
          {botaoNovo}
        </div>
      )}
      {google?.configurado && !google.conectado && !jaSincronizou(estado) && sinc.estado !== 'desconectado' && (
        <Aviso
          tom="info"
          titulo="Os eventos do Google aqui são de exemplo"
          descricao="Conecte a sua conta para ver a sua agenda de verdade. O Nexus só lê: nada é criado nem mudado no Google."
          acao={reconectando ? 'Conectando…' : 'Conectar Google Calendar'}
          aoAgir={() => reconectar('reconectar')}
        />
      )}
      {sinc.estado === 'desconectado' && (
        <Aviso
          tom="alerta"
          titulo="Google Calendar desconectado"
          descricao={`Os eventos do Google são o que estava salvo${sinc.salvoAs ? ` às ${sinc.salvoAs}` : ''}. Eventos novos não aparecem na Agenda até você reconectar.`}
          acao={reconectando ? 'Conectando…' : 'Reconectar'}
          aoAgir={() => reconectar('reconectar')}
        />
      )}
      <Grade
        dias={dias}
        itensDe={itensDe}
        diaInteiroDe={diaInteiroDe}
        hoje={hoje}
        agoraMin={agoraMin}
        alvo={alvoDa(plataforma)}
        rotulo={vista === 'semana' ? `Semana de ${intervaloDaSemana(data)}` : dataMedia(data)}
        aoAbrir={(i) => {
          lembrarQuemAbriu(i.data)
          setChaveAberta(i.chave)
        }}
        aoVerDia={vista === 'semana' ? (d) => irPara('dia', d) : undefined}
      />
      {sobreposicoes}
    </div>
  )
}

/**
 * Carregando (especificação, tópico 2): o título, o período e as horas da grade aparecem na hora; os blocos de esqueleto
 * só depois de 300 ms; passou de 10 s, a grade dá lugar ao Estado vazio de Erro, com Tentar de novo (recomeça a espera).
 */
function Carregando({ folio, plataforma, grade }: { folio: string; plataforma: 'computador' | 'celular'; grade: (esqueleto: boolean) => ReactNode }) {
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
  return (
    <div className="agenda" role="status" aria-label="Carregando a agenda">
      <CabecalhoPagina titulo="Agenda" folio={folio} plataforma={plataforma} />
      {fase === 'demorou' ? (
        <EstadoVazio
          tipo="erro"
          titulo="A agenda não carregou"
          descricao="Passaram 10 segundos sem resposta. O que você já tinha salvo continua guardado."
          acao="Tentar de novo"
          aoAgir={() => setTentativa((n) => n + 1)}
        />
      ) : (
        grade(fase === 'esqueleto')
      )}
    </div>
  )
}
