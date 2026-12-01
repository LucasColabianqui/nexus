import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { Botao, BotaoIcone } from '../../../componentes/Botao'
import { CampoSelect, CampoTexto } from '../../../componentes/Campos'
import { Icone } from '../../../componentes/Icone'
import { estalo } from '../../../componentes/movimento'
import type { Plataforma } from '../../../componentes/plataforma'
import { Sobreposicao } from '../../../componentes/Sobreposicao'
import type { Acao } from '../../../dados/acoes'
import type { Materia } from '../../../dados/estudos'
import { adicionarDias, agora, dataCurta, dataMedia, isoData, novoId } from '../../../dados/formato'
import { useLoja } from '../../../dados/loja'
import { familiaDe, ICONE_FAMILIA, ordemDaLista, rotuloTipo, tamanhoLegivel, TIPOS_MATERIAL, type FamiliaArquivo, type Material, type TipoMaterial } from '../../../dados/materiais'
import { CartoesDoMaterial } from './CartoesDoMaterial'
import { cofre } from './cofre'
import './visor.css'

const toast = (despachar: (a: Acao) => void, mensagem: string, desfazer?: Acao) =>
  despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), mensagem, tom: 'sucesso', acao: desfazer ? { rotulo: 'Desfazer', despachar: desfazer } : undefined } })

/**
 * Por onde o visor passa ao lado: os materiais da mesma matéria, na ordem da lista; sem matéria, os da fila "Para
 * organizar", na ordem da fila.
 */
export function vizinhos(m: Material, todos: readonly Material[]): Material[] {
  if (!m.materiaId) return todos.filter((x) => !x.materiaId)
  return todos.filter((x) => x.materiaId === m.materiaId).sort(ordemDaLista)
}

// ---------------------------------------------------------------- o arquivo

type Arquivo = { estado: 'carregando' } | { estado: 'ok'; url: string; texto?: string } | { estado: 'faltando' }

