import { lazy, Suspense, useId, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina'
import { SemQuebrar } from '../../componentes/SemQuebrar'
import { CartaoNumero } from '../../componentes/CartaoNumero'
import { EstadoVazio } from '../../componentes/Estados'
import { Calha, No, type TipoFio } from '../../componentes/Fio'
import { LinhaLista, Secao } from '../../componentes/Lista'
import type { Plataforma } from '../../componentes/plataforma'
import { ProgressoBarra } from '../../componentes/Progresso'
import { atraso } from '../../dados/formato'
import { formatarXp, type Atributo, type LeituraJogador, type MissaoLida, type Penalidade } from '../../dados/jogador'
import { ONo } from './ONo'
import { temWebgl } from './webgl'
import { alegrarONo, olharPara } from './olhar'
import type { LinhaDoHistorico } from './historico'
import type { Conquista } from '../../momentos/regras'

gsap.registerPlugin(useGSAP)

/** O Nó em 3D (three.js): só baixa quando o Jogador abre. */
const No3D = lazy(() => import('./No3D'))
import '../../componentes/tarefa.css'
import './jogador.css'

interface Props {
  leitura: LeituraJogador
  plataforma: Plataforma
  /** Conquistas e histórico (a tela calcula com a loja; a vitrine não mostra). */
  conquistas?: Conquista[]
  historico?: LinhaDoHistorico[]
  /** Ação do vazio das missões (vai para Tarefas). */
  aoVerTarefas?: () => void
}

const doisDigitos = (n: number) => String(n).padStart(2, '0')

function textoSequencia(dias: number): string {
  if (dias <= 0) return 'sem sequência ainda'
  return dias === 1 ? 'sequência de 1 dia' : `sequência de ${dias} dias`
}

/** A tela do Jogador a partir da leitura (a tela lê da loja; a vitrine passa leituras fixas). */
export function PainelJogador({ leitura: l, plataforma, aoVerTarefas, conquistas, historico }: Props) {
  const celular = plataforma === 'celular'
  const raiz = useRef<HTMLDivElement>(null)
  useEntrada(raiz)
  return (
    <div ref={raiz} className={`jogador jogador--${plataforma}`}>
      <CabecalhoPagina titulo="Jogador" plataforma={plataforma} folio={<span className={celular ? 't-corpo-pequeno' : 't-corpo'}>{l.manchete}</span>} />
      <Ficha leitura={l} celular={celular} />
      <Trilha leitura={l} />
      <div className="jogador__colunas">
        <div className="jogador__principal">
          <Missoes missoes={l.missoes} celular={celular} aoVerTarefas={aoVerTarefas} />
          <Penalidades penalidades={l.penalidades} />
          {historico && <Historico linhas={historico} />}
        </div>
        <div className="jogador__lateral">
          <Atributos atributos={l.atributos} novato={l.novato} />
          {conquistas && <Conquistas lista={conquistas} />}
        </div>
      </div>
    </div>
  )
}

/**
 * A entrada do Jogador (GSAP, skill gsap-react): a ficha sobe, o XP conta do zero, a barra enche, a trilha se desenha
 * nó a nó, as missões entram em fila e os atributos contam. Uma vez, ao abrir; com "reduzir movimento", nada se mexe.
 * Os números contados são os que o React escreveu (data-contar): no fim, o texto é o mesmo de antes.
 */
function useEntrada(raiz: RefObject<HTMLDivElement | null>) {
  useGSAP(
    () => {
      // Sem matchMedia (testes no jsdom, navegador muito antigo): sem animação, a tela já está pronta.
      if (typeof window.matchMedia !== 'function') return
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
        tl.from('.jogador__nivel > *', { y: 14, autoAlpha: 0, duration: 0.5, stagger: 0.08 })
          .from('.jogador__nivel .progresso-barra__cheio', { scaleX: 0, transformOrigin: 'left center', duration: 0.9, ease: 'power2.out' }, '<0.15')
          .from('.trilha__fio', { scaleX: 0, transformOrigin: 'left center', duration: 0.3, stagger: 0.14 }, '<0.1')
          .from('.trilha__no', { scale: 0, duration: 0.45, stagger: 0.14, ease: 'back.out(2.6)' }, '<')
          .from('.trilha__marco .t-legenda, .trilha__legenda', { autoAlpha: 0, y: 6, duration: 0.3, stagger: 0.05 }, '<0.1')
          .from('.missoes__lista > li', { x: -18, autoAlpha: 0, duration: 0.4, stagger: 0.07 }, 0.35)
          .from('.penalidades li, .penalidades__nada', { autoAlpha: 0, y: 8, duration: 0.35, stagger: 0.06 }, '<0.2')
          .from('.atributos .cartao-numero', { y: 18, autoAlpha: 0, scale: 0.96, duration: 0.5, stagger: 0.08, ease: 'back.out(1.6)' }, 0.45)
          .from('.conquista', { y: 10, autoAlpha: 0, duration: 0.4, stagger: 0.05 }, 0.7)
          .from('.conquista--alcancada .conquista__no', { scale: 0, duration: 0.5, stagger: 0.06, ease: 'back.out(3)' }, '<0.15')
          .from('.historico__lista > li', { x: -14, autoAlpha: 0, duration: 0.35, stagger: 0.05 }, 0.6)
        // Os números contam do zero até o valor escrito.
        for (const el of gsap.utils.toArray<HTMLElement>('[data-contar]')) {
          const fim = Number(el.dataset.contar)
          if (!Number.isFinite(fim) || fim <= 0) continue
          const texto = el.textContent ?? ''
          const conta = { v: 0 }
          tl.to(conta, { v: fim, duration: 1.1, ease: 'power2.out', onUpdate: () => (el.textContent = formatarXp(Math.round(conta.v))), onComplete: () => (el.textContent = texto) }, 0.2)
        }
      })
      return () => mm.revert()
    },
    { scope: raiz },
  )
}

