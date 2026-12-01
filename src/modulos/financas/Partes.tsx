/**
 * Peças da tela de Finanças, só com props (a tela e a vitrine montam com os dados que tiverem):
 * resumo do mês, tabela e lista de lançamentos, envelopes, reserva, aviso de importação e o estado vazio.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Aviso } from '../../componentes/Aviso'
import { Botao, BotaoIcone } from '../../componentes/Botao'
import { CartaoNumero } from '../../componentes/CartaoNumero'
import { EstadoVazio } from '../../componentes/Estados'
import { Icone } from '../../componentes/Icone'
import { Secao } from '../../componentes/Lista'
import { estadoDoLimite, ProgressoBarra } from '../../componentes/Progresso'
import type { CoberturaDaReserva, Lancamento, ResumoDoMes, UsoDoEnvelope } from '../../dados/financas'
import { dataCurta, dinheiro } from '../../dados/formato'
import { decimal, fracaoDinheiro, mensagemDoLimite, mesVizinho, minuscula, nomeDoMes, nomeDoMesAnterior, plural, valorComSinal } from './textos'

// ---------------------------------------------------------------- resumo do mês

function detalhePrevisao(previstos: Lancamento[]): string {
  if (!previstos.length) return 'nada agendado até lá'
  if (previstos.length === 1) return `com ${minuscula(previstos[0].descricao)} de ${dataCurta(previstos[0].data)}`
  return `com ${previstos.length} lançamentos previstos`
}

// Enfeites dos cartões do resumo: só decoram (o número e o detalhe já dizem tudo), escondidos do leitor de tela.

/** Uma faísca do saldo dia a dia: o fio do mês em miniatura. */
function Faisca({ serie }: { serie: number[] }) {
  if (serie.length < 2) return null
  const w = 56
  const h = 18
  const min = Math.min(...serie)
  const max = Math.max(...serie)
  const pts = serie.map((v, i) => [(i / (serie.length - 1)) * w, max === min ? h / 2 : 2 + (1 - (v - min) / (max - min)) * (h - 4)])
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  return (
    <svg className="fin-faisca" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <path className="fin-faisca__area" d={`${d} L ${w} ${h} L 0 ${h} Z`} />
      <path className="fin-faisca__linha" d={d} />
    </svg>
  )
}

/** Triângulo (ou traço), seta e ponto: subiu em verde, desceu em vermelho. */
function Sinais({ sobe }: { sobe: boolean }) {
  return (
    <svg className={`fin-sinais fin-sinais--${sobe ? 'sobe' : 'desce'}`} viewBox="0 0 40 12">
      {sobe ? <path className="fin-sinais__cheio" d="M1 10 L5.5 3 L10 10 Z" /> : <path d="M1 6 H10" />}
      {sobe ? <path d="M16 10 L24 2 M19 2 H24 V7" /> : <path d="M16 2 L24 10 M19 10 H24 V5" />}
      <circle className="fin-sinais__cheio" cx={34} cy={6} r={3} />
    </svg>
  )
}

/** O tracejado da previsão: o fim do fio, que ainda não aconteceu. */
function Tracejado() {
  return (
    <svg className="fin-tracejado" viewBox="0 0 64 6" preserveAspectRatio="none">
      <line x1={1} y1={3} x2={63} y2={3} />
    </svg>
  )
}

/**
 * Saldo, Receitas, Despesas e Previsão (no celular, num carrossel). Num mês que já fechou, o
 * Saldo é o do último dia e a Previsão dá lugar ao Resultado do mês (quanto sobrou ou faltou). `serie` é o saldo dia a
 * dia (o fio do mês), para a faísca do Saldo.
 */
