import { useMemo, useState, type ReactNode } from 'react'
import { Botao } from '../componentes/Botao'
import { EstadoVazio, Esqueleto } from '../componentes/Estados'
import { Icone } from '../componentes/Icone'
import { Secao } from '../componentes/Lista'
import { AgendaDoDia, HabitosDoDia, ResumoAssistente } from '../componentes/Paineis'
import { CartaoAgora, LinhaTarefa, TarefasFeitas } from '../componentes/Tarefa'
import { diaDeExemplo } from '../dados/exemplo'
import type { Dia, Tarefa } from '../dados/tipos'
import type { Ponto } from '../ponto'
import './hoje.css'

/** Estados do Hoje no Figma: dia cheio, dia vazio, tudo concluído e carregando. */
export type EstadoHoje = 'cheio' | 'vazio' | 'concluido' | 'carregando'

function diaInicial(estado: EstadoHoje): Dia {
  const d = structuredClone(diaDeExemplo)
  if (estado === 'vazio') {
    d.tarefas = []
    d.agenda = d.agenda.slice(0, 2)
    d.habitos.forEach((h) => (h.feito = false))
    d.resumo = 'Nada planejado ainda. Você tem 2 compromissos e cerca de 6h livres; posso montar o dia com as tarefas da semana.'
  }
  if (estado === 'concluido') {
    const horas = ['08:40', '09:15', '10:30', '11:50', '13:10', '15:20', '16:45']
    d.tarefas.forEach((t, i) => Object.assign(t, { estado: 'feita', feitaAs: horas[i] }))
    d.habitos.forEach((h) => (h.feito = true))
    d.resumo = 'Você fechou as 7 tarefas e os 3 hábitos. Amanhã começa com 4 tarefas; a primeira é revisar Física II às 08:00.'
  }
  return d
}

