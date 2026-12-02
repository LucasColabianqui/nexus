import { createContext, useContext, useMemo, useReducer, type Dispatch, type ReactNode } from 'react'
import type { Acao } from './acoes'
import { acessoDeExemplo, reduzirAcesso, type EstadoAcesso } from './acesso'
import { agendaDeExemplo, reduzirAgenda, type EstadoAgenda } from './agenda'
import { alertasDeExemplo, reduzirAlertas, type EstadoAlertas } from './alertas'
import { assistenteInicial, reduzirAssistente, type EstadoAssistente } from './assistente'
import { estudosDeExemplo, reduzirEstudos, type EstadoEstudos } from './estudos'
import { financasDeExemplo, reduzirFinancas, type EstadoFinancas } from './financas'
import { jogadorDeExemplo, reduzirJogador, type EstadoJogador } from './jogador'
import {
  configDeExemplo,
  habitosDeExemplo,
  reduzirConfig,
  reduzirHabitos,
  reduzirNotas,
  type EstadoConfig,
  type EstadoHabitos,
  type EstadoNotas,
} from './pequenas'
import { reduzirTarefas, tarefasDeExemplo, type EstadoTarefas } from './tarefas'
import type { Demo } from './tipos'
import { confirmarProposta, desfazer } from './transacao'
import { reduzirUi, uiInicial, type EstadoUi } from './ui'

/** Tudo o que o app sabe. Cada módulo tem a sua fatia; o assistente enxerga todas pela raiz. */
export interface Estado {
  demo: Demo
  tarefas: EstadoTarefas
  agenda: EstadoAgenda
  financas: EstadoFinancas
  notas: EstadoNotas
  habitos: EstadoHabitos
  config: EstadoConfig
  estudos: EstadoEstudos
  jogador: EstadoJogador
  alertas: EstadoAlertas
  acesso: EstadoAcesso
  assistente: EstadoAssistente
  ui: EstadoUi
}

/** Dados de exemplo (a Bia, terça 17/11), na variante pedida em ?estado=. Ficam assim até existir o backend. */
export function estadoInicial(demo: Demo = 'cheio'): Estado {
  return {
    demo,
    tarefas: tarefasDeExemplo(demo),
    agenda: agendaDeExemplo(demo),
    financas: financasDeExemplo(demo),
    notas: { itens: [] },
    habitos: habitosDeExemplo(demo),
    config: configDeExemplo(),
    estudos: estudosDeExemplo(demo),
    jogador: jogadorDeExemplo(demo),
    alertas: alertasDeExemplo(demo),
    acesso: acessoDeExemplo(demo),
    assistente: assistenteInicial(),
    ui: uiInicial(),
  }
}

/**
 * O app vazio, para a pessoa usar com os próprios dados ("Começar do zero"): nada de tarefas, eventos, lançamentos,
 * matérias nem hábitos; o Nó acabou de chegar (nível 1) no dia de `hoje`. Ficam as escolhas da pessoa (configurações,
 * com o nome) e a sessão de acesso desta aba. Os envelopes começam com os três mais comuns, para editar depois.
 */
export function estadoNovo(atual: Estado, nome: string, hoje: string): Estado {
  const vazio = estadoInicial('vazio')
  return {
    ...vazio,
    // Uso normal, não demonstração.
    demo: 'cheio',
    tarefas: { itens: [] },
    agenda: { eventos: [], sincronizacao: { estado: 'ok' } },
    financas: { ...vazio.financas, lancamentos: [], saldoInicial: { valorCentavos: 0, data: hoje } },
    habitos: { itens: [] },
    notas: { itens: [] },
    jogador: { ...vazio.jogador, chegouEm: hoje },
    // Sem nome (pulou o onboarding sem preencher): a conta fica sem nome, em vez de herdar o dos dados de exemplo.
    config: nome.trim() ? reduzirConfig(atual.config, { tipo: 'config/nome', nome }) : { ...atual.config, nome: '' },
    acesso: atual.acesso,
    ui: atual.ui,
  }
}