export function ResumoDoMesCartoes({ resumo, celular, fechado = false, serie = [] }: { resumo: ResumoDoMes; celular: boolean; fechado?: boolean; serie?: number[] }) {
  const r = resumo
  const fim = dataCurta(r.fim)
  const resultado = dinheiro(r.saldoDoMesCentavos, { sinal: true })
  const faisca = <Faisca serie={serie} />
  const receitas = `fin-cartao fin-cartao--receitas${r.receitasCentavos ? ' fin-cartao--com-sinal' : ''}`
  const despesas = `fin-cartao fin-cartao--despesas${r.despesasCentavos ? ' fin-cartao--com-sinal' : ''}`
  // O saldo da conta inclui o que veio do mês anterior; o total da tabela ("Saldo do mês") não.
  const saldo = r.anteriorCentavos ? `hoje, com ${dinheiro(r.anteriorCentavos)} de ${nomeDoMesAnterior(r.mes)}` : 'disponível hoje'
  const cartoes = [
    <CartaoNumero key="saldo" rotulo={fechado ? 'Saldo no fim do mês' : 'Saldo'} icone="carteira" adorno={faisca} className="fin-cartao--saldo" valor={dinheiro(r.saldoCentavos)} detalhe={fechado ? `em ${fim}` : saldo} />,
    <CartaoNumero key="receitas" rotulo="Receitas" icone="mais" adorno={<Sinais sobe />} className={receitas} valor={dinheiro(r.receitasCentavos, { sinal: true })} detalhe={plural(r.nReceitas, 'lançamento', 'lançamentos')} />,
    <CartaoNumero key="despesas" rotulo="Despesas" icone="menos" adorno={<Sinais sobe={false} />} className={despesas} valor={dinheiro(r.despesasCentavos)} detalhe={plural(r.nDespesas, 'lançamento', 'lançamentos')} />,
    fechado ? (
      <CartaoNumero
        key="resultado"
        rotulo="Resultado do mês"
        adorno={<Sinais sobe={r.saldoDoMesCentavos >= 0} />}
        className={`fin-cartao ${r.saldoDoMesCentavos >= 0 ? 'fin-cartao--receitas' : 'fin-cartao--despesas'}${r.saldoDoMesCentavos ? ' fin-cartao--com-sinal' : ''}`}
        valor={resultado}
        detalhe={r.saldoDoMesCentavos >= 0 ? 'sobrou no mês' : 'faltou no mês'}
      />
    ) : (
      <CartaoNumero key="previsao" rotulo={`Previsão em ${fim}`} adorno={<Tracejado />} valor={dinheiro(r.previsaoCentavos)} detalhe={detalhePrevisao(r.previstos)} />
    ),
  ]
  if (celular) return <Carrossel rotulo="Resumo do mês">{cartoes}</Carrossel>
  return <div className="financas__resumo">{cartoes}</div>
}

/** Quanto tempo cada cartão fica no carrossel antes de passar para o próximo. */
export const GIRO_MS = 4000

/**
 * O resumo no celular: os mesmos cartões do computador, um por vez, num carrossel que gira sozinho (a cada 4 s,
 * voltando ao primeiro no fim). Arrastar, tocar num pontinho ou usar o teclado para o giro de vez: dali em diante,
 * quem manda é a pessoa. Passar o mouse ou focar pausa. Com "reduzir movimento", não gira.
 */
