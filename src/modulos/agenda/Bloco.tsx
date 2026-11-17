import type { CSSProperties } from 'react'
import { No } from '../../componentes/Fio'
import { Icone } from '../../componentes/Icone'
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
export function Bloco({ item, medidas: m, estilo, aoAbrir }: Props) {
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
    <li className="grade__item" style={{ top: m.alvoTopo, height: m.alvoAltura, ...estilo }}>
      <button
        type="button"
        className={`bloco bloco--${item.tipo} bloco--${m.modo}${item.origem === 'nexus' ? ' bloco--nexus' : ''}`}
        aria-label={descricaoDoItem(item)}
        title={`${item.titulo} · ${horarioDoItem(item)}`}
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
        {m.modo === 'minimo' && linha}
      </button>
    </li>
  )
}
