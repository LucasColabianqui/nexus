import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { Botao } from '../../componentes/Botao'
import { CampoHora, CampoSelect, CampoTexto } from '../../componentes/Campos'
import { No } from '../../componentes/Fio'
import { Icone } from '../../componentes/Icone'
import type { Plataforma } from '../../componentes/plataforma'
import { Sobreposicao } from '../../componentes/Sobreposicao'
import { dataCurta, dataMedia, diaAbrev, isoData, novoId } from '../../dados/formato'
import { useLoja } from '../../dados/loja'
import { useAgora } from '../../dados/relogio'
import { useRota } from '../../rotas'
import { contagemProva, notaSimulado } from './leitura'
import { useAcoesEstudos } from './pomodoro'
import { jornadaAteProva, todasAsProvas, type DiaDaJornada, type PassoDoPlano, type Prova } from './provas'
import './provas.css'

/** "sex 20/11 · 08:00 · Sala C3" */
const quando = (p: Prova) => [dataMedia(p.evento.data), p.evento.inicio, p.evento.local].filter(Boolean).join(' · ')

const ROTULO_DA_ACAO: Record<NonNullable<PassoDoPlano['acao']>, string> = {
  'revisar-cartoes': 'Revisar',
  simulado: 'Fazer',
  pomodoro: 'Iniciar',
  'criar-cartoes': 'Criar',
  revisoes: 'Ver',
}

/** Quanto do caminho já foi: as provas feitas sobre o total (de 0 a 1). Só anda quando uma prova acontece. */
export function caminhoPercorrido(provas: readonly Prova[]): number {
  return provas.length ? provas.filter((p) => p.passou).length / provas.length : 0
}

/**
 * Estudos > Provas (v1.1): "o fio que enlaça". Sem mais um calendário (as datas moram na Agenda): as provas são cartões
 * em fila, costurados por um fio que entra em cada um pelo furo de cima, sai pelo de baixo e dá a volta por fora até o
 * próximo. O que já passou é tinta; o que falta, cobre; o nó cobre marca onde você está. Tocar numa prova abre a
 * jornada até ela (um nó por dia, com o que fazer em cada um) e faz o fio vibrar. No topo, quanto do caminho já foi.
 * "Marcar prova" cria o evento "Prova de <matéria>" na Agenda, que é de onde as provas vêm.
 */
export function AbaProvas({ plataforma }: { plataforma: Plataforma }) {
  const { estado } = useLoja()
  const agora = useAgora(60_000)
  const hoje = isoData(agora)
  const provas = todasAsProvas(estado.estudos, estado.agenda.eventos, agora.getTime(), hoje)
  const proxima = provas.find((p) => !p.passou)
  const [aberta, setAberta] = useState<string | undefined>(proxima?.evento.id)
  const [marcando, setMarcando] = useState(false)
  const [vibrando, setVibrando] = useState<{ i: number; vez: number }>()
  const percorrido = caminhoPercorrido(provas)
  const idTitulo = useId()

  const tocar = (p: Prova, i: number) => {
    setAberta((a) => (a === p.evento.id ? undefined : p.evento.id))
    setVibrando({ i, vez: Date.now() })
  }

  return (
    <div className="provas">
      <header className="provas__topo">
        <div className="provas__progresso">
          <h2 id={idTitulo} className="t-subtitulo">
            O fio das provas
          </h2>
          <div className="provas__barra" role="progressbar" aria-labelledby={idTitulo} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percorrido * 100)}>
            <span className="provas__barra-cheia" style={{ '--percorrido': percorrido } as CSSProperties} />
          </div>
          <p className="t-legenda texto-2">
            {provas.length
              ? `${provas.filter((p) => p.passou).length} de ${provas.length} ${provas.length === 1 ? 'prova feita' : 'provas feitas'} · ${Math.round(percorrido * 100)}%`
              : 'Nenhuma prova marcada ainda.'}
          </p>
        </div>
        <Botao tipo="secundario" icone="mais" onClick={() => setMarcando(true)}>
          Marcar prova
        </Botao>
      </header>

      {provas.length ? (
        <Costura provas={provas} proxima={proxima} vibrando={vibrando}>
          {(registrar) =>
            provas.map((p, i) => (
              <CartaoNoFio key={p.evento.id} ref={registrar(i)} prova={p} hoje={hoje} aberta={aberta === p.evento.id} proxima={p === proxima} aoTocar={() => tocar(p, i)} />
            ))
          }
        </Costura>
      ) : (
        <p className="estudos__nota t-corpo-pequeno texto-2">
          <Icone nome="info" tamanho={16} />
          Use “Marcar prova” ou crie na Agenda um evento como “Prova de Cálculo II”. Cada prova vira um ponto do fio.
        </p>
      )}
      {marcando && <DialogoMarcarProva plataforma={plataforma} hoje={hoje} aoFechar={() => setMarcando(false)} />}
    </div>
  )
}

