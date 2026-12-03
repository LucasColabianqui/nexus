import type { Acao } from './acoes'
import { atualizarItem, type Demo, type Versionado } from './tipos'

/** Compromisso da agenda. Os do Google Calendar são só leitura na v1: nem você nem o assistente mudam por aqui. */
export interface Evento extends Versionado {
  titulo: string
  data: string
  inicio: string
  fim: string
  origem: 'google' | 'nexus'
  local?: string
  /**
   * Evento de dia inteiro (feriado, aniversário, viagem): fica numa faixa no topo do dia, fora da grade de horários,
   * e não ocupa horário para o planejador. `inicio` e `fim` ficam 00:00 e 23:59.
   */
  diaInteiro?: boolean
  /**
   * Só a hora de início ("lembrete do treinamento às 20:00"): a tela mostra só o início. `fim` fica como uma reserva
   * de RESERVA_SEM_FIM_MIN minutos, para a grade da Agenda e o planejador (que tratam o evento como um intervalo).
   */
  semFim?: boolean
}

/** Quanto um evento só com início ocupa na grade e no planejador. */
export const RESERVA_SEM_FIM_MIN = 30

export interface EstadoAgenda {
  eventos: Evento[]
  sincronizacao: {
    estado: 'ok' | 'sem-resposta' | 'desconectado'
    /** Hora do último dado salvo do Google ('13:10'). */
    salvoAs?: string
    /** Já houve uma sincronização com o Google de verdade (os eventos de exemplo saíram). */
    real?: boolean
  }
}

export type AcaoAgenda =
  /** Só cria evento do Nexus (origem 'nexus'): os do Google chegam pela sincronização e não são criados por aqui na v1. */
  | { tipo: 'agenda/criar'; evento: Evento }
  /** Só eventos do Nexus; a origem não muda. */
  | { tipo: 'agenda/atualizar'; id: string; patch: Partial<Evento> }
  /** Apaga de vez um evento do Nexus (o Desfazer do toast cria de novo com o mesmo id). */
  | { tipo: 'agenda/excluir'; id: string }
  | { tipo: 'agenda/sincronizar'; estado: EstadoAgenda['sincronizacao']['estado']; salvoAs?: string }
  /**
   * Eventos de verdade do Google Calendar entre `de` e `ate`: trocam os do Google nesse intervalo e todos os de exemplo
   * (ids sem o prefixo "g-"). `removidos` são os ids que saem (as tarefas ligadas a eles perdem o vínculo).
   */
  | { tipo: 'agenda/receberGoogle'; eventos: Evento[]; de: string; ate: string; salvoAs: string; removidos: string[] }

/** Evento que veio do Google de verdade (os de exemplo não têm o prefixo). */
export const ehDoGoogleReal = (e: Pick<Evento, 'id' | 'origem'>) => e.origem === 'google' && e.id.startsWith('g-')

/** Os eventos do Google que saem quando chegam os de verdade entre `de` e `ate`. */
export function saemNaSincronizacao(s: EstadoAgenda, de: string, ate: string): Evento[] {
  return s.eventos.filter((e) => e.origem === 'google' && (!ehDoGoogleReal(e) || (e.data >= de && e.data <= ate)))
}

export function reduzirAgenda(s: EstadoAgenda, a: Acao): EstadoAgenda {
  switch (a.tipo) {
    case 'agenda/criar':
      if (a.evento.origem !== 'nexus' || s.eventos.some((e) => e.id === a.evento.id)) return s
      return { ...s, eventos: [...s.eventos, a.evento] }
    case 'agenda/atualizar': {
      const ev = s.eventos.find((e) => e.id === a.id)
      if (!ev || ev.origem === 'google') return s
      const patch = { ...a.patch }
      delete patch.origem
      return { ...s, eventos: atualizarItem(s.eventos, a.id, patch) }
    }
    case 'agenda/excluir': {
      const ev = s.eventos.find((e) => e.id === a.id)
      if (!ev || ev.origem === 'google') return s
      return { ...s, eventos: s.eventos.filter((e) => e.id !== a.id) }
    }
    case 'agenda/sincronizar':
      return { ...s, sincronizacao: { ...s.sincronizacao, estado: a.estado, salvoAs: a.salvoAs ?? s.sincronizacao.salvoAs } }
    case 'agenda/receberGoogle': {
      const sai = new Set(saemNaSincronizacao(s, a.de, a.ate).map((e) => e.id))
      const novos = a.eventos.filter((e) => ehDoGoogleReal(e))
      const ids = new Set(novos.map((e) => e.id))
      // O mesmo evento que já estava (fora do intervalo) não entra duas vezes.
      const ficam = s.eventos.filter((e) => !sai.has(e.id) && !ids.has(e.id))
      return { eventos: [...ficam, ...novos], sincronizacao: { estado: 'ok', salvoAs: a.salvoAs, real: true } }
    }
    default:
      return s
  }
}

// ---------------------------------------------------------------- dados de exemplo: semana de 16 a 22/11 (Figma, página 04)

const ev = (id: string, titulo: string, data: string, inicio: string, fim: string, local?: string): Evento => ({ id, versao: 1, titulo, data, inicio, fim, origem: 'google', local })

export function agendaDeExemplo(demo: Demo): EstadoAgenda {
  const eventos: Evento[] = [
    ev('e-calc-seg', 'Aula de Cálculo II', '2026-11-16', '09:00', '11:00', 'Sala A3'),
    ev('e-estagio-seg', 'Estágio', '2026-11-16', '14:00', '18:00'),
    ev('e-ana-ter', 'Reunião com a Ana', '2026-11-17', '14:30', '15:30'),
    ev('e-plantao-ter', 'Plantão de dúvidas de Cálculo', '2026-11-17', '16:00', '17:00', 'Sala B12'),
    ev('e-ana-qua', 'Reunião com a Ana', '2026-11-18', '10:00', '11:00'),
    ev('e-estagio-qua', 'Estágio', '2026-11-18', '14:00', '18:00'),
    ev('e-fisica-qui', 'Aula de Física II', '2026-11-19', '09:00', '11:00', 'Sala C3'),
    ev('e-prova-sex', 'Prova de Física II', '2026-11-20', '08:00', '10:00', 'Sala C3'),
    ev('e-feira-sab', 'Feira com a família', '2026-11-21', '10:00', '12:00'),
  ]
  return {
    eventos,
    sincronizacao: demo === 'erro' ? { estado: 'sem-resposta', salvoAs: '13:10' } : { estado: 'ok', salvoAs: '14:31' },
  }
}
