import { useState, type ReactNode } from 'react'
import { EstadoVazio } from '../../componentes/Estados'
import { Toasts } from '../../componentes/Toasts'
import { estadoInicial, ProvedorLoja, useLoja } from '../../dados/loja'
import type { EtapaTarefa, Tarefa } from '../../dados/tarefas'
import type { Ponto } from '../../ponto'
import { aplicarFiltros, casa, porEtapa, previsaoDeEntrega, visiveis, type Filtros } from './dados'
import { CaixaPrevisao, PainelDetalhe } from './Detalhe'
import { FiltrosTarefas } from './Filtros'
import { CartaoKanban, ColunaKanban, Kanban } from './Kanban'
import { GrupoDeTarefas } from './Listas'
import { useAcoesTarefas } from './usarAcoes'
import './tarefas.css'

const HOJE = '2026-11-17'
const nada = () => undefined

function Bloco({ titulo, nota, children }: { titulo: string; nota: string; children: ReactNode }) {
  return (
    <section className="vitrine-tarefas__bloco">
      <div className="vitrine-tarefas__cabecalho">
        <h2 className="t-subtitulo">{titulo}</h2>
        <p className="t-corpo-pequeno texto-2">{nota}</p>
      </div>
      {children}
    </section>
  )
}

function Caso({ legenda, largura, children }: { legenda: string; largura?: number; children: ReactNode }) {
  return (
    <figure className="vitrine-tarefas__caso" style={largura ? { width: `min(${largura}px, 100%)` } : undefined}>
      <figcaption className="t-legenda texto-3">{legenda}</figcaption>
      {children}
    </figure>
  )
}

/** Kanban de verdade, com os dados do Figma numa loja só dele (mover, arrastar e desfazer não mexem no app). */
function KanbanAoVivo({ celular }: { celular: boolean }) {
  const { estado } = useLoja()
  const acoes = useAcoesTarefas()
  const [etapa, setEtapa] = useState<EtapaTarefa>('andamento')
  const [filtros, setFiltros] = useState<Filtros>({ projeto: 'Site da padaria', prazo: 'semana' })
  const todas = visiveis(estado.tarefas.itens)
  const filtradas = aplicarFiltros(todas, filtros, HOJE)
  return (
    <div className="vitrine-tarefas__kanban">
      <FiltrosTarefas filtros={filtros} aoMudar={setFiltros} tarefas={todas} hoje={HOJE} resultado={filtradas.length} celular={celular} />
      <Kanban
        tarefas={filtradas}
        hoje={HOJE}
        celular={celular}
        comFiltros
        etapaCelular={etapa}
        aoTrocarEtapaCelular={setEtapa}
        aoMover={acoes.mover}
        aoRemover={acoes.remover}
        aoCriar={(titulo, e) => acoes.criar({ titulo, area: 'Freela', projeto: 'Site da padaria' }, e)}
        visivel={(t) => casa(t, filtros, HOJE)}
      />
    </div>
  )
}

/**
 * Vitrine de Tarefas (#/vitrine/tarefas): os estados do Figma com dados fixos (terça, 17/11).
 * Cartão (Padrão, Atrasado, Arrastando), colunas, filtros, o quadro ao vivo (computador e celular), a previsão,
 * o Detalhe e os estados Sem tarefas e Calendário (v1.1).
 */