interface Ponto {
  x: number
  y: number
}

/**
 * O caminho do fio: chega pela esquerda dando um laço e entra pelo furo de cima do primeiro cartão; depois, entre um
 * cartão e o próximo, um arco curto liga o furo de baixo ao de cima do seguinte (o fio passa por trás do cartão, por
 * isso o caminho não o atravessa). Os arcos bojam um pouco para os lados, alternando, como os elos de uma corrente; o
 * tremor (o toque) faz o bojo dos vizinhos balançar. `sorte` decide, elo a elo, se ele dá voltinha (e o jeito dela).
 * `ate` para no furo de cima desse cartão (o trecho já andado). Volta um trecho por item, de cima para baixo (a
 * chegada, cada elo, a ponta), para que o fio se desenhe nessa ordem.
 */
function caminhoDoFio(
  furos: { cima: Ponto; baixo: Ponto; largura: number }[],
  tremor: (i: number) => number,
  limite: number,
  sorte: (i: number, k: number) => number,
  ate?: number,
): string[] {
  if (!furos.length) return []
  const f0 = furos[0]
  const r = 13
  const inicioX = f0.cima.x - limite
  // O laço fica fora do cartão, à esquerda e acima dele (no celular, perto da borda).
  const lacoX = Math.max(inicioX + r + 10, f0.cima.x - Math.min(f0.largura / 2 + 26, limite - r - 6))
  const lacoY = f0.cima.y - 58
  const trechos = [
    [
      `M ${inicioX} ${f0.cima.y - 20}`,
      `C ${inicioX + 40} ${f0.cima.y - 26}, ${lacoX - 40} ${lacoY + r + 10}, ${lacoX} ${lacoY + r}`,
      `A ${r} ${r} 0 1 0 ${lacoX - 0.1} ${lacoY + r}`,
      `C ${lacoX + 40} ${lacoY + r - 4}, ${f0.cima.x} ${f0.cima.y - 34}, ${f0.cima.x} ${f0.cima.y}`,
    ].join(' '),
  ]
  const fim = Math.min(ate ?? furos.length, furos.length)
  for (let i = 0; i + 1 < fim; i++) {
    const f = furos[i]
    const prox = furos[i + 1]
    // O elo: do furo de baixo ao de cima do próximo, bojando para o lado (direita, esquerda, direita…).
    const lado = i % 2 ? -1 : 1
    const bojo = lado * (22 + sorte(i, 1) * 10 + tremor(i))
    const altura = prox.cima.y - f.baixo.y
    const partes = [`M ${f.baixo.x} ${f.baixo.y}`]
    if (sorte(i, 2) < 0.5) {
      // Uma voltinha (em alguns elos, ao acaso): o fio vai até o meio do elo, dá uma volta em gota, alongada e meio
      // torta (não um círculo), e segue para o próximo furo.
      const mx = f.baixo.x + bojo * 0.9
      const my = f.baixo.y + altura / 2
      const comprimento = 14 + sorte(i, 3) * 10
      const largura = 6 + sorte(i, 4) * 5
      const inclina = (sorte(i, 5) - 0.5) * 14
      partes.push(`C ${f.baixo.x + bojo * 0.2} ${f.baixo.y + altura * 0.2}, ${mx} ${my - altura * 0.25}, ${mx} ${my}`)
      partes.push(`C ${mx + lado * comprimento} ${my - largura + inclina}, ${mx + lado * comprimento} ${my + largura + inclina}, ${mx} ${my}`)
      partes.push(`C ${mx} ${my + altura * 0.25}, ${prox.cima.x + bojo * 0.2} ${prox.cima.y - altura * 0.2}, ${prox.cima.x} ${prox.cima.y}`)
    } else {
      partes.push(`C ${f.baixo.x + bojo} ${f.baixo.y + altura * 0.35}, ${prox.cima.x + bojo} ${prox.cima.y - altura * 0.35}, ${prox.cima.x} ${prox.cima.y}`)
    }
    trechos.push(partes.join(' '))
  }
  // A ponta: o fio inteiro sai pelo último furo e continua um pouco, solto (ainda há caminho depois da última prova).
  if (ate === undefined) {
    const u = furos[furos.length - 1]
    const lado = (furos.length - 1) % 2 ? -1 : 1
    trechos.push(
      `M ${u.baixo.x} ${u.baixo.y} C ${u.baixo.x + lado * 24} ${u.baixo.y + 26}, ${u.baixo.x - lado * 6} ${u.baixo.y + 40}, ${u.baixo.x + lado * 14} ${u.baixo.y + 58}`,
    )
  }
  return trechos
}

