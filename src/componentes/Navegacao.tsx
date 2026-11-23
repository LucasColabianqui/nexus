import { useLayoutEffect, useRef, useState } from 'react'
import { contarNaoLidos } from '../dados/alertas'
import { useLoja } from '../dados/loja'
import { destinosFixos, gruposDeModulos } from '../dados/modulos'
import { moduloLigado } from '../dados/pequenas'
import { useAgora } from '../dados/relogio'
import { visiveis } from '../modulos/tarefas/dados'
import { Icone } from './Icone'
import { Assinatura, Simbolo } from './Marca'
import './navegacao.css'

interface PropsItem {
  id: string
  rotulo: string
  icone: string
  contagem?: number
  ativo: boolean
  /** Só o Assistente: a gaveta dele está aberta (não é a página atual; fundo neutro, sem o nó cobre). */
  aberto?: boolean
  recolhido: boolean
  aoNavegar: (id: string) => void
}

/** Item da sidebar: ativo = nó cobre no fio + fundo de acento sutil + peso 600 (forma, fundo e peso, nunca só cor). */
function ItemNav({ id, rotulo, icone, contagem, ativo, aberto, recolhido, aoNavegar }: PropsItem) {
  return (
    <li>
      <button
        type="button"
        className={`item-nav${ativo ? ' item-nav--ativo' : ''}${aberto ? ' item-nav--aberto' : ''}`}
        data-destino={id}
        aria-current={ativo ? 'page' : undefined}
        aria-expanded={aberto}
        aria-label={recolhido ? (contagem ? `${rotulo}, ${contagem}` : rotulo) : undefined}
        title={recolhido ? rotulo : undefined}
        onClick={() => aoNavegar(id)}
      >
        <Icone nome={icone} />
        {!recolhido && <span className={`item-nav__rotulo ${ativo || aberto ? 't-rotulo' : 't-rotulo-medio'}`}>{rotulo}</span>}
        {!recolhido && contagem !== undefined && <span className="t-numero-p texto-3">{contagem}</span>}
      </button>
    </li>
  )
}

interface PropsLateral {
  ativo: string
  recolhido: boolean
  sobreposta?: boolean
  /** A gaveta do assistente está aberta (o item Assistente mostra o estado "aberto"). */
  assistenteAberto?: boolean
  aoNavegar: (id: string) => void
  aoAlternarModo: () => void
}

/** Sidebar do computador: 248 px, ou trilho de 64 px recolhido. O fio corre pela borda esquerda. */
export function NavLateral({ ativo, recolhido, sobreposta, assistenteAberto = false, aoNavegar, aoAlternarModo }: PropsLateral) {
  const { estado, despachar } = useLoja()
  const agora = useAgora(60_000)
  const alertas = contarNaoLidos(estado, agora)
  // Só os módulos ligados em Configurações > Módulos; um grupo sem nenhum ligado some.
  const grupos = gruposDeModulos.map((g) => ({ ...g, modulos: g.modulos.filter((m) => moduloLigado(estado.config, m.id)) })).filter((g) => g.modulos.length > 0)
  const [fechados, setFechados] = useState<Record<string, boolean>>({})
  // O nó cobre do item ativo desliza pelo fio, do item de antes até o novo (movimento.css: data-chegou e --de-y).
  const raiz = useRef<HTMLElement>(null)
  const ultimoY = useRef<number | null>(null)
  useLayoutEffect(() => {
    const el = raiz.current?.querySelector<HTMLElement>('.item-nav--ativo')
    if (!el) {
      ultimoY.current = null
      return
    }
    const r = el.getBoundingClientRect()
    const y = r.top + r.height / 2
    if (ultimoY.current !== null && Math.abs(ultimoY.current - y) > 1) {
      el.style.setProperty('--de-y', `${Math.round(ultimoY.current - y)}px`)
      // Dois nomes de animação iguais: trocar entre eles recomeça a animação sem mexer na classe (que é do React).
      el.dataset.chegou = el.dataset.chegou === 'a' ? 'b' : 'a'
    }
    ultimoY.current = y
  }, [ativo, recolhido, fechados])
  const buscar = () => despachar({ tipo: 'ui/abrirCaptura', modo: 'busca' })
  // Tarefas abertas, contadas dos dados e com o mesmo critério da tela de Tarefas (inclusive no ?estado=vazio).
  const abertas = visiveis(estado.tarefas.itens, estado.demo).filter((t) => t.etapa !== 'concluida').length
  const item = (m: { id: string; rotulo: string; icone: string; contagem?: number }) => (
    <ItemNav
      key={m.id}
      {...m}
      contagem={m.id === 'tarefas' ? abertas || undefined : m.contagem}
      ativo={ativo === m.id}
      aberto={m.id === 'assistente' ? assistenteAberto : undefined}
      recolhido={recolhido}
      aoNavegar={aoNavegar}
    />
  )
  return (
    <nav ref={raiz} className={`nav-lateral${recolhido ? ' nav-lateral--recolhido' : ''}${sobreposta ? ' nav-lateral--sobreposta' : ''}`} aria-label="Navegação principal">
      <div className="nav-lateral__topo">
        <div className="nav-lateral__marca">
          {recolhido ? <Simbolo /> : <Assinatura />}
          {!recolhido && <BotaoCaptura />}
        </div>
        {recolhido && <BotaoCaptura />}
        {recolhido ? (
          <button type="button" className="item-nav item-nav--solto" aria-label="Buscar ou capturar (Ctrl K)" title="Buscar ou capturar (Ctrl K)" onClick={buscar}>
            <Icone nome="busca" />
          </button>
        ) : (
          <button type="button" className="nav-busca" onClick={buscar} aria-keyshortcuts="Control+K">
            <Icone nome="busca" tamanho={16} className="texto-2" />
            <span className="t-corpo texto-2">Buscar ou capturar</span>
            <kbd className="t-numero-p texto-3">Ctrl K</kbd>
          </button>
        )}
      </div>

      <div className="nav-lateral__miolo">
        <ul className="nav-lateral__lista">{destinosFixos.map(item)}</ul>
        <hr className="nav-lateral__divisor" />
        {grupos.map((g) => {
          const fechado = !!fechados[g.id]
          return (
            <div key={g.id} className="nav-lateral__grupo">
              {!recolhido && (
                <button
                  type="button"
                  className="grupo-nav t-rotulo-medio"
                  aria-expanded={!fechado}
                  onClick={() => setFechados((f) => ({ ...f, [g.id]: !fechado }))}
                >
                  <span className="grupo-nav__rotulo">{g.rotulo}</span>
                  <span className="t-numero-p texto-3">{g.modulos.length}</span>
                  <Icone nome="chevron-baixo" tamanho={16} className={fechado ? 'grupo-nav__seta--fechada' : ''} />
                </button>
              )}
              {(recolhido || !fechado) && <ul className="nav-lateral__lista">{g.modulos.map(item)}</ul>}
            </div>
          )
        })}
      </div>

      <div className="nav-lateral__rodape">
        <hr className="nav-lateral__divisor" />
        <ul className="nav-lateral__lista">
          {item({ id: 'alertas', rotulo: 'Alertas', icone: 'sino', contagem: alertas || undefined })}
          {item({ id: 'configuracoes', rotulo: 'Configurações', icone: 'engrenagem' })}
          <li>
            <button type="button" className="item-nav" onClick={aoAlternarModo} aria-label={recolhido ? 'Expandir menu' : undefined} title={recolhido ? 'Expandir menu' : undefined}>
              <Icone nome={recolhido ? 'chevron-direita' : 'chevron-esquerda'} />
              {!recolhido && <span className="item-nav__rotulo t-rotulo-medio">Recolher menu</span>}
            </button>
          </li>
        </ul>
      </div>
    </nav>
  )
}

