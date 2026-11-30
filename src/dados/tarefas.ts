import type { Acao } from './acoes'
import { adicionarDias, instante, isoData } from './formato'
import { atualizarItem, type Demo, type Versionado } from './tipos'

export type EtapaTarefa = 'pendente' | 'andamento' | 'concluida'
export type Prioridade = 'alta' | 'media' | 'baixa'

export interface Subtarefa {
  id: string
  titulo: string
  feita: boolean
}

/** Bloco de tempo da tarefa do agora: correndo (terminaEm) ou pausado (restanteSeg). */
export interface Bloco {
  terminaEm?: string
  restanteSeg?: number
}

export interface Tarefa extends Versionado {
  titulo: string
  /** Vínculo exibido no Elo: disciplina, área ou projeto. */
  area: string
  projeto?: string
  etapa: EtapaTarefa
  prioridade?: Prioridade
  /** Prazo 'YYYY-MM-DD'. Passou e não foi feita: atrasada ("há 2 dias"). */
  prazo?: string
  /** Hora marcada 'HH:MM'. */
  hora?: string
  duracaoMin?: number
  /** Está na lista do Hoje, na ordem proposta pelo assistente. */
  paraHoje: boolean
  ordemHoje?: number
  /** Motivo da posição na ordem ("Ana esperando", "antes das 19:00"). */
  motivo?: string
  subtarefas: Subtarefa[]
  /** Nota sobre o horário, mostrada sob "Quando e onde" (ex.: "bloco de foco na Agenda"). */
  quando?: string
  onde?: string
  /** Por que ali (ex.: "onde você rende melhor pela manhã"), sob o lugar no Detalhe. */
  ondeNota?: string
  notas?: string
  /** Ligada a um evento da agenda: a agenda do Hoje mostra só o evento. */
  eventoId?: string
  bloco?: Bloco
  /**
   * Blocos de foco cumpridos no Modo foco: o instante em que o tempo planejado acabou com o Modo foco aberto. O
   * Jogador dá +5 XP por bloco (como um bloco de Pomodoro). Sem repetir: o instante é o fim do bloco.
   */
  focoEm?: string[]
  feitaEm?: string
  /**
   * O prazo no momento da entrega ('' = sem prazo). O XP de "no prazo" e a penalidade de uma tarefa feita leem este,
   * para que mudar o prazo depois não mude o passado. Sai ao reabrir.
   */
  prazoNaEntrega?: string
  /**
   * O primeiro prazo que passou sem entrega, guardado quando o prazo de uma tarefa atrasada é remarcado. A penalidade
   * do Jogador conta a partir dele: adiar não apaga o atraso, só a entrega apaga.
   */
  vencidaEm?: string
  /** Na lixeira desde (30 dias). */
  removidaEm?: string
  criadaPor: 'voce' | 'assistente' | 'captura'
  criadaEm: string
}

export interface EstadoTarefas {
  itens: Tarefa[]
  /**
   * O dia a que a lista do Hoje se refere ('YYYY-MM-DD'). Quando o dia vira, 'tarefas/virarDia' arruma a lista: as
   * feitas saem do Hoje (continuam concluídas, com a data) e as abertas vêm para o dia novo, sem a hora que já passou.
   * Ausente nos dados de antes desta versão.
   */
  diaDoHoje?: string
  /** As vistas salvas de Tarefas: a aba e os filtros, com um nome, para abrir de novo com um clique. */
  vistas?: VistaSalva[]
}

/** Uma vista salva de Tarefas: a aba (Kanban, Lista…) e os filtros como estão no endereço ("projeto=…&prazo=semana"). */
export interface VistaSalva {
  id: string
  nome: string
  vista: 'hoje' | 'kanban' | 'calendario' | 'lista'
  filtros: string
}