/** Um acaso (de 0 a 1) para o elo `i` e o detalhe `k`, a partir de uma semente: a mesma semente, o mesmo desenho. */
const acaso = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return x - Math.floor(x)
}

/**
 * Onde o cartão fica na costura pelo layout, sem as transformações: na entrada em fila os cartões chegam deslocados e
 * encolhidos por um instante, e medir nessa hora (getBoundingClientRect) deixava os elos apontando para o lugar errado.
 */
function noLayout(el: HTMLElement, casa: HTMLElement) {
  let x = 0
  let y = 0
  for (let n: HTMLElement | null = el; n && n !== casa; n = n.offsetParent as HTMLElement | null) {
    x += n.offsetLeft
    y += n.offsetTop
  }
  return { x, y, largura: el.offsetWidth, altura: el.offsetHeight }
}

/**
 * A costura: mede os cartões (os furos) e desenha o fio em SVG por baixo deles. Duas linhas: a inteira em cobre (com
 * halo e uma luz que corre por ele) e, por cima, a já andada em tinta, até o furo de cima da próxima prova, onde fica
 * o nó "hoje". Tocar num cartão faz o fio vibrar perto dele (uma mola que se acalma em um segundo).
 */
function Costura({
  provas,
  proxima,
  vibrando,
  children,
}: {
  provas: Prova[]
  proxima?: Prova
  vibrando?: { i: number; vez: number }
  children: (registrar: (i: number) => (el: HTMLElement | null) => void) => React.ReactNode
}) {
  const raiz = useRef<HTMLDivElement>(null)
  const cartoes = useRef<(HTMLElement | null)[]>([])
  const [furos, setFuros] = useState<{ cima: Ponto; baixo: Ponto; largura: number }[]>([])
  const [limite, setLimite] = useState(200)
  const [tempo, setTempo] = useState(0)
  // Uma semente nova a cada vez que a aba abre: cada elo sorteia de novo, sozinho, se dá voltinha (e o jeito dela).
  const [semente] = useState(() => Math.floor(Math.random() * 10_000))
  const sorte = (i: number, k: number) => acaso(i + semente, k)
  const registrar = useCallback((i: number) => (el: HTMLElement | null) => void (cartoes.current[i] = el), [])

  const medir = useCallback(() => {
    const r = raiz.current?.getBoundingClientRect()
    if (!r) return
    setLimite(Math.max(24, r.width / 2 - 6))
    const casa = raiz.current
    setFuros(
      cartoes.current.slice(0, provas.length).flatMap((el) => {
        if (!el || !casa) return []
        const b = noLayout(el, casa)
        const x = b.x + b.largura / 2
        return [{ cima: { x, y: b.y + 13 }, baixo: { x, y: b.y + b.altura - 13 }, largura: b.largura }]
      }),
    )
  }, [provas.length])

  useLayoutEffect(() => {
    medir()
    // Sem ResizeObserver (navegador muito antigo, testes): o fio é medido uma vez e na troca de tamanho da janela.
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', medir)
      return () => window.removeEventListener('resize', medir)
    }
    const obs = new ResizeObserver(medir)
    if (raiz.current) obs.observe(raiz.current)
    cartoes.current.forEach((el) => el && obs.observe(el))
    return () => obs.disconnect()
  }, [medir, provas])

  // A vibração: 1 s de uma mola amortecida (larga e calma).
  useEffect(() => {
    if (!vibrando || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let quadro = 0
    const inicio = performance.now()
    const passo = (agora: number) => {
      const t = (agora - inicio) / 1000
      setTempo(t)
      if (t < 1) quadro = requestAnimationFrame(passo)
      else setTempo(0)
    }
    quadro = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(quadro)
  }, [vibrando])

  const tremor = (i: number) => {
    if (!vibrando || !tempo) return 0
    const perto = i === vibrando.i || i === vibrando.i - 1
    return perto ? 18 * Math.exp(-tempo * 4) * Math.sin(tempo * 24) : 0
  }
  const iProxima = proxima ? provas.indexOf(proxima) : provas.length
  const inteiro = caminhoDoFio(furos, tremor, limite, sorte)
  // O andado vai até o furo de cima da próxima prova (sem próxima: o fio todo).
  const andado = iProxima > 0 ? caminhoDoFio(furos, tremor, limite, sorte, Math.min(iProxima + 1, furos.length)) : []
  // Cada trecho sabe seu lugar na fila, para o fio se desenhar de cima para baixo, um trecho depois do outro.
  const trecho = (k: number) => ({ '--trecho': k }) as CSSProperties
  const hoje = furos[iProxima]?.cima

  return (
    <div ref={raiz} className="costura">
      {/* Os elos finos, de furo a furo, por cima dos cartões. */}
      <svg className="costura__fio costura__fio--frente" aria-hidden="true">
        <defs>
          <filter id="costura-halo" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
          <linearGradient id="costura-cobre" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--marca-acento)' }} />
            <stop offset="100%" style={{ stopColor: 'color-mix(in srgb, var(--marca-acento) 55%, #f3c58c)' }} />
          </linearGradient>
        </defs>
        {inteiro.length > 0 && (
          <g key={`f-${furos.length}`}>
            {inteiro.map((d, k) => (
              <path key={`h${k}`} className="costura__linha costura__linha--halo costura__linha--elo" d={d} pathLength={1} filter="url(#costura-halo)" style={trecho(k)} />
            ))}
            {inteiro.map((d, k) => (
              <path key={`f${k}`} className="costura__linha costura__linha--falta costura__linha--elo" d={d} pathLength={1} stroke="url(#costura-cobre)" style={trecho(k)} />
            ))}
            {/* Uma luz pequena que corre pelo fio, de cima para baixo, na direção das provas. */}
            {inteiro.map((d, k) => (
              <path key={`l${k}`} className="costura__linha costura__linha--luz costura__linha--elo" d={d} pathLength={1} style={trecho(k)} />
            ))}
          </g>
        )}
        {andado.length > 0 && (
          <g key={`a-${furos.length}`}>
            {andado.map((d, k) => (
              <path key={k} className="costura__linha costura__linha--andada costura__linha--elo" d={d} pathLength={1} style={trecho(k)} />
            ))}
          </g>
        )}
      </svg>
      {hoje && (
        <span className="costura__hoje" style={{ left: hoje.x, top: hoje.y - 34 }} aria-hidden="true">
          <No estado="agora" pequeno />
          <span className="t-legenda-forte">hoje</span>
        </span>
      )}
      <ol className="costura__cartoes" aria-label="Provas, em ordem de data">
        {children(registrar)}
      </ol>
    </div>
  )
}