/** O Nó da ficha: em 3D quando o navegador desenha WebGL; senão (ou enquanto o three.js baixa), o desenho em SVG. */
function NoDaFicha({ leitura: l, celular }: { leitura: LeituraJogador; celular: boolean }) {
  const [webgl] = useState(temWebgl)
  const tamanho = celular ? 128 : 184
  const svg = <ONo tamanho={celular ? 96 : 120} className="jogador__no" />
  if (!webgl) return svg
  return (
    <span className="jogador__no jogador__no--3d" style={{ width: tamanho, height: tamanho }}>
      {/* Sem internet (o 3D não baixou) ou sem WebGL: fica o Nó desenhado, e o resto da tela segue. */}
      <SemQuebrar reserva={svg}>
        <Suspense fallback={svg}>
          <No3D progresso={l.custo ? l.xpNoNivel / l.custo : 0} nivel={l.nivel} xpTotal={l.xpTotal} tamanho={tamanho} />
        </Suspense>
      </SemQuebrar>
    </span>
  )
}

function Ficha({ leitura: l, celular }: { leitura: LeituraJogador; celular: boolean }) {
  const id = useId()
  return (
    <section className="jogador__ficha" aria-labelledby={id}>
      <NoDaFicha leitura={l} celular={celular} />
      <div className="jogador__nivel">
        <h2 id={id} className={celular ? 't-subtitulo' : 't-titulo'}>
          Nível {l.nivel} · {l.novato ? 'o Nó acabou de chegar' : 'o Nó está firme'}
        </h2>
        <p className="t-numero-p texto-2">
          <span data-contar={l.xpNoNivel}>{formatarXp(l.xpNoNivel)}</span> XP · faltam {formatarXp(l.faltam)} · {textoSequencia(l.sequencia)}
        </p>
        <ProgressoBarra
          rotulo={`XP até o nível ${l.nivel + 1}`}
          valor={l.xpNoNivel}
          maximo={l.custo}
          fracao={`${formatarXp(l.xpNoNivel)} de ${formatarXp(l.custo)} XP`}
        />
      </div>
    </section>
  )
}

const ROTULO_MARCO = { feito: 'alcançado em ', agora: '', proximo: 'faltam ' }