/** O + de captura. No celular é o nó que interrompe o fio da barra inferior. */
export function BotaoCaptura({ celular }: { celular?: boolean }) {
  const { despachar } = useLoja()
  const toqueLongo = useRef<{ t?: number; disparou: boolean }>({ disparou: false })
  return (
    <button
      type="button"
      className={`captura${celular ? ' captura--celular' : ''}`}
      aria-label="Capturar"
      title="Capturar (toque longo: falar)"
      // Toque: abre a captura com o campo em foco. Toque longo (500 ms): já abre gravando.
      onPointerDown={() => {
        toqueLongo.current.disparou = false
        toqueLongo.current.t = window.setTimeout(() => {
          toqueLongo.current.disparou = true
          despachar({ tipo: 'ui/abrirCaptura', modo: 'voz' })
        }, 500)
      }}
      onPointerUp={() => window.clearTimeout(toqueLongo.current.t)}
      onPointerLeave={() => window.clearTimeout(toqueLongo.current.t)}
      onClick={() => {
        if (!toqueLongo.current.disparou) despachar({ tipo: 'ui/abrirCaptura', modo: 'digitar' })
      }}
    >
      <Icone nome="mais" tamanho={celular ? 24 : 20} />
    </button>
  )
}

/** Barra inferior do celular: Hoje, um destino fixável (Agenda), o + central, Assistente e Mais. A borda de cima é o fio. */
export function BarraInferior({ ativo, aoNavegar }: { ativo: string; aoNavegar: (id: string) => void }) {
  const { estado } = useLoja()
  // O destino fixável é a Agenda; com ela desligada, vale o primeiro módulo ligado (sem nenhum, os Alertas).
  const modulos = gruposDeModulos.flatMap((g) => g.modulos)
  const fixavel = modulos.find((m) => m.id === 'agenda' && moduloLigado(estado.config, m.id)) ??
    modulos.find((m) => moduloLigado(estado.config, m.id)) ?? { id: 'alertas', rotulo: 'Alertas', icone: 'sino' }
  const DESTINOS_CELULAR = [
    { id: 'hoje', rotulo: 'Hoje', icone: 'casa' },
    { id: fixavel.id, rotulo: fixavel.rotulo, icone: fixavel.icone },
    null,
    { id: 'assistente', rotulo: 'Assistente', icone: 'assistente' },
    { id: 'mais', rotulo: 'Mais', icone: 'grade' },
  ]
  // O que não tem destino na barra (Tarefas, Estudos, Finanças, Jogador, Alertas, Configurações…) mora em "Mais".
  const ativoNaBarra = DESTINOS_CELULAR.some((d) => d?.id === ativo) ? ativo : 'mais'
  return (
    <nav className="barra-inferior" aria-label="Navegação principal">
      {DESTINOS_CELULAR.map((d) =>
        d === null ? (
          <div key="captura" className="barra-inferior__captura">
            <BotaoCaptura celular />
          </div>
        ) : (
          <button
            key={d.id}
            type="button"
            className={`destino${ativoNaBarra === d.id ? ' destino--ativo' : ''}`}
            data-destino={d.id}
            aria-current={ativoNaBarra === d.id ? 'page' : undefined}
            onClick={() => aoNavegar(d.id)}
          >
            <Icone nome={d.icone} />
            <span className={ativoNaBarra === d.id ? 't-legenda-forte' : 't-legenda'}>{d.rotulo}</span>
          </button>
        ),
      )}
    </nav>
  )
}