function Carrossel({ rotulo, children }: { rotulo: string; children: ReactNode[] }) {
  const trilho = useRef<HTMLDivElement>(null)
  const [atual, setAtual] = useState(0)
  const [parado, setParado] = useState(false)
  const [pausado, setPausado] = useState(false)
  const n = children.length

  const irPara = (i: number) => {
    const el = trilho.current
    if (!el) return
    el.scrollTo?.({ left: i * el.clientWidth, behavior: 'smooth' })
    setAtual(i)
  }

  useEffect(() => {
    if (parado || pausado || n < 2) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const t = window.setInterval(() => {
      setAtual((i) => {
        const prox = (i + 1) % n
        const el = trilho.current
        el?.scrollTo?.({ left: prox * el.clientWidth, behavior: 'smooth' })
        return prox
      })
    }, GIRO_MS)
    return () => window.clearInterval(t)
  }, [parado, pausado, n])

  // O cartão que está na tela, pela rolagem (vale para o arraste e para o giro).
  const aoRolar = () => {
    const el = trilho.current
    if (el && el.clientWidth) setAtual(Math.round(el.scrollLeft / el.clientWidth))
  }
  const parar = () => setParado(true)

  return (
    <section className="fin-carrossel" aria-roledescription="carrossel" aria-label={rotulo} onMouseEnter={() => setPausado(true)} onMouseLeave={() => setPausado(false)} onFocus={() => setPausado(true)} onBlur={() => setPausado(false)}>
      <div ref={trilho} className="fin-carrossel__trilho" tabIndex={0} onScroll={aoRolar} onPointerDown={parar} onTouchStart={parar} onWheel={parar} onKeyDown={parar} aria-live={parado ? 'polite' : 'off'}>
        {children.map((c, i) => (
          <div key={i} className="fin-carrossel__item" role="group" aria-roledescription="cartão" aria-label={`${i + 1} de ${n}`}>
            {c}
          </div>
        ))}
      </div>
      <div className="fin-carrossel__pontos">
        {children.map((_, i) => (
          <button
            key={i}
            type="button"
            className={`fin-carrossel__ponto${i === atual ? ' fin-carrossel__ponto--atual' : ''}${!parado && !pausado && i === atual ? ' fin-carrossel__ponto--girando' : ''}`}
            aria-label={`Mostrar o cartão ${i + 1} de ${n}`}
            aria-current={i === atual || undefined}
            onClick={() => {
              parar()
              irPara(i)
            }}
          />
        ))}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- a troca de mês

/**
 * O mês que a tela mostra, com o anterior e o seguinte. Só vai até o mês atual (o futuro aparece nos previstos) e
 * não volta antes do primeiro mês com dados. Num mês fechado, o selo "fechado" e o atalho de volta ao mês atual.
 */
export function TrocaMes({ mes, atual, primeiro, aoIr }: { mes: string; atual: string; primeiro: string; aoIr: (mes: string) => void }) {
  const anterior = mesVizinho(mes, -1)
  const proximo = mesVizinho(mes, 1)
  const fechado = mes < atual
  const nome = (m: string) => `${nomeDoMes(m)}${m.slice(0, 4) !== atual.slice(0, 4) ? ` de ${m.slice(0, 4)}` : ''}`
  return (
    <nav className="fin-meses" aria-label="Escolher o mês">
      <BotaoIcone icone="chevron-esquerda" rotulo={`Ver ${nome(anterior)}`} disabled={anterior < primeiro} onClick={() => aoIr(anterior)} />
      <span key={mes} className="fin-meses__nome t-subtitulo" aria-live="polite">
        {nome(mes).replace(/^\p{L}/u, (x) => x.toUpperCase())}
      </span>
      <BotaoIcone icone="chevron-direita" rotulo={`Ver ${nome(proximo)}`} disabled={!fechado} onClick={() => aoIr(proximo)} />
      {fechado && <span className="fin-meses__selo t-legenda">fechado</span>}
      {fechado && (
        <Botao tipo="texto" className="fin-meses__voltar" onClick={() => aoIr(atual)}>
          Voltar para {nome(atual)}
        </Botao>
      )}
    </nav>
  )
}

// ---------------------------------------------------------------- lançamentos

interface PropsLancamentos {
  lancamentos: Lancamento[]
  /** Nome acessível da tabela ou da lista (ex.: "Lançamentos de novembro"). */
  rotulo: string
  /** Linha de total ("Saldo do mês"), só na tabela. */
  total?: { rotulo: string; valorCentavos: number }
  /** Clique na linha: abre o lançamento para editar. Sem ele, as linhas são só leitura. */
  aoAbrir?: (l: Lancamento) => void
}

/** 'Cartão de crédito' → 'cartao-de-credito': a cor da etiqueta da categoria (as desconhecidas ficam neutras). */
function classeDaCategoria(categoria: string): string {
  return categoria
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/** Tabela (computador, a partir de 1024): Data, Descrição, Categoria e Valor; linha clicável de 44 px e total embaixo. */
export function TabelaLancamentos({ lancamentos, rotulo, total, aoAbrir }: PropsLancamentos) {
  return (
    <table className={`fin-tabela${aoAbrir ? ' fin-tabela--clicavel' : ''}`}>
      <caption className="visualmente-oculto">{rotulo}</caption>
      <colgroup>
        <col className="fin-tabela__col-data" />
        <col />
        <col className="fin-tabela__col-categoria" />
        <col className="fin-tabela__col-valor" />
      </colgroup>
      <thead>
        <tr className="t-legenda">
          <th scope="col">Data</th>
          <th scope="col">Descrição</th>
          <th scope="col">Categoria</th>
          <th scope="col" className="fin-tabela__valor">
            Valor
          </th>
        </tr>
      </thead>
      <tbody>
        {lancamentos.map((l) => (
          <tr key={l.id}>
            <td className="fin-tabela__data t-numero-p">{dataCurta(l.data)}</td>
            <td className="fin-tabela__descricao t-corpo">
              {aoAbrir ? (
                <button type="button" className="fin-tabela__abrir" onClick={() => aoAbrir(l)} aria-label={`Editar ${l.descricao}`}>
                  {l.descricao}
                </button>
              ) : (
                <span className="fin-tabela__texto">{l.descricao}</span>
              )}
            </td>
            <td className="fin-tabela__categoria t-corpo-pequeno">
              <span className={`fin-etiqueta fin-etiqueta--${classeDaCategoria(l.categoria)}`}>{l.categoria}</span>
            </td>
            <td className="fin-tabela__valor t-numero-p">{valorComSinal(l.valorCentavos)}</td>
          </tr>
        ))}
      </tbody>
      {total && (
        <tfoot>
          <tr>
            <th scope="row" colSpan={3} className="t-rotulo">
              {total.rotulo}
            </th>
            <td className="fin-tabela__valor t-numero-m">{dinheiro(total.valorCentavos)}</td>
          </tr>
        </tfoot>
      )}
    </table>
  )
}

/** Lista (abaixo de 1024): ícone, descrição, "categoria · data" e o valor à direita, em mono. */
export function ListaLancamentos({ lancamentos, rotulo, aoAbrir }: PropsLancamentos) {
  return (
    <ul className="fin-lista" aria-label={rotulo}>
      {lancamentos.map((l) => {
        const miolo = (
          <>
            <Icone nome="carteira" className="texto-2" />
            <span className="linha-lista__texto">
              <span className="t-corpo-forte">{l.descricao}</span>
              <span className="t-corpo-pequeno texto-2">
                {l.categoria} · {dataCurta(l.data)}
              </span>
            </span>
            <span className="t-numero-p fin-lista__valor">{valorComSinal(l.valorCentavos)}</span>
          </>
        )
        return (
          <li key={l.id}>
            {aoAbrir ? (
              <button
                type="button"
                className="linha-lista fin-lista__linha"
                onClick={() => aoAbrir(l)}
                aria-label={`Editar ${l.descricao}, ${l.categoria}, ${dataCurta(l.data)}, ${valorComSinal(l.valorCentavos)}`}
              >
                {miolo}
              </button>
            ) : (
              <div className="linha-lista fin-lista__linha">{miolo}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Seção de lançamentos: cabeçalho com a contagem e a tabela ou a lista, conforme a largura. */
export function SecaoLancamentos({
  titulo,
  tabela,
  ...props
}: PropsLancamentos & { titulo: string; tabela: boolean }) {
  const id = useId()
  return (
    <section className="financas__secao" aria-labelledby={id}>
      <Secao id={id} titulo={titulo} contagem={String(props.lancamentos.length)} />
      {tabela ? <TabelaLancamentos {...props} /> : <ListaLancamentos {...props} />}
    </section>
  )
}

// ---------------------------------------------------------------- envelopes e reserva

/** Envelopes com limite: fração em mono, e Perto ou Acima do limite com ícone e quanto falta ou passou. */
export function Envelopes({ usos }: { usos: UsoDoEnvelope[] }) {
  const id = useId()
  return (
    <section className="financas__secao" aria-labelledby={id}>
      <Secao id={id} titulo="Envelopes" contagem={String(usos.length)} />
      <div className="fin-envelopes">
        {usos.map(({ envelope: e, gastoCentavos: g }) => {
          const estado = estadoDoLimite(g, e.limiteCentavos)
          return (
            <ProgressoBarra
              key={e.id}
              rotulo={e.nome}
              valor={g}
              maximo={e.limiteCentavos}
              fracao={fracaoDinheiro(g, e.limiteCentavos)}
              estado={estado}
              mensagem={mensagemDoLimite(estado, g, e.limiteCentavos)}
              className="fin-envelopes__item"
            />
          )
        })}
      </div>
    </section>
  )
}

/** Reserva de emergência: meses de gasto fixo que o guardado cobre, contra a meta. */
export function Reserva({ cobertura: c }: { cobertura: CoberturaDaReserva }) {
  const meses = c.meses ?? 0
  const explicacao =
    c.meses === undefined
      ? `${dinheiro(c.guardadoCentavos)} guardados. Os meses aparecem quando houver gastos fixos (moradia) no mês.`
      : `${dinheiro(c.guardadoCentavos)} guardados cobrem ${decimal(meses)} ${meses === 1 ? 'mês' : 'meses'} dos seus gastos fixos, de ${dinheiro(c.fixosCentavos)} por mês.`
  return (
    <section className="fin-reserva" aria-label="Reserva de emergência">
      <ProgressoBarra
        rotulo="Reserva de emergência"
        valor={meses}
        maximo={c.metaMeses}
        fracao={`${c.meses === undefined ? '—' : decimal(meses)} de ${plural(c.metaMeses, 'mês', 'meses')}`}
      />
      <p className="t-corpo-pequeno texto-2">{explicacao}</p>
    </section>
  )
}

// ---------------------------------------------------------------- importação e vazio

/** Arquivo ruim: Aviso Perigo com o que fazer de diferente e "Importar de novo". */
export function AvisoImportacao({ mensagem, aoImportar }: { mensagem?: string; aoImportar: () => void }) {
  return (
    <Aviso
      tom="perigo"
      titulo="Extrato não importado"
      descricao={`${mensagem ?? 'O arquivo não tem lançamentos legíveis.'} Exporte de novo no app do banco, em OFX ou CSV, e tente outra vez.`}
      acao="Importar de novo"
      aoAgir={aoImportar}
    />
  )
}

/** Sem lançamentos no mês: o próximo passo e a ação Primária. */
export function SemLancamentos({ mes, aoRegistrar }: { mes: string; aoRegistrar: () => void }) {
  return (
    <div className="financas__vazio">
      <EstadoVazio
        tipo="vazio"
        titulo={`Nenhum lançamento em ${nomeDoMes(mes)}`}
        descricao="Registre um gasto com o + ou pela voz (“gastei 45 no mercado”), ou importe o extrato do banco."
        acao="Registrar gasto"
        aoAgir={aoRegistrar}
      />
    </div>
  )
}
