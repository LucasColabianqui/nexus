import { useId } from 'react'
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina'
import { CartaoNumero } from '../../componentes/CartaoNumero'
import { EstadoVazio } from '../../componentes/Estados'
import { Calha, No, type TipoFio } from '../../componentes/Fio'
import { LinhaLista, Secao } from '../../componentes/Lista'
import type { Plataforma } from '../../componentes/plataforma'
import { ProgressoBarra } from '../../componentes/Progresso'
import { atraso } from '../../dados/formato'
import { formatarXp, type Atributo, type LeituraJogador, type MissaoLida, type Penalidade } from '../../dados/jogador'
import { ONo } from './ONo'
import '../../componentes/tarefa.css'
import './jogador.css'

interface Props {
  leitura: LeituraJogador
  plataforma: Plataforma
  /** Ação do vazio das missões (vai para Tarefas). */
  aoVerTarefas?: () => void
}

const doisDigitos = (n: number) => String(n).padStart(2, '0')

function textoSequencia(dias: number): string {
  if (dias <= 0) return 'sem sequência ainda'
  return dias === 1 ? 'sequência de 1 dia' : `sequência de ${dias} dias`
}

/** A tela do Jogador a partir da leitura (a tela lê da loja; a vitrine passa leituras fixas). */
export function PainelJogador({ leitura: l, plataforma, aoVerTarefas }: Props) {
  const celular = plataforma === 'celular'
  return (
    <div className={`jogador jogador--${plataforma}`}>
      <CabecalhoPagina titulo="Jogador" plataforma={plataforma} folio={<span className={celular ? 't-corpo-pequeno' : 't-corpo'}>{l.manchete}</span>} />
      <Ficha leitura={l} celular={celular} />
      <Trilha leitura={l} />
      <div className="jogador__colunas">
        <div className="jogador__principal">
          <Missoes missoes={l.missoes} celular={celular} aoVerTarefas={aoVerTarefas} />
          <Penalidades penalidades={l.penalidades} />
        </div>
        <Atributos atributos={l.atributos} novato={l.novato} />
      </div>
    </div>
  )
}

function Ficha({ leitura: l, celular }: { leitura: LeituraJogador; celular: boolean }) {
  const id = useId()
  return (
    <section className="jogador__ficha" aria-labelledby={id}>
      <ONo tamanho={celular ? 96 : 120} className="jogador__no" />
      <div className="jogador__nivel">
        <h2 id={id} className={celular ? 't-subtitulo' : 't-titulo'}>
          Nível {l.nivel} · {l.novato ? 'o Nó acabou de chegar' : 'o Nó está firme'}
        </h2>
        <p className="t-numero-p texto-2">
          {formatarXp(l.xpNoNivel)} XP · faltam {formatarXp(l.faltam)} · {textoSequencia(l.sequencia)}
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
            <li key={m.id} className={`tarefa missao${m.feita ? ' tarefa--feita' : ''}`}>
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
          <CartaoNumero key={a.id} rotulo={a.nome} valor={String(a.valor)} detalhe={detalheAtributo(a, novato)} />
        ))}
      </div>
    </section>
  )
}