/** Passa a ação por todas as fatias. Devolve o mesmo objeto se nada mudou. */
function porFatias(e: Estado, a: Acao): Estado {
  const n: Estado = {
    demo: e.demo,
    tarefas: reduzirTarefas(e.tarefas, a),
    agenda: reduzirAgenda(e.agenda, a),
    financas: reduzirFinancas(e.financas, a),
    notas: reduzirNotas(e.notas, a),
    habitos: reduzirHabitos(e.habitos, a),
    config: reduzirConfig(e.config, a),
    estudos: reduzirEstudos(e.estudos, a),
    jogador: reduzirJogador(e.jogador, a),
    alertas: reduzirAlertas(e.alertas, a),
    acesso: reduzirAcesso(e.acesso, a),
    assistente: reduzirAssistente(e.assistente, a),
    ui: reduzirUi(e.ui, a),
  }
  return (Object.keys(n) as (keyof Estado)[]).every((k) => n[k] === e[k]) ? e : n
}

/** Troca os dados inteiros. Ficam a `ui` do momento e a sessão desta aba (o acesso é por aba: ver acesso.ts). */
const carregar = (e: Estado, novo: Estado): Estado => ({ ...novo, ui: e.ui, acesso: e.acesso })

/** Os dados de `e` (tudo menos a ui e a sessão) ainda são os de `outro`: nada mudou desde que ele foi carregado. */
function mesmosDados(e: Estado, outro: Estado): boolean {
  return (Object.keys(e) as (keyof Estado)[]).every((k) => k === 'ui' || k === 'acesso' || e[k] === outro[k])
}

/** Redutor raiz: lote, reinício e a transação do assistente; o resto vai para as fatias. */
export function reduzir(e: Estado, a: Acao): Estado {
  switch (a.tipo) {
    case 'sistema/lote':
      return a.acoes.reduce(reduzir, e)
    case 'sistema/reiniciar':
      return estadoInicial(a.demo)
    case 'sistema/carregar':
      return carregar(e, a.estado)
    case 'sistema/desfazerImportacao':
      if (mesmosDados(e, a.importado)) return carregar(e, a.anterior)
      // Algo mudou depois da importação (aqui ou em outra aba): voltar sem avisar perderia isso calado.
      return {
        ...e,
        ui: reduzirUi(e.ui, {
          tipo: 'ui/toast',
          toast: {
            id: 'toast-desfazer-importacao',
            tom: 'alerta',
            mensagem: 'Os dados mudaram depois da importação. Desfazer agora também desfaz essas mudanças.',
            acao: { rotulo: 'Desfazer mesmo assim', despachar: { tipo: 'sistema/carregar', estado: a.anterior } },
          },
        }),
      }
    case 'assistente/confirmar':
      return confirmarProposta(e, a.propostaId, a.em, reduzir)
    case 'assistente/desfazer':
      return desfazer(e, a.propostaId, a.alteracaoId, a.em, reduzir)
    default:
      return porFatias(e, a)
  }
}

const Contexto = createContext<{ estado: Estado; despachar: Dispatch<Acao> } | null>(null)

/** `inicial` pode ser uma função: lida na hora de montar (o guardado mais novo, e não o da abertura da página). */
export function ProvedorLoja({ demo, inicial, children }: { demo?: Demo; inicial?: Estado | (() => Estado | undefined); children: ReactNode }) {
  const [estado, despachar] = useReducer(reduzir, undefined, () => (typeof inicial === 'function' ? inicial() : inicial) ?? estadoInicial(demo))
  const valor = useMemo(() => ({ estado, despachar }), [estado])
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useLoja() {
  const c = useContext(Contexto)
  if (!c) throw new Error('useLoja fora do ProvedorLoja')
  return c
}
