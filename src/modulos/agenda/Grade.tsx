import { Fragment, type CSSProperties } from 'react'
import { dataLonga, paraHhmm } from '../../dados/formato'
import {
  ALVO_MINIMO,
  alturaDaGrade,
  arrumarColunas,
  colunasDoDia,
  faixaDaGrade,
  larguraMinimaDoDia,
  medirBloco,
  PX_POR_HORA,
  rotuloDoDia,
  yDoMinuto,
  type Faixa,
  type ItemDaAgenda,
} from './agendaDados'
import { Bloco } from './Bloco'

interface Props {
  dias: string[]
  /** Itens de cada dia (eventos, tarefas com hora e propostas). */
  itensDe: (dia: string) => ItemDaAgenda[]
  /** Eventos de dia inteiro de cada dia: uma faixa embaixo dos nomes dos dias (só aparece se algum dia tiver). */
  diaInteiroDe?: (dia: string) => ItemDaAgenda[]
  hoje: string
  /** Minutos do agora (14:32 = 872). Sem ele, não há marcador. */
  agoraMin?: number
  rotulo: string
  aoAbrir?: (item: ItemDaAgenda) => void
  /** Semana: o cabeçalho de cada dia abre a vista Dia. */
  aoVerDia?: (dia: string) => void
  /** Carregando: a grade (o que já se sabe), sem blocos de verdade. */
  carregando?: boolean
  /** Com carregando: mostra os blocos de esqueleto (só depois de 300 ms; antes, a grade vazia). */
  esqueleto?: boolean
  /** Alvo mínimo de toque, em px: 44 no computador, 48 no celular (agendaDados.alvoDa). */
  alvo?: number
}

/** Uma hora perto do agora some, para a hora do agora (em texto 1) não ficar por cima dela. */
const FOLGA_DO_AGORA = 14

/** Esqueleto: blocos em superfície 2, sem brilho, em lugares fixos. */
const ESQUELETO: [number, number, number][] = [
  [0, 9 * 60, 11 * 60],
  [1, 14 * 60 + 30, 15 * 60 + 30],
  [2, 10 * 60, 11 * 60],
  [3, 15 * 60, 17 * 60],
  [4, 8 * 60, 10 * 60],
]

/**
 * Grade de horários da Agenda: das 08 às 21h a 52 px por hora, colunas de dia (a semana começa na segunda),
 * blocos lado a lado quando se sobrepõem e o marcador de agora (hora em mono na coluna de horas, nó cobre e linha
 * na coluna de hoje). Abaixo da largura mínima de cada dia, a grade rola na horizontal com as horas paradas.
 */