export type AcaoTarefas =
  | { tipo: 'tarefas/criar'; tarefa: Tarefa }
  | { tipo: 'tarefas/atualizar'; id: string; patch: Partial<Tarefa> }
  /** Guarda (ou troca, pelo id) uma vista salva; `posicao` a põe de volta no lugar (o Desfazer de excluir). */
  | { tipo: 'tarefas/salvarVista'; vista: VistaSalva; posicao?: number }
  | { tipo: 'tarefas/renomearVista'; id: string; nome: string }
  | { tipo: 'tarefas/excluirVista'; id: string }
  /** Conclui. Se era a tarefa do agora, a próxima da ordem do Hoje assume o cartão, pausada. */
  | { tipo: 'tarefas/concluir'; id: string; em: string }
  | { tipo: 'tarefas/reabrir'; id: string }
  /**
   * Troca a etapa. Para 'concluida' sem feitaEm, `em` vira o feitaEm (a tela de Tarefas conclui por tarefas/concluir).
   * Com o Hoje: sair de 'andamento' tira o bloco e, se era a tarefa do agora, a próxima da ordem do Hoje assume o
   * cartão, pausada (como no concluir e no reagendar); entrar em 'andamento' estando no Hoje traz o bloco pausado
   * com a duração da tarefa.
   */
  | { tipo: 'tarefas/mover'; id: string; etapa: EtapaTarefa; em?: string }
  /** Manda para a lixeira (30 dias). */
  | { tipo: 'tarefas/remover'; id: string; em: string }
  | { tipo: 'tarefas/restaurar'; id: string }
  /** Apaga de vez. Só para desfazer uma criação. */
  | { tipo: 'tarefas/excluir'; id: string }
  | { tipo: 'tarefas/pausar'; id: string; em: string }
  | { tipo: 'tarefas/retomar'; id: string; em: string }
  /**
   * Modo foco: a tarefa vira o Agora do Hoje (no Hoje, em andamento, primeira da lista) e o bloco corre: retoma o que
   * faltava ou começa a duração planejada (25 min sem duração). A que era o Agora volta para a lista, com o bloco pausado.
   */
  | { tipo: 'tarefas/focar'; id: string; em: string }
  /** Mais `min` minutos no bloco (a partir de agora, se o tempo já acabou). */
  | { tipo: 'tarefas/estender'; id: string; min: number; em: string }
  /** O tempo planejado acabou com o Modo foco aberto: o bloco conta (`fimDoBloco` = quando o bloco terminou). */
  | { tipo: 'tarefas/focoCumprido'; id: string; fimDoBloco: string }
  /** Esvazia a lixeira: apaga de vez as tarefas removidas antes de `antesDe` (ISO). Ver DIAS_NA_LIXEIRA. */
  | { tipo: 'tarefas/esvaziarLixeira'; antesDe: string }
  /** O dia virou (ver `virarDia`). `em` é o instante de agora (para pausar o bloco que estava correndo). */
  | { tipo: 'tarefas/virarDia'; hoje: string; em: string }
  | { tipo: 'tarefas/adiar'; id: string; para: string; /** Para guardar o atraso de uma tarefa já vencida. */ hoje?: string }
  /**
   * Troca o prazo sem mudar a etapa (Reagendar, no Detalhe). Para hoje: entra no fim da lista do Hoje.
   * Para outro dia (ou sem prazo, `para` ausente): sai do Hoje; se era a tarefa do agora, volta a pendente e
   * a próxima da ordem do Hoje assume o cartão, pausada (como no concluir).
   */
  /**
   * Novo prazo (sem `para`: sem prazo). `hora` e `duracaoMin` são opcionais: ausentes, ficam como estavam; `hora: ''`
   * tira a hora. Mudar a hora desliga a tarefa do evento a que estava presa.
   */
  | { tipo: 'tarefas/reagendar'; id: string; para?: string; hoje: string; hora?: string; duracaoMin?: number }
  | { tipo: 'tarefas/ordenarHoje'; ids: string[]; motivos?: Record<string, string> }
  | { tipo: 'tarefas/alternarSubtarefa'; id: string; subId: string }
  /**
   * Volta itens a um retrato anterior (Desfazer de um toast). Só os ids do retrato mudam.
   * Com `versoes` (a versão de cada item logo depois da mudança que se quer desfazer): se algum item mudou de novo
   * depois disso, nada volta. O Desfazer vale até o item ser mudado de novo (especificação, 4.2, item 7), e voltar
   * só uma parte deixaria o Hoje torto (por exemplo, duas tarefas no agora).
   */
  | { tipo: 'tarefas/restaurarRetrato'; itens: Tarefa[]; versoes?: Record<string, number> }

