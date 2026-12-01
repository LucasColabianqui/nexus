import type { CSSProperties, FocusEvent, PointerEvent } from 'react'
import { No } from '../../componentes/Fio'
import { Icone } from '../../componentes/Icone'
import { duracao, paraHhmm } from '../../dados/formato'
import { descricaoDoItem, horarioDoItem, ICONE_ORIGEM, NOME_ORIGEM, partesDoHorario, type ItemDaAgenda, type Medidas } from './agendaDados'

interface Props {
  item: ItemDaAgenda
  medidas: Medidas
  /** Posição na coluna do dia (left/width em %), quando há blocos lado a lado. */
  estilo?: CSSProperties
  aoAbrir?: (item: ItemDaAgenda) => void
}

/** Altura (px) a partir da qual o bloco vira "alto": o fio com o nó do começo e o do fim (≈ 2 h na escala). */
export const ALTURA_DO_ALTO = 96

/**
 * Linhas de título que cabem no desenho (cheio): o resto vai para o horário, a origem e o respiro. `estreito`: no
 * bloco estreito (ver agenda.css) saem a linha da origem e, no bloco que não é alto, a do horário (a hora já está na
 * posição dentro da grade e no cartão do hover): o título fica com o espaço delas.
 */
function linhasDoTitulo(m: Medidas, alto: boolean, estreito = false): number {
  // Estreito, o título também aperta a linha (16 px em vez de 20): num bloco de 1 h cabem duas.
  if (estreito) return Math.max(1, Math.min(alto ? 5 : 3, Math.floor((m.altura - 16 - (alto ? 44 : 0)) / 16)))
  const livre = m.altura - 12 - (alto ? 44 : m.mostraHorario ? 18 : 0) - 16
  return Math.max(1, Math.min(alto ? 4 : 3, Math.floor(livre / 20)))
}

/** As linhas do título nos dois tamanhos (o CSS escolhe pela largura do bloco). */
const linhasEmCss = (m: Medidas, alto: boolean) =>
  ({ '--linhas': linhasDoTitulo(m, alto), '--linhas-estreito': linhasDoTitulo(m, alto, true) }) as CSSProperties

/** Estado dos nós do fio: proposta ainda não confirmada é tracejada (como no resto do app). */
const noDoItem = (i: ItemDaAgenda) => (i.tipo === 'proposta' ? 'pendente' : 'proximo')

/**
 * Agenda/Bloco. Evento (Google ou Nexus): superfície e borda sutil. Tarefa: fundo do app, borda forte e o nó.
 * Proposta do assistente ainda não confirmada: contorno tracejado, sem fundo. A origem vem escrita, com ícone.
 * O desenho segue a duração (52 px por hora); o botão em volta tem pelo menos 44 px, mesmo num bloco de 15 min.
 */
/** Largura e altura aproximadas do cartão aberto no hover, para decidir se ele abre para a esquerda ou para cima. */
const LARGURA_MAIS = 264
const ALTURA_MAIS = 200

/** O que o bloco é, escrito no topo do cartão do hover. */
function tipoDoItem(i: ItemDaAgenda): string {
  if (i.tipo === 'proposta') return `Proposta nº ${i.numeroProposta} do assistente`
  if (i.tipo === 'tarefa') return 'Tarefa'
  return i.origem === 'google' ? 'Evento · Google Calendar' : 'Evento do Nexus'
}

/**
 * O cartão que o bloco curto vira no hover (ou com o foco do teclado): cresce a partir do próprio bloco e mostra o
 * que ele esconde (o horário inteiro, o título todo, a área ou o local). Só desenho: o nome acessível já está no botão.
 */
function MaisDoBloco({ item }: { item: ItemDaAgenda }) {
  const detalhe = item.tipo === 'tarefa' ? item.area : item.tipo === 'evento' ? item.local : undefined
  return (
    <span className="bloco-mais" aria-hidden="true">
      <span className="bloco-mais__cartao">
        <span className="bloco-mais__tipo t-legenda">
          <Icone nome={ICONE_ORIGEM[item.origem]} tamanho={16} />
          {tipoDoItem(item)}
        </span>
        <span className="bloco-mais__horario t-numero-p">
          <Icone nome="relogio" tamanho={16} />
          {paraHhmm(item.inicio)}–{paraHhmm(item.fim)}
          <span className="bloco-mais__duracao">{duracao(item.fim - item.inicio)}</span>
        </span>
        <span className="bloco-mais__titulo t-rotulo">
          {item.tipo === 'tarefa' && <No estado="proximo" />}
          <span>{item.titulo}</span>
        </span>
        {detalhe && (
          <span className="bloco-mais__detalhe t-legenda">
            <Icone nome={item.tipo === 'tarefa' ? 'livro' : 'info'} tamanho={16} />
            {detalhe}
          </span>
        )}
        <span className="bloco-mais__dica t-legenda">{item.origem === 'google' ? 'Só leitura · clique para ver' : 'Clique para abrir'}</span>
      </span>
    </span>
  )
}