export function VitrineTarefas({ ponto }: { ponto: Ponto }) {
  const itens = estadoInicial('cheio').tarefas.itens
  const por = (id: string) => itens.find((t) => t.id === id)!
  const padaria = porEtapa(aplicarFiltros(visiveis(itens), { projeto: 'Site da padaria', prazo: 'semana' }, HOJE))
  const sobre = por('t-padaria-sobre')
  const semPassos: Tarefa = { ...por('t-padaria-wireframe') }
  return (
    <div className="vitrine-tarefas">
      <header className="vitrine-tarefas__cabecalho">
        <h1 className="t-display">Tarefas · vitrine</h1>
        <p className="t-corpo texto-2">Estados do módulo com os dados de exemplo (terça, 17/11). Nada aqui muda os dados do app.</p>
      </header>

      <Bloco titulo="Kanban/Cartão" nota="Sem caixa: os cartões se separam por fio de 1 px. Atrasado em ícone + texto. Arrastando: superfície 2, borda forte e sombra Flutuante, sem girar. O ⋯ aparece no hover e no foco.">
        <div className="vitrine-tarefas__grade">
          {(
            [
              ['Padrão', por('t-padaria-wireframe'), false],
              ['Atrasado', por('t-fisica'), false],
              ['Arrastando', por('t-padaria-fotos'), true],
            ] as const
          ).map(([legenda, t, arrastando]) => (
            <Caso key={legenda} legenda={legenda} largura={304}>
              <div className="kanban-coluna">
                <ul className="kanban-coluna__lista">
                  <CartaoKanban tarefa={t} hoje={HOJE} arrastando={arrastando} aoMover={nada} aoRemover={nada} />
                </ul>
              </div>
            </Caso>
          ))}
        </div>
      </Bloco>

      <Bloco titulo="Kanban/Coluna" nota="Nó da etapa (vazado, o do agora e cheio), nome, contagem em mono e o + para criar ali. Coluna vazia diz o porquê.">
        <div className="vitrine-tarefas__grade">
          {(['pendente', 'andamento', 'concluida'] as const).map((e) => (
            <Caso key={e} legenda={e} largura={304}>
              <ColunaKanban etapa={e} tarefas={padaria[e]} hoje={HOJE} aoMover={nada} aoRemover={nada} />
            </Caso>
          ))}
          <Caso legenda="vazia com filtros" largura={304}>
            <ColunaKanban etapa="pendente" tarefas={[]} hoje={HOJE} comFiltros aoMover={nada} aoRemover={nada} />
          </Caso>
        </div>
      </Bloco>

      <Bloco titulo="Quadro ao vivo" nota="Arraste (ponteiro; no toque, segure parado), ou use o ⋯ → Mover para. O aviso falado e o toast com Desfazer saem a cada mudança. Os filtros abrem menus com a contagem de cada opção.">
        <ProvedorLoja demo="cheio">
          <Caso legenda={ponto === 'celular' ? 'Celular: uma etapa por vez' : 'Computador'}>
            <KanbanAoVivo celular={ponto === 'celular'} />
          </Caso>
          <Toasts />
        </ProvedorLoja>
      </Bloco>

      <Bloco titulo="Previsão de entrega" nota="Mediana e a mais demorada das parecidas (14 dias) × o que falta dos passos. Ver previsaoDeEntrega em dados.ts.">
        <div className="vitrine-tarefas__grade">
          <Caso legenda="com parecidas (Figma)" largura={520}>
            <CaixaPrevisao previsao={previsaoDeEntrega(sobre, itens, HOJE)} prazo={sobre.prazo} />
          </Caso>
          <Caso legenda="pelo ritmo geral" largura={520}>
            <CaixaPrevisao previsao={previsaoDeEntrega(por('t-jantar'), itens, HOJE)} prazo={por('t-jantar').prazo} />
          </Caso>
          <Caso legenda="sem histórico" largura={520}>
            <CaixaPrevisao previsao={undefined} />
          </Caso>
        </div>
      </Bloco>

      <Bloco titulo="Detalhe" nota="Concluir é a ação principal; Iniciar foco chega na v1.1, com o motivo ao lado. Passos marcáveis e Quando e onde.">
        <div className="vitrine-tarefas__grade vitrine-tarefas__grade--detalhe">
          <Caso legenda="Lista do projeto (selecionada)" largura={456}>
            <GrupoDeTarefas titulo="Site da padaria" tarefas={[...padaria.andamento, ...padaria.pendente]} hoje={HOJE} selecionada="t-padaria-sobre" />
          </Caso>
          <Caso legenda="Computador" largura={640}>
            <PainelDetalhe tarefa={sobre} todas={itens} hoje={HOJE} aoMover={nada} aoReagendar={nada} aoRemover={nada} aoAlternarPasso={nada} />
          </Caso>
          <Caso legenda="Sem passos nem horário" largura={640}>
            <PainelDetalhe tarefa={semPassos} todas={itens} hoje={HOJE} aoMover={nada} aoReagendar={nada} aoRemover={nada} aoAlternarPasso={nada} />
          </Caso>
          <Caso legenda="Concluída" largura={640}>
            <PainelDetalhe tarefa={por('t-padaria-contrato')} todas={itens} hoje={HOJE} aoMover={nada} aoReagendar={nada} aoRemover={nada} aoAlternarPasso={nada} />
          </Caso>
        </div>
      </Bloco>

      <Bloco titulo="Estados" nota="Sem tarefas (?estado=vazio) e a aba Calendário, que chega na v1.1.">
        <div className="vitrine-tarefas__grade">
          <Caso legenda="Sem tarefas" largura={520}>
            <EstadoVazio
              tipo="vazio"
              titulo="Nenhuma tarefa aberta"
              descricao="Tudo o que você capturar com + ou Ctrl K aparece aqui. Também dá para pedir ao assistente: “cria as tarefas do trabalho de Física”."
              acao="Capturar tarefa"
              aoAgir={nada}
            />
          </Caso>
          <Caso legenda="Calendário (v1.1)" largura={520}>
            <EstadoVazio
              tipo="vazio"
              titulo="O calendário do mês chega na v1.1"
              descricao="Por enquanto, as tarefas com horário aparecem na Agenda, ao lado dos compromissos, e os prazos ficam no Kanban e na Lista."
              acao="Abrir a Agenda"
              aoAgir={nada}
            />
          </Caso>
        </div>
      </Bloco>
    </div>
  )
}