const BLOCO_PADRAO_SEG = 25 * 60

function proximaDoHoje(itens: Tarefa[], excetoId: string): Tarefa | undefined {
  return itens
    .filter((t) => t.paraHoje && t.etapa === 'pendente' && !t.removidaEm && t.id !== excetoId)
    .sort((a, b) => (a.ordemHoje ?? 99) - (b.ordemHoje ?? 99))[0]
}

/** Bloco pausado com a duração da tarefa (o cartão do agora começa daí). */
const blocoCheio = (t: Tarefa): Bloco => ({ restanteSeg: (t.duracaoMin ?? 25) * 60 })

/** Promove a próxima da ordem do Hoje ao agora, pausada, quando ninguém mais do Hoje está em andamento. */
function promoverProxima(itens: Tarefa[], excetoId: string): Tarefa[] {
  if (itens.some((t) => t.paraHoje && t.etapa === 'andamento' && !t.removidaEm && t.id !== excetoId)) return itens
  const prox = proximaDoHoje(itens, excetoId)
  return prox ? atualizarItem(itens, prox.id, { etapa: 'andamento', bloco: blocoCheio(prox) }) : itens
}

/** O Desfazer ainda vale: cada item do retrato está na versão de logo depois da mudança. */
export function retratoAindaVale(s: EstadoTarefas, versoes: Record<string, number> | undefined): boolean {
  if (!versoes) return true
  const atuais = new Map(s.itens.map((t) => [t.id, t.versao]))
  return Object.entries(versoes).every(([id, v]) => atuais.get(id) === v)
}

function restanteDe(bloco: Bloco | undefined, em: string): number {
  if (!bloco) return BLOCO_PADRAO_SEG
  if (bloco.terminaEm) return Math.max(0, Math.round((Date.parse(bloco.terminaEm) - Date.parse(em)) / 1000))
  return bloco.restanteSeg ?? BLOCO_PADRAO_SEG
}

/** O que guardar ao remarcar o prazo: se a tarefa já estava atrasada, o atraso continua contando do primeiro prazo. */
export function marcaDeAtraso(t: Tarefa, novoPrazo: string | undefined, hoje: string): Pick<Tarefa, 'vencidaEm'> | Record<string, never> {
  if (t.etapa === 'concluida' || !t.prazo || t.prazo >= hoje || novoPrazo === t.prazo) return {}
  return { vencidaEm: t.vencidaEm && t.vencidaEm < t.prazo ? t.vencidaEm : t.prazo }
}

/** O prazo que conta para o Jogador: o primeiro que venceu, se a tarefa foi remarcada atrasada. */
export const prazoQueConta = (t: Pick<Tarefa, 'prazo' | 'vencidaEm'>): string | undefined =>
  t.vencidaEm && (!t.prazo || t.vencidaEm < t.prazo) ? t.vencidaEm : t.prazo

/** Quantos dias uma tarefa fica na lixeira antes de sair de vez (como Gmail, Google Drive e iCloud). */
export const DIAS_NA_LIXEIRA = 30

export interface Virada {
  estado: EstadoTarefas
  /** Abertas que estavam no Hoje e vieram para o dia novo. */
  vieram: Tarefa[]
  /** Feitas em dias anteriores que saíram do Hoje (ficam concluídas, no histórico). */
  sairam: Tarefa[]
}

/**
 * A virada do dia na lista do Hoje (o plano de um dia não vale para o seguinte):
 * - feita antes de hoje: sai do Hoje (paraHoje falso) e não conta mais no planejado nem como hora ocupada; continua
 *   concluída, com o feitaEm (o Jogador e o histórico não mudam);
 * - aberta (pendente ou em andamento): vem para hoje, sem a hora marcada (aquele horário já passou; "Monte meu dia"
 *   encaixa de novo) e sem o vínculo com o evento de ontem; o prazo não muda (atrasada continua atrasada, e a
 *   penalidade do Jogador conta igual); o bloco do agora fica pausado com o que faltava (ou inteiro, se já acabou).
 * Sem o dia guardado (dados de antes desta versão), só a parte segura: tira as feitas de dias anteriores e passa a
 * guardar o dia, sem mexer nos horários das abertas (podem ser do plano de hoje).
 */