/** Uma prova no fio: o cartão com os dois furos; aberto, a jornada até ela. */
function CartaoNoFio({
  prova: p,
  hoje,
  aberta,
  proxima,
  aoTocar,
  ref,
}: {
  prova: Prova
  hoje: string
  aberta: boolean
  proxima: boolean
  aoTocar: () => void
  ref?: (el: HTMLElement | null) => void
}) {
  const sim = p.materia.ultimoSimulado
  const idCorpo = useId()
  return (
    <li ref={ref} className={`fio-cartao${p.passou ? ' fio-cartao--passou' : ''}${proxima ? ' fio-cartao--proxima' : ''}${aberta ? ' fio-cartao--aberta' : ''}`}>
      <span className="fio-cartao__furo fio-cartao__furo--cima" aria-hidden="true" />
      <button type="button" className="fio-cartao__cabeca" aria-expanded={aberta} aria-controls={idCorpo} onClick={aoTocar}>
        <span className="fio-cartao__contagem t-numero-m">{p.passou ? 'feita' : contagemProva(p.dias)}</span>
        <span className="fio-cartao__titulo">
          <span className="t-corpo-forte">{p.evento.titulo}</span>
          <span className="t-corpo-pequeno texto-2">{quando(p)}</span>
          {sim && !p.passou && <span className="t-corpo-pequeno texto-2">Último simulado: {notaSimulado(sim.nota, sim.total)}</span>}
        </span>
        {!p.passou && <Icone nome="chevron-baixo" className="fio-cartao__seta" />}
      </button>
      {aberta && !p.passou && (
        <div id={idCorpo} className="fio-cartao__corpo">
          <JornadaAteProva prova={p} hoje={hoje} />
        </div>
      )}
      <span className="fio-cartao__furo fio-cartao__furo--baixo" aria-hidden="true" />
    </li>
  )
}

