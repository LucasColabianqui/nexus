import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type MouseEvent as EventoMouse, type PointerEvent as EventoPonteiro, type Ref } from 'react'
import { Botao, BotaoIcone } from '../../componentes/Botao'
import { CampoTexto } from '../../componentes/Campos'
import { No } from '../../componentes/Fio'
import { Icone } from '../../componentes/Icone'
import { Elo } from '../../componentes/Lista'
import { Segmentado } from '../../componentes/Segmentado'
import { atraso, dataCurta } from '../../dados/formato'
import type { EtapaTarefa, Tarefa } from '../../dados/tarefas'
import { diasDeAtraso, eloDe, ETAPAS, NO_DA_ETAPA, NOME_ETAPA, porEtapa } from './dados'
import { Menu } from './Menu'
import gsap from 'gsap'
import { sairAntes, semMovimento } from '../../componentes/movimento'

/** Distância (px) que o ponteiro anda antes de virar arraste: abaixo disso é clique. */
const LIMIAR_ARRASTE = 6
/** Toque: segurar parado este tempo (ms) começa o arraste; mexer antes disso é rolagem. */
const TOQUE_LONGO_MS = 350

// ---------------------------------------------------------------- cartão

interface PropsCartao {
  tarefa: Tarefa
  hoje: string
  /** Levantado pelo arraste (superfície 2, borda forte e sombra Flutuante). */
  arrastando?: boolean
  celular?: boolean
  refAbrir?: Ref<HTMLAnchorElement>
  aoMover: (t: Tarefa, para: EtapaTarefa) => void
  aoRemover: (t: Tarefa) => void
  /** Ligações do arraste com ponteiro (o quadro cuida do resto). */
  arraste?: {
    onPointerDown: (ev: EventoPonteiro<HTMLLIElement>) => void
    onPointerMove: (ev: EventoPonteiro<HTMLLIElement>) => void
    onPointerUp: (ev: EventoPonteiro<HTMLLIElement>) => void
    onPointerCancel: (ev: EventoPonteiro<HTMLLIElement>) => void
    onClickCapture: (ev: EventoMouse<HTMLLIElement>) => void
  }
}

/**
 * Kanban/Cartão: a linha de tarefa sem calha nem número, com o elo e a data em mono; os cartões se separam por fio
 * de 1 px. Atrasado: ícone + texto ("há 2 dias"), a cor só reforça. O cartão abre o Detalhe; o menu ⋯ tem o
 * "Mover para…" (o caminho pelo teclado para trocar de etapa) e a lixeira.
 */