export function virarDia(s: EstadoTarefas, hoje: string, em: string): Virada {
  if (s.diaDoHoje === hoje) return { estado: s, vieram: [], sairam: [] }
  const sabeODia = s.diaDoHoje !== undefined && s.diaDoHoje < hoje
  const vieram: Tarefa[] = []
  const sairam: Tarefa[] = []
  const itens = s.itens.map((t) => {
    if (!t.paraHoje || t.removidaEm) return t
    if (t.etapa === 'concluida') {
      if (!t.feitaEm || isoData(new Date(t.feitaEm)) >= hoje) return t
      sairam.push(t)
      return { ...t, paraHoje: false, ordemHoje: undefined, versao: t.versao + 1 }
    }
    if (!sabeODia) return t
    vieram.push(t)
    // O bloco pausa com o que faltava; se ele já tinha acabado ontem, o dia começa com um bloco inteiro.
    const faltava = t.bloco ? restanteDe(t.bloco, em) : 0
    const bloco = t.bloco ? { restanteSeg: faltava > 0 ? faltava : (t.duracaoMin ?? 25) * 60 } : t.bloco
    return { ...t, hora: undefined, eventoId: undefined, bloco, versao: t.versao + 1 }
  })
  return { estado: { ...s, itens, diaDoHoje: hoje }, vieram, sairam }
}

export function reduzirTarefas(s: EstadoTarefas, a: Acao): EstadoTarefas {
  const vistas = reduzirVistas(s.vistas, a)
  if (vistas !== s.vistas) return vistas?.length ? { ...s, vistas } : semVistas(s)
  const r = reduzirItens(s, a)
  if (r === s) return r
  // Os casos abaixo devolvem só { itens }: o dia do Hoje e as vistas salvas passam adiante.
  let fim = r
  if (r.diaDoHoje === undefined && s.diaDoHoje !== undefined) fim = { ...fim, diaDoHoje: s.diaDoHoje }
  if (!('vistas' in r) && s.vistas) fim = { ...fim, vistas: s.vistas }
  return fim
}

function semVistas(s: EstadoTarefas): EstadoTarefas {
  const { vistas: _fora, ...resto } = s
  return resto
}

function reduzirVistas(vistas: VistaSalva[] | undefined, a: Acao): VistaSalva[] | undefined {
  const atuais = vistas ?? []
  switch (a.tipo) {
    case 'tarefas/salvarVista': {
      const sem = atuais.filter((v) => v.id !== a.vista.id)
      const i = a.posicao === undefined ? sem.length : Math.max(0, Math.min(sem.length, a.posicao))
      return [...sem.slice(0, i), a.vista, ...sem.slice(i)]
    }
    case 'tarefas/renomearVista': {
      const nome = a.nome.trim()
      if (!nome || !atuais.some((v) => v.id === a.id)) return vistas
      return atuais.map((v) => (v.id === a.id ? { ...v, nome } : v))
    }
    case 'tarefas/excluirVista':
      return atuais.some((v) => v.id === a.id) ? atuais.filter((v) => v.id !== a.id) : vistas
    default:
      return vistas
  }
}