/** Antes de abrir o cartão: o tamanho do bloco (de onde ele cresce) e o lado que tem espaço na grade. */
function prepararMais(ev: PointerEvent<HTMLLIElement> | FocusEvent<HTMLLIElement>, m: Medidas, alto: boolean) {
  const li = ev.currentTarget
  const r = li.getBoundingClientRect()
  const caixa = li.closest('.grade__rolagem')?.getBoundingClientRect()
  const direita = Math.min(caixa?.right ?? window.innerWidth, window.innerWidth)
  const base = Math.min(caixa?.bottom ?? window.innerHeight, window.innerHeight)
  const topoDesenho = r.top + (m.topo - m.alvoTopo)
  li.style.setProperty('--bloco-l', `${r.width}px`)
  li.style.setProperty('--bloco-a', `${m.altura}px`)
  li.style.setProperty('--bloco-topo', `${m.topo - m.alvoTopo}px`)
  const esquerda = Math.max(caixa?.left ?? 0, 0)
  // O bloco alto abre o cartão ao lado, se couber (à direita; senão, à esquerda). Sem espaço dos dois lados (ex.: a
  // vista Dia numa tela estreita, com o bloco na largura toda), abre por cima do bloco, como os outros.
  const cabeDireita = r.right + LARGURA_MAIS <= direita
  const cabeEsquerda = r.left - LARGURA_MAIS >= esquerda
  const deLado = alto && (cabeDireita || cabeEsquerda)
  li.dataset.lado = deLado ? 'sim' : 'nao'
  li.dataset.abreX = deLado ? (cabeDireita ? 'direita' : 'esquerda') : r.left + LARGURA_MAIS > direita ? 'esquerda' : 'direita'
  li.dataset.abreY = topoDesenho + ALTURA_MAIS > base && topoDesenho - ALTURA_MAIS > (caixa?.top ?? 0) ? 'cima' : 'baixo'
}

export function Bloco({ item, medidas: m, estilo, aoAbrir }: Props) {
  // Todo bloco da grade ganha o cartão do hover: os curtos mostram o que escondem; os grandes, o título inteiro.
  const temMais = true
  // Bloco alto (≈ 2 h ou mais): a assinatura do Fio do Dia, um fio do começo ao fim com um nó em cada ponta.
  const alto = m.modo === 'cheio' && m.altura >= ALTURA_DO_ALTO
  const origem = (
    <span className="bloco__origem t-legenda">
      <Icone nome={ICONE_ORIGEM[item.origem]} tamanho={16} />
      <span className="bloco__corte">{NOME_ORIGEM[item.origem]}</span>
    </span>
  )
  const linha = (
    <span className="bloco__linha t-legenda-forte">
      <Icone nome={ICONE_ORIGEM[item.origem]} tamanho={16} />
      <span className="bloco__corte">{item.titulo}</span>
    </span>
  )
  return (
    <li
      className={`grade__item${temMais ? ' grade__item--mais' : ''}${alto ? ' grade__item--alto' : ''}`}
      style={{ top: m.alvoTopo, height: m.alvoAltura, ...estilo }}
      onPointerEnter={temMais ? (ev) => prepararMais(ev, m, alto) : undefined}
      onFocus={temMais ? (ev) => prepararMais(ev, m, alto) : undefined}
    >
      <button
        type="button"
        className={`bloco bloco--${item.tipo} bloco--${m.modo}${alto ? ' bloco--alto' : ''}${item.origem === 'nexus' ? ' bloco--nexus' : ''}`}
        aria-label={descricaoDoItem(item)}
        title={temMais ? undefined : `${item.titulo} · ${horarioDoItem(item)}`}
        onClick={() => aoAbrir?.(item)}
      >
        <span className="bloco__desenho" style={{ marginTop: m.topo - m.alvoTopo, height: m.altura }}>
          {alto && (
            <>
              {/* O fio do evento, com um tique a cada hora (uma régua do tempo); os nós marcam o começo e o fim. */}
              <span className="bloco__fio" aria-hidden="true" />
              <span className="bloco__ponta t-numero-p">
                <No estado={noDoItem(item)} pequeno />
                {paraHhmm(item.inicio)}
              </span>
              <span className="bloco__titulo t-rotulo">
                <span className="bloco__texto" style={linhasEmCss(m, true)}>
                  {item.titulo}
                </span>
              </span>
              {origem}
              <span className="bloco__ponta bloco__ponta--fim t-numero-p">
                <No estado={noDoItem(item)} pequeno />
                {paraHhmm(item.fim)}
                <span className="bloco__duracao">{duracao(item.fim - item.inicio)}</span>
              </span>
            </>
          )}
          {m.modo === 'cheio' && !alto && (
            <>
              {m.mostraHorario && (
                <span className="bloco__horario t-numero-p">
                  {partesDoHorario(item)[0]}
                  <span className="bloco__horario-resto">{partesDoHorario(item)[1]}</span>
                </span>
              )}
              <span className="bloco__titulo t-rotulo">
                {item.tipo === 'tarefa' && <No estado="proximo" />}
                <span className="bloco__texto" style={linhasEmCss(m, false)}>
                  {item.titulo}
                </span>
              </span>
              {origem}
            </>
          )}
          {m.modo === 'compacto' && linha}
        </span>
        {temMais && <MaisDoBloco item={item} />}
      </button>
    </li>
  )
}
