import { useId } from 'react'
import { Botao } from '../../componentes/Botao'
import { EstadoVazio } from '../../componentes/Estados'
import { Icone } from '../../componentes/Icone'
import { Secao } from '../../componentes/Lista'
import { LinhaTarefa, TarefasFeitas } from '../../componentes/Tarefa'
import type { Tarefa } from '../../dados/tarefas'
import type { Estado } from '../../dados/loja'
import { lerHoje, naLista } from '../../telas/hojeDados'
import { aberta, descricaoDaLinha, eloDe, porPrazo } from './dados'

/** Linha da lista (Lista/Linha): abre o Detalhe. Selecionada = superfície 2 e contorno em borda forte. */
export function LinhaDaTarefa({ tarefa: t, hoje, selecionada }: { tarefa: Tarefa; hoje: string; selecionada?: boolean }) {
  return (
    <li>
      <a
        href={`#/tarefas/${encodeURIComponent(t.id)}`}
        className={`linha-lista tarefas-linha${selecionada ? ' tarefas-linha--selecionada' : ''}${aberta(t) ? '' : ' tarefas-linha--feita'}`}
        aria-current={selecionada ? 'page' : undefined}
      >
        <Icone nome="lista" className="texto-2" />
        <span className="linha-lista__texto">
          <span className="t-corpo-forte">{t.titulo}</span>
          <span className="t-corpo-pequeno texto-2">{descricaoDaLinha(t, hoje)}</span>
        </span>
        <Icone nome="chevron-direita" className="texto-2" />
      </a>
    </li>
  )
}

/** Um grupo da lista (o projeto, ou a área): seção com a contagem e as linhas. */
export function GrupoDeTarefas({ titulo, tarefas, hoje, selecionada, contagem }: { titulo: string; tarefas: readonly Tarefa[]; hoje: string; selecionada?: string; contagem?: string }) {
  const id = useId()
  return (
    <section className="tarefas-grupo" aria-labelledby={id}>
      <Secao id={id} titulo={titulo} contagem={contagem ?? String(tarefas.length)} />
      <ul className="tarefas-lista">
        {tarefas.map((t) => (
          <LinhaDaTarefa key={t.id} tarefa={t} hoje={hoje} selecionada={t.id === selecionada} />
        ))}
      </ul>
    </section>
  )
}

/** Agrupa por projeto (ou área) em ordem alfabética; dentro, as abertas por prazo e depois as concluídas. */
export function agrupar(tarefas: readonly Tarefa[]): [string, Tarefa[]][] {
  const grupos = new Map<string, Tarefa[]>()
  for (const t of tarefas) grupos.set(eloDe(t), [...(grupos.get(eloDe(t)) ?? []), t])
  return [...grupos.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
    .map(([g, ts]) => [g, [...ts.filter(aberta).sort(porPrazo), ...ts.filter((t) => !aberta(t)).sort(porPrazo)]])
}

/** Aba Lista: todas as tarefas (com os filtros), agrupadas por projeto ou área. */
export function AbaLista({ tarefas, hoje, comFiltros, aoLimpar }: { tarefas: readonly Tarefa[]; hoje: string; comFiltros: boolean; aoLimpar: () => void }) {
  if (!tarefas.length) {
    return (
      <div className="tarefas-sem-resultado">
        <p className="t-corpo texto-2">{comFiltros ? 'Nenhuma tarefa com estes filtros.' : 'Nenhuma tarefa.'}</p>
        {comFiltros && (
          <Botao tipo="secundario" onClick={aoLimpar}>
            Limpar filtros
          </Botao>
        )}
      </div>
    )
  }
  return (
    <div className="tarefas-grupos">
      {agrupar(tarefas).map(([g, ts]) => (
        <GrupoDeTarefas key={g} titulo={g} tarefas={ts} hoje={hoje} contagem={`${ts.filter(aberta).length} de ${ts.length}`} />
      ))}
    </div>
  )
}

/**
 * Aba Hoje: a mesma lista "Para hoje" do Hoje (mesma fatia e mesma ordem do assistente), com o agora no topo.
 * Concluir ou reabrir aqui sai com toast e Desfazer.
 */
export function AbaHoje({ estado, agora, aoAlternar, aoAbrirHoje }: { estado: Estado; agora: Date; aoAlternar: (t: Tarefa) => void; aoAbrirHoje: () => void }) {
  const id = useId()
  const { hoje, doDia, agora: tAgora, pendentes, feitas } = lerHoje(estado, agora)
  const lista = tAgora ? [tAgora, ...pendentes] : pendentes
  if (!doDia.length) {
    return <EstadoVazio tipo="vazio" titulo="Nada para hoje ainda" descricao="O Hoje monta a lista do dia com você ou com o assistente. As tarefas que entrarem lá aparecem aqui." acao="Abrir o Hoje" aoAgir={aoAbrirHoje} />
  }
  const alternar = (tid: string) => {
    const t = doDia.find((x) => x.id === tid)
    if (t) aoAlternar(t)
  }
  return (
    <section className="tarefas-hoje" aria-labelledby={id}>
      <Secao id={id} titulo="Para hoje" contagem={`${feitas.length} de ${doDia.length}`} />
      {lista.length > 0 && <p className="t-corpo-pequeno texto-2 tarefas-hoje__ordem">Ordem do assistente: prazos primeiro, depois o que cabe entre os compromissos.</p>}
      <ul className="tarefas-hoje__lista">
        {lista.map((t, i) => (
          <LinhaTarefa
            key={t.id}
            tarefa={{ ...naLista(t, hoje), motivo: t === tAgora ? 'em andamento agora' : naLista(t, hoje).motivo }}
            numero={String(i + 1).padStart(2, '0')}
            fio={i === 0 ? 'inicio' : 'continuo'}
            aoAlternar={alternar}
          />
        ))}
        <TarefasFeitas feitas={feitas.map((t) => naLista(t, hoje))} sozinha={lista.length === 0} aoAlternar={alternar} />
      </ul>
      <Botao tipo="texto" icone="seta-direita" onClick={aoAbrirHoje}>
        Abrir o Hoje
      </Botao>
    </section>
  )
}