function reduzirItens(s: EstadoTarefas, a: Acao): EstadoTarefas {
  switch (a.tipo) {
    case 'tarefas/virarDia':
      return virarDia(s, a.hoje, a.em).estado
    case 'tarefas/criar':
      return s.itens.some((t) => t.id === a.tarefa.id) ? s : { itens: [...s.itens, a.tarefa] }
    case 'tarefas/atualizar':
      return { itens: atualizarItem(s.itens, a.id, a.patch) }
    case 'tarefas/concluir': {
      const alvo = s.itens.find((t) => t.id === a.id)
      if (!alvo || alvo.etapa === 'concluida') return s
      let itens = atualizarItem(s.itens, a.id, { etapa: 'concluida', feitaEm: a.em, prazoNaEntrega: prazoQueConta(alvo) ?? '', bloco: undefined })
      if (alvo.etapa === 'andamento' && alvo.paraHoje) {
        const prox = proximaDoHoje(itens, a.id)
        if (prox) itens = atualizarItem(itens, prox.id, { etapa: 'andamento', bloco: { restanteSeg: (prox.duracaoMin ?? 25) * 60 } })
      }
      return { itens }
    }
    case 'tarefas/reabrir':
      return { itens: atualizarItem(s.itens, a.id, { etapa: 'pendente', feitaEm: undefined, prazoNaEntrega: undefined }) }
    case 'tarefas/mover': {
      const alvo = s.itens.find((t) => t.id === a.id)
      if (!alvo) return s
      const saiDoAgora = alvo.etapa === 'andamento' && a.etapa !== 'andamento'
      const entraNoAgora = alvo.etapa !== 'andamento' && a.etapa === 'andamento' && alvo.paraHoje
      let itens = atualizarItem(s.itens, a.id, (t) => ({
        etapa: a.etapa,
        feitaEm: a.etapa === 'concluida' ? (t.feitaEm ?? a.em) : undefined,
        prazoNaEntrega: a.etapa === 'concluida' ? (t.feitaEm ? t.prazoNaEntrega : (prazoQueConta(t) ?? '')) : undefined,
        ...(saiDoAgora ? { bloco: undefined } : entraNoAgora && !t.bloco ? { bloco: blocoCheio(t) } : {}),
      }))
      if (saiDoAgora && alvo.paraHoje) itens = promoverProxima(itens, a.id)
      return { itens }
    }
    case 'tarefas/remover':
      return { itens: atualizarItem(s.itens, a.id, { removidaEm: a.em }) }
    case 'tarefas/restaurar':
      return { itens: atualizarItem(s.itens, a.id, { removidaEm: undefined }) }
    case 'tarefas/excluir':
      return { itens: s.itens.filter((t) => t.id !== a.id) }
    case 'tarefas/pausar':
      return { itens: atualizarItem(s.itens, a.id, (t) => ({ bloco: { restanteSeg: restanteDe(t.bloco, a.em) } })) }
    case 'tarefas/focar': {
      const alvo = s.itens.find((t) => t.id === a.id)
      if (!alvo || alvo.etapa === 'concluida' || alvo.removidaEm) return s
      const primeira = Math.min(0, ...s.itens.filter((t) => t.paraHoje && t.ordemHoje !== undefined).map((t) => t.ordemHoje!)) - 1
      // O que faltava, se o bloco estava pausado com tempo; senão, a duração planejada inteira.
      const restante = alvo.bloco && (alvo.bloco.terminaEm || (alvo.bloco.restanteSeg ?? 0) > 0) ? restanteDe(alvo.bloco, a.em) : (alvo.duracaoMin ?? 25) * 60
      const seg = restante > 0 ? restante : (alvo.duracaoMin ?? 25) * 60
      return {
        itens: s.itens.map((t) => {
          if (t.id === a.id) {
            return {
              ...t,
              versao: t.versao + 1,
              etapa: 'andamento' as const,
              paraHoje: true,
              ordemHoje: alvo.paraHoje && alvo.etapa === 'andamento' ? t.ordemHoje : primeira,
              bloco: { terminaEm: new Date(Date.parse(a.em) + seg * 1000).toISOString() },
            }
          }
          // O Agora de antes volta para a lista, pausado onde estava.
          if (t.paraHoje && t.etapa === 'andamento' && !t.removidaEm) {
            return { ...t, versao: t.versao + 1, etapa: 'pendente' as const, bloco: { restanteSeg: restanteDe(t.bloco, a.em) } }
          }
          return t
        }),
      }
    }
    case 'tarefas/estender':
      return {
        itens: atualizarItem(s.itens, a.id, (t) => {
          const agoraMs = Date.parse(a.em)
          const base = t.bloco?.terminaEm ? Math.max(agoraMs, Date.parse(t.bloco.terminaEm)) : agoraMs + (t.bloco?.restanteSeg ?? 0) * 1000
          const fim = base + a.min * 60_000
          // Pausado continua pausado (com mais tempo); correndo continua correndo.
          return { bloco: t.bloco?.terminaEm ? { terminaEm: new Date(fim).toISOString() } : { restanteSeg: Math.round((fim - agoraMs) / 1000) } }
        }),
      }
    case 'tarefas/focoCumprido':
      return {
        itens: atualizarItem(s.itens, a.id, (t) => (t.focoEm?.includes(a.fimDoBloco) ? {} : { focoEm: [...(t.focoEm ?? []), a.fimDoBloco] })),
      }
    case 'tarefas/retomar':
      return {
        itens: atualizarItem(s.itens, a.id, (t) => ({
          bloco: { terminaEm: new Date(Date.parse(a.em) + restanteDe(t.bloco, a.em) * 1000).toISOString() },
        })),
      }
    case 'tarefas/adiar':
      return {
        itens: atualizarItem(s.itens, a.id, (t) => ({
          ...(a.hoje ? marcaDeAtraso(t, a.para, a.hoje) : {}),
          prazo: a.para,
          paraHoje: false,
          ordemHoje: undefined,
          etapa: 'pendente',
          bloco: undefined,
        })),
      }
    case 'tarefas/reagendar': {
      const alvo = s.itens.find((t) => t.id === a.id)
      if (!alvo) return s
      // A hora e a duração, quando vieram (sem prazo não há hora).
      const horario: Partial<Tarefa> = {}
      if (a.hora !== undefined || !a.para) {
        const hora = a.para ? a.hora || undefined : undefined
        horario.hora = hora
        if (hora !== alvo.hora) horario.eventoId = undefined
      }
      if (a.duracaoMin !== undefined) horario.duracaoMin = a.duracaoMin > 0 ? a.duracaoMin : undefined
      if (a.para && a.para === a.hoje) {
        const fim = Math.max(0, ...s.itens.filter((t) => t.paraHoje && !t.removidaEm && t.id !== a.id).map((t) => t.ordemHoje ?? 0))
        return { itens: atualizarItem(s.itens, a.id, { ...marcaDeAtraso(alvo, a.para, a.hoje), ...horario, prazo: a.para, paraHoje: true, ordemHoje: alvo.paraHoje ? alvo.ordemHoje : fim + 1 }) }
      }
      const eraAgora = alvo.paraHoje && alvo.etapa === 'andamento'
      let itens = atualizarItem(s.itens, a.id, {
        ...marcaDeAtraso(alvo, a.para, a.hoje),
        ...horario,
        prazo: a.para,
        paraHoje: false,
        ordemHoje: undefined,
        bloco: undefined,
        etapa: eraAgora ? 'pendente' : alvo.etapa,
      })
      if (eraAgora) {
        const prox = proximaDoHoje(itens, a.id)
        if (prox) itens = atualizarItem(itens, prox.id, { etapa: 'andamento', bloco: { restanteSeg: (prox.duracaoMin ?? 25) * 60 } })
      }
      return { itens }
    }
    case 'tarefas/esvaziarLixeira': {
      const fica = s.itens.filter((t) => !t.removidaEm || t.removidaEm >= a.antesDe)
      return fica.length === s.itens.length ? s : { itens: fica }
    }
    case 'agenda/receberGoogle': {
      // Os eventos de exemplo (ou que sumiram do Google) saem: a tarefa fica, sem o vínculo, e volta a aparecer sozinha.
      const sai = new Set(a.removidos.filter((id) => !a.eventos.some((e) => e.id === id)))
      if (!s.itens.some((t) => t.eventoId && sai.has(t.eventoId))) return s
      return { itens: s.itens.map((t) => (t.eventoId && sai.has(t.eventoId) ? { ...t, eventoId: undefined, versao: t.versao + 1 } : t)) }
    }
    case 'tarefas/ordenarHoje': {
      let itens = s.itens
      a.ids.forEach((id, i) => {
        itens = atualizarItem(itens, id, { paraHoje: true, ordemHoje: i + 1, ...(a.motivos?.[id] ? { motivo: a.motivos[id] } : {}) })
      })
      return { itens }
    }
    case 'tarefas/alternarSubtarefa':
      return {
        itens: atualizarItem(s.itens, a.id, (t) => ({ subtarefas: t.subtarefas.map((st) => (st.id === a.subId ? { ...st, feita: !st.feita } : st)) })),
      }
    case 'tarefas/restaurarRetrato': {
      if (!retratoAindaVale(s, a.versoes)) return s
      const porId = new Map(a.itens.map((t) => [t.id, t]))
      const restantes = s.itens.filter((t) => !porId.has(t.id))
      const atuais = new Map(s.itens.map((t) => [t.id, t]))
      // A versão continua subindo: o retrato volta o conteúdo, não o histórico.
      const voltaram = a.itens.map((t) => ({ ...t, versao: (atuais.get(t.id)?.versao ?? t.versao) + 1 }))
      return { itens: [...restantes, ...voltaram] }
    }
    default:
      return s
  }
}