/** A jornada até a prova: um nó por dia (hoje, os dias, a prova) e o que fazer no dia escolhido. */
function JornadaAteProva({ prova: p, hoje }: { prova: Prova; hoje: string }) {
  const { estado } = useLoja()
  const { ir } = useRota()
  const acoes = useAcoesEstudos()
  const dias = jornadaAteProva(estado.estudos, p, hoje)
  const [aberto, setAberto] = useState(() => (dias.find((d) => d.passos.length) ?? dias[0]).data)
  const dia = dias.find((d) => d.data === aberto) ?? dias[0]
  const fazer = (acao: PassoDoPlano['acao']) => {
    if (acao === 'revisar-cartoes') ir(`estudos/flashcards/revisar/${p.materia.id}`)
    else if (acao === 'simulado') ir(`estudos/simulado/${p.materia.id}`)
    else if (acao === 'criar-cartoes') ir('estudos/flashcards')
    else if (acao === 'revisoes') ir('estudos/revisao')
    else if (acao === 'pomodoro') {
      acoes.escolher(p.materia.id)
      ir('estudos/pomodoro')
    }
  }
  return (
    <>
      <ol className="jornada" aria-label={`A jornada até ${p.evento.titulo}`}>
        {dias.map((d, i) => (
          <li key={d.data} className="jornada__dia" style={{ '--i': i } as CSSProperties}>
            <button
              type="button"
              className={`jornada__no jornada__no--${d.tipo}${d.passos.length ? ' jornada__no--com-passo' : ''}${d.data === aberto ? ' jornada__no--aberto' : ''}`}
              aria-pressed={d.data === aberto}
              aria-label={`${dataMedia(d.data)}${d.tipo === 'hoje' ? ', hoje' : ''}${d.tipo === 'prova' ? ', dia da prova' : ''}: ${d.passos.length ? d.passos.map((x) => x.texto).join('; ') : 'nada marcado'}`}
              onClick={() => setAberto(d.data)}
            >
              <span className="jornada__ponto" aria-hidden="true" />
              <span className="jornada__rotulo t-legenda" aria-hidden="true">
                {d.tipo === 'hoje' ? 'hoje' : d.tipo === 'prova' ? 'prova' : diaAbrev(d.data)}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <DiaAberto dia={dia} aoFazer={fazer} />
    </>
  )
}

function DiaAberto({ dia, aoFazer }: { dia: DiaDaJornada; aoFazer: (a: PassoDoPlano['acao']) => void }) {
  return (
    <div className="jornada__aberto" aria-live="polite">
      <p className="t-rotulo">
        {dia.tipo === 'hoje' ? `Hoje, ${dataCurta(dia.data)}` : dataMedia(dia.data)}
        {dia.tipo === 'prova' && ' · dia da prova'}
      </p>
      {dia.passos.length ? (
        <ul className="jornada__passos">
          {dia.passos.map((passo) => (
            <li key={passo.id} className="jornada__passo">
              <No estado={passo.id === 'prova' ? 'agora' : 'proximo'} pequeno />
              <span className="t-corpo-pequeno">{passo.texto}</span>
              {passo.acao && (
                <Botao tipo="texto" onClick={() => aoFazer(passo.acao)} aria-label={`${ROTULO_DA_ACAO[passo.acao]}: ${passo.texto}`}>
                  {ROTULO_DA_ACAO[passo.acao]}
                </Botao>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="t-corpo-pequeno texto-2">Nada marcado para este dia: siga os blocos de Pomodoro da matéria.</p>
      )}
    </div>
  )
}

/** "Marcar prova": a matéria, o dia, o horário e o local viram o evento "Prova de <matéria>" na Agenda (Nexus). */
function DialogoMarcarProva({ plataforma, hoje, aoFechar }: { plataforma: Plataforma; hoje: string; aoFechar: () => void }) {
  const { estado, despachar } = useLoja()
  const materias = estado.estudos.materias
  const [materiaId, setMateriaId] = useState(materias[0]?.id ?? '')
  const [data, setData] = useState('')
  const [inicio, setInicio] = useState('08:00')
  const [fim, setFim] = useState('10:00')
  const [local, setLocal] = useState('')
  const [erro, setErro] = useState<string>()

  const enviar = (ev: FormEvent) => {
    ev.preventDefault()
    const materia = materias.find((m) => m.id === materiaId)
    if (!materia) return setErro('Escolha a matéria.')
    if (!data) return setErro('Escolha o dia da prova.')
    if (data < hoje) return setErro('Esse dia já passou.')
    if (!inicio || !fim || fim <= inicio) return setErro('O fim precisa ser depois do início.')
    const evento = { id: novoId('ev'), versao: 1, origem: 'nexus' as const, titulo: `Prova de ${materia.nome}`, data, inicio, fim, ...(local.trim() ? { local: local.trim() } : {}) }
    despachar({ tipo: 'agenda/criar', evento })
    despachar({
      tipo: 'ui/toast',
      toast: { id: novoId('toast'), tom: 'sucesso', mensagem: `“${evento.titulo}” marcada: ${dataMedia(data)}, ${inicio}. Ela também aparece na Agenda.`, acao: { rotulo: 'Desfazer', despachar: { tipo: 'agenda/excluir', id: evento.id } } },
    })
    aoFechar()
  }
  const celular = plataforma === 'celular'
  return (
    <Sobreposicao aberto aoFechar={aoFechar} titulo="Marcar prova" variante={celular ? 'folha' : 'modal'} largura={celular ? undefined : 480}>
      <form className="provas__form" onSubmit={enviar}>
        <CampoSelect rotulo="Matéria" valor={materiaId} aoMudar={setMateriaId} opcoes={materias.map((m) => ({ valor: m.id, rotulo: m.nome }))} plataforma={plataforma} />
        <CampoTexto rotulo="Dia" tipo="date" valor={data} aoMudar={(v) => (setData(v), setErro(undefined))} min={hoje} plataforma={plataforma} />
        <div className="provas__form-horas">
          <CampoHora rotulo="Início" valor={inicio} aoMudar={setInicio} plataforma={plataforma} />
          <CampoHora rotulo="Fim" valor={fim} aoMudar={setFim} plataforma={plataforma} padrao={inicio} />
        </div>
        <CampoTexto rotulo="Onde (opcional)" valor={local} aoMudar={setLocal} exemplo="ex.: Sala C3" plataforma={plataforma} erro={erro} />
        <div className="provas__form-acoes">
          <Botao tipo="secundario" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao tipo="primario" icone="visto" type="submit">
            Marcar prova
          </Botao>
        </div>
      </form>
    </Sobreposicao>
  )
}
