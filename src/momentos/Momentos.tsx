import gsap from 'gsap'
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Botao } from '../componentes/Botao'
import { SemQuebrar } from '../componentes/SemQuebrar'
import { semMovimento } from '../componentes/movimento'
import { Sobreposicao } from '../componentes/Sobreposicao'
import { lerJogador } from '../dados/jogador'
import { useLoja } from '../dados/loja'
import { useAgora } from '../dados/relogio'
import { ONo } from '../modulos/jogador/ONo'
import { temWebgl } from '../modulos/jogador/webgl'
import { lerHoje } from '../telas/hojeDados'
import { conquistas, momentosEntre, retratoDosMarcos, type Momento, type RetratoDosMarcos } from './regras'
import './momentos.css'

const No3D = lazy(() => import('../modulos/jogador/No3D'))

let contador = 0

/**
 * Vigia os marcos (XP, meta do dia, missões, conquistas, recorde, nível) e mostra o momento de cada um, do tamanho da
 * importância dele (regras.ts). Monte uma vez, dentro da moldura do app. Ao abrir, só guarda o retrato: comemora o que
 * acontecer depois, nesta visita.
 */
export function VigiaMomentos() {
  const { estado } = useLoja()
  const agora = useAgora(60_000)
  const retrato = useMemo<RetratoDosMarcos | null>(() => {
    if (estado.demo === 'carregando') return null
    const l = lerJogador(estado, agora)
    const h = lerHoje(estado, agora)
    return retratoDosMarcos(l, estado, h.feitas.length, h.doDia.length)
    // O minuto do relógio basta: o XP não muda a cada segundo.
  }, [estado, agora])
  const nomes = useMemo(() => {
    if (estado.demo === 'carregando') return new Map<string, string>()
    return new Map(conquistas(lerJogador(estado, agora), estado).map((c) => [c.id, c.titulo]))
  }, [estado, agora])

  const antes = useRef<RetratoDosMarcos | null>(null)
  const [fila, setFila] = useState<Momento[]>([])

  useEffect(() => {
    if (!retrato) return
    const a = antes.current
    antes.current = retrato
    if (!a) return
    const novos = momentosEntre(a, retrato, (id) => nomes.get(id) ?? id, `m${++contador}`)
    if (novos.length) setFila((f) => [...f, ...novos])
  }, [retrato, nomes])

  const tirar = (id: string) => setFila((f) => f.filter((m) => m.id !== id))
  const xp = fila.filter((m) => m.importancia === 1)
  // Um momento médio ou grande por vez, o maior primeiro.
  const atual = fila.filter((m) => m.importancia > 1).sort((a, b) => b.importancia - a.importancia)[0]

  return (
    <>
      {xp.map((m) => (
        <ChipXp key={m.id} momento={m} aoAcabar={() => tirar(m.id)} />
      ))}
      {atual?.importancia === 2 && <CartaoMomento key={atual.id} momento={atual} aoAcabar={() => tirar(atual.id)} />}
      {atual?.importancia === 3 && <SubiuDeNivel key={atual.id} momento={atual} aoFechar={() => tirar(atual.id)} />}
    </>
  )
}

// ---------------------------------------------------------------- 1, pequeno: "+10 XP" sobe do Jogador no menu

function ancoraDoJogador(): DOMRect | null {
  for (const sel of ['.nav-lateral [data-destino="jogador"]', '.barra-inferior [data-destino="mais"]']) {
    const el = document.querySelector<HTMLElement>(sel)
    if (el && el.offsetParent !== null) return el.getBoundingClientRect()
  }
  return null
}

function ChipXp({ momento, aoAcabar }: { momento: Momento; aoAcabar: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos] = useState(() => {
    const r = ancoraDoJogador()
    return r ? { left: r.left + r.width / 2, top: r.top } : { left: window.innerWidth - 80, top: window.innerHeight - 120 }
  })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    // O item Jogador do menu dá um pulso (movimento.css, data-ganhou).
    const item = document.querySelector<HTMLElement>('.nav-lateral [data-destino="jogador"], .barra-inferior [data-destino="mais"]')
    if (item) item.dataset.ganhou = item.dataset.ganhou === 'a' ? 'b' : 'a'
    if (semMovimento()) {
      const t = window.setTimeout(aoAcabar, 1800)
      return () => window.clearTimeout(t)
    }
    const ctx = gsap.context(() => {
      gsap
        .timeline({ onComplete: aoAcabar })
        .fromTo(el, { y: 6, autoAlpha: 0, scale: 0.8 }, { y: -10, autoAlpha: 1, scale: 1, duration: 0.35, ease: 'back.out(2)' })
        .to(el, { y: -34, autoAlpha: 0, duration: 0.6, ease: 'power1.in', delay: 0.7 })
    }, el)
    return () => ctx.revert()
    // Só ao aparecer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div ref={ref} className="momento-xp t-numero-p" style={{ left: pos.left, top: pos.top }} role="status">
      {momento.titulo}
    </div>
  )
}