/** O arquivo do material como URL local (revogada ao trocar ou fechar); o texto, para .txt e .md. */
function useArquivo(m: Material | undefined): Arquivo {
  const [r, setR] = useState<Arquivo>({ estado: 'carregando' })
  const id = m?.id
  const exemplo = m?.exemplo
  const texto = m ? familiaDe(m) === 'texto' : false
  useEffect(() => {
    if (!id) return
    if (exemplo) {
      setR({ estado: 'faltando' })
      return
    }
    let vivo = true
    let url: string | null = null
    setR({ estado: 'carregando' })
    cofre()
      .ler(id)
      .then(async (blob) => {
        if (!vivo) return
        if (!blob) return setR({ estado: 'faltando' })
        url = URL.createObjectURL(blob)
        const t = texto ? (await blob.text()).slice(0, 200_000) : undefined
        if (vivo) setR({ estado: 'ok', url, texto: t })
      })
      .catch(() => vivo && setR({ estado: 'faltando' }))
    return () => {
      vivo = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [id, exemplo, texto])
  return r
}

function baixar(url: string, nome: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.append(a)
  a.click()
  a.remove()
}

// ---------------------------------------------------------------- o visor

interface PropsVisor {
  /** O material aberto (nenhum = fechado). */
  material?: Material
  /** Todos os materiais (para passar ao lado pelos da mesma matéria). */
  todos: readonly Material[]
  materias: Materia[]
  plataforma: Plataforma
  aoIr: (id: string) => void
  aoFechar: () => void
  aoApagar: (m: Material) => void
}

/**
 * O visor de materiais: o arquivo em tela cheia, para ler de verdade. Passa ao lado pelos materiais da mesma matéria
 * (arrastando, pelas setas, pelo teclado ou pelos nós do fio embaixo). Foto: dois toques (ou duplo clique) amplia e
 * dá para arrastar. Editar fica no lápis; a revisão espaçada, no pé.
 */
export function VisorMaterial({ material, todos, materias, plataforma, aoIr, aoFechar, aoApagar }: PropsVisor) {
  const ref = useRef<HTMLDialogElement>(null)
  // O último material aberto continua desenhado enquanto o visor fecha.
  const ultimo = useRef<Material | undefined>(material)
  if (material) ultimo.current = material
  const m = material ?? ultimo.current
  const aberto = !!material
  const [editando, setEditando] = useState(false)
  const [criandoCartoes, setCriandoCartoes] = useState(false)
  const botaoCartoes = useRef<HTMLButtonElement>(null)
  const [direcao, setDirecao] = useState<'proximo' | 'anterior' | null>(null)
  const lapis = useRef<HTMLButtonElement>(null)
  const idTitulo = useId()
  const celular = plataforma === 'celular'

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (aberto && !d.open) d.showModal()
    if (!aberto && d.open) d.close()
    if (!aberto) {
      setEditando(false)
      setCriandoCartoes(false)
      setDirecao(null)
    }
  }, [aberto])

  const arquivo = useArquivo(aberto ? m : undefined)
  const lista = m ? vizinhos(m, todos) : []
  const i = m ? lista.findIndex((x) => x.id === m.id) : -1
  const irPara = (j: number) => {
    const alvo = lista[j]
    if (!alvo || j === i) return false
    setDirecao(j > i ? 'proximo' : 'anterior')
    aoIr(alvo.id)
    return true
  }
  const passar = (passo: 1 | -1) => irPara(i + passo)

  const teclar = (ev: KeyboardEvent) => {
    if ((ev.target as HTMLElement).closest('input, textarea, select, iframe')) return
    if ((ev.key === 'ArrowRight' && passar(1)) || (ev.key === 'ArrowLeft' && passar(-1))) ev.preventDefault()
  }

  const apagar = (x: Material) => {
    // Some daqui e o visor segue para o vizinho (o seguinte, senão o anterior); sem vizinho, fecha.
    const vizinho = lista[i + 1] ?? lista[i - 1]
    setEditando(false)
    aoApagar(x)
    if (vizinho) aoIr(vizinho.id)
    else aoFechar()
  }
  const fecharEdicao = () => {
    setEditando(false)
    requestAnimationFrame(() => lapis.current?.focus())
  }

  const nomeMateria = materias.find((x) => x.id === m?.materiaId)?.nome
  const familia = m ? familiaDe(m) : 'outro'

  return (
    <>
      <dialog
        ref={ref}
        className={`visor${celular ? ' visor--celular' : ''}`}
        aria-labelledby={idTitulo}
        aria-roledescription="visualizador"
        onCancel={(ev) => {
          ev.preventDefault()
          aoFechar()
        }}
        onClose={() => {
          if (aberto) aoFechar()
        }}
        onKeyDown={teclar}
      >
        {m && (
          <>
            <header className="visor__topo">
              <div className="visor__titulo">
                <h2 id={idTitulo} className="t-subtitulo">
                  {m.assunto || m.nome}
                </h2>
                <p className="t-corpo-pequeno texto-2">
                  {[m.assunto ? m.nome : null, nomeMateria ?? 'Para organizar', rotuloTipo(m.tipo), m.dataAula ? `aula ${dataCurta(m.dataAula)}` : null, tamanhoLegivel(m.tamanho)]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <div className="visor__acoes">
                <Favoritar material={m} />
                <BotaoIcone ref={lapis} icone="lapis" rotulo="Editar material" onClick={() => setEditando(true)} />
                {arquivo.estado === 'ok' && <BotaoIcone icone="seta-direita" rotulo="Baixar" className="visor__baixar" onClick={() => baixar(arquivo.url, m.nome)} />}
                {arquivo.estado === 'ok' && !celular && (familia === 'pdf' || familia === 'imagem') && (
                  <BotaoIcone icone="externo" rotulo="Abrir em outra aba" onClick={() => window.open(arquivo.url, '_blank', 'noopener')} />
                )}
                <BotaoIcone icone="fechar" rotulo="Fechar" autoFocus onClick={aoFechar} />
              </div>
            </header>

            <div className="visor__palco">
              {!celular && i > 0 && <BotaoIcone icone="chevron-esquerda" rotulo="Material anterior" tipo="secundario" className="visor__seta visor__seta--anterior" onClick={() => passar(-1)} />}
              <Slide
                key={m.id}
                material={m}
                familia={familia}
                arquivo={arquivo}
                celular={celular}
                direcao={direcao}
                temAnterior={i > 0}
                temProximo={i < lista.length - 1}
                aoPassar={passar}
              />
              {!celular && i < lista.length - 1 && <BotaoIcone icone="chevron-direita" rotulo="Próximo material" tipo="secundario" className="visor__seta visor__seta--proximo" onClick={() => passar(1)} />}
            </div>

            <footer className="visor__pe">
              {lista.length > 1 && <FioDosMateriais lista={lista} atual={i} rotulo={nomeMateria ?? 'Para organizar'} aoIr={irPara} />}
              {m.notas && (
                <p className="visor__notas t-corpo-pequeno">
                  <Icone nome="nota" tamanho={16} />
                  {m.notas}
                </p>
              )}
              <div className="visor__estudar">
                <RevisaoDoMaterial material={m} aoDarAssunto={() => setEditando(true)} />
                {m.materiaId && familia !== 'imagem' && (
                  <Botao ref={botaoCartoes} tipo="secundario" icone="assistente" onClick={() => setCriandoCartoes(true)}>
                    Criar flashcards
                  </Botao>
                )}
              </div>
            </footer>
          </>
        )}
      </dialog>
      {criandoCartoes && m && (
        <CartoesDoMaterial
          material={m}
          plataforma={plataforma}
          aoFechar={() => {
            setCriandoCartoes(false)
            requestAnimationFrame(() => botaoCartoes.current?.focus())
          }}
        />
      )}
      {editando && m && <EditarMaterial material={m} materias={materias} plataforma={plataforma} aoFechar={fecharEdicao} aoApagar={apagar} />}
    </>
  )
}

function Favoritar({ material: m }: { material: Material }) {
  const { despachar } = useLoja()
  return (
    <BotaoIcone
      icone="estrela"
      rotulo={m.favorito ? 'Tirar dos favoritos' : 'Favoritar'}
      aria-pressed={!!m.favorito}
      className={`visor__estrela${m.favorito ? ' visor__estrela--ligada' : ''}`}
      onClick={(ev) => {
        if (!m.favorito) estalo(ev.currentTarget.querySelector('.icone'), 1.4)
        despachar({ tipo: 'estudos/editarMaterial', id: m.id, mudancas: { favorito: m.favorito ? undefined : true } })
      }}
    />
  )
}

// ---------------------------------------------------------------- o slide (arrastar para o lado, ampliar a foto)

interface PropsSlide {
  material: Material
  familia: FamiliaArquivo
  arquivo: Arquivo
  celular: boolean
  direcao: 'proximo' | 'anterior' | null
  temAnterior: boolean
  temProximo: boolean
  aoPassar: (passo: 1 | -1) => boolean
}

type Zoom = { s: number; x: number; y: number }
/** Quanto o duplo toque amplia; até onde a rodinha e a pinça vão. */
const AMPLIA = 2.5
const MAXIMO = 6
const entre = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
/** Prende o ponteiro no slide (os movimentos fora dele continuam valendo); se o navegador recusar, segue sem. */
const capturar = (el: Element, id: number) => {
  try {
    el.setPointerCapture?.(id)
  } catch {
    /* ponteiro que já saiu */
  }
}

function Slide({ material: m, familia, arquivo, celular, direcao, temAnterior, temProximo, aoPassar }: PropsSlide) {
  const [dx, setDx] = useState(0)
  const [arrastando, setArrastando] = useState(false)
  const [zoom, setZoomEstado] = useState<Zoom | null>(null)
  // O zoom também num ref: a rodinha (ouvinte nativo) e a pinça leem o valor de agora, sem esperar o render.
  const zoomRef = useRef<Zoom | null>(null)
  const setZoom = (z: Zoom | null) => {
    zoomRef.current = z
    setZoomEstado(z)
  }
  const gesto = useRef<{ x0: number; y0: number; dx: number; dy: number; eixo: 'x' | 'y' | null; px: number; py: number } | null>(null)
  /** Os dedos (ou o mouse) na tela agora, para a pinça. */
  const dedos = useRef(new Map<number, { x: number; y: number }>())
  /** A pinça em curso: a distância e o zoom do começo e o ponto da imagem que fica entre os dedos. */
  const pinca = useRef<{ d0: number; s0: number; qx: number; qy: number } | null>(null)
  const ultimoToque = useRef(0)
  const area = useRef<HTMLDivElement>(null)
  const imagem = useRef<HTMLImageElement>(null)
  const foto = familia === 'imagem' && arquivo.estado === 'ok'

  /** O centro do slide na tela: é onde fica o centro da foto sem zoom. */
  const centro = () => {
    const r = area.current!.getBoundingClientRect()
    return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 }
  }
  /** Zoom s com deslocamento (x, y), sem deixar a foto descolar da borda; perto de 1, volta ao tamanho. */
  const ajustar = (s: number, x: number, y: number): Zoom | null => {
    const img = imagem.current
    const a = area.current
    if (!img || !a || s <= 1.01) return null
    const mx = Math.max(0, (s * img.offsetWidth - a.clientWidth) / 2)
    const my = Math.max(0, (s * img.offsetHeight - a.clientHeight) / 2)
    return { s, x: entre(x, -mx, mx), y: entre(y, -my, my) }
  }
  /** Leva o zoom a s deixando parado o ponto da tela (px, py): é o ponto do cursor ou entre os dedos. */
  const zoomEm = (s: number, px: number, py: number) => {
    if (!area.current) return
    const z = zoomRef.current ?? { s: 1, x: 0, y: 0 }
    const { cx, cy } = centro()
    const ns = entre(s, 1, MAXIMO)
    const qx = (px - cx - z.x) / z.s
    const qy = (py - cy - z.y) / z.s
    setZoom(ajustar(ns, px - cx - ns * qx, py - cy - ns * qy))
  }

  /** Duplo toque: amplia no ponto tocado ou volta ao tamanho. Sem ponto (o botão), amplia no meio. */
  const alternarZoom = (px?: number, py?: number) => {
    if (zoomRef.current) return setZoom(null)
    if (!area.current) return
    const { cx, cy } = centro()
    zoomEm(AMPLIA, px ?? cx, py ?? cy)
  }

  // A rodinha do mouse (e a pinça do touchpad, que chega como rodinha com Ctrl) amplia no ponto do cursor.
  // Ouvinte nativo e não passivo: o React registra a rodinha como passiva e aí não dá para segurar a rolagem.
  const zoomEmRef = useRef(zoomEm)
  zoomEmRef.current = zoomEm
  useEffect(() => {
    const el = area.current
    if (!el || !foto) return
    const rodar = (ev: WheelEvent) => {
      ev.preventDefault()
      const passo = ev.deltaMode === 1 ? ev.deltaY * 33 : ev.deltaY
      const s = zoomRef.current?.s ?? 1
      zoomEmRef.current(s * Math.exp(-passo * (ev.ctrlKey ? 0.01 : 0.0015)), ev.clientX, ev.clientY)
    }
    el.addEventListener('wheel', rodar, { passive: false })
    return () => el.removeEventListener('wheel', rodar)
  }, [foto])

  const comecarPinca = () => {
    const [a, b] = [...dedos.current.values()]
    const z = zoomRef.current ?? { s: 1, x: 0, y: 0 }
    const { cx, cy } = centro()
    const mx = (a.x + b.x) / 2
    const my = (a.y + b.y) / 2
    pinca.current = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, s0: z.s, qx: (mx - cx - z.x) / z.s, qy: (my - cy - z.y) / z.s }
    gesto.current = null
    setDx(0)
    setArrastando(true)
  }

  const descer = (ev: PointerEvent<HTMLDivElement>) => {
    if (ev.button !== 0 || (ev.target as HTMLElement).closest('button, a')) return
    dedos.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
    if (foto) capturar(ev.currentTarget, ev.pointerId)
    if (foto && dedos.current.size === 2) return comecarPinca()
    if (dedos.current.size > 1) return
    const z = zoomRef.current
    gesto.current = { x0: ev.clientX, y0: ev.clientY, dx: 0, dy: 0, eixo: null, px: z?.x ?? 0, py: z?.y ?? 0 }
  }
  const mover = (ev: PointerEvent<HTMLDivElement>) => {
    if (dedos.current.has(ev.pointerId)) dedos.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY })
    const p = pinca.current
    if (p) {
      if (dedos.current.size < 2) return
      const [a, b] = [...dedos.current.values()]
      const s = entre((p.s0 * Math.hypot(a.x - b.x, a.y - b.y)) / p.d0, 1, MAXIMO)
      const { cx, cy } = centro()
      // O ponto da foto que começou entre os dedos continua entre eles (a pinça também arrasta).
      setZoom(ajustar(s, (a.x + b.x) / 2 - cx - s * p.qx, (a.y + b.y) / 2 - cy - s * p.qy))
      return
    }
    const g = gesto.current
    if (!g) return
    g.dx = ev.clientX - g.x0
    g.dy = ev.clientY - g.y0
    const z = zoomRef.current
    if (z) {
      capturar(ev.currentTarget, ev.pointerId)
      setArrastando(true)
      setZoom(ajustar(z.s, g.px + g.dx, g.py + g.dy))
      return
    }
    if (!g.eixo && Math.max(Math.abs(g.dx), Math.abs(g.dy)) > 8) {
      g.eixo = Math.abs(g.dx) > Math.abs(g.dy) ? 'x' : 'y'
      if (g.eixo === 'x') capturar(ev.currentTarget, ev.pointerId)
    }
    if (g.eixo !== 'x') return
    // Na ponta da fila o slide resiste (anda um quarto): não há outro para aquele lado.
    const borda = (g.dx > 0 && !temAnterior) || (g.dx < 0 && !temProximo)
    setDx(borda ? g.dx * 0.25 : g.dx)
    setArrastando(true)
  }
  const soltar = (ev: PointerEvent<HTMLDivElement>) => {
    dedos.current.delete(ev.pointerId)
    if (pinca.current) {
      // A pinça acaba quando sai um dos dedos; o que ficou não vira arraste para o lado.
      if (dedos.current.size < 2) {
        pinca.current = null
        setArrastando(false)
      }
      return
    }
    const g = gesto.current
    gesto.current = null
    setArrastando(false)
    if (!g) return
    if (g.eixo === 'x' && !zoomRef.current) {
      const largura = area.current?.clientWidth || 400
      if (Math.abs(g.dx) > Math.min(80, largura * 0.2) && aoPassar(g.dx < 0 ? 1 : -1)) return
      setDx(0)
      return
    }
    // Toque parado: dois seguidos (ou duplo clique) ampliam a foto.
    if (foto && Math.abs(g.dx) < 6 && Math.abs(g.dy) < 6) {
      const t = ev.timeStamp
      if (t - ultimoToque.current < 320) {
        ultimoToque.current = 0
        alternarZoom(ev.clientX, ev.clientY)
      } else ultimoToque.current = t
    }
  }
  const cancelar = (ev: PointerEvent<HTMLDivElement>) => {
    dedos.current.delete(ev.pointerId)
    if (dedos.current.size < 2) pinca.current = null
    gesto.current = null
    setArrastando(false)
    setDx(0)
  }

  let conteudo: ReactNode
  if (arquivo.estado === 'carregando')
    conteudo = (
      <p className="visor__carregando t-corpo-pequeno texto-2" role="status">
        Abrindo o arquivo…
      </p>
    )
  else if (arquivo.estado === 'faltando')
    conteudo = (
      <SemPrevia
        familia={familia}
        titulo={m.exemplo ? 'Material de exemplo' : 'O arquivo não está neste navegador'}
        descricao={
          m.exemplo
            ? 'Os materiais de exemplo têm só os dados, sem arquivo para abrir. Envie os seus para ver aqui.'
            : 'Os dados vieram de um backup ou de outro navegador, mas o arquivo fica só onde foi enviado. Envie de novo para ter o arquivo aqui.'
        }
        trecho={m.trecho}
      />
    )
  else if (familia === 'imagem')
    conteudo = (
      <img
        ref={imagem}
        className={`visor__imagem${zoom ? ' visor__imagem--ampliada' : ''}`}
        src={arquivo.url}
        alt={m.assunto ? `${m.assunto} (${m.nome})` : m.nome}
        draggable={false}
        style={zoom ? { transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.s})` } : undefined}
      />
    )
  else if (familia === 'pdf' && !celular) conteudo = <iframe className="visor__pdf" src={arquivo.url} title={`PDF: ${m.nome}`} />
  else if (familia === 'texto' && arquivo.texto !== undefined) conteudo = <pre className="visor__texto t-corpo">{arquivo.texto}</pre>
  else
    conteudo = (
      <SemPrevia
        familia={familia}
        titulo={m.nome}
        descricao={familia === 'pdf' ? 'Abra o PDF no leitor do aparelho.' : 'Este formato abre no programa do computador: baixe para abrir.'}
        acao={
          familia === 'pdf' ? (
            <Botao tipo="primario" icone="externo" onClick={() => window.open(arquivo.url, '_blank', 'noopener')}>
              Abrir o PDF
            </Botao>
          ) : (
            <Botao tipo="primario" icone="seta-direita" className="visor__botao-baixar" onClick={() => baixar(arquivo.url, m.nome)}>
              Baixar
            </Botao>
          )
        }
      />
    )

  const estilo: CSSProperties | undefined = dx ? { transform: `translateX(${dx}px)` } : undefined
  return (
    <div
      ref={area}
      className={`visor__slide${direcao ? ` visor__slide--${direcao}` : ''}${arrastando ? ' visor__slide--arrastando' : ''}${zoom ? ' visor__slide--ampliado' : ''}${foto ? ' visor__slide--foto' : ''}`}
      style={estilo}
      onPointerDown={descer}
      onPointerMove={mover}
      onPointerUp={soltar}
      onPointerCancel={cancelar}
    >
      {conteudo}
      {foto && (
        <BotaoIcone
          icone={zoom ? 'menos' : 'mais'}
          rotulo={zoom ? 'Voltar ao tamanho' : 'Ampliar'}
          tipo="secundario"
          className="visor__zoom"
          onClick={() => alternarZoom()}
        />
      )}
    </div>
  )
}

function SemPrevia({ familia, titulo, descricao, trecho, acao }: { familia: FamiliaArquivo; titulo: string; descricao: string; trecho?: string; acao?: ReactNode }) {
  return (
    <div className="visor__sem-previa">
      <span className="visor__sem-previa-icone" aria-hidden="true">
        <Icone nome={ICONE_FAMILIA[familia]} tamanho={24} />
      </span>
      <p className="t-corpo-forte">{titulo}</p>
      <p className="t-corpo-pequeno texto-2">{descricao}</p>
      {acao}
      {trecho && (
        <figure className="visor__trecho">
          <figcaption className="t-rotulo-medio texto-2">Começo do texto</figcaption>
          <p className="t-corpo-pequeno">{trecho}</p>
        </figure>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- o fio dos materiais (onde estou, e ir para outro)

/** Os materiais da matéria como nós num fio: o trecho já andado em cobre, o nó de agora maior. */
function FioDosMateriais({ lista, atual, rotulo, aoIr }: { lista: Material[]; atual: number; rotulo: string; aoIr: (j: number) => void }) {
  const n = lista.length
  return (
    <nav className="visor__fio" aria-label={`Materiais de ${rotulo}`}>
      {n <= 16 && (
        <ol className="visor__fio-nos" style={{ '--andado': n > 1 ? atual / (n - 1) : 0 } as CSSProperties}>
          {lista.map((x, j) => (
            <li key={x.id}>
              <button
                type="button"
                className={`visor__no${j === atual ? ' visor__no--atual' : j < atual ? ' visor__no--andado' : ''}`}
                aria-label={`${x.assunto || x.nome} (${j + 1} de ${n})`}
                aria-current={j === atual || undefined}
                title={x.assunto || x.nome}
                onClick={() => aoIr(j)}
              />
            </li>
          ))}
        </ol>
      )}
      <span className="visor__contagem t-legenda texto-2">
        {atual + 1} de {n} em {rotulo}
      </span>
    </nav>
  )
}

// ---------------------------------------------------------------- revisão espaçada

/**
 * "Criar revisão": o assunto do material entra nas revisões espaçadas da matéria (amanhã, depois 7 e 30 dias). Usa os
 * dados já salvos do material; se já houver revisão em andamento do mesmo assunto, só mostra quando ela volta.
 */
function RevisaoDoMaterial({ material: m, aoDarAssunto }: { material: Material; aoDarAssunto: () => void }) {
  const { estado, despachar } = useLoja()
  if (!m.materiaId) return null
  if (!m.assunto)
    return (
      <div className="visor__revisao">
        <span className="t-corpo-pequeno texto-2">Dê um assunto ao material para criar uma revisão espaçada dele.</span>
        <Botao tipo="texto" icone="lapis" onClick={aoDarAssunto}>
          Dar um assunto
        </Botao>
      </div>
    )
  const tema = m.assunto
  const igual = (t: string) => t.trim().toLocaleLowerCase('pt-BR') === tema.trim().toLocaleLowerCase('pt-BR')
  const existente = estado.estudos.revisoes.find((r) => r.materiaId === m.materiaId && !r.concluidaEm && igual(r.tema))
  if (existente) {
    return (
      <p className="visor__revisao t-corpo-pequeno texto-2">
        <Icone nome="repetir" tamanho={16} />
        Revisão de “{existente.tema}” marcada para {dataCurta(existente.data)}.
      </p>
    )
  }
  const criar = () => {
    const id = novoId('rev')
    const amanha = adicionarDias(isoData(agora()), 1)
    despachar({ tipo: 'estudos/adicionarRevisao', revisao: { id, materiaId: m.materiaId!, tema, intervalo: 1, data: amanha, duracaoMin: 15, feitas: [] } })
    toast(despachar, `Revisão de “${tema}” marcada para amanhã; depois volta em 7 e 30 dias.`, { tipo: 'estudos/removerRevisao', id })
  }
  return (
    <div className="visor__revisao">
      <Botao tipo="secundario" icone="repetir" onClick={criar}>
        Criar revisão
      </Botao>
      <span className="t-corpo-pequeno texto-2">Revisa “{tema}” amanhã, em 7 e em 30 dias.</span>
    </div>
  )
}

// ---------------------------------------------------------------- editar (no lápis)

interface PropsEditar {
  material: Material
  materias: Materia[]
  plataforma: Plataforma
  aoFechar: () => void
  aoApagar: (m: Material) => void
}

function EditarMaterial({ material: m, materias, plataforma, aoFechar, aoApagar }: PropsEditar) {
  const { despachar } = useLoja()
  const [materiaId, setMateriaId] = useState(m.materiaId ?? '')
  const [dataAula, setDataAula] = useState(m.dataAula ?? '')
  const [tipo, setTipo] = useState<TipoMaterial>(m.tipo)
  const [assunto, setAssunto] = useState(m.assunto ?? '')
  const [notas, setNotas] = useState(m.notas ?? '')
  const idNotas = useId()

  const salvar = () => {
    despachar({
      tipo: 'estudos/editarMaterial',
      id: m.id,
      mudancas: { materiaId: materiaId || undefined, dataAula: dataAula || undefined, tipo, assunto: assunto.trim() || undefined, notas: notas.trim() || undefined },
    })
    toast(despachar, 'Material salvo.')
    aoFechar()
  }

  return (
    <Sobreposicao aberto aoFechar={aoFechar} titulo="Editar material" variante={plataforma === 'celular' ? 'folha' : 'modal'} largura={560} className="editar-material">
      <p className="t-corpo-pequeno texto-2 editar-material__nome">
        {m.nome} · enviado em {dataMedia(isoData(new Date(m.enviadoEm)))}
      </p>
      <form
        className="editar-material__campos"
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault()
          salvar()
        }}
      >
        <CampoSelect rotulo="Matéria" valor={materiaId} aoMudar={setMateriaId} opcoes={materias.map((x) => ({ valor: x.id, rotulo: x.nome }))} exemplo="Para organizar" plataforma={plataforma} />
        <CampoTexto rotulo="Data da aula" tipo="date" valor={dataAula} aoMudar={setDataAula} plataforma={plataforma} />
        <CampoSelect rotulo="Tipo" valor={tipo} aoMudar={setTipo} opcoes={TIPOS_MATERIAL} plataforma={plataforma} />
        <CampoTexto rotulo="Assunto" valor={assunto} aoMudar={setAssunto} plataforma={plataforma} autoComplete="off" />
        <div className="campo-form editar-material__notas">
          <label htmlFor={idNotas} className="campo-form__rotulo t-rotulo-medio">
            Notas
          </label>
          <textarea id={idNotas} className="campo-form__entrada t-corpo" rows={3} value={notas} onChange={(ev) => setNotas(ev.target.value)} placeholder="O que lembrar deste material" />
        </div>
        <div className="editar-material__acoes">
          <Botao tipo="primario" type="submit">
            Salvar
          </Botao>
          <Botao tipo="texto" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao tipo="perigo" icone="lixeira" className="editar-material__apagar" onClick={() => aoApagar(m)}>
            Apagar
          </Botao>
        </div>
      </form>
    </Sobreposicao>
  )
}