export function CartaoKanban({ tarefa: t, hoje, arrastando, celular, refAbrir, aoMover, aoRemover, arraste }: PropsCartao) {
  const dias = diasDeAtraso(t, hoje)
  return (
    <li
      className={`kanban-cartao${dias ? ' kanban-cartao--atrasado' : ''}${t.prioridade === 'alta' && t.etapa !== 'concluida' ? ' kanban-cartao--alta' : ''}${arrastando ? ' kanban-cartao--arrastando' : ''}`}
      data-tarefa={t.id}
      {...arraste}
    >
      <a ref={refAbrir} href={`#/tarefas/${encodeURIComponent(t.id)}`} className="kanban-cartao__abrir" draggable={false} onDragStart={(ev) => ev.preventDefault()}>
        <span className="kanban-cartao__titulo t-corpo-forte">{t.titulo}</span>
        <span className="kanban-cartao__meta">
          <Elo>{eloDe(t)}</Elo>
          {t.prioridade === 'alta' && t.etapa !== 'concluida' && (
            <span className="kanban-cartao__prioridade t-legenda">
              <span className="kanban-cartao__prioridade-no" aria-hidden="true" />
              Alta
              <span className="visualmente-oculto"> prioridade</span>
            </span>
          )}
          {t.prazo && (
            <span className="t-numero-p texto-2">
              <span className="visualmente-oculto">prazo </span>
              {dataCurta(t.prazo)}
            </span>
          )}
        </span>
        {dias > 0 && (
          <span className="kanban-cartao__atraso t-corpo-pequeno">
            <Icone nome="relogio" tamanho={16} />
            <span>
              <span className="visualmente-oculto">atrasada </span>
              {atraso(dias)}
            </span>
          </span>
        )}
      </a>
      <Menu
        rotulo={`Ações de “${t.titulo}”`}
        celular={celular}
        grupos={[
          {
            titulo: 'Mover para',
            itens: ETAPAS.map((e) => ({
              id: e,
              rotulo: NOME_ETAPA[e],
              prefixoOculto: 'Mover para ',
              desabilitado: e === t.etapa,
              nota: e === t.etapa ? 'atual' : undefined,
              aoEscolher: () => aoMover(t, e),
            })),
          },
          {
            itens: [
              { id: 'abrir', rotulo: 'Abrir o detalhe', icone: 'seta-direita', aoEscolher: () => (window.location.hash = `#/tarefas/${encodeURIComponent(t.id)}`) },
              { id: 'lixeira', rotulo: 'Mover para a lixeira', icone: 'lixeira', aoEscolher: () => aoRemover(t) },
            ],
          },
        ]}
        gatilho={(p) => (
          <button type="button" className="kanban-cartao__mais botao-icone botao-icone--texto" aria-label={`Ações de “${t.titulo}”`} title="Ações" data-sem-arraste {...p}>
            <Icone nome="mais-opcoes" />
          </button>
        )}
      />
    </li>
  )
}

// ---------------------------------------------------------------- coluna

interface PropsColuna {
  etapa: EtapaTarefa
  tarefas: Tarefa[]
  hoje: string
  id?: string
  /** O arraste está sobre esta coluna. */
  alvo?: boolean
  arrastandoId?: string | null
  /** Altura do cartão levantado: a vaga dele fica no lugar enquanto ele flutua. */
  alturaArraste?: number
  celular?: boolean
  comFiltros?: boolean
  refTitulo?: Ref<HTMLHeadingElement>
  refCartao?: (id: string, el: HTMLAnchorElement | null) => void
  aoMover: (t: Tarefa, para: EtapaTarefa) => void
  aoRemover: (t: Tarefa) => void
  aoCriar?: (titulo: string, etapa: EtapaTarefa) => void
  arrasteDe?: (t: Tarefa) => PropsCartao['arraste']
}

/** Kanban/Coluna: o nó da etapa (vazado, o do agora, cheio), o nome, a contagem em mono e o + para criar ali. */
export function ColunaKanban({ etapa, tarefas, hoje, id, alvo, arrastandoId, alturaArraste, celular, comFiltros, refTitulo, refCartao, aoMover, aoRemover, aoCriar, arrasteDe }: PropsColuna) {
  const idTitulo = useId()
  const [criando, setCriando] = useState(false)
  return (
    <section id={id} className={`kanban-coluna${alvo ? ' kanban-coluna--alvo' : ''}`} data-etapa={etapa} aria-labelledby={idTitulo}>
      <header className="kanban-coluna__cabecalho">
        <No estado={NO_DA_ETAPA[etapa]} />
        <h2 id={idTitulo} ref={refTitulo} tabIndex={-1} className="t-subtitulo">
          {NOME_ETAPA[etapa]}
        </h2>
        <span className="t-numero-p texto-3">
          {tarefas.length}
          <span className="visualmente-oculto"> {tarefas.length === 1 ? 'tarefa' : 'tarefas'}</span>
        </span>
        {aoCriar && <BotaoIcone icone="mais" rotulo={`Nova tarefa em ${NOME_ETAPA[etapa]}`} className="kanban-coluna__mais" aria-expanded={criando} onClick={() => setCriando((c) => !c)} />}
      </header>
      {criando && aoCriar && (
        <NovaNaColuna
          etapa={etapa}
          aoCriar={(titulo) => {
            aoCriar(titulo, etapa)
            setCriando(false)
          }}
          aoFechar={() => setCriando(false)}
        />
      )}
      {tarefas.length ? (
        <ul className="kanban-coluna__lista">
          {tarefas.flatMap((t) => [
            ...(arrastandoId === t.id && alturaArraste ? [<li key={`vaga-${t.id}`} className="kanban-cartao-vaga" style={{ height: alturaArraste }} aria-hidden="true" />] : []),
            <CartaoKanban
              key={t.id}
              tarefa={t}
              hoje={hoje}
              celular={celular}
              arrastando={arrastandoId === t.id}
              refAbrir={refCartao ? (el) => refCartao(t.id, el) : undefined}
              aoMover={aoMover}
              aoRemover={aoRemover}
              arraste={arrasteDe?.(t)}
            />,
          ])}
        </ul>
      ) : (
        <p className="kanban-coluna__vazia t-corpo-pequeno texto-2">
          {comFiltros ? `Nada em ${NOME_ETAPA[etapa]} com estes filtros.` : `Nada em ${NOME_ETAPA[etapa]}.`}
        </p>
      )}
    </section>
  )
}

