import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Secao } from '../../componentes/Lista'
import type { Lancamento, ResumoDoMes } from '../../dados/financas'
import { adicionarDias, dataCurta, diaAbrev, dinheiro } from '../../dados/formato'

/** Um dia do mês no fio: o saldo no fim do dia e o que entrou e saiu nele. */
export interface DiaDoFio {
  data: string
  saldoCentavos: number
  lancamentos: Lancamento[]
  /** Entradas menos saídas do dia (com as compras no cartão, que não mexem no saldo). */
  liquidoCentavos: number
  futuro: boolean
}

/**
 * O saldo de cada dia do mês. Até hoje, conta para trás a partir do saldo de hoje (o mesmo do cartão Saldo); depois de
 * hoje, soma os previstos até a previsão do fim do mês. Compras no cartão aparecem no dia, mas não mexem no saldo.
 */
export function diasDoFio(r: ResumoDoMes, hoje: string): DiaDoFio[] {
  const inicio = `${r.mes}-01`
  const todos = [...r.lancamentos, ...r.previstos]
  const naConta = (l: Lancamento) => (l.meio === 'cartao' ? 0 : l.valorCentavos)
  const dias: DiaDoFio[] = []
  for (let d = inicio; d <= r.fim; d = adicionarDias(d, 1)) {
    const doDia = todos.filter((l) => l.data === d)
    const saldo =
      d <= hoje
        ? r.saldoCentavos - r.lancamentos.filter((l) => l.data > d && l.data <= hoje).reduce((t, l) => t + naConta(l), 0)
        : r.saldoCentavos + r.previstos.filter((l) => l.data <= d).reduce((t, l) => t + naConta(l), 0)
    dias.push({ data: d, saldoCentavos: saldo, lancamentos: doDia, liquidoCentavos: doDia.reduce((t, l) => t + l.valorCentavos, 0), futuro: d > hoje })
  }
  return dias
}

interface Ponto {
  x: number
  y: number
}

/** Curva monótona pelos pontos (não passa do saldo de verdade entre um dia e outro, como uma curva comum faria). */
function curva(p: Ponto[]): string {
  if (p.length < 2) return ''
  const n = p.length
  const dx = p.slice(1).map((q, i) => q.x - p[i].x)
  const inc = p.slice(1).map((q, i) => (q.y - p[i].y) / dx[i])
  const m = p.map((_, i) => (i === 0 ? inc[0] : i === n - 1 ? inc[n - 2] : inc[i - 1] * inc[i] <= 0 ? 0 : (inc[i - 1] + inc[i]) / 2))
  for (let i = 0; i < n - 1; i++) {
    if (inc[i] === 0) {
      m[i] = 0
      m[i + 1] = 0
      continue
    }
    const a = m[i] / inc[i]
    const b = m[i + 1] / inc[i]
    const h = a * a + b * b
    if (h > 9) {
      const t = 3 / Math.sqrt(h)
      m[i] = t * a * inc[i]
      m[i + 1] = t * b * inc[i]
    }
  }
  const partes = [`M ${p[0].x} ${p[0].y}`]
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3
    partes.push(`C ${p[i].x + h} ${p[i].y + m[i] * h}, ${p[i + 1].x - h} ${p[i + 1].y - m[i + 1] * h}, ${p[i + 1].x} ${p[i + 1].y}`)
  }
  return partes.join(' ')
}

const ALTURA = 196
const MARGEM = { cima: 52, baixo: 38, esquerda: 22, direita: 22 }
/** Espaço à direita para a bandeirinha da previsão (o destino do fio). */
const BANDEIRA = 34

/** As três cores do fio, do começo do mês ao fim: marrom-terra, cobre e dourado. */
const COR_INICIO = 'color-mix(in srgb, var(--marca-acento) 50%, var(--texto-1))'
const COR_MEIO = 'var(--marca-acento)'
const COR_FIM = 'color-mix(in srgb, var(--marca-acento) 30%, #f2c46b)'

/** A cor do fio numa posição de 0 a 1 (a mesma do degradê), para os nós tomarem a cor do trecho em que estão. */
function corNoFio(t: number): string {
  const p = Math.round(Math.min(1, Math.max(0, t)) * 100)
  return p <= 50 ? `color-mix(in srgb, ${COR_MEIO} ${p * 2}%, ${COR_INICIO})` : `color-mix(in srgb, ${COR_FIM} ${(p - 50) * 2}%, ${COR_MEIO})`
}

