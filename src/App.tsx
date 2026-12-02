import { Component, useEffect, useRef, type ReactNode } from 'react'
import { TelaAcesso } from './acesso/TelaAcesso'
import { useAparencia } from './aparencia'
import { TelaAssistente } from './assistente/TelaAssistente'
import { Botao } from './componentes/Botao'
import { EstadoVazio } from './componentes/Estados'
import { acessoDeContaNova, precisaDeAcesso } from './dados/acesso'
import { agora, isoData } from './dados/formato'
import { Gravador } from './dados/Gravador'
import { SincronizadorGoogle } from './google/cliente'
import { estadoInicial, ProvedorLoja, useLoja, type Estado } from './dados/loja'
import { rotuloDe } from './dados/modulos'
import { moduloLigado } from './dados/pequenas'
import { DIAS_NA_LIXEIRA } from './dados/tarefas'
import { guardadoAgora, guardadoComoEsta, pagina, pediuExemplo, pedirExemploNaProximaCarga, persistenciaAtiva, porDeLado, type Persistencia } from './dados/persistencia'
import type { Demo } from './dados/tipos'
import { usePonto } from './ponto'
import { useRota } from './rotas'
import { baixarArquivo, Configuracoes } from './telas/Configuracoes'
import { Hoje } from './telas/Hoje'
import { Mais } from './telas/Mais'
import { Moldura } from './telas/Moldura'
import { ModoFoco } from './modulos/tarefas/ModoFoco'
import { VigiaDoDia } from './telas/VigiaDoDia'
import { TelaAgenda } from './modulos/agenda/TelaAgenda'
import { TelaAlertas } from './modulos/alertas/TelaAlertas'
import { TelaEstudos } from './modulos/estudos/TelaEstudos'
import { VigiaPomodoro } from './modulos/estudos/pomodoro'
import { VigiaMomentos } from './momentos/Momentos'
import { cofre, limparMarcados } from './modulos/estudos/materiais/cofre'
import { TelaFinancas } from './modulos/financas/TelaFinancas'
import { TelaJogador } from './modulos/jogador/TelaJogador'
import { TelaTarefas } from './modulos/tarefas/TelaTarefas'
import type { ComponentType } from 'react'
import type { Ponto } from './ponto'
import { Vitrine } from './vitrine'

/** Telas dos módulos da v1 (cada uma cuida das próprias sub-rotas: #/tarefas/kanban, #/estudos/pomodoro…). */
const MODULOS: Record<string, ComponentType<{ ponto: Ponto }>> = {
  tarefas: TelaTarefas,
  agenda: TelaAgenda,
  estudos: TelaEstudos,
  financas: TelaFinancas,
  jogador: TelaJogador,
}

const DEMOS: Demo[] = ['cheio', 'vazio', 'concluido', 'carregando', 'erro']

/** Dados de demonstração: ?estado=cheio|vazio|concluido|carregando|erro (padrão: cheio). */
function demoDaUrl(): Demo {
  const e = new URLSearchParams(window.location.search).get('estado') as Demo | null
  return e && DEMOS.includes(e) ? e : 'cheio'
}

/**
 * Aparelho novo (nada guardado neste navegador): em vez de abrir "dentro" com os dados de exemplo, começa em Entrar e
 * segue para o onboarding, onde a pessoa escolhe começar vazio (o padrão) ou com o exemplo. Até lá nada é gravado.
 */
function contaNova(): Estado {
  const e = estadoInicial('cheio')
  // "Voltar aos dados de exemplo" acabou de apagar tudo: volta ao exemplo, já dentro, como o botão promete.
  if (pediuExemplo()) return e
  return { ...e, acesso: acessoDeContaNova() }
}

/**
 * `persistencia` vem do main.tsx: com ela ativa, a loja começa do que está guardado neste navegador e o Gravador
 * grava cada mudança. Sem ela (testes, ?estado= e ?acesso=), tudo fica só na memória, como antes.
 */
export function App({ persistencia }: { persistencia?: Persistencia }) {
  return (
    <Socorro ativa={persistencia?.ativa}>
      {/* Com a persistência ativa, a loja começa do guardado mais novo: se o app for montado de novo (o Vite, ao editar
          o código), não volta ao que foi lido ao abrir a página. */}
      <ProvedorLoja demo={demoDaUrl()} inicial={persistencia?.ativa ? () => guardadoAgora() ?? persistencia.inicial ?? (persistencia.ilegivel ? undefined : contaNova()) : persistencia?.inicial}>
        {persistencia?.ativa && <Gravador ilegivel={persistencia.ilegivel} incompletos={persistencia.incompletos} />}
        {persistencia?.ativa && <SincronizadorGoogle />}
        <Rotas />
      </ProvedorLoja>
    </Socorro>
  )
}

/**
 * Se algo quebrar a tela (um dado guardado que escapou da conferência, um erro do app), em vez da página em branco a
 * cada carga, um caminho de volta: baixar os dados como estão e voltar aos dados de exemplo (o guardado fica à parte,
 * em nexus.dados.ilegivel), ou só recarregar. Fica fora da loja: funciona mesmo que a loja seja o que quebrou.
 */
export class Socorro extends Component<{ ativa?: boolean; children: ReactNode }, { quebrou: boolean }> {
  state = { quebrou: false }

  static getDerivedStateFromError() {
    return { quebrou: true }
  }