function NovaNaColuna({ etapa, aoCriar, aoFechar }: { etapa: EtapaTarefa; aoCriar: (titulo: string) => void; aoFechar: () => void }) {
  const [titulo, setTitulo] = useState('')
  const [erro, setErro] = useState<string>()
  const enviar = (ev: FormEvent) => {
    ev.preventDefault()
    if (!titulo.trim()) return setErro('Escreva o que precisa ser feito.')
    aoCriar(titulo.trim())
  }
  return (
    <form
      className="kanban-nova"
      onSubmit={enviar}
      onKeyDown={(ev) => {
        if (ev.key === 'Escape') {
          ev.preventDefault()
          aoFechar()
        }
      }}
    >
      <CampoTexto
        rotulo={`Nova tarefa em ${NOME_ETAPA[etapa]}`}
        valor={titulo}
        aoMudar={(v) => {
          setTitulo(v)
          setErro(undefined)
        }}
        erro={erro}
        exemplo="O que precisa ser feito?"
        autoFocus
      />
      <div className="kanban-nova__acoes">
        <Botao tipo="secundario" type="submit">
          Criar
        </Botao>
        <Botao tipo="texto" onClick={aoFechar}>
          Cancelar
        </Botao>
      </div>
    </form>
  )
}

// ---------------------------------------------------------------- quadro

interface PropsKanban {
  tarefas: readonly Tarefa[]
  hoje: string
  celular: boolean
  comFiltros?: boolean
  /** Etapa mostrada no celular (uma por vez, com o Segmentado). */
  etapaCelular: EtapaTarefa
  aoTrocarEtapaCelular: (e: EtapaTarefa) => void
  /**
   * Fazem a mudança. O resultado ("movida para…", "foi para a lixeira", "criada em…") é dito pelo toast, que já é uma
   * região viva: o quadro não repete a frase.
   */
  aoMover: (t: Tarefa, para: EtapaTarefa) => unknown
  aoRemover: (t: Tarefa) => unknown
  aoCriar: (titulo: string, etapa: EtapaTarefa) => { tarefa: Tarefa }
  /**
   * A tarefa continua à vista com os filtros ligados? Quando não, o foco vai para o título da coluna de origem (ou
   * da coluna onde ela foi criada) e o quadro diz que ela não aparece com os filtros. Sem a função, tudo aparece.
   */
  visivel?: (t: Tarefa) => boolean
}

interface Arraste {
  tarefa: Tarefa
  el: HTMLLIElement
  pointerId: number
  tipo: string
  x0: number
  y0: number
  ativo: boolean
  timer?: number
  /** Último x do ponteiro e a inclinação atual (o cartão pende para o lado do movimento). */
  xAntes?: number
  giro?: number
}

