import { useId, useState } from 'react'
import { cronometro } from '../dados/formato'
import { Botao } from './Botao'
import { Calha, No, NoAcao, type TipoFio } from './Fio'
import { Icone } from './Icone'
import { Elo } from './Lista'
import './tarefa.css'

/** O que uma linha de tarefa mostra (calculado a partir da loja pela tela). */
export interface TarefaNaLista {
  id: string
  titulo: string
  elo: string
  motivo?: string
  /** "há 2 dias": sempre em ícone + texto, nunca só em cor. */
  atraso?: string
  /** Hora marcada ("14:30"), hora e duração ("14:30 · 1h") ou só a duração ("45 min"). */
  hora?: string
  /** Duração planejada ("1h30"): no cartão Agora, para a conta do "Faltam" ficar à vista. */
  duracao?: string
  feita: boolean
  /** "08:40" */
  feitaAs?: string
  subtarefas?: { feitas: number; total: number }
}

/** Contexto da linha: elo · motivo ou atraso. */
function Contexto({ tarefa }: { tarefa: TarefaNaLista }) {
  return (
    <span className="tarefa__contexto t-corpo-pequeno">
      <Elo>{tarefa.elo}</Elo>
      {tarefa.atraso ? (
        <>
          <span className="texto-3" aria-hidden="true">·</span>
          <span className="tarefa__atraso">
            <Icone nome="relogio" tamanho={16} />
            {tarefa.atraso}
          </span>
        </>
      ) : tarefa.motivo ? (
        <>
          <span className="texto-3" aria-hidden="true">·</span>
          <span className="texto-2">{tarefa.motivo}</span>
        </>
      ) : null}
    </span>
  )
}

interface PropsLinha {
  tarefa: TarefaNaLista
  numero?: string
  fio: TipoFio
  aoAlternar: (id: string) => void
}

/** Linha de tarefa presa ao fio, sem caixa. O nó é a caixa de marcar. */
export function LinhaTarefa({ tarefa, numero, fio, aoAlternar }: PropsLinha) {
  const { feita } = tarefa
  return (
    <li className={`tarefa${feita ? ' tarefa--feita' : ''}`} data-id={tarefa.id}>
      <Calha fio={fio}>
        <NoAcao
          estado={feita ? 'feito' : 'proximo'}
          rotulo={feita ? `Desmarcar “${tarefa.titulo}”` : `Concluir “${tarefa.titulo}”`}
          aria-pressed={feita}
          onClick={() => aoAlternar(tarefa.id)}
        />
      </Calha>
      {numero && <span className="tarefa__numero t-numero-p texto-3">{numero}</span>}
      <span className="tarefa__corpo">
        <span className={feita ? 't-corpo-forte-riscado texto-2' : 't-corpo-forte'}>{tarefa.titulo}</span>
        {!feita && <Contexto tarefa={tarefa} />}
      </span>
      <span className="tarefa__hora t-numero-p texto-2">{feita ? `feita ${tarefa.feitaAs ?? ''}` : tarefa.hora}</span>
    </li>
  )
}

/** As feitas do dia, recolhidas numa linha no fim da lista. A linha inteira abre e fecha (aria-expanded). */
export function TarefasFeitas({
  feitas,
  sozinha,
  aoAlternar,
}: {
  feitas: TarefaNaLista[]
  /** Sem pendentes acima: o fio começa aqui. */
  sozinha?: boolean
  aoAlternar: (id: string) => void
}) {
  const [aberto, setAberto] = useState(false)
  const idLista = useId()
  if (!feitas.length) return null
  return (
    <>
      <li className="tarefa tarefa--resumo">
        <Calha fio={sozinha ? (aberto ? 'inicio' : 'nenhum') : aberto ? 'continuo' : 'fim'}>
          <No estado="feito" />
        </Calha>
        <button type="button" className="feitas__alternar" aria-expanded={aberto} aria-controls={idLista} onClick={() => setAberto((a) => !a)}>
          <Icone nome={aberto ? 'chevron-baixo' : 'chevron-direita'} tamanho={16} />
          <span className="t-rotulo-medio">{feitas.length === 1 ? '1 feita' : `${feitas.length} feitas`}</span>
          <span className="t-corpo-pequeno texto-3">· {aberto ? 'recolher' : 'mostrar'}</span>
        </button>
      </li>
      {aberto && (
        <li>
          <ul id={idLista}>
            {feitas.map((t, i) => (
              <LinhaTarefa key={t.id} tarefa={t} fio={i === feitas.length - 1 ? 'fim' : 'continuo'} aoAlternar={aoAlternar} />
            ))}
          </ul>
        </li>
      )}
    </>
  )
}