// ---------------------------------------------------------------- dados de exemplo (os do Figma)

const HOJE = '2026-11-17'
const PADARIA = 'Site da padaria'
const em = (data: string, hora: string) => new Date(instante(data, hora)).toISOString()

function base(p: Partial<Tarefa> & Pick<Tarefa, 'id' | 'titulo' | 'area'>): Tarefa {
  return { versao: 1, etapa: 'pendente', paraHoje: false, subtarefas: [], criadaPor: 'voce', criadaEm: em('2026-11-10', '09:00'), ...p }
}

const subtarefasLista3: Subtarefa[] = [
  { id: 's1', titulo: 'Exercícios 1 a 4', feita: true },
  { id: 's2', titulo: 'Exercícios 5 a 8', feita: true },
  { id: 's3', titulo: 'Exercícios 9 a 12', feita: false },
  { id: 's4', titulo: 'Conferir gabarito', feita: false },
  { id: 's5', titulo: 'Anotar dúvidas para o plantão', feita: false },
]

export function tarefasDeExemplo(demo: Demo): EstadoTarefas {
  const doDia: Tarefa[] = [
    base({ id: 't-lista3', titulo: 'Revisar lista 3 de Cálculo II', area: 'Cálculo II', etapa: 'andamento', prazo: HOJE, hora: '08:00', duracaoMin: 90, paraHoje: true, ordemHoje: 0, motivo: 'vence hoje', subtarefas: subtarefasLista3, bloco: { terminaEm: new Date(instante(HOJE, '14:56') + 10_000).toISOString() } }),
    base({ id: 't-fisica', titulo: 'Entregar resumo de Física II', area: 'Física II', prazo: adicionarDias(HOJE, -2), duracaoMin: 45, paraHoje: true, ordemHoje: 1, prioridade: 'alta' }),
    base({ id: 't-ana', titulo: 'Reunião de alinhamento com a Ana', area: 'Estágio', prazo: HOJE, hora: '14:30', duracaoMin: 60, paraHoje: true, ordemHoje: 2, motivo: 'Ana esperando', eventoId: 'e-ana-ter' }),
    base({ id: 't-jantar', titulo: 'Comprar ingredientes do jantar', area: 'Casa', prazo: HOJE, duracaoMin: 20, paraHoje: true, ordemHoje: 3, motivo: 'antes das 19:00' }),
    base({ id: 't-algo', titulo: 'Ler capítulo 4 de Algoritmos', area: 'Algoritmos', prazo: HOJE, hora: '19:30', duracaoMin: 45, paraHoje: true, ordemHoje: 4, motivo: 'prova em 4 dias', criadaPor: 'assistente' }),
    base({ id: 't-relatorio', titulo: 'Enviar relatório semanal do estágio', area: 'Estágio', etapa: 'concluida', prazo: HOJE, duracaoMin: 40, paraHoje: true, feitaEm: em(HOJE, '08:40') }),
    base({ id: 't-boleto', titulo: 'Pagar boleto da faculdade', area: 'Casa', etapa: 'concluida', prazo: HOJE, duracaoMin: 20, paraHoje: true, feitaEm: em(HOJE, '09:15') }),
  ]
  // Fora do Hoje: a sessão de estudo de quarta, que a decisão do "Monte meu dia" pode mover ou encurtar.
  const semana: Tarefa[] = [
    base({ id: 't-estudo-qua', titulo: 'Estudar Algoritmos', area: 'Algoritmos', prazo: adicionarDias(HOJE, 1), hora: '10:00', duracaoMin: 60 }),
  ]

  // Projeto "Site da padaria" (o Kanban e o Detalhe do Figma). Fica fora do "Monte meu dia" de propósito:
  // nada para hoje, nada atrasado, nada com hora na terça ou na quarta; o que vence na quarta não tem duração
  // (não pesa no planejado do dia) e o que vence depois tem hora livre no próprio dia (o assistente não puxa).
  // As 3 concluídas dos últimos 14 dias alimentam a previsão de entrega do Detalhe; elas também entram no
  // "concluido" (o Jogador calcula o XP de base com o "cheio"). No "vazio" não há nada: o Nó acabou de chegar.
  const padariaFeitas: Tarefa[] = [
    base({ id: 't-padaria-briefing', titulo: 'Briefing com a Ana Paula', area: 'Freela', projeto: PADARIA, etapa: 'concluida', prazo: '2026-11-10', criadaEm: em('2026-11-09', '10:00'), feitaEm: em('2026-11-10', '16:00') }),
    base({ id: 't-padaria-contrato', titulo: 'Contrato assinado', area: 'Freela', projeto: PADARIA, etapa: 'concluida', prazo: '2026-11-12', criadaEm: em('2026-11-10', '17:00'), feitaEm: em('2026-11-12', '14:00') }),
    base({ id: 't-padaria-logo', titulo: 'Logo da padaria em vetor', area: 'Freela', projeto: PADARIA, etapa: 'concluida', criadaEm: em('2026-11-03', '09:00'), feitaEm: em('2026-11-13', '18:00') }),
  ]
  const padariaAbertas: Tarefa[] = [
    base({
      id: 't-padaria-sobre',
      titulo: 'Texto da seção Sobre',
      area: 'Freela',
      projeto: PADARIA,
      etapa: 'andamento',
      prioridade: 'alta',
      prazo: '2026-11-19',
      hora: '11:30',
      duracaoMin: 90,
      subtarefas: [
        { id: 's1', titulo: 'Ler o briefing da Ana Paula', feita: true },
        { id: 's2', titulo: 'Rascunhar 3 parágrafos', feita: true },
        { id: 's3', titulo: 'Revisar o tom com a Ana', feita: false },
        { id: 's4', titulo: 'Publicar no site', feita: false },
      ],
      quando: 'bloco de foco na Agenda',
      onde: 'Café da biblioteca central',
      ondeNota: 'onde você rende melhor pela manhã',
      criadaEm: em('2026-11-12', '09:00'),
    }),
    base({
      id: 't-padaria-paleta',
      titulo: 'Paleta e tipografia',
      area: 'Freela',
      projeto: PADARIA,
      etapa: 'andamento',
      prioridade: 'media',
      prazo: '2026-11-18',
      subtarefas: [
        { id: 's1', titulo: 'Escolher as 2 fontes', feita: true },
        { id: 's2', titulo: 'Testar o contraste das cores', feita: false },
        { id: 's3', titulo: 'Mandar para a Ana aprovar', feita: false },
      ],
      criadaEm: em('2026-11-13', '10:00'),
    }),
    base({ id: 't-padaria-wireframe', titulo: 'Wireframe da página inicial', area: 'Freela', projeto: PADARIA, prazo: '2026-11-18', prioridade: 'media', criadaEm: em('2026-11-13', '10:30') }),
    base({ id: 't-padaria-fotos', titulo: 'Levantar fotos dos produtos', area: 'Freela', projeto: PADARIA, prazo: '2026-11-19', hora: '18:00', duracaoMin: 60, onde: 'Padaria Pão da Vila', criadaEm: em('2026-11-14', '09:00') }),
    base({ id: 't-padaria-orcamento', titulo: 'Orçamento de hospedagem', area: 'Freela', projeto: PADARIA, prazo: '2026-11-21', hora: '16:00', duracaoMin: 30, prioridade: 'baixa', criadaEm: em('2026-11-14', '09:30') }),
  ]

  if (demo === 'vazio') return { itens: semana }
  if (demo === 'concluido') {
    const horas = ['10:30', '11:50', '13:10', '15:20', '16:45', '08:40', '09:15']
    return {
      itens: [
        ...doDia.map((t, i) => ({ ...t, etapa: 'concluida' as const, bloco: undefined, feitaEm: em(HOJE, horas[i]) })),
        ...semana,
        ...padariaFeitas,
      ],
    }
  }
  return { itens: [...doDia, ...semana, ...padariaFeitas, ...padariaAbertas] }
}