/** O cartão que acabou de ser solto: de onde ele "voa" até o lugar dele (GSAP, no próximo render). */
interface Voo {
  id: string
  de: DOMRect
  giro: number
  concluiu: boolean
}

/**
 * O deslize não vale começando numa folha ou menu aberto, na barra de navegação, num campo de texto, ou numa faixa que
 * rola para o lado (os filtros, quando não cabem): ali o dedo já tem outro trabalho.
 */
function ignorarDeslize(alvo: Element): boolean {
  if (alvo.closest('dialog, [role="menu"], nav, input, textarea, select')) return true
  for (let el: Element | null = alvo; el && el !== document.body; el = el.parentElement) {
    const x = getComputedStyle(el).overflowX
    if ((x === 'auto' || x === 'scroll') && el.scrollWidth > el.clientWidth) return true
  }
  return false
}

/**
 * Quadro Kanban: Pendente, Em andamento e Concluída.
 *  - Arrastar (pointer events): o cartão sobe e segue o ponteiro; a coluna sob ele fica marcada; soltar em outra
 *    etapa move. Com toque, segure parado para começar (mexer antes é rolagem). Esc cancela. Perto da borda do
 *    quadro, ele rola sozinho na horizontal; perto do topo ou do pé de uma coluna, a lista dela rola.
 *  - Cada coluna rola sozinha (como no Bitrix): o quadro vai até o pé da tela e só a coluna com mais cartões rola.
 *    Levantado, o cartão flutua (position: fixed) para não ser cortado pela coluna, e deixa a vaga no lugar.
 *  - Teclado: o menu ⋯ do cartão tem "Mover para…"; depois de mover, o foco vai para o cartão na coluna nova. Se os
 *    filtros esconderem o cartão, o foco vai para o título da coluna de onde ele saiu.
 *  - O arraste é anunciado numa região aria-live (início, coluna sob o cartão e cancelamento). O resultado fica com o
 *    toast (também uma região viva), para não ser dito duas vezes; o quadro só acrescenta quando a tarefa some com
 *    os filtros.
 *  - Celular: uma etapa por vez, escolhida no Segmentado; mover é pelo menu.
 */