  render() {
    return this.state.quebrou ? <TelaDeSocorro ativa={!!this.props.ativa} /> : this.props.children
  }
}

function TelaDeSocorro({ ativa }: { ativa: boolean }) {
  const guardado = ativa ? guardadoComoEsta() : null
  return (
    <main style={{ maxWidth: 560, margin: '0 auto', padding: '48px 16px', display: 'grid', gap: 16, justifyItems: 'center' }}>
      <EstadoVazio
        tipo="erro"
        titulo="Esta tela não abriu"
        descricao={
          ativa
            ? 'Algo nos dados guardados neste navegador impediu o app de abrir. Baixe uma cópia dos dados como estão e volte aos dados de exemplo: o conteúdo atual fica guardado à parte, nada é apagado de vez.'
            : 'Algo impediu o app de abrir. Recarregue para começar de novo.'
        }
      />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
        {guardado && <Botao onClick={() => baixarArquivo(`nexus-guardado-${isoData(agora())}.json`, guardado)}>Baixar os dados como estão</Botao>}
        {ativa && (
          <Botao
            tipo="primario"
            onClick={() => {
              porDeLado()
              pedirExemploNaProximaCarga()
              pagina.recarregar()
            }}
          >
            Voltar aos dados de exemplo
          </Botao>
        )}
        <Botao tipo={ativa ? 'texto' : 'primario'} onClick={() => pagina.recarregar()}>
          Recarregar
        </Botao>
      </div>
    </main>
  )
}

function Rotas() {
  const aparencia = useAparencia()
  const ponto = usePonto()
  const { caminho, ir } = useRota()
  const { estado, despachar } = useLoja()
  const tela = caminho[0]

  // A lixeira guarda as tarefas por 30 dias: ao abrir o app, as mais antigas saem de vez.
  useEffect(() => {
    despachar({ tipo: 'tarefas/esvaziarLixeira', antesDe: new Date(agora().getTime() - DIAS_NA_LIXEIRA * 86_400_000).toISOString() })
  }, [despachar])

  // Arquivos de materiais apagados (o Desfazer já passou) saem do navegador na abertura seguinte. Só no uso normal:
  // a demonstração não tem os materiais de verdade e não pode mexer no que está guardado.
  const idsMateriais = useRef(new Set<string>())
  idsMateriais.current = new Set((estado.estudos.materiais ?? []).map((m) => m.id))
  useEffect(() => {
    if (persistenciaAtiva()) void limparMarcados(cofre(), idsMateriais.current).catch(() => {})
  }, [])

  // No computador o assistente é a gaveta: a rota #/assistente abre a gaveta sobre o Hoje.
  useEffect(() => {
    if (tela === 'assistente' && ponto !== 'celular') {
      despachar({ tipo: 'ui/abrirAssistente' })
      ir('hoje')
    }
  }, [tela, ponto, despachar, ir])

  // Entrar e Onboarding ficam fora da moldura, em tela cheia.
  if (tela === 'entrar' || tela === 'onboarding' || precisaDeAcesso(estado)) return <TelaAcesso ponto={ponto} />
  // O Modo foco também fica fora da moldura: a tela inteira para uma tarefa.
  if (tela === 'foco') return <ModoFoco id={caminho[1]} />

  const conteudo =
    tela === 'hoje' ? (
      <Hoje ponto={ponto} />
    ) : tela === 'assistente' ? (
      <TelaAssistente ponto={ponto} />
    ) : tela === 'vitrine' ? (
      <Vitrine ponto={ponto} />
    ) : tela === 'alertas' ? (
      <TelaAlertas ponto={ponto} />
    ) : tela === 'mais' ? (
      <Mais ponto={ponto} />
    ) : MODULOS[tela] && !moduloLigado(estado.config, tela) ? (
      <EstadoVazio
        tipo="vazio"
        titulo={`${rotuloDe(tela)} está desligado`}
        descricao="Desligar só tira o módulo do menu: nada foi apagado. Ligue de novo para ver tudo como estava."
        acao={`Ligar ${rotuloDe(tela)}`}
        aoAgir={() => despachar({ tipo: 'config/modulo', id: tela, ligado: true })}
      />
    ) : MODULOS[tela] ? (
      (() => {
        const Modulo = MODULOS[tela]
        return <Modulo ponto={ponto} />
      })()
    ) : tela === 'configuracoes' ? (
      <Configuracoes tema={aparencia.tema} densidade={aparencia.densidade} aoMudarTema={aparencia.setTema} aoMudarDensidade={aparencia.setDensidade} />
    ) : (
      <EstadoVazio
        tipo="vazio"
        titulo={`${rotuloDe(tela)} ainda não foi construído`}
        descricao="Esta parte já está desenhada no Figma e entra nas próximas etapas da v1."
        acao="Voltar para o Hoje"
        aoAgir={() => ir('hoje')}
      />
    )

  return (
    <Moldura ponto={ponto} ativo={tela} aoNavegar={(id) => ir(id)}>
      {/* O Pomodoro avisa o fim do bloco em qualquer tela, não só em Estudos. */}
      <VigiaPomodoro />
      {/* O dia virou: o plano de ontem sai do Hoje (as feitas ficam no histórico, as abertas vêm sem horário). */}
      <VigiaDoDia />
      {/* Os momentos de recompensa (XP, meta do dia, missões, conquistas, nível) valem em qualquer tela. */}
      <VigiaMomentos />
      {conteudo}
    </Moldura>
  )
}
