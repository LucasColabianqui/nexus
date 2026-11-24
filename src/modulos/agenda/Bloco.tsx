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

/** Linhas de título que cabem no desenho (cheio): o resto vai para o horário, a origem e o respiro. */
function linhasDoTitulo(m: Medidas): number {
  const livre = m.altura - 12 - (m.mostraHorario ? 18 : 0) - 16
  return Math.max(1, Math.min(3, Math.floor(livre / 20)))
}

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
function prepararMais(ev: PointerEvent<HTMLLIElement> | FocusEvent<HTMLLIElement>, m: Medidas) {
  const li = ev.currentTarget
  const r = li.getBoundingClientRect()
  const caixa = li.closest('.grade__rolagem')?.getBoundingClientRect()
  const direita = Math.min(caixa?.right ?? window.innerWidth, window.innerWidth)
  const base = Math.min(caixa?.bottom ?? window.innerHeight, window.innerHeight)
  const topoDesenho = r.top + (m.topo - m.alvoTopo)
  li.style.setProperty('--bloco-l', `${r.width}px`)
  li.style.setProperty('--bloco-a', `${m.altura}px`)
  li.style.setProperty('--bloco-topo', `${m.topo - m.alvoTopo}px`)
  li.dataset.abreX = r.left + LARGURA_MAIS > direita ? 'esquerda' : 'direita'
  li.dataset.abreY = topoDesenho + ALTURA_MAIS > base && topoDesenho - ALTURA_MAIS > (caixa?.top ?? 0) ? 'cima' : 'baixo'
}

export function Bloco({ item, medidas: m, estilo, aoAbrir }: Props) {
  // Bloco que esconde algo (uma linha só, ou sem a linha de horário) ganha o cartão do hover.
  const temMais = m.modo === 'compacto' || !m.mostraHorario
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
      className={`grade__item${temMais ? ' grade__item--mais' : ''}`}
      style={{ top: m.alvoTopo, height: m.alvoAltura, ...estilo }}
      onPointerEnter={temMais ? (ev) => prepararMais(ev, m) : undefined}
      onFocus={temMais ? (ev) => prepararMais(ev, m) : undefined}
    >
      <button
        type="button"
        className={`bloco bloco--${item.tipo} bloco--${m.modo}${item.origem === 'nexus' ? ' bloco--nexus' : ''}`}
        aria-label={descricaoDoItem(item)}
        title={temMais ? undefined : `${item.titulo} · ${horarioDoItem(item)}`}
        onClick={() => aoAbrir?.(item)}
      >
        <span className="bloco__desenho" style={{ marginTop: m.topo - m.alvoTopo, height: m.altura }}>
          {m.modo === 'cheio' && (
            <>
              {m.mostraHorario && (
                <span className="bloco__horario t-numero-p">
                  {partesDoHorario(item)[0]}
                  <span className="bloco__horario-resto">{partesDoHorario(item)[1]}</span>
                </span>
              )}
              <span className="bloco__titulo t-rotulo">
                {item.tipo === 'tarefa' && <No estado="proximo" />}
                <span className="bloco__texto" style={{ WebkitLineClamp: linhasDoTitulo(m) }}>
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