/** A trilha de nível no fio: os dois níveis de trás (feitos), o atual (o nó cobre) e os dois próximos (fio tracejado). */
function Trilha({ leitura: l }: { leitura: LeituraJogador }) {
  const id = useId()
  return (
    <section className="trilha" aria-labelledby={id}>
      <h2 id={id} className="visualmente-oculto">
        Trilha de nível
      </h2>
      <ol className="trilha__lista">
        {l.trilha.map((m, i) => (
          <li key={m.nivel} className={`trilha__passo trilha__passo--${m.estado}`} aria-current={m.estado === 'agora' ? 'step' : undefined}>
            {i > 0 && <span className={`trilha__fio${m.estado === 'proximo' ? ' trilha__fio--tracejado' : ''}`} aria-hidden="true" />}
            <span className="trilha__marco">
              <span className="trilha__no">
                <No estado={m.estado} />
              </span>
              <span className={`t-legenda ${m.estado === 'agora' ? '' : 'texto-2'}`}>nível {m.nivel}</span>
              <span className="trilha__legenda t-numero-p texto-3">
                {m.legenda ? (
                  <>
                    <span className="visualmente-oculto">{ROTULO_MARCO[m.estado]}</span>
                    {m.legenda}
                  </>
                ) : (
                  <span aria-hidden="true">{' '}</span>
                )}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

function fioDaMissao(i: number, total: number): TipoFio {
  if (total === 1) return 'nenhum'
  return i === 0 ? 'inicio' : i === total - 1 ? 'fim' : 'continuo'
}

/** As missões da semana, presas ao fio. Não são caixas de marcar: fecham sozinhas com o que acontece nos módulos. */
function Missoes({ missoes, celular, aoVerTarefas }: { missoes: MissaoLida[]; celular: boolean; aoVerTarefas?: () => void }) {
  const id = useId()
  const feitas = missoes.filter((m) => m.feita).length
  return (
    <section className={`missoes${celular ? ' missoes--celular' : ''}`} aria-labelledby={id}>
      <Secao id={id} titulo="Missões da semana" contagem={missoes.length ? `${feitas} de ${missoes.length}` : '0'} />
      {missoes.length === 0 ? (
        <EstadoVazio
          tipo="vazio"
          titulo="Nenhuma missão nesta semana"
          descricao="As missões chegam na segunda, feitas a partir das suas tarefas. Até lá, o XP vem do que você conclui nos outros módulos."
          acao="Ver tarefas"
          aoAgir={aoVerTarefas}
        />
      ) : (
        <ol className="missoes__lista">
          {missoes.map((m, i) => (
            // Mesma forma da Tarefa/Linha (o Figma usa o componente), com o nó só de leitura.
            <li key={m.id} className={`tarefa missao${m.feita ? ' tarefa--feita' : ''}`} {...olhado(m.feita)}>
              <Calha fio={fioDaMissao(i, missoes.length)}>
                <No estado={m.feita ? 'feito' : 'proximo'} />
              </Calha>
              <span className="tarefa__numero t-numero-p texto-3">{doisDigitos(m.numero)}</span>
              <span className="tarefa__corpo">
                <span className={m.feita ? 't-corpo-forte-riscado texto-2' : 't-corpo-forte'}>
                  {m.titulo}
                  <span className="visualmente-oculto">{m.feita ? ', feita' : ', a fazer'}</span>
                </span>
              </span>
              <span className="tarefa__hora t-numero-p texto-2">+{m.xp} XP</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/** Penalidades ativas: o fato e a saída ("some quando você entregar"), sem culpa. */
function Penalidades({ penalidades }: { penalidades: Penalidade[] }) {
  const id = useId()
  return (
    <section className="penalidades" aria-labelledby={id}>
      <Secao id={id} titulo="Penalidades" contagem={String(penalidades.length)} />
      {penalidades.length === 0 ? (
        <p className="penalidades__nada t-corpo-pequeno texto-2">Nenhuma agora. Uma tarefa com 2 dias de atraso tira 15 XP, que voltam quando você entrega.</p>
      ) : (
        <ul>
          {penalidades.map((p) => (
            <LinhaLista key={p.tarefaId} icone="alerta" titulo={p.titulo} descricao={`${atraso(p.dias)} · some quando você entregar`} valor={p.xp > 0 ? `− ${p.xp} XP` : '0 XP'} />
          ))}
        </ul>
      )}
    </section>
  )
}

function detalheAtributo(a: Atributo, novato: boolean): string {
  if (novato) return 'começa a contar nesta semana'
  return a.naSemana > 0 ? `+${a.naSemana} nesta semana` : 'igual à semana passada'
}

function Atributos({ atributos, novato }: { atributos: Atributo[]; novato: boolean }) {
  const id = useId()
  return (
    <section className="atributos" aria-labelledby={id}>
      <Secao id={id} titulo="Atributos" />
      <div className="atributos__grade">
        {atributos.map((a) => (
          <div key={a.id} className="atributo" {...olhado(a.naSemana > 0)}>
            <CartaoNumero rotulo={a.nome} valor={String(a.valor)} detalhe={detalheAtributo(a, novato)} />
            <MedidorDoAtributo valor={a.valor} />
          </div>
        ))}
      </div>
    </section>
  )
}

/** O Nó olha para o que o ponteiro (ou o foco) aponta; uma coisa boa (missão feita, atributo que subiu) o deixa contente. */
function olhado(bom: boolean) {
  const entrar = (ev: { currentTarget: Element }) => {
    olharPara(ev.currentTarget)
    if (bom) alegrarONo()
  }
  const sair = () => olharPara(null)
  return { onPointerEnter: entrar, onPointerLeave: sair, onFocus: entrar, onBlur: sair }
}

/** O atributo como um fio de 10 nós: cada 2 pontos acendem um (até 20). Decorativo: o número está escrito. */
function MedidorDoAtributo({ valor }: { valor: number }) {
  const acesos = Math.max(0, Math.min(10, Math.round(valor / 2)))
  return (
    <span className="atributo__fio" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className={`atributo__no${i < acesos ? ' atributo__no--aceso' : ''}`} style={{ '--i': i } as CSSProperties} />
      ))}
    </span>
  )
}

/** Conquistas: as alcançadas com o nó cobre; as que faltam, tracejadas, com quanto falta. */
function Conquistas({ lista }: { lista: Conquista[] }) {
  const id = useId()
  const feitas = lista.filter((c) => c.alcancada).length
  return (
    <section className="conquistas" aria-labelledby={id}>
      <Secao id={id} titulo="Conquistas" contagem={`${feitas} de ${lista.length}`} />
      <ul className="conquistas__lista">
        {lista.map((c) => (
          <li key={c.id} className={`conquista${c.alcancada ? ' conquista--alcancada' : ''}`} tabIndex={0} {...olhado(c.alcancada)}>
            <span className="conquista__no" aria-hidden="true" />
            <span className="conquista__texto">
              <span className="t-corpo-forte">
                {c.titulo}
                <span className="visualmente-oculto">{c.alcancada ? ', alcançada' : ', ainda não'}</span>
              </span>
              <span className="t-corpo-pequeno texto-2">{c.descricao}</span>
            </span>
            {!c.alcancada && (
              <span className="conquista__falta t-numero-p texto-3">
                {c.progresso.feito} de {c.progresso.meta}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** O histórico de evolução: os últimos XP, no fio, do mais novo para o mais velho. */
function Historico({ linhas }: { linhas: LinhaDoHistorico[] }) {
  const id = useId()
  return (
    <section className="historico" aria-labelledby={id}>
      <Secao id={id} titulo="Histórico de evolução" contagem={String(linhas.length)} />
      {linhas.length === 0 ? (
        <p className="penalidades__nada t-corpo-pequeno texto-2">Ainda sem XP. Conclua uma tarefa, um bloco de Pomodoro ou uma revisão.</p>
      ) : (
        <ol className="historico__lista">
          {linhas.map((h) => (
            <li key={h.id} className={`historico__item${h.xp < 0 ? ' historico__item--perdeu' : ''}`}>
              <span className="historico__no" aria-hidden="true" />
              <span className="historico__texto">
                <span className="t-corpo">{h.titulo}</span>
                <span className="t-numero-p texto-3">{h.detalhe}</span>
              </span>
              <span className="historico__xp t-numero-p">{h.xp > 0 ? `+${h.xp}` : `− ${Math.abs(h.xp)}`} XP</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
