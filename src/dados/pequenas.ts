/** Fatias pequenas: notas, hábitos e configurações do assistente. */
import type { Acao } from './acoes'
import { atualizarItem, type Demo, type Versionado } from './tipos'

// ---------------------------------------------------------------- Notas (a captura cria; o módulo Notas é da v1.1)

export interface Nota extends Versionado {
  texto: string
  criadaEm: string
}
export interface EstadoNotas {
  itens: Nota[]
}
export type AcaoNotas = { tipo: 'notas/criar'; nota: Nota } | { tipo: 'notas/excluir'; id: string }

export function reduzirNotas(s: EstadoNotas, a: Acao): EstadoNotas {
  switch (a.tipo) {
    case 'notas/criar':
      return s.itens.some((n) => n.id === a.nota.id) ? s : { itens: [a.nota, ...s.itens] }
    case 'notas/excluir':
      return { itens: s.itens.filter((n) => n.id !== a.id) }
    default:
      return s
  }
}

// ---------------------------------------------------------------- Hábitos

export interface Habito extends Versionado {
  nome: string
  sequencia: number
  feitoHoje: boolean
}
export interface EstadoHabitos {
  itens: Habito[]
}
export type AcaoHabitos = { tipo: 'habitos/alternar'; id: string } | { tipo: 'habitos/criar'; habito: Habito } | { tipo: 'habitos/excluir'; id: string }

export function reduzirHabitos(s: EstadoHabitos, a: Acao): EstadoHabitos {
  switch (a.tipo) {
    case 'habitos/alternar':
      return {
        itens: atualizarItem(s.itens, a.id, (h) => ({ feitoHoje: !h.feitoHoje, sequencia: h.feitoHoje ? Math.max(0, h.sequencia - 1) : h.sequencia + 1 })),
      }
    case 'habitos/criar':
      return s.itens.some((h) => h.id === a.habito.id) ? s : { itens: [...s.itens, a.habito] }
    case 'habitos/excluir':
      return { itens: s.itens.filter((h) => h.id !== a.id) }
    default:
      return s
  }
}

export function habitosDeExemplo(demo: Demo): EstadoHabitos {
  const todos = demo === 'concluido'
  const nenhum = demo === 'vazio'
  return {
    itens: [
      // Na conta que acabou de começar, nenhuma sequência ainda.
      { id: 'h-agua', versao: 1, nome: 'Beber 2 L de água', sequencia: nenhum ? 0 : 6, feitoHoje: !nenhum },
      { id: 'h-ler', versao: 1, nome: 'Ler 20 min', sequencia: nenhum ? 0 : todos ? 3 : 2, feitoHoje: todos },
      { id: 'h-alongar', versao: 1, nome: 'Alongar 5 min', sequencia: todos ? 1 : 0, feitoHoje: todos },
    ],
  }
}

// ---------------------------------------------------------------- Configurações do assistente (Configurações > Assistente)

export interface EstadoConfig {
  nome: string
  /** Tempo livre do dia, em minutos (para "Planejado 5h20 de 6h"). */
  livreMin: number
  assistente: {
    lerAgendaTarefas: boolean
    lerNotasEstudos: boolean
    /** Desligado por padrão: o assistente vê que o gasto existe e a categoria, nunca o valor. */
    lerValoresFinancas: boolean
    /** No aparelho por padrão (mais privado); na nuvem só se a pessoa escolher. */
    transcricao: 'aparelho' | 'nuvem'
    guardarConversas: boolean
  }
  /**
   * Módulos desligados em Configurações > Módulos (id → false). O menu mostra só os ligados; desligar não apaga nada.
   * Ausente = ligado.
   */
  modulos: Record<string, boolean>
  /** Agendas do Google Calendar que entram na Agenda (ids do Google). Ausente = só a principal. */
  googleAgendas?: string[]
}
export type AcaoConfig =
  | { tipo: 'config/assistente'; patch: Partial<EstadoConfig['assistente']> }
  | { tipo: 'config/modulo'; id: string; ligado: boolean }
  /** O nome que o app usa ("Boa tarde, Bia"). Vazio não vale; até 40 letras. */
  | { tipo: 'config/nome'; nome: string }
  | { tipo: 'config/googleAgendas'; ids: string[] }

export const NOME_MAX = 40
/** Quantas agendas do Google podem entrar ao mesmo tempo. */
export const MAX_AGENDAS = 10

export function reduzirConfig(s: EstadoConfig, a: Acao): EstadoConfig {
  if (a.tipo === 'config/assistente') return { ...s, assistente: { ...s.assistente, ...a.patch } }
  if (a.tipo === 'config/nome') {
    const nome = a.nome.trim().replace(/\s+/g, ' ').slice(0, NOME_MAX)
    return !nome || nome === s.nome ? s : { ...s, nome }
  }
  if (a.tipo === 'config/googleAgendas') return { ...s, googleAgendas: [...new Set(a.ids)].slice(0, MAX_AGENDAS) }
  if (a.tipo === 'config/modulo') return (s.modulos[a.id] ?? true) === a.ligado ? s : { ...s, modulos: { ...s.modulos, [a.id]: a.ligado } }
  return s
}

/** O módulo está ligado? (Ausente = ligado.) */
export const moduloLigado = (c: Pick<EstadoConfig, 'modulos'>, id: string): boolean => c.modulos[id] !== false

export function configDeExemplo(): EstadoConfig {
  return {
    nome: 'Bia',
    livreMin: 360,
    assistente: { lerAgendaTarefas: true, lerNotasEstudos: true, lerValoresFinancas: false, transcricao: 'aparelho', guardarConversas: true },
    modulos: {},
  }
}