function AnelProgresso({ feitas, total }: { feitas: number; total: number }) {
  const r = 6
  const c = 2 * Math.PI * r
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="anel-progresso">
      <circle cx="8" cy="8" r={r} fill="none" stroke="var(--borda-sutil)" strokeWidth="2" />
      <circle cx="8" cy="8" r={r} fill="none" stroke="var(--texto-1)" strokeWidth="2" strokeDasharray={`${(c * feitas) / Math.max(1, total)} ${c}`} transform="rotate(-90 8 8)" />
    </svg>
  )
}

interface PropsAgora {
  tarefa: TarefaNaLista
  /** Segundos restantes no bloco. */
  restanteSeg: number
  pausado: boolean
  /** Com uma proposta do assistente pedindo ação na gaveta, o Primário é dela: Concluir vira Secundário. */
  concluirSecundario?: boolean
  aoConcluir: () => void
  aoPausarOuRetomar: () => void
  aoAdiar: () => void
}

/** O cartão Agora: o único cartão do Hoje, com o único nó cobre e a ação principal (Concluir). */
export function CartaoAgora({ tarefa, restanteSeg, pausado, concluirSecundario, aoConcluir, aoPausarOuRetomar, aoAdiar }: PropsAgora) {
  const idTitulo = useId()
  return (
    <section className="agora" aria-labelledby={idTitulo}>
      <div className="agora__interno">
        <No estado="agora" />
        <div className="agora__corpo">
          <p className="t-rotulo texto-2">Agora</p>
          <h2 id={idTitulo} className="t-titulo">
            {tarefa.titulo}
          </h2>
          <p className="tarefa__contexto t-corpo-pequeno">
            <Elo>{tarefa.elo}</Elo>
            {tarefa.duracao && (
              <>
                <span className="texto-3" aria-hidden="true">·</span>
                <span className="t-numero-p texto-2">
                  {tarefa.duracao}
                  <span className="visualmente-oculto"> planejada</span>
                </span>
              </>
            )}
            {(tarefa.atraso || tarefa.motivo) && (
              <>
                <span className="texto-3" aria-hidden="true">·</span>
                {tarefa.atraso ? (
                  <span className="tarefa__atraso">
                    <Icone nome="relogio" tamanho={16} />
                    {tarefa.atraso}
                  </span>
                ) : (
                  <span className="texto-2">{tarefa.motivo}</span>
                )}
              </>
            )}
            {tarefa.subtarefas && (
              <>
                <span className="texto-3" aria-hidden="true">·</span>
                <span className="agora__sub">
                  <AnelProgresso {...tarefa.subtarefas} />
                  <span className="t-numero-p texto-2">
                    {tarefa.subtarefas.feitas} de {tarefa.subtarefas.total}
                    <span className="visualmente-oculto"> subtarefas</span>
                  </span>
                </span>
              </>
            )}
          </p>
          <p className="agora__tempo">
            <span className="t-numero-g" aria-label={`${cronometro(restanteSeg)} ${pausado ? 'restantes, pausado' : 'restantes'}`}>
              {cronometro(restanteSeg)}
            </span>
            <span className="t-legenda texto-2" aria-hidden="true">
              {pausado ? 'pausado' : 'restantes'}
            </span>
          </p>
          <div className="agora__acoes">
            <Botao tipo={concluirSecundario ? 'secundario' : 'primario'} onClick={aoConcluir}>
              Concluir
            </Botao>
            <Botao tipo="secundario" onClick={aoPausarOuRetomar}>
              {pausado ? 'Retomar' : 'Pausar'}
            </Botao>
            <Botao tipo="texto" className="agora__adiar" onClick={aoAdiar}>
              Adiar
            </Botao>
          </div>
        </div>
      </div>
    </section>
  )
}
