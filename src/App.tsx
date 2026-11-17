import { useEffect } from 'react'
import { useAparencia } from './aparencia'
import { TelaAssistente } from './assistente/TelaAssistente'
import { EstadoVazio } from './componentes/Estados'
import { ProvedorLoja, useLoja } from './dados/loja'
import { rotuloDe } from './dados/modulos'
import type { Demo } from './dados/tipos'
import { usePonto } from './ponto'
import { useRota } from './rotas'
import { Configuracoes } from './telas/Configuracoes'
import { Hoje } from './telas/Hoje'
import { Moldura } from './telas/Moldura'
import { TelaAgenda } from './modulos/agenda/TelaAgenda'
import { TelaEstudos } from './modulos/estudos/TelaEstudos'
import { VigiaPomodoro } from './modulos/estudos/pomodoro'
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

export function App() {
  return (
    <ProvedorLoja demo={demoDaUrl()}>
      <Rotas />
    </ProvedorLoja>
  )
}

function Rotas() {
  const aparencia = useAparencia()
  const ponto = usePonto()
  const { caminho, ir } = useRota()
  const { despachar } = useLoja()
  const tela = caminho[0]

  // No computador o assistente é a gaveta: a rota #/assistente abre a gaveta sobre o Hoje.
  useEffect(() => {
    if (tela === 'assistente' && ponto !== 'celular') {
      despachar({ tipo: 'ui/abrirAssistente' })
      ir('hoje')
    }
  }, [tela, ponto, despachar, ir])

  const conteudo =
    tela === 'hoje' ? (
      <Hoje ponto={ponto} />
    ) : tela === 'assistente' ? (
      <TelaAssistente ponto={ponto} />
    ) : tela === 'vitrine' ? (
      <Vitrine ponto={ponto} />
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
      {conteudo}
    </Moldura>
  )
}