/**
 * O fio do mês: o saldo dia a dia como um fio de cobre, do dia 1º ao último. Cada dia com lançamento é um nó (cheio em
 * cobre quando entrou mais do que saiu; vazado quando saiu), o tamanho pelo valor. Hoje é o nó "agora"; depois dele o
 * fio segue tracejado (ainda não aconteceu) pelos previstos até a previsão. Passar o mouse (ou o foco) num nó mostra o
 * dia. A mesma informação está na tabela de lançamentos e nos cartões do resumo. Num mês fechado (`hoje` é o último
 * dia), o fio vai inteiro até o fim e termina no nó de fechamento, sem previsão.
 */
export function FioDoMes({ resumo, hoje, fechado = false }: { resumo: ResumoDoMes; hoje: string; fechado?: boolean }) {
  const id = useId()
  const uid = id.replace(/:/g, '')
  const caixa = useRef<HTMLDivElement>(null)
  const [largura, setLargura] = useState(720)
  const [aberto, setAberto] = useState<string>()

  useLayoutEffect(() => {
    const el = caixa.current
    if (!el) return
    const medir = () => el.clientWidth && setLargura(el.clientWidth)
    medir()
    if (typeof ResizeObserver === 'undefined') return
    const obs = new ResizeObserver(medir)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  const dias = diasDoFio(resumo, hoje)
  const saldos = dias.map((d) => d.saldoCentavos)
  const min = Math.min(...saldos)
  const max = Math.max(...saldos)
  const folga = max === min ? Math.max(1, Math.abs(max) * 0.1) : 0
  const direita = MARGEM.direita + (fechado ? 0 : BANDEIRA)
  const x = (i: number) => MARGEM.esquerda + (i / Math.max(1, dias.length - 1)) * (largura - MARGEM.esquerda - direita)
  const y = (v: number) => MARGEM.cima + (1 - (v - (min - folga)) / (max - min + 2 * folga)) * (ALTURA - MARGEM.cima - MARGEM.baixo)
  const pontos = dias.map((d, i) => ({ x: x(i), y: y(d.saldoCentavos) }))
  const iHoje = Math.max(0, dias.findIndex((d) => d.data === hoje))
  const andado = curva(pontos.slice(0, iHoje + 1))
  const falta = curva(pontos.slice(iHoje))
  const maiorDia = Math.max(1, ...dias.map((d) => Math.abs(d.liquidoCentavos)))
  const raio = (d: DiaDoFio) => 3.5 + 3 * Math.sqrt(Math.abs(d.liquidoCentavos) / maiorDia)
  const comNo = dias.map((d, i) => ({ d, i })).filter(({ d, i }) => d.lancamentos.length && i !== iHoje)
  const dia = dias.find((d) => d.data === aberto)
  const iAberto = dia ? dias.indexOf(dia) : -1
  const pHoje = pontos[iHoje]
  const fim = pontos.at(-1)!
  // A área suave por baixo do fio só vai até hoje: o que vem depois ainda não aconteceu.
  const base = ALTURA - MARGEM.baixo + 6
  const area = andado ? `${andado} L ${pHoje.x} ${base} L ${pontos[0].x} ${base} Z` : ''
  const cor = (i: number) => corNoFio((pontos[i].x - pontos[0].x) / Math.max(1, fim.x - pontos[0].x))
  const bandeira = { x: fim.x + BANDEIRA - 8, y: fim.y }

  return (
    <section className="fio-mes" aria-labelledby={id}>
      <Secao id={id} titulo="O fio do mês" />
      <div ref={caixa} className="fio-mes__palco" onPointerLeave={() => setAberto(undefined)}>
        <svg
          className="fio-mes__svg"
          width={largura}
          height={ALTURA}
          viewBox={`0 0 ${largura} ${ALTURA}`}
          role="img"
          aria-label={
            fechado
              ? `Saldo ao longo do mês: ${dinheiro(dias[0].saldoCentavos)} no dia 1º e fechou com ${dinheiro(resumo.saldoCentavos)} em ${dataCurta(resumo.fim)}.`
              : `Saldo ao longo do mês: ${dinheiro(dias[0].saldoCentavos)} no dia 1º, ${dinheiro(resumo.saldoCentavos)} hoje e previsão de ${dinheiro(resumo.previsaoCentavos)} em ${dataCurta(resumo.fim)}.`
          }
        >
          <defs>
            <linearGradient id={`${uid}-fio`} gradientUnits="userSpaceOnUse" x1={pontos[0].x} y1={0} x2={fim.x} y2={0}>
              <stop offset="0%" style={{ stopColor: COR_INICIO }} />
              <stop offset="50%" style={{ stopColor: COR_MEIO }} />
              <stop offset="100%" style={{ stopColor: COR_FIM }} />
            </linearGradient>
            <linearGradient id={`${uid}-area`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style={{ stopColor: 'var(--marca-acento)', stopOpacity: 0.14 }} />
              <stop offset="100%" style={{ stopColor: 'var(--marca-acento)', stopOpacity: 0 }} />
            </linearGradient>
            <radialGradient id={`${uid}-brilho`}>
              <stop offset="0%" style={{ stopColor: '#f6c35a', stopOpacity: 0.75 }} />
              <stop offset="55%" style={{ stopColor: '#f0a83c', stopOpacity: 0.28 }} />
              <stop offset="100%" style={{ stopColor: '#f0a83c', stopOpacity: 0 }} />
            </radialGradient>
            <filter id={`${uid}-halo`} x="-10%" y="-60%" width="120%" height="220%">
              <feGaussianBlur stdDeviation="4" />
            </filter>
          </defs>
          {/* O zero, quando o saldo passa perto dele. */}
          {min < 0 && max > 0 && <line className="fio-mes__zero" x1={pontos[0].x} x2={fim.x} y1={y(0)} y2={y(0)} />}
          {area && <path className="fio-mes__area" d={area} fill={`url(#${uid}-area)`} />}
          {iAberto >= 0 && <line className="fio-mes__mira" x1={pontos[iAberto].x} x2={pontos[iAberto].x} y1={MARGEM.cima - 12} y2={ALTURA - MARGEM.baixo + 8} />}
          {andado && <path className="fio-mes__halo" d={andado} pathLength={1} stroke={`url(#${uid}-fio)`} filter={`url(#${uid}-halo)`} />}
          {andado && <path className="fio-mes__linha" d={andado} pathLength={1} stroke={`url(#${uid}-fio)`} />}
          {/* Depois de hoje, o previsto: mais claro e pontilhado (ainda não aconteceu). */}
          {falta && <path className="fio-mes__linha fio-mes__linha--previsto" d={falta} stroke={`url(#${uid}-fio)`} />}
          {/* O destino: um fio pontilhado até a bandeirinha da previsão. */}
          {!fechado && (
            <g className="fio-mes__bandeira">
              <line className="fio-mes__ponta" x1={fim.x + 4} y1={fim.y} x2={bandeira.x} y2={bandeira.y} />
              <line className="fio-mes__mastro" x1={bandeira.x} y1={bandeira.y + 2} x2={bandeira.x} y2={bandeira.y - 20} />
              <path className="fio-mes__flamula" d={`M ${bandeira.x} ${bandeira.y - 20} L ${bandeira.x + 13} ${bandeira.y - 16} L ${bandeira.x + 9} ${bandeira.y - 13} L ${bandeira.x + 13} ${bandeira.y - 10} L ${bandeira.x} ${bandeira.y - 10} Z`} />
              <circle className="fio-mes__pe" cx={bandeira.x} cy={bandeira.y + 2} r={2} />
            </g>
          )}
          {comNo.map(({ d, i }, k) => (
            <circle
              key={d.data}
              className={`fio-mes__no${d.liquidoCentavos > 0 ? ' fio-mes__no--entrou' : ''}${d.futuro ? ' fio-mes__no--previsto' : ''}${aberto === d.data ? ' fio-mes__no--aberto' : ''}`}
              cx={pontos[i].x}
              cy={pontos[i].y}
              r={raio(d)}
              style={{ '--i': k, '--cor': cor(i) } as CSSProperties}
            />
          ))}
          <circle className="fio-mes__hoje-brilho" cx={pHoje.x} cy={pHoje.y} r={22} fill={`url(#${uid}-brilho)`} />
          <circle className="fio-mes__hoje" cx={pHoje.x} cy={pHoje.y} r={8} style={{ '--cor': cor(iHoje) } as CSSProperties} />
          <circle className="fio-mes__hoje-centro" cx={pHoje.x} cy={pHoje.y} r={3.5} style={{ '--cor': cor(iHoje) } as CSSProperties} />
          {/* As pontas: o dia 1º, hoje e a previsão. */}
          {/* No dia 1º, o "hoje" já diz o saldo do começo. */}
          {iHoje > 0 && (
            <text className="fio-mes__rotulo" x={pontos[0].x} y={ALTURA - 10} textAnchor="start">
              1º • {dinheiro(dias[0].saldoCentavos)}
            </text>
          )}
          <text className="fio-mes__rotulo fio-mes__rotulo--hoje" x={iHoje < 3 ? pHoje.x - 4 : pHoje.x} y={pHoje.y - 20} textAnchor={iHoje < 3 ? 'start' : iHoje > dias.length - 4 ? 'end' : 'middle'}>
            {fechado ? 'fechou' : 'hoje'} • {dinheiro(resumo.saldoCentavos)}
          </text>
          {iHoje < dias.length - 1 && (
            <text className="fio-mes__rotulo" x={bandeira.x + 13} y={ALTURA - 10} textAnchor="end">
              previsão {dataCurta(resumo.fim)} • {dinheiro(resumo.previsaoCentavos)}
            </text>
          )}
          {/* Alvos maiores que os nós, para o mouse e o teclado. */}
          {dias.map((d, i) =>
            d.lancamentos.length || i === iHoje ? (
              <circle
                key={d.data}
                className="fio-mes__alvo"
                cx={pontos[i].x}
                cy={pontos[i].y}
                r={12}
                tabIndex={0}
                role="button"
                aria-label={rotuloDoDia(d, hoje, fechado)}
                onPointerEnter={() => setAberto(d.data)}
                onFocus={() => setAberto(d.data)}
                onBlur={() => setAberto(undefined)}
              />
            ) : null,
          )}
        </svg>
        {dia && (
          <div
            className="fio-mes__dica"
            role="tooltip"
            style={{ left: Math.min(Math.max(pontos[iAberto].x, 110), largura - 110), top: pontos[iAberto].y > ALTURA / 2 ? pontos[iAberto].y - 14 : pontos[iAberto].y + 18 } as CSSProperties}
            data-acima={pontos[iAberto].y > ALTURA / 2 || undefined}
          >
            <span className="t-legenda texto-2">
              {diaAbrev(dia.data, true)}, {dataCurta(dia.data)}
              {dia.data === hoje ? (fechado ? ' · fechamento' : ' · hoje') : dia.futuro ? ' · previsto' : ''}
            </span>
            <span className="t-numero-p">saldo {dinheiro(dia.saldoCentavos)}</span>
            {dia.lancamentos.slice(0, 4).map((l) => (
              <span key={l.id} className="fio-mes__dica-linha t-corpo-pequeno">
                <span>{l.descricao}</span>
                <span className="t-numero-p">{dinheiro(l.valorCentavos, { sinal: true })}</span>
              </span>
            ))}
            {dia.lancamentos.length > 4 && <span className="t-legenda texto-2">e mais {dia.lancamentos.length - 4}</span>}
            {!dia.lancamentos.length && <span className="t-legenda texto-2">nada lançado no dia</span>}
          </div>
        )}
      </div>
    </section>
  )
}

function rotuloDoDia(d: DiaDoFio, hoje: string, fechado: boolean): string {
  const quando = `${diaAbrev(d.data, true)}, ${dataCurta(d.data)}${d.data === hoje ? (fechado ? ', fechamento' : ', hoje') : d.futuro ? ', previsto' : ''}`
  const n = d.lancamentos.length
  return `${quando}: saldo ${dinheiro(d.saldoCentavos)}${n ? `, ${n} ${n === 1 ? 'lançamento' : 'lançamentos'}` : ''}`
}
