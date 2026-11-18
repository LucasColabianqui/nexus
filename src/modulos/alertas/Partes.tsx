import { useId } from 'react'
import { Aviso } from '../../componentes/Aviso'
import { EstadoVazio, Esqueleto } from '../../componentes/Estados'
import { Icone } from '../../componentes/Icone'
import { Secao } from '../../componentes/Lista'
import type { AlertaNaTela, Filtro, GrupoAlertas } from './leitura'

/**
 * Linha de alerta (Lista/Linha do Figma): ícone, título, descrição e a hora em mono. Toca para ir ao módulo.
 * Não lido: título em peso 600 e um nó cheio no canto do ícone (forma, não só cor), com "Não lido" para o leitor de tela.
 */
export function LinhaAlerta({ alerta, aoAbrir }: { alerta: AlertaNaTela; aoAbrir: (a: AlertaNaTela) => void }) {
  return (
    <li>
      <button type="button" className={`linha-lista alerta${alerta.lido ? '' : ' alerta--nao-lido'}`} onClick={() => aoAbrir(alerta)}>
        <span className="alerta__icone">
          <Icone nome={alerta.icone} className="texto-2" />
          {!alerta.lido && <span className="alerta__marca" aria-hidden="true" />}
        </span>
        <span className="linha-lista__texto">
          <span className={alerta.lido ? 't-corpo alerta__titulo' : 't-corpo-forte alerta__titulo'}>
            {!alerta.lido && <span className="visualmente-oculto">Não lido: </span>}
            {alerta.titulo}
          </span>
          <span className="t-corpo-pequeno texto-2">{alerta.descricao}</span>
        </span>
        <time className="alerta__quando t-numero-p texto-2" dateTime={alerta.quandoIso}>
          {alerta.quando}
        </time>
      </button>
    </li>
  )
}

function GrupoDeAlertas({ grupo, aoAbrir }: { grupo: GrupoAlertas; aoAbrir: (a: AlertaNaTela) => void }) {
  const id = useId()
  return (
    <section className="alertas__grupo" aria-labelledby={id}>
      <Secao id={id} titulo={grupo.titulo} contagem={String(grupo.alertas.length)} />
      <ul className="alertas__linhas">
        {grupo.alertas.map((a) => (
          <LinhaAlerta key={a.id} alerta={a} aoAbrir={aoAbrir} />
        ))}
      </ul>
    </section>
  )
}

/** A lista agrupada em Hoje e Esta semana. */
export function ListaAlertas({ grupos, aoAbrir }: { grupos: GrupoAlertas[]; aoAbrir: (a: AlertaNaTela) => void }) {
  return (
    <div className="alertas__lista">
      {grupos.map((g) => (
        <GrupoDeAlertas key={g.id} grupo={g} aoAbrir={aoAbrir} />
      ))}
    </div>
  )
}

/**
 * Sem nada para mostrar. Sem alerta na semana: "Nada novo", com a volta ao Hoje. Com alertas, mas nenhum no filtro:
 * "Tudo lido" (Não lidos) ou "Nenhum lembrete" (Lembretes), com "Ver todos".
 */
export function SemAlertas({ filtro, total, aoVoltar, aoVerTodos }: { filtro: Filtro; total: number; aoVoltar: () => void; aoVerTodos: () => void }) {
  if (total === 0 || filtro === 'todos') {
    return (
      <EstadoVazio
        tipo="vazio"
        titulo="Nada novo"
        descricao="Contas perto de vencer, provas da semana, tarefas atrasadas e envelopes no limite aparecem aqui."
        acao="Voltar para o Hoje"
        aoAgir={aoVoltar}
      />
    )
  }
  if (filtro === 'naoLidos') {
    return (
      <EstadoVazio
        tipo="concluido"
        titulo="Tudo lido"
        descricao={total === 1 ? 'O alerta desta semana já foi visto.' : `Os ${total} alertas desta semana já foram vistos.`}
        acao="Ver todos"
        aoAgir={aoVerTodos}
      />
    )
  }
  return (
    <EstadoVazio
      tipo="vazio"
      titulo="Nenhum lembrete"
      descricao="Lembretes são as contas, provas e tarefas com data. Nada vence nos próximos dias."
      acao="Ver todos"
      aoAgir={aoVerTodos}
    />
  )
}

/** Erro de integração (tópico 2): a Agenda não responde, e as provas vêm do que estava salvo. */
export function AvisoAgendaAlertas({ salvoAs, desconectada, aoAbrirAgenda }: { salvoAs?: string; desconectada: boolean; aoAbrirAgenda: () => void }) {
  return (
    <Aviso
      tom="alerta"
      titulo={desconectada ? 'Google Calendar desconectado' : 'Google Calendar sem resposta'}
      descricao={
        salvoAs
          ? `As provas daqui vêm do que estava salvo às ${salvoAs}. Uma prova marcada depois disso ainda não aparece.`
          : 'As provas daqui vêm do que estava salvo. Uma prova marcada depois disso ainda não aparece.'
      }
      acao="Abrir Agenda"
      aoAgir={aoAbrirAgenda}
    />
  )
}

/** Passaram 10 s carregando (tópico 2): o erro, com Tentar de novo. */
export function ErroAlertas({ aoTentar }: { aoTentar: () => void }) {
  return (
    <EstadoVazio
      tipo="erro"
      titulo="Alertas não carregou"
      descricao="Passaram 10 segundos sem resposta. Nada foi marcado como lido: os alertas continuam como estavam."
      acao="Tentar de novo"
      aoAgir={aoTentar}
    />
  )
}

/** Carregando: os nomes dos grupos não são conhecidos ainda; só linhas em superfície 2. */
export function EsqueletoAlertas({ celular }: { celular: boolean }) {
  return (
    <div className="alertas__lista">
      <Esqueleto tipo="texto" />
      <Esqueleto tipo="linha" quantidade={celular ? 4 : 5} />
    </div>
  )
}