export function Hoje({ estado, ponto }: { estado: EstadoHoje; ponto: Ponto }) {
  const [dia, setDia] = useState(() => diaInicial(estado))
  const celular = ponto === 'celular'

  const { agora, pendentes, feitas } = useMemo(
    () => ({
      agora: dia.tarefas.find((t) => t.estado === 'agora'),
      pendentes: dia.tarefas.filter((t) => t.estado === 'proxima' || t.estado === 'atrasada'),
      feitas: dia.tarefas.filter((t) => t.estado === 'feita'),
    }),
    [dia.tarefas],
  )
  const total = dia.tarefas.length
  const vazio = total === 0
  const tudoFeito = total > 0 && feitas.length === total

  const atualizar = (fn: (t: Tarefa) => Tarefa) => setDia((d) => ({ ...d, tarefas: d.tarefas.map(fn) }))

  /** Marca ou desmarca uma linha. Desmarcada, volta a atrasada se tinha atraso. */
  const alternar = (id: string) =>
    atualizar((t) => (t.id !== id ? t : t.estado === 'feita' ? { ...t, estado: t.atraso ? 'atrasada' : 'proxima', feitaAs: undefined } : { ...t, estado: 'feita', feitaAs: dia.agora }))

  /** Concluir o agora: vira feita e a próxima da ordem do assistente assume o cartão. */
  const concluirAgora = (id: string) =>
    setDia((d) => {
      const proxima = d.tarefas.find((t) => t.estado === 'proxima' || t.estado === 'atrasada')
      return {
        ...d,
        tarefas: d.tarefas.map((t) =>
          t.id === id ? { ...t, estado: 'feita', feitaAs: d.agora } : t.id === proxima?.id ? { ...t, estado: 'agora', restante: '25:00' } : t,
        ),
      }
    })

  const alternarHabito = (id: string) => setDia((d) => ({ ...d, habitos: d.habitos.map((h) => (h.id === id ? { ...h, feito: !h.feito } : h)) }))

  const folio = vazio ? `Nada planejado · ${dia.livre} livres` : `Planejado ${dia.planejado} de ${dia.livre} · ${feitas.length} de ${total} feitas`
  const acaoCabecalho = vazio ? (
    <Botao tipo="secundario" icone="mais">Capturar tarefa</Botao>
  ) : tudoFeito ? (
    <Botao tipo="secundario" icone="calendario">Planejar amanhã</Botao>
  ) : (
    <Botao tipo="secundario" icone="assistente">Monte meu dia</Botao>
  )

  if (estado === 'carregando') {
    return (
      <div className="hoje" role="status" aria-label="Carregando o seu dia">
        <Cabecalho dia={dia} folio="carregando o seu dia…" celular={celular} />
        <div className="hoje__colunas">
          <div className="hoje__principal">
            <Esqueleto tipo="cartao" />
            <Esqueleto tipo="linha" quantidade={4} />
          </div>
          {!celular && (
            <div className="hoje__lateral">
              <Esqueleto tipo="cartao" />
              <Esqueleto tipo="texto" quantidade={2} />
            </div>
          )}
        </div>
      </div>
    )
  }

  const paraHoje = (
    <section className={`para-hoje${celular ? ' para-hoje--celular' : ''}`} aria-labelledby="secao-para-hoje">
      <Secao id="secao-para-hoje" titulo="Para hoje" contagem={vazio ? '0' : `${feitas.length} de ${total}`} />
      {vazio ? (
        <EstadoVazio tipo="vazio" titulo="Nada para hoje ainda" descricao="Capture o que está na cabeça ou peça ao assistente para montar o seu dia." acao="Monte meu dia" />
      ) : (
        <>
          {pendentes.length > 0 && <p className="para-hoje__ordem t-corpo-pequeno texto-2">Ordem do assistente: prazos primeiro, depois o que cabe entre os compromissos.</p>}
          <ul className="para-hoje__lista">
            {pendentes.map((t, i) => (
              <LinhaTarefa key={t.id} tarefa={t} numero={String(i + 1).padStart(2, '0')} fio={i === 0 ? 'inicio' : 'continuo'} aoAlternar={alternar} />
            ))}
            <TarefasFeitas feitas={feitas} sozinha={pendentes.length === 0} aoAlternar={alternar} />
          </ul>
        </>
      )}
    </section>
  )

  const agendaContagem = estado === 'vazio' ? `${dia.agenda.length} hoje` : `${dia.agenda.length} a seguir`

  return (
    <div className="hoje">
      <Cabecalho dia={dia} folio={folio} celular={celular} acao={celular ? undefined : acaoCabecalho} />
      <div className="hoje__colunas">
        <div className="hoje__principal">
          {tudoFeito && <EstadoVazio tipo="concluido" titulo="Tudo feito por hoje" descricao={`${total} de ${total} feitas. Amanhã começa com 4 tarefas.`} acao="Ver amanhã" />}
          {agora && <CartaoAgora tarefa={agora} aoConcluir={concluirAgora} />}
          {paraHoje}
        </div>
        <div className="hoje__lateral">
          {!celular && <ResumoAssistente texto={dia.resumo} />}
          {!tudoFeito && <AgendaDoDia compromissos={dia.agenda} agora={estado === 'cheio' ? dia.agora : undefined} contagem={agendaContagem} />}
          {!celular && <HabitosDoDia habitos={dia.habitos} aoAlternar={alternarHabito} />}
        </div>
      </div>
    </div>
  )
}

function Cabecalho({ dia, folio, celular, acao }: { dia: Dia; folio: string; celular: boolean; acao?: ReactNode }) {
  return (
    <header className="hoje__cabecalho">
      <div className="hoje__titulos">
        <p className="hoje__saudacao t-corpo-pequeno texto-2">
          <Icone nome="sol" tamanho={16} />
          {dia.saudacao} · {celular ? dia.clima.replace(/ em .*/, '') : dia.clima}
        </p>
        <h1 className={celular ? 't-titulo' : 't-display'}>{celular ? dia.dataCurta : dia.dataLonga}</h1>
        <p className="t-numero-p texto-2">{folio}</p>
      </div>
      {celular ? (
        <button type="button" className="hoje__alertas" aria-label={`Alertas, ${dia.alertas} novos`}>
          <Icone nome="sino" />
          <span className="t-numero-p">{dia.alertas}</span>
        </button>
      ) : (
        acao
      )}
    </header>
  )
}
