import { Botao } from '../../componentes/Botao'
import { Icone } from '../../componentes/Icone'
import type { Tarefa } from '../../dados/tarefas'
import { CHAVES, contarSemFiltro, NOME_FILTRO, opcoesDe, rotuloDoChip, temFiltro, type ChaveFiltro, type Filtros } from './dados'
import { Menu } from './Menu'
import '../../componentes/escolha.css'

interface Props {
  filtros: Filtros
  aoMudar: (f: Filtros) => void
  /** Todas as tarefas que o módulo mostra (as contagens saem delas). */
  tarefas: readonly Tarefa[]
  hoje: string
  /** Quantas aparecem com os filtros ligados. */
  resultado: number
  celular?: boolean
}

/**
 * Filtros em chips: Projeto, Status, Prioridade, Área e Prazo. Cada chip abre um menu com as opções e a contagem de
 * cada uma (quantas tarefas ficam, mantendo os outros filtros); o chip ligado mostra a escolha, o visto e quantas
 * tarefas ela deixa. "Limpar filtros" desliga todos. O chip usa o desenho do Chip compartilhado, mas é um botão de
 * menu (aria-haspopup e aria-expanded), por isso a marcação fica aqui.
 */
export function FiltrosTarefas({ filtros, aoMudar, tarefas, hoje, resultado, celular }: Props) {
  const ligar = (chave: ChaveFiltro, valor: string | undefined) => {
    const novo: Filtros = { ...filtros }
    if (valor === undefined) delete novo[chave]
    else (novo as Record<string, string>)[chave] = valor
    aoMudar(novo)
  }
  return (
    <div className={`tarefas-filtros${celular ? ' tarefas-filtros--celular' : ''}`} role="group" aria-label="Filtros">
      {CHAVES.map((chave) => {
        const valor = filtros[chave]
        const sel = valor !== undefined
        const opcoes = opcoesDe(chave, tarefas, filtros, hoje)
        const rotulo = rotuloDoChip(chave, valor)
        return (
          <Menu
            key={chave}
            rotulo={`Filtrar por ${NOME_FILTRO[chave].toLowerCase()}`}
            alinhar="inicio"
            celular={celular}
            grupos={[
              {
                itens: [
                  { id: 'todos', rotulo: 'Todos', marcado: !sel, contagem: contarSemFiltro(tarefas, filtros, hoje, chave), aoEscolher: () => ligar(chave, undefined) },
                  ...opcoes.map((o) => ({ id: o.valor, rotulo: o.rotulo, contagem: o.contagem, marcado: valor === o.valor, aoEscolher: () => ligar(chave, o.valor) })),
                ],
              },
            ]}
            gatilho={(p) => (
              <button type="button" className={`chip${sel ? ' chip--selecionado' : ''}`} aria-label={sel ? `${rotulo}, ${resultado} ${resultado === 1 ? 'tarefa' : 'tarefas'}` : rotulo} {...p}>
                <span className="chip__pilula">
                  {sel && <Icone nome="visto" tamanho={16} />}
                  <span className={sel ? 't-rotulo' : 't-rotulo-medio'}>{rotulo}</span>
                  {sel && (
                    <span className="t-numero-p texto-3">{resultado}</span>
                  )}
                </span>
              </button>
            )}
          />
        )
      })}
      {temFiltro(filtros) && (
        <Botao tipo="texto" onClick={() => aoMudar({})}>
          Limpar filtros
        </Botao>
      )}
    </div>
  )
}