export function Grade({ dias, itensDe, diaInteiroDe, hoje, agoraMin, rotulo, aoAbrir, aoVerDia, carregando, esqueleto = true, alvo = ALVO_MINIMO }: Props) {
  const porDia = new Map(dias.map((d) => [d, carregando ? [] : itensDe(d)]))
  const faixa: Faixa = faixaDaGrade([...porDia.values()].flat())
  const arrumadosDe = new Map(dias.map((d) => [d, arrumarColunas(porDia.get(d)!, faixa, alvo)]))
  // Cada dia tem a largura mínima que dá a cada bloco lado a lado pelo menos o alvo de largura; abaixo da soma, rola.
  const minimos = dias.map((d) => larguraMinimaDoDia(colunasDoDia(arrumadosDe.get(d)!), alvo))
  const colunasDaGrade = minimos.map((m) => `minmax(${m}px, 1fr)`).join(' ')
  const minimoDosDias = minimos.reduce((a, b) => a + b, 0)
  const altura = alturaDaGrade(faixa)
  const comAgora = agoraMin !== undefined && dias.includes(hoje) && agoraMin >= faixa.inicio * 60 && agoraMin <= faixa.fim * 60
  const yAgora = comAgora ? yDoMinuto(agoraMin!, faixa) : undefined
  const horas = Array.from({ length: faixa.fim - faixa.inicio }, (_, i) => faixa.inicio + i)
  const agoraNaColuna = (d: string) => d === hoje && yAgora !== undefined

  return (
    <section
      className={`grade grade--${dias.length === 1 ? 'dia' : 'semana'}`}
      aria-label={rotulo}
      aria-busy={carregando || undefined}
      style={
        {
          '--dias': dias.length,
          '--colunas-dias': colunasDaGrade,
          '--minimo-dias': `${minimoDosDias}px`,
          '--px-hora': `${PX_POR_HORA}px`,
          '--altura-grade': `${altura}px`,
        } as CSSProperties
      }
    >
      <div className="grade__rolagem">
        <div className="grade__conteudo">
          <div className="grade__cabecalho">
            <span className="grade__canto" aria-hidden="true" />
            {dias.map((d) => {
              const ehHoje = d === hoje
              const texto = <span className={ehHoje ? 't-legenda-forte' : 't-legenda'}>{rotuloDoDia(d)}</span>
              return (
                <div key={d} className={`grade__dia${ehHoje ? ' grade__dia--hoje' : ''}`}>
                  {aoVerDia ? (
                    <button type="button" className="grade__dia-botao" aria-label={`${rotuloDoDia(d)}: ver ${dataLonga(d).toLowerCase()}${ehHoje ? ', hoje' : ''}`} aria-current={ehHoje ? 'date' : undefined} onClick={() => aoVerDia(d)}>
                      {texto}
                    </button>
                  ) : (
                    <span className="grade__dia-texto" aria-current={ehHoje ? 'date' : undefined}>
                      {texto}
                    </span>
                  )}
                </div>
              )
            })}
          </div>

          {(() => {
            const faixas = dias.map((d) => (carregando || !diaInteiroDe ? [] : diaInteiroDe(d)))
            if (!faixas.some((f) => f.length)) return null
            return (
              <div className="grade__dia-inteiro">
                <span className="grade__canto grade__canto--dia-inteiro t-legenda texto-3">dia todo</span>
                {dias.map((d, k) => (
                  <ul key={d} className="grade__dia-inteiro-lista" aria-label={`Dia inteiro, ${rotuloDoDia(d)}`}>
                    {faixas[k].map((i) => (
                      <li key={i.chave}>
                        <button type="button" className="grade__dia-inteiro-item t-legenda" title={i.titulo} onClick={aoAbrir ? () => aoAbrir(i) : undefined}>
                          {i.titulo}
                        </button>
                      </li>
                    ))}
                  </ul>
                ))}
              </div>
            )
          })()}

          <div className="grade__corpo">
            <div className="grade__horas" aria-hidden="true">
              {horas.map((h) => {
                const y = (h - faixa.inicio) * PX_POR_HORA
                if (yAgora !== undefined && Math.abs(y - yAgora) < FOLGA_DO_AGORA) return null
                return (
                  <span key={h} className="grade__hora t-numero-p" style={{ top: y }}>
                    {String(h).padStart(2, '0')}:00
                  </span>
                )
              })}
              {yAgora !== undefined && (
                <span className="grade__hora grade__hora--agora t-numero-p" style={{ top: yAgora }}>
                  {paraHhmm(agoraMin!)}
                </span>
              )}
            </div>

            <div className="grade__dias">
              {dias.map((d, k) => {
                const itens = porDia.get(d)!
                return (
                  <div key={d} className="grade__coluna" role="group" tabIndex={-1} data-dia={d} aria-label={`${dataLonga(d)}${d === hoje ? ', hoje' : ''}`}>
                    {carregando ? (
                      esqueleto &&
                      ESQUELETO.filter(([c]) => c === (dias.length === 1 ? 0 : k)).map(([, ini, fim]) => {
                        const m = medirBloco({ inicio: ini, fim }, faixa)
                        return <span key={ini} className="grade__esqueleto" style={{ top: m.topo, height: m.altura }} aria-hidden="true" />
                      })
                    ) : (
                      <ul className="grade__lista">
                        {arrumadosDe.get(d)!.map(({ item, coluna, vao, colunas }, i, todos) => (
                          <Fragment key={item.chave}>
                            {/* Para o leitor de tela, o agora entra na ordem do dia, antes do primeiro que ainda não começou. */}
                            {agoraNaColuna(d) && item.inicio > agoraMin! && (i === 0 || todos[i - 1].item.inicio <= agoraMin!) && <LinhaAgora min={agoraMin!} />}
                            <Bloco
                              item={item}
                              medidas={medirBloco(item, faixa, alvo)}
                              estilo={{ left: `calc(${(coluna / colunas) * 100}% + 4px)`, width: `calc(${(vao / colunas) * 100}% - 8px)` }}
                              aoAbrir={aoAbrir}
                            />
                          </Fragment>
                        ))}
                        {agoraNaColuna(d) && itens.every((i) => i.inicio <= agoraMin!) && <LinhaAgora min={agoraMin!} />}
                      </ul>
                    )}
                    {agoraNaColuna(d) && (
                      <div className="grade__agora" style={{ top: yAgora }} aria-hidden="true">
                        <span className="grade__agora-no" />
                        <span className="grade__agora-linha" />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function LinhaAgora({ min }: { min: number }) {
  return <li className="visualmente-oculto">Agora, {paraHhmm(min)}</li>
}