export function Kanban({ tarefas, hoje, celular, comFiltros, etapaCelular, aoTrocarEtapaCelular, aoMover, aoRemover, aoCriar, visivel }: PropsKanban) {
  // Deslizar o dedo para o lado, em qualquer lugar da tela, troca a etapa no celular (como tocar no Segmentado).
  const trocarPeloDedo = useRef({ etapa: etapaCelular, trocar: aoTrocarEtapaCelular })
  trocarPeloDedo.current = { etapa: etapaCelular, trocar: aoTrocarEtapaCelular }
  useEffect(() => {
    if (!celular) return
    let ini: { x: number; y: number } | null = null
    const comecou = (ev: TouchEvent) => {
      const alvo = ev.target as Element | null
      ini = ev.touches.length === 1 && alvo && !ignorarDeslize(alvo) ? { x: ev.touches[0].clientX, y: ev.touches[0].clientY } : null
    }
    const terminou = (ev: TouchEvent) => {
      const de = ini
      ini = null
      if (!de) return
      const t = ev.changedTouches[0]
      const dx = t.clientX - de.x
      const dy = t.clientY - de.y
      // Só um gesto claramente de lado (não a rolagem da lista) troca a etapa.
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return
      const { etapa, trocar } = trocarPeloDedo.current
      const i = ETAPAS.indexOf(etapa) + (dx < 0 ? 1 : -1)
      if (i >= 0 && i < ETAPAS.length) trocar(ETAPAS[i])
    }
    document.addEventListener('touchstart', comecou, { passive: true })
    document.addEventListener('touchend', terminou, { passive: true })
    return () => {
      document.removeEventListener('touchstart', comecou)
      document.removeEventListener('touchend', terminou)
    }
  }, [celular])
  // De que lado a etapa nova entra: vale para o deslize e para o toque no Segmentado.
  const etapaAntes = useRef(etapaCelular)
  const ordem = (e: typeof etapaCelular) => ETAPAS.indexOf(e)
  const entraDa = ordem(etapaCelular) > ordem(etapaAntes.current) ? 'direita' : ordem(etapaCelular) < ordem(etapaAntes.current) ? 'esquerda' : null
  useEffect(() => {
    etapaAntes.current = etapaCelular
  }, [etapaCelular])
  const colunas = porEtapa(tarefas)
  const base = useId()
  const quadro = useRef<HTMLDivElement>(null)
  const arraste = useRef<Arraste | null>(null)
  const alvoRef = useRef<EtapaTarefa | null>(null)
  const suprimirClique = useRef(false)
  const [arrastandoId, setArrastandoId] = useState<string | null>(null)
  const [alturaArraste, setAlturaArraste] = useState(0)
  const voo = useRef<Voo | null>(null)
  // Depois de soltar: o cartão sai de onde foi solto e assenta no lugar novo (ou volta ao de antes), sem pular.
  useLayoutEffect(() => {
    const v = voo.current
    if (!v) return
    voo.current = null
    const el = quadro.current?.querySelector<HTMLElement>(`[data-tarefa="${CSS.escape(v.id)}"]`)
    if (!el || semMovimento()) return
    const r = el.getBoundingClientRect()
    // A entrada em fila da lista (movimento.css) não roda neste: ele já está na tela, só mudou de lugar.
    el.style.animation = 'none'
    gsap.fromTo(
      el,
      { x: v.de.left - r.left, y: v.de.top - r.top, rotate: v.giro, scale: 1.03 },
      {
        x: 0,
        y: 0,
        rotate: 0,
        scale: 1,
        duration: 0.42,
        ease: 'power3.out',
        clearProps: 'transform',
        onComplete: () => {
          el.style.animation = ''
          if (!v.concluiu) return
          // Concluída: um brilho verde rápido na borda (movimento.css).
          el.dataset.concluiu = el.dataset.concluiu === 'a' ? 'b' : 'a'
        },
      },
    )
  })
  const [alvo, setAlvo] = useState<EtapaTarefa | null>(null)
  const [anuncio, setAnuncio] = useState('')
  const cartoes = useRef(new Map<string, HTMLAnchorElement>())
  const titulos = useRef(new Map<EtapaTarefa, HTMLHeadingElement>())
  const [focar, setFocar] = useState<{ id?: string; etapa?: EtapaTarefa } | null>(null)

  // As colunas vão até o pé da tela: o topo do quadro (que muda com os filtros e a largura) vira --kanban-topo.
  useLayoutEffect(() => {
    const q = quadro.current
    if (!q) return
    const medir = () => q.style.setProperty('--kanban-topo', `${Math.round(q.getBoundingClientRect().top + window.scrollY)}px`)
    medir()
    const vigia = typeof ResizeObserver === 'function' ? new ResizeObserver(medir) : null
    vigia?.observe(document.body)
    window.addEventListener('resize', medir)
    return () => {
      vigia?.disconnect()
      window.removeEventListener('resize', medir)
    }
  }, [celular])

  // Depois de mover pelo menu (ou criar), o foco segue a tarefa; no celular, ou se a tarefa não está mais no quadro,
  // vai para o título da etapa.
  useEffect(() => {
    if (!focar) return
    const el = (focar.id && cartoes.current.get(focar.id)) || (focar.etapa && titulos.current.get(focar.etapa))
    el?.focus()
    setFocar(null)
  }, [focar])

  const terminar = () => {
    const a = arraste.current
    if (a) {
      window.clearTimeout(a.timer)
      for (const k of ['transform', 'position', 'left', 'top', 'width', 'margin', 'rotate'] as const) a.el.style[k] = ''
      try {
        if (a.el.hasPointerCapture?.(a.pointerId)) a.el.releasePointerCapture(a.pointerId)
      } catch {
        /* o elemento pode já ter saído da página */
      }
    }
    arraste.current = null
    alvoRef.current = null
    setArrastandoId(null)
    setAlturaArraste(0)
    setAlvo(null)
  }

  const cancelar = (falar: boolean) => {
    const a = arraste.current
    if (a?.ativo && falar) setAnuncio(`Arraste cancelado. “${a.tarefa.titulo}” continua em ${NOME_ETAPA[a.tarefa.etapa]}.`)
    terminar()
  }

  // Esc cancela; com toque, a página não rola enquanto o cartão está levantado.
  useEffect(() => {
    if (!arrastandoId) return
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault()
        cancelar(true)
      }
    }
    const segurar = (ev: TouchEvent) => ev.preventDefault()
    document.addEventListener('keydown', tecla)
    document.addEventListener('touchmove', segurar, { passive: false })
    return () => {
      document.removeEventListener('keydown', tecla)
      document.removeEventListener('touchmove', segurar)
    }
    // cancelar só lê refs e setters estáveis.
  }, [arrastandoId])

  /** A etapa da coluna sob o ponteiro (ignorando o próprio cartão, que está por cima). */
  const etapaSob = (x: number, y: number, ignorar: HTMLElement): EtapaTarefa | null => {
    const pilha = typeof document.elementsFromPoint === 'function' ? document.elementsFromPoint(x, y) : []
    for (const el of pilha) {
      if (ignorar.contains(el)) continue
      const coluna = el.closest<HTMLElement>('[data-etapa]')
      if (coluna && quadro.current?.contains(coluna)) return coluna.dataset.etapa as EtapaTarefa
    }
    // Abaixo de uma coluna curta, ainda dentro do quadro: vale a faixa inteira da coluna (como no Bitrix).
    const q = quadro.current
    if (!q) return null
    const rq = q.getBoundingClientRect()
    if (y < rq.top || y > rq.bottom) return null
    for (const coluna of q.querySelectorAll<HTMLElement>('[data-etapa]')) {
      const r = coluna.getBoundingClientRect()
      if (x >= r.left && x <= r.right) return coluna.dataset.etapa as EtapaTarefa
    }
    return null
  }

  const comecar = () => {
    const a = arraste.current
    if (!a) return
    a.ativo = true
    // O cartão sai do fluxo e flutua no mesmo lugar (a vaga guarda o espaço). Se um ancestral muda a referência do
    // position: fixed (contenção do contêiner), a segunda medida corrige a diferença.
    const r = a.el.getBoundingClientRect()
    Object.assign(a.el.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, margin: '0' })
    const r2 = a.el.getBoundingClientRect()
    a.el.style.left = `${2 * r.left - r2.left}px`
    a.el.style.top = `${2 * r.top - r2.top}px`
    setAlturaArraste(r.height)
    try {
      a.el.setPointerCapture(a.pointerId)
    } catch {
      /* sem captura, o arraste ainda funciona enquanto o ponteiro estiver sobre o cartão */
    }
    alvoRef.current = a.tarefa.etapa
    setArrastandoId(a.tarefa.id)
    setAlvo(a.tarefa.etapa)
    setAnuncio(`Arrastando “${a.tarefa.titulo}”, de ${NOME_ETAPA[a.tarefa.etapa]}. Solte sobre outra etapa ou aperte Esc para cancelar.`)
  }

  const arrasteDe = (t: Tarefa): PropsCartao['arraste'] =>
    celular
      ? undefined
      : {
          onPointerDown: (ev) => {
            if (ev.button !== 0 || (ev.target as HTMLElement).closest('[data-sem-arraste]')) return
            arraste.current = {
              tarefa: t,
              el: ev.currentTarget,
              pointerId: ev.pointerId,
              tipo: ev.pointerType,
              x0: ev.clientX,
              y0: ev.clientY,
              ativo: false,
            }
            if (ev.pointerType === 'touch') arraste.current.timer = window.setTimeout(comecar, TOQUE_LONGO_MS)
          },
          onPointerMove: (ev) => {
            const a = arraste.current
            if (!a || ev.pointerId !== a.pointerId) return
            const dx = ev.clientX - a.x0
            const dy = ev.clientY - a.y0
            if (!a.ativo) {
              if (Math.hypot(dx, dy) < LIMIAR_ARRASTE) return
              if (a.tipo === 'touch') return cancelar(false) // mexeu antes do toque longo: é rolagem
              comecar()
            }
            // Perto da borda, o quadro rola (o cartão flutua por cima, sem se mexer com a rolagem).
            const q = quadro.current
            if (q && q.scrollWidth > q.clientWidth) {
              const r = q.getBoundingClientRect()
              if (ev.clientX < r.left + 48) q.scrollLeft -= 16
              else if (ev.clientX > r.right - 48) q.scrollLeft += 16
            }
            a.el.style.transform = `translate(${dx}px, ${dy}px)`
            // O cartão pende um pouco para o lado em que anda (até 5°) e volta a ficar reto quando para.
            if (!semMovimento()) {
              const vx = ev.clientX - (a.xAntes ?? ev.clientX)
              a.xAntes = ev.clientX
              a.giro = Math.max(-5, Math.min(5, (a.giro ?? 0) * 0.7 + vx * 0.35))
              a.el.style.rotate = `${a.giro.toFixed(2)}deg`
            }
            const sob = etapaSob(ev.clientX, ev.clientY, a.el)
            // Perto do topo ou do pé da coluna sob o ponteiro, a lista dela rola.
            const lista = sob ? q?.querySelector<HTMLElement>(`[data-etapa="${sob}"] .kanban-coluna__lista`) : null
            if (lista && lista.scrollHeight > lista.clientHeight) {
              const r = lista.getBoundingClientRect()
              if (ev.clientY < r.top + 40 && ev.clientY > r.top - 24) lista.scrollTop -= 12
              else if (ev.clientY > r.bottom - 40 && ev.clientY < r.bottom + 24) lista.scrollTop += 12
            }
            if (sob !== alvoRef.current) {
              alvoRef.current = sob
              setAlvo(sob)
              if (sob) setAnuncio(sob === a.tarefa.etapa ? `De volta a ${NOME_ETAPA[sob]}.` : `Sobre ${NOME_ETAPA[sob]}.`)
            }
          },
          onPointerUp: (ev) => {
            const a = arraste.current
            if (!a || ev.pointerId !== a.pointerId) return
            if (!a.ativo) return terminar()
            const destino = alvoRef.current
            suprimirClique.current = true
            window.setTimeout(() => (suprimirClique.current = false), 0)
            voo.current = { id: a.tarefa.id, de: a.el.getBoundingClientRect(), giro: a.giro ?? 0, concluiu: destino === 'concluida' && a.tarefa.etapa !== 'concluida' }
            terminar()
            if (destino && destino !== a.tarefa.etapa) mover(a.tarefa, destino)
            else setAnuncio(`Nada mudou: “${a.tarefa.titulo}” continua em ${NOME_ETAPA[a.tarefa.etapa]}.`)
          },
          onPointerCancel: () => cancelar(true),
          onClickCapture: (ev) => {
            // O clique que fecha um arraste não abre o Detalhe.
            if (suprimirClique.current) {
              ev.preventDefault()
              ev.stopPropagation()
              suprimirClique.current = false
            }
          },
        }

  /** O que o quadro diz depois de uma mudança: nada (o toast diz o resultado), ou que a tarefa sumiu com os filtros. */
  const sumiu = (t: Tarefa) => !!visivel && !visivel(t)
  const avisoDeFiltro = (t: Tarefa) => (sumiu(t) ? `“${t.titulo}” não aparece com os filtros ligados.` : '')

  /** Move e devolve se a tarefa continua à vista. */
  const mover = (t: Tarefa, para: EtapaTarefa): boolean => {
    aoMover(t, para)
    const depois = { ...t, etapa: para }
    setAnuncio(avisoDeFiltro(depois))
    return !sumiu(depois)
  }

  const moverPeloMenu = (t: Tarefa, para: EtapaTarefa) => {
    const continua = mover(t, para)
    setFocar(celular ? { etapa: etapaCelular } : continua ? { id: t.id, etapa: para } : { etapa: t.etapa })
  }

  const remover = (t: Tarefa) => {
    const el = document.querySelector(`.kanban [data-tarefa="${CSS.escape(t.id)}"]`)
    sairAntes(
      el,
      () => {
        aoRemover(t)
        setAnuncio('')
        setFocar({ etapa: celular ? etapaCelular : t.etapa })
      },
      'encolher',
    )
  }

  const criar = (titulo: string, etapa: EtapaTarefa) => {
    const { tarefa } = aoCriar(titulo, etapa)
    setAnuncio(avisoDeFiltro({ ...tarefa, etapa }))
    setFocar({ id: tarefa.id, etapa })
  }

  const coluna = (etapa: EtapaTarefa, id?: string) => (
    <ColunaKanban
      key={etapa}
      id={id}
      etapa={etapa}
      tarefas={colunas[etapa]}
      hoje={hoje}
      celular={celular}
      comFiltros={comFiltros}
      alvo={!!arrastandoId && alvo === etapa}
      arrastandoId={arrastandoId}
      alturaArraste={alturaArraste}
      refTitulo={(el) => {
        if (el) titulos.current.set(etapa, el)
        else titulos.current.delete(etapa)
      }}
      refCartao={(cid, el) => {
        if (el) cartoes.current.set(cid, el)
        else cartoes.current.delete(cid)
      }}
      aoMover={moverPeloMenu}
      aoRemover={remover}
      aoCriar={criar}
      arrasteDe={arrasteDe}
    />
  )

  const idColunaCelular = `${base}-coluna`
  return (
    <div className={`kanban${arrastandoId ? ' kanban--arrastando' : ''}`}>
      <p className="visualmente-oculto" id={`${base}-dica`}>
        {celular ? 'Para mudar a etapa de uma tarefa, use o menu de ações do cartão.' : 'Arraste os cartões entre as etapas, ou use o menu de ações de cada cartão: Mover para.'}
      </p>
      <p className="visualmente-oculto" role="status" aria-live="polite" aria-atomic="true">
        {anuncio}
      </p>
      {celular ? (
        <>
          <Segmentado
            rotulo="Etapa do Kanban"
            papel="tablist"
            controla={idColunaCelular}
            largo
            opcoes={ETAPAS.map((e) => ({ valor: e, rotulo: NOME_ETAPA[e] }))}
            valor={etapaCelular}
            aoMudar={aoTrocarEtapaCelular}
          />
          <div
            role="tabpanel"
            id={idColunaCelular}
            aria-label={NOME_ETAPA[etapaCelular]}
            // A etapa nova entra deslizando do lado de onde veio.
            key={etapaCelular}
            className={`kanban__painel-celular${entraDa ? ` kanban__painel-celular--${entraDa}` : ''}`}
          >
            {coluna(etapaCelular)}
          </div>
        </>
      ) : (
        <div className="kanban__quadro" ref={quadro} aria-describedby={`${base}-dica`}>
          {ETAPAS.map((e) => coluna(e))}
        </div>
      )}
    </div>
  )
}
