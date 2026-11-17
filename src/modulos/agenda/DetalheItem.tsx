import { Botao } from '../../componentes/Botao'
import { No } from '../../componentes/Fio'
import { Icone } from '../../componentes/Icone'
import type { Plataforma } from '../../componentes/plataforma'
import { dataLonga, duracao, paraHhmm } from '../../dados/formato'
import type { Tarefa } from '../../dados/tarefas'
import { type ItemDaAgenda } from './agendaDados'

interface Props {
  item: ItemDaAgenda
  /** Tarefa ligada ao evento (a agenda mostra só o evento) ou a própria tarefa do bloco. */
  tarefa?: Tarefa
  plataforma: Plataforma
  aoAbrirTarefa?: (id: string) => void
  aoEditar?: () => void
  aoExcluir?: () => void
  aoVerProposta?: () => void
}

/**
 * O que se sabe de um bloco da agenda. Evento do Google: "do Google Calendar · só leitura", sem Editar nem Excluir.
 * Evento do Nexus: Editar e Excluir (com Desfazer no aviso). Tarefa: abre em Tarefas. Proposta: abre no assistente.
 */
export function DetalheItem({ item, tarefa, plataforma, aoAbrirTarefa, aoEditar, aoExcluir, aoVerProposta }: Props) {
  const quando = `${dataLonga(item.data)} · ${paraHhmm(item.inicio)}–${paraHhmm(item.fim)} · ${duracao(item.fim - item.inicio)}`
  const celular = plataforma === 'celular'

  return (
    <div className="detalhe-agenda">
      <dl className="detalhe-agenda__dados">
        <div>
          <dt className="t-legenda texto-3">Quando</dt>
          <dd className="t-numero-p">{quando}</dd>
        </div>
        {item.local && (
          <div>
            <dt className="t-legenda texto-3">Onde</dt>
            <dd className="t-corpo">{item.local}</dd>
          </div>
        )}
        {item.area && (
          <div>
            <dt className="t-legenda texto-3">Vínculo</dt>
            <dd className="t-corpo">{item.area}</dd>
          </div>
        )}
      </dl>

      {item.origem === 'google' && (
        <div className="detalhe-agenda__origem">
          <p className="t-rotulo">
            <Icone nome="cadeado" tamanho={16} />
            do Google Calendar · só leitura
          </p>
          <p className="t-corpo-pequeno texto-2">Na v1 o Nexus só lê o Google Calendar. Para mudar ou apagar este evento, use o Google Calendar.</p>
        </div>
      )}
      {item.origem === 'nexus' && (
        <div className="detalhe-agenda__origem">
          <p className="t-rotulo">
            <Icone nome="calendario" tamanho={16} />
            criado no Nexus
          </p>
          <p className="t-corpo-pequeno texto-2">Fica só no Nexus: não vai para o Google Calendar.</p>
        </div>
      )}
      {item.tipo === 'tarefa' && (
        <div className="detalhe-agenda__origem">
          <p className="t-rotulo">
            <Icone nome="lista" tamanho={16} />
            tarefa com hora marcada
          </p>
          <p className="t-corpo-pequeno texto-2">Para mudar o horário ou concluir, abra a tarefa.</p>
        </div>
      )}
      {item.tipo === 'proposta' && (
        <div className="detalhe-agenda__origem">
          <p className="t-rotulo">
            <No estado="pendente" pequeno />
            Proposta nº {item.numeroProposta} do assistente · ainda não confirmada
          </p>
          <p className="t-corpo-pequeno texto-2">Nada muda na sua agenda antes de você confirmar a proposta.</p>
        </div>
      )}

      {tarefa && item.tipo === 'evento' && (
        <div className="detalhe-agenda__ligada">
          <p className="t-corpo-pequeno texto-2">Tarefa ligada a este evento</p>
          <p className="t-corpo-forte">{tarefa.titulo}</p>
        </div>
      )}

      <div className={`detalhe-agenda__acoes${celular ? ' detalhe-agenda__acoes--celular' : ''}`}>
        {item.origem === 'nexus' && aoExcluir && (
          <Botao tipo="texto" icone="lixeira" onClick={aoExcluir}>
            Excluir
          </Botao>
        )}
        {item.origem === 'nexus' && aoEditar && (
          <Botao tipo="secundario" icone="lapis" onClick={aoEditar}>
            Editar
          </Botao>
        )}
        {tarefa && aoAbrirTarefa && (
          <Botao tipo="secundario" icone="seta-direita" onClick={() => aoAbrirTarefa(tarefa.id)}>
            Abrir a tarefa
          </Botao>
        )}
        {item.tipo === 'proposta' && aoVerProposta && (
          <Botao tipo="secundario" icone="assistente" onClick={aoVerProposta}>
            Ver no assistente
          </Botao>
        )}
      </div>
    </div>
  )
}
