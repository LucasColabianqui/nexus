import { useId, useState, type DragEvent, type FormEvent } from 'react'
import { Botao, BotaoIcone } from '../../componentes/Botao'
import { CampoTexto } from '../../componentes/Campos'
import { Secao } from '../../componentes/Lista'
import { adicionarDias, dataMedia, diaDaSemana } from '../../dados/formato'
import type { Tarefa } from '../../dados/tarefas'
import { LinhaDaTarefa } from './Listas'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const SEMANA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']
/** Quantas tarefas cabem escritas numa célula no computador; o resto vira "+ n". */
const CHIPS_POR_DIA = 3
const TIPO_ARRASTE = 'text/x-nexus-tarefa'

const aberta = (t: Tarefa) => t.etapa !== 'concluida'

/** '2026-11' → 'novembro de 2026' */
export function nomeDoMes(mes: string): string {
  return `${MESES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`
}

/** O mês seguinte (ou anterior, com -1) de '2026-11'. */
export function outroMes(mes: string, passo: number): string {
  const [a, m] = mes.split('-').map(Number)
  const d = new Date(Date.UTC(a, m - 1 + passo, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

/** As semanas (de segunda a domingo) que cobrem o mês inteiro: 4 a 6 linhas de 7 dias, com as pontas dos meses vizinhos. */
export function semanasDoMes(mes: string): string[][] {
  const primeiro = `${mes}-01`
  // Segunda da semana do dia 1 (getUTCDay: 0 = domingo).
  const inicio = adicionarDias(primeiro, -((diaDaSemana(primeiro) + 6) % 7))
  const semanas: string[][] = []
  for (let d = inicio; semanas.length < 6; ) {
    const semana = Array.from({ length: 7 }, (_, i) => adicionarDias(d, i))
    semanas.push(semana)
    d = adicionarDias(d, 7)
    if (d.slice(0, 7) > mes) break
  }
  return semanas
}

/** O dia em que a tarefa aparece no calendário: o prazo; sem prazo, a que está no Hoje fica em hoje. */
export function diaNoCalendario(t: Tarefa, hoje: string): string | undefined {
  if (t.removidaEm) return undefined
  return t.prazo ?? (t.paraHoje ? hoje : undefined)
}

/** As tarefas de cada dia: as abertas primeiro (as com hora em ordem), depois as concluídas. */
export function tarefasPorDia(tarefas: readonly Tarefa[], hoje: string): Map<string, Tarefa[]> {
  const mapa = new Map<string, Tarefa[]>()
  for (const t of tarefas) {
    const d = diaNoCalendario(t, hoje)
    if (d) mapa.set(d, [...(mapa.get(d) ?? []), t])
  }
  for (const [d, ts] of mapa) {
    mapa.set(d, [
      ...ts.filter(aberta).sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99') || a.titulo.localeCompare(b.titulo, 'pt-BR')),
      ...ts.filter((t) => !aberta(t)),
    ])
  }
  return mapa
}

/** "3 tarefas, 1 atrasada" (para o nome acessível do dia). */
function resumoDoDia(ts: readonly Tarefa[], dia: string, hoje: string): string {
  if (!ts.length) return 'nenhuma tarefa'
  const abertas = ts.filter(aberta)
  const atrasadas = dia < hoje ? abertas.length : 0
  const feitas = ts.length - abertas.length
  const partes = [`${ts.length} ${ts.length === 1 ? 'tarefa' : 'tarefas'}`]
  if (atrasadas) partes.push(`${atrasadas} ${atrasadas === 1 ? 'atrasada' : 'atrasadas'}`)
  if (feitas) partes.push(`${feitas} ${feitas === 1 ? 'concluída' : 'concluídas'}`)
  return partes.join(', ')
}

interface Props {
  tarefas: readonly Tarefa[]
  hoje: string
  celular?: boolean
  /** Arrastar um cartão para outro dia muda o prazo (o horário fica). */
  aoReagendar: (t: Tarefa, dia: string) => void
  /** "Nova tarefa" no painel do dia: cria com o prazo do dia escolhido. */
  aoCriar: (titulo: string, dia: string) => void
}

/**
 * Tarefas/Calendário: o mês em grade (segunda a domingo), cada tarefa no dia do prazo. Clicar num dia mostra a lista
 * dele ao lado (embaixo no celular), com "Nova tarefa" já com o prazo. No computador, arrastar uma tarefa para outro
 * dia muda o prazo, com Desfazer no toast. Hoje leva o nó cobre; dia com tarefa atrasada, a marca de perigo.
 */
export function Calendario({ tarefas, hoje, celular, aoReagendar, aoCriar }: Props) {
  const [mes, setMes] = useState(hoje.slice(0, 7))
  const [dia, setDia] = useState(hoje)
  const [alvo, setAlvo] = useState<string>()
  const [novo, setNovo] = useState('')
  const idTitulo = useId()
  const idPainel = useId()
  const porDia = tarefasPorDia(tarefas, hoje)
  const semanas = semanasDoMes(mes)
  const doMes = tarefas.filter((t) => diaNoCalendario(t, hoje)?.startsWith(mes))
  const doDia = porDia.get(dia) ?? []
  const porId = new Map(tarefas.map((t) => [t.id, t]))

  const irParaMes = (m: string) => {
    setMes(m)
    // O dia escolhido acompanha o mês: o dia 1, ou hoje quando é o mês de hoje.
    setDia(m === hoje.slice(0, 7) ? hoje : `${m}-01`)
  }
  const soltar = (ev: DragEvent, d: string) => {
    ev.preventDefault()
    setAlvo(undefined)
    const t = porId.get(ev.dataTransfer.getData(TIPO_ARRASTE))
    if (t && diaNoCalendario(t, hoje) !== d) aoReagendar(t, d)
  }
  const criar = (ev: FormEvent) => {
    ev.preventDefault()
    const titulo = novo.trim()
    if (!titulo) return
    aoCriar(titulo, dia)
    setNovo('')
  }

  return (
    <section className={`calendario${celular ? ' calendario--celular' : ''}`} aria-labelledby={idTitulo}>
      <header className="calendario__topo">
        <BotaoIcone icone="chevron-esquerda" rotulo="Mês anterior" onClick={() => irParaMes(outroMes(mes, -1))} />
        <h2 id={idTitulo} className="calendario__mes t-subtitulo">
          {nomeDoMes(mes)}
        </h2>
        <BotaoIcone icone="chevron-direita" rotulo="Próximo mês" onClick={() => irParaMes(outroMes(mes, 1))} />
        {mes !== hoje.slice(0, 7) && (
          <Botao tipo="texto" onClick={() => irParaMes(hoje.slice(0, 7))}>
            Este mês
          </Botao>
        )}
        <p className="calendario__conta t-legenda texto-2">
          {doMes.length} {doMes.length === 1 ? 'tarefa' : 'tarefas'} no mês{!celular && ' · arraste para mudar o prazo'}
        </p>
      </header>

      <div className="calendario__corpo">
        <div className="calendario__grade" role="grid" aria-labelledby={idTitulo}>
          <div className="calendario__semana calendario__semana--nomes" role="row">
            {SEMANA.map((s) => (
              <span key={s} className="calendario__nome-dia t-legenda texto-2" role="columnheader">
                {s}
              </span>
            ))}
          </div>
          {semanas.map((semana) => (
            <div key={semana[0]} className="calendario__semana" role="row">
              {semana.map((d) => {
                const ts = porDia.get(d) ?? []
                const fora = !d.startsWith(mes)
                const atrasada = d < hoje && ts.some(aberta)
                const classes = [
                  'calendario__dia',
                  fora && 'calendario__dia--fora',
                  d === hoje && 'calendario__dia--hoje',
                  d === dia && 'calendario__dia--escolhido',
                  atrasada && 'calendario__dia--atrasado',
                  alvo === d && 'calendario__dia--alvo',
                ]
                  .filter(Boolean)
                  .join(' ')
                return (
                  <div
                    key={d}
                    className={classes}
                    role="gridcell"
                    aria-selected={d === dia}
                    onDragOver={celular ? undefined : (ev) => {
                      if (!ev.dataTransfer.types.includes(TIPO_ARRASTE)) return
                      ev.preventDefault()
                      setAlvo(d)
                    }}
                    onDragLeave={celular ? undefined : () => setAlvo((a) => (a === d ? undefined : a))}
                    onDrop={celular ? undefined : (ev) => soltar(ev, d)}
                  >
                    <button
                      type="button"
                      className="calendario__escolher"
                      aria-label={`${dataMedia(d)}: ${resumoDoDia(ts, d, hoje)}`}
                      aria-controls={idPainel}
                      onClick={() => setDia(d)}
                    >
                      <span className="calendario__numero t-numero-p">{Number(d.slice(8, 10))}</span>
                      {celular && ts.length > 0 && (
                        <span className="calendario__pontos" aria-hidden="true">
                          {ts.slice(0, 3).map((t) => (
                            <span key={t.id} className={`calendario__ponto${aberta(t) ? '' : ' calendario__ponto--feita'}`} />
                          ))}
                        </span>
                      )}
                    </button>
                    {!celular && ts.length > 0 && (
                      <ul className="calendario__chips" aria-hidden="true">
                        {ts.slice(0, CHIPS_POR_DIA).map((t) => (
                          <li
                            key={t.id}
                            className={`calendario__chip${aberta(t) ? '' : ' calendario__chip--feita'}${t.prioridade === 'alta' && aberta(t) ? ' calendario__chip--alta' : ''}`}
                            draggable={aberta(t)}
                            onDragStart={(ev) => {
                              ev.dataTransfer.setData(TIPO_ARRASTE, t.id)
                              ev.dataTransfer.effectAllowed = 'move'
                            }}
                            title={t.titulo}
                          >
                            {t.hora && <span className="calendario__hora t-numero-p">{t.hora}</span>}
                            <span className="calendario__titulo">{t.titulo}</span>
                          </li>
                        ))}
                        {ts.length > CHIPS_POR_DIA && <li className="calendario__mais t-legenda texto-2">+ {ts.length - CHIPS_POR_DIA}</li>}
                      </ul>
                    )}
                  </div>
                )
              })}
            </div>
          ))}
        </div>

        <aside id={idPainel} className="calendario__painel" aria-live="polite">
          <PainelDoDia dia={dia} hoje={hoje} tarefas={doDia} novo={novo} aoMudarNovo={setNovo} aoCriar={criar} />
        </aside>
      </div>
    </section>
  )
}

function PainelDoDia({
  dia,
  hoje,
  tarefas,
  novo,
  aoMudarNovo,
  aoCriar,
}: {
  dia: string
  hoje: string
  tarefas: readonly Tarefa[]
  novo: string
  aoMudarNovo: (v: string) => void
  aoCriar: (ev: FormEvent) => void
}) {
  const id = useId()
  const titulo = dia === hoje ? `Hoje, ${dataMedia(dia).split(', ')[1]}` : dataMedia(dia)
  return (
    <section className="calendario__lista" aria-labelledby={id}>
      <Secao id={id} titulo={titulo} contagem={tarefas.length ? `${tarefas.filter(aberta).length} de ${tarefas.length}` : undefined} />
      {tarefas.length ? (
        <ul className="tarefas-lista">
          {tarefas.map((t) => (
            <LinhaDaTarefa key={t.id} tarefa={t} hoje={hoje} />
          ))}
        </ul>
      ) : (
        <p className="t-corpo-pequeno texto-2 calendario__nada">Nada com prazo neste dia.</p>
      )}
      <form className="calendario__nova" onSubmit={aoCriar}>
        <CampoTexto rotulo={`Nova tarefa para ${dataMedia(dia).toLowerCase()}`} valor={novo} aoMudar={aoMudarNovo} exemplo="ex.: Revisar o capítulo 5" />
        <Botao tipo="secundario" icone="mais" type="submit" disabled={!novo.trim()}>
          Adicionar
        </Botao>
      </form>
    </section>
  )
}