// ---------------------------------------------------------------- 2, médio: cartão no topo, com o fio que se desenha

function CartaoMomento({ momento, aoAcabar }: { momento: Momento; aoAcabar: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const sair = useRef<() => void>(aoAcabar)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (semMovimento()) {
      sair.current = aoAcabar
      const t = window.setTimeout(aoAcabar, 4500)
      return () => window.clearTimeout(t)
    }
    const ctx = gsap.context(() => {
      gsap
        .timeline()
        .fromTo(el, { y: -24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, ease: 'power3.out' })
        .fromTo('.momento__fio-linha', { strokeDashoffset: 120 }, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.out' }, '<0.1')
        .fromTo('.momento__fio-no', { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.5, ease: 'back.out(3)' }, '>-0.15')
        .fromTo('.momento__texto > *', { y: 6, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.35, stagger: 0.08 }, '<')
    }, el)
    const saida = () => gsap.to(el, { y: -16, autoAlpha: 0, duration: 0.25, ease: 'power2.in', onComplete: aoAcabar })
    sair.current = saida
    const t = window.setTimeout(saida, 4500)
    return () => {
      window.clearTimeout(t)
      ctx.revert()
    }
    // Só ao aparecer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div ref={ref} className={`momento momento--${momento.tipo}`} role="status" aria-live="polite" onClick={() => sair.current()}>
      <svg className="momento__fio" width="56" height="24" viewBox="0 0 56 24" aria-hidden="true">
        <path className="momento__fio-linha" d="M2 12 H40" pathLength={120} strokeDasharray="120" />
        <circle className="momento__fio-no" cx="46" cy="12" r="6" />
      </svg>
      <div className="momento__texto">
        <p className="t-corpo-forte">{momento.titulo}</p>
        {momento.descricao && <p className="t-corpo-pequeno texto-2">{momento.descricao}</p>}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- 3, grande: subir de nível, com o Nó

function SubiuDeNivel({ momento, aoFechar }: { momento: Momento; aoFechar: () => void }) {
  const [webgl] = useState(temWebgl)
  const corpo = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = corpo.current
    if (!el || semMovimento()) return
    // gsap.context + revert (skill gsap-react): no StrictMode o efeito roda duas vezes; matar a timeline deixaria os
    // "from" no estado inicial (invisível). O revert devolve os estilos de antes, e a segunda vez anima de verdade.
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ delay: 0.15 })
      tl.from('.nivel-novo__no', { scale: 0.6, autoAlpha: 0, duration: 0.7, ease: 'back.out(1.8)' })
        .from('.nivel-novo__onda', { scale: 0.4, autoAlpha: 0.9, duration: 1.4, stagger: 0.25, ease: 'power2.out' }, '<0.2')
        .from('.nivel-novo__numero', { y: 18, autoAlpha: 0, duration: 0.5, ease: 'power3.out' }, '<0.1')
        .from('.nivel-novo__texto > *', { y: 8, autoAlpha: 0, duration: 0.35, stagger: 0.08 }, '<0.2')
    }, el)
    return () => ctx.revert()
  }, [])
  return (
    <Sobreposicao aberto aoFechar={aoFechar} titulo="Você subiu de nível" variante="modal" largura={420} className="nivel-novo">
      <div ref={corpo} className="nivel-novo__corpo">
        <div className="nivel-novo__palco" aria-hidden="true">
          <span className="nivel-novo__onda" />
          <span className="nivel-novo__onda" />
          <span className="nivel-novo__no">
            {webgl ? (
              <SemQuebrar reserva={<ONo tamanho={120} />}>
                <Suspense fallback={<ONo tamanho={120} />}>
                  <No3D progresso={1} nivel={momento.nivel ?? 1} tamanho={200} />
                </Suspense>
              </SemQuebrar>
            ) : (
              <ONo tamanho={120} />
            )}
          </span>
        </div>
        <p className="nivel-novo__numero t-display">{momento.titulo}</p>
        <div className="nivel-novo__texto">
          <p className="t-corpo texto-2">{momento.descricao}</p>
          <Botao tipo="primario" onClick={aoFechar}>
            Continuar
          </Botao>
        </div>
      </div>
    </Sobreposicao>
  )
}

/** Um momento só, do tamanho dele (para a vitrine mostrar cada um sem depender dos dados). */
export function MomentoNaTela({ momento, aoAcabar }: { momento: Momento; aoAcabar: () => void }) {
  if (momento.importancia === 1) return <ChipXp momento={momento} aoAcabar={aoAcabar} />
  if (momento.importancia === 2) return <CartaoMomento momento={momento} aoAcabar={aoAcabar} />
  return <SubiuDeNivel momento={momento} aoFechar={aoAcabar} />
}
