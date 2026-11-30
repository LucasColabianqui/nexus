import type { Acao } from './acoes'
import type { Evento } from './agenda'
import { adicionarDias, diaDaSemana, diasEntre, instante, isoData } from './formato'
import { cartoesDeExemplo, reduzirCartoes, type AcaoCartoes, type Cartao, type Simulado } from './cartoes'
import { materiaisDeExemplo, reduzirMateriais, type AcaoMateriais, type Material } from './materiais'
import type { Demo } from './tipos'

/**
 * Estudos: matérias com meta de horas na semana, sessões registradas, revisões espaçadas (1, 7 e 30 dias) e o Pomodoro.
 * As provas não moram aqui: vêm da Agenda (eventos "Prova de <matéria>").
 *
 * O QUE DÁ XP NO JOGADOR (figma/ESPECIFICACAO-V1.md, tópico 5), lido do estado (o Desfazer devolve sozinho):
 * - Bloco de Pomodoro concluído, +5: cada instante de `pomodoro.blocosEm` (sessão em andamento) e de
 *   `sessoes[].blocosEm` (sessões registradas). Ref estável: `${sessaoId}#${i}`. O mesmo bloco nunca está nos dois.
 * - Revisão feita, +5: cada item de `revisoes[].feitas` ({ intervalo, data marcada, feitaEm }). "Feita no dia":
 *   `isoData(new Date(feitaEm)) === data`. Ref estável: `${revisao.id}#${intervalo}`.
 * AÇÕES COM NOME ESTÁVEL (para quem preferir ouvir as ações):
 * - 'estudos/concluirBloco'   → bloco concluído (pelo botão ou quando o tempo acaba, em = terminaEm). Uma vez por bloco,
 *   e só com o foco mínimo do bloco feito (`focoSuficiente`: 80%, 20 de 25 min). Antes disso a tela despacha
 *   'estudos/pularParaPausa' (sem XP), e o redutor ignora um 'estudos/concluirBloco' cedo demais.
 * - 'estudos/concluirRevisao' → revisão feita (`noDia` = feita no dia marcado).
 * - 'estudos/desfazerRevisao' → o Desfazer do toast da revisão (traz o mesmo `feitaEm` e `noDia`).
 * 'estudos/pularParaPausa' encerra o foco sem contar o bloco (sem XP). 'estudos/encerrarSessao' move os blocos da
 * sessão para `sessoes[]`; 'estudos/desfazerSessao' os devolve ao Pomodoro reaberto: o XP dos blocos não muda.
 *
 * Mantenha os nomes exportados (EstadoEstudos, AcaoEstudos, reduzirEstudos, estudosDeExemplo): a loja os usa.
 */

export interface Materia {
  id: string
  nome: string
  /** Meta de estudo na semana, em minutos. */
  metaSemanaMin: number
  /** Último simulado da matéria (aparece na próxima prova). */
  ultimoSimulado?: { nota: number; total: number; observacao?: string }
}

/** Tempo de estudo registrado (uma sessão de Pomodoro encerrada). */
export interface SessaoEstudo {
  id: string
  materiaId: string
  assunto?: string
  /** Início e fim em ISO (UTC). */
  inicio: string
  fim: string
  minutos: number
  /** Quando cada bloco de foco da sessão foi concluído (ISO). O Jogador dá +5 XP por bloco. */
  blocosEm: string[]
}

export type IntervaloRevisao = 1 | 7 | 30
export const INTERVALOS: readonly IntervaloRevisao[] = [1, 7, 30]

/** Assunto em revisão espaçada: volta 1, 7 e 30 dias depois. "Feita" agenda a próxima a partir do dia em que foi feita. */
export interface Revisao {
  id: string
  materiaId: string
  tema: string
  /** A próxima revisão a fazer: a de 1, de 7 ou de 30 dias. */
  intervalo: IntervaloRevisao
  /** Dia marcado 'YYYY-MM-DD'. */
  data: string
  duracaoMin: number
  /** Feita a de 30 dias: o ciclo terminou. */
  concluidaEm?: string
  feitas: { intervalo: IntervaloRevisao; data: string; feitaEm: string }[]
}

export type FasePomodoro = 'foco' | 'pausa'

/**
 * Sessão de Pomodoro em andamento. O tempo é guardado em instantes, nunca contado por setInterval:
 * correndo, `terminaEm` diz quando a fase acaba; pausado (só no foco), `restanteSeg` guarda o que falta.
 */
export interface Pomodoro {
  sessaoId: string
  materiaId: string
  assunto?: string
  iniciadaEm: string
  /** 25 min de foco, 5 de pausa e 15 de pausa longa (a cada 4 blocos). No modo rápido de demonstração, 10 s. */
  duracaoFocoSeg: number
  duracaoPausaSeg: number
  duracaoPausaLongaSeg: number
  rapido?: boolean
  /** Número do bloco atual (1, 2, 3…); na tela, "bloco 2 de 4" é a posição no ciclo de 4. */
  bloco: number
  /** Quando cada bloco já concluído nesta sessão terminou (ISO). Interrompido não entra. */
  blocosEm: string[]
  /** Foco já feito nos blocos encerrados, em segundos na escala de 25 min por bloco (também no modo rápido). */
  focoAcumuladoSeg: number
  fase: FasePomodoro
  terminaEm?: string
  restanteSeg?: number
  /** Como o último foco terminou: concluído (conta o bloco) ou interrompido ("Pular para a pausa"). */
  ultimoFoco?: 'concluido' | 'interrompido'
}

export interface EstadoEstudos {
  materias: Materia[]
  sessoes: SessaoEstudo[]
  revisoes: Revisao[]
  /** O que o próximo Pomodoro estuda (fica guardado entre as sessões). */
  foco: { materiaId: string; assunto?: string } | null
  pomodoro: Pomodoro | null
  /** Aviso sonoro no fim do foco e da pausa. */
  som: boolean
  /**
   * Materiais de estudo (só os dados; os arquivos ficam no IndexedDB, ver materiais.ts). Opcional porque os dados
   * guardados antes desta versão não têm: ausente = nenhum material (nunca os de exemplo).
   */
  materiais?: Material[]
  /** Flashcards (v1.1, ver cartoes.ts). Ausente nos dados de antes = nenhum cartão. */
  cartoes?: Cartao[]
  /** Simulados feitos (o último de cada matéria também fica em Materia.ultimoSimulado). */
  simulados?: Simulado[]
}

export type AcaoEstudos =
  | { tipo: 'estudos/escolherFoco'; materiaId: string; assunto?: string }
  | { tipo: 'estudos/iniciarPomodoro'; sessaoId: string; materiaId: string; assunto?: string; em: string; rapido?: boolean }
  | { tipo: 'estudos/pausarPomodoro'; em: string }
  | { tipo: 'estudos/retomarPomodoro'; em: string }
  /** Fim do foco contando o bloco: pelo botão ou quando o tempo acaba (em = terminaEm). O Jogador dá +5 XP. */
  | { tipo: 'estudos/concluirBloco'; sessaoId: string; bloco: number; materiaId: string; em: string }
  /** Fim do foco antes da hora, sem contar o bloco. O tempo focado entra na sessão. */
  | { tipo: 'estudos/pularParaPausa'; sessaoId: string; bloco: number; em: string }
  | { tipo: 'estudos/proximoBloco'; em: string }
  /** Encerra e registra a sessão (as horas da matéria sobem). Menos de 1 min de foco não é registrado. */
  | { tipo: 'estudos/encerrarSessao'; em: string }
  /** Desfazer do toast: tira o registro e reabre a sessão como estava (se não houver outra em andamento). */
  | { tipo: 'estudos/desfazerSessao'; sessaoId: string; pomodoro: Pomodoro }
  /** Revisão feita: agenda a próxima (1 → 7 → 30 dias) ou fecha o ciclo. O Jogador dá +5 XP. */
  | { tipo: 'estudos/concluirRevisao'; id: string; em: string; noDia: boolean }
  /** Desfazer do toast: volta a revisão ao retrato. O Jogador tira os +5 XP. */
  | { tipo: 'estudos/desfazerRevisao'; id: string; retrato: Revisao; feitaEm: string; noDia: boolean }
  | { tipo: 'estudos/adicionarMateria'; materia: Materia }
  /** Nova revisão espaçada (o "Criar revisão" de um material): começa pela de 1 dia. */
  | { tipo: 'estudos/adicionarRevisao'; revisao: Revisao }
  /** Desfazer da criação: só tira revisão que ainda não foi feita nenhuma vez (não mexe em XP). */
  | { tipo: 'estudos/removerRevisao'; id: string }
  /** Apaga de vez. Só para desfazer uma criação (não apaga matéria com sessões, revisões ou Pomodoro). */
  | { tipo: 'estudos/removerMateria'; id: string }
  /**
   * Excluir a matéria (pela lista de Matérias): saem junto as revisões, os flashcards e os simulados dela; as sessões
   * ficam (o histórico e o XP continuam) e os materiais ficam sem matéria. Não exclui com um Pomodoro dela rodando.
   */
  | { tipo: 'estudos/excluirMateria'; id: string }
  /** O Desfazer de excluir: põe de volta o que saiu (só o que ainda não voltou), sem mexer no que mudou depois. */
  | { tipo: 'estudos/restaurarMateria'; retrato: RetratoMateria }
  | { tipo: 'estudos/alternarSom'; ligado: boolean }
  /** Só para a demonstração (?pomodoro=rodando|pausa, em desenvolvimento): põe a sessão num estado pronto. */
  | { tipo: 'estudos/definirPomodoro'; pomodoro: Pomodoro | null }
  | AcaoMateriais
  | AcaoCartoes

// ---------------------------------------------------------------- regras do Pomodoro

export const FOCO_SEG = 25 * 60
export const PAUSA_SEG = 5 * 60
export const PAUSA_LONGA_SEG = 15 * 60
export const BLOCOS_POR_CICLO = 4
/** Blocos de 10 s para conferir o fluxo (?pomodoro=rapido, só em desenvolvimento). */
export const RAPIDO_SEG = 10
/** O bloco só conta (e só dá XP) com 80% do foco feito: 20 de 25 min (8 de 10 s no modo rápido). */
export const FOCO_MINIMO_FRACAO = 0.8

const ms = (iso: string) => Date.parse(iso)
const iso = (t: number) => new Date(t).toISOString()

/** Segundos que faltam na fase atual (fração de segundo inclusa). */
export function restanteDaFase(p: Pomodoro, em: string | number): number {
  const t = typeof em === 'number' ? em : ms(em)
  if (p.terminaEm) return Math.max(0, (ms(p.terminaEm) - t) / 1000)
  return p.restanteSeg ?? duracaoDaFase(p)
}

/** O bloco em foco já pode ser concluído (contado)? Só com o foco mínimo feito; no fim do tempo, sempre. */
export function focoSuficiente(p: Pomodoro, em: string | number): boolean {
  if (p.fase !== 'foco') return false
  const feito = p.duracaoFocoSeg - restanteDaFase(p, em)
  return feito >= p.duracaoFocoSeg * FOCO_MINIMO_FRACAO - 1e-6
}

/** Duração total da fase atual: o foco, a pausa curta ou a longa (depois do 4º bloco do ciclo). */
export function duracaoDaFase(p: Pomodoro): number {
  if (p.fase === 'foco') return p.duracaoFocoSeg
  return ehPausaLonga(p.bloco) ? p.duracaoPausaLongaSeg : p.duracaoPausaSeg
}

export const ehPausaLonga = (bloco: number) => bloco % BLOCOS_POR_CICLO === 0

/** Posição do bloco no ciclo de 4 (o 5º bloco é o "1 de 4" do ciclo seguinte). */
export const blocoNoCiclo = (bloco: number) => ((bloco - 1) % BLOCOS_POR_CICLO) + 1

/** Foco feito no bloco atual, em segundos na escala de 25 min. */
function focoDoBloco(p: Pomodoro, em: string | number): number {
  if (p.fase !== 'foco') return 0
  const feito = p.duracaoFocoSeg - restanteDaFase(p, em)
  return (FOCO_SEG * Math.max(0, feito)) / p.duracaoFocoSeg
}

/** Minutos que a sessão registraria agora (os blocos encerrados e o foco em curso). */
export function minutosDaSessao(p: Pomodoro, em: string | number): number {
  return Math.round((p.focoAcumuladoSeg + focoDoBloco(p, em)) / 60)
}

function encerrarFoco(p: Pomodoro, em: string, como: 'concluido' | 'interrompido'): Pomodoro {
  const focoAcumuladoSeg = p.focoAcumuladoSeg + focoDoBloco(p, em)
  const pausa = ehPausaLonga(p.bloco) ? p.duracaoPausaLongaSeg : p.duracaoPausaSeg
  return {
    ...p,
    fase: 'pausa',
    focoAcumuladoSeg,
    blocosEm: como === 'concluido' ? [...p.blocosEm, em] : p.blocosEm,
    terminaEm: iso(ms(em) + pausa * 1000),
    restanteSeg: undefined,
    ultimoFoco: como,
  }
}

/** A ação vale para o bloco em foco agora? (Um aviso atrasado de um bloco que já acabou é ignorado.) */
const ehOBlocoAtual = (p: Pomodoro | null, sessaoId: string, bloco: number): p is Pomodoro =>
  !!p && p.fase === 'foco' && p.sessaoId === sessaoId && p.bloco === bloco

// ---------------------------------------------------------------- revisões

const PROXIMO: Record<IntervaloRevisao, IntervaloRevisao | null> = { 1: 7, 7: 30, 30: null }

/** O próximo intervalo depois deste (null: o ciclo fecha na de 30 dias). */
export const proximoIntervalo = (i: IntervaloRevisao) => PROXIMO[i]

function fazerRevisao(r: Revisao, em: string): Revisao {
  const feitas = [...r.feitas, { intervalo: r.intervalo, data: r.data, feitaEm: em }]
  const prox = PROXIMO[r.intervalo]
  if (!prox) return { ...r, feitas, concluidaEm: em }
  return { ...r, feitas, intervalo: prox, data: adicionarDias(isoData(new Date(em)), prox) }
}

// ---------------------------------------------------------------- redutor

export function reduzirEstudos(s: EstadoEstudos, a: Acao): EstadoEstudos {
  if (a.tipo.startsWith('estudos/') && /Cartao|Simulado/.test(a.tipo)) return reduzirCartoes(s, a)
  switch (a.tipo) {
    case 'estudos/escolherFoco':
      if (s.pomodoro || !s.materias.some((m) => m.id === a.materiaId)) return s
      return { ...s, foco: { materiaId: a.materiaId, assunto: a.assunto } }

    case 'estudos/iniciarPomodoro': {
      if (s.pomodoro || !s.materias.some((m) => m.id === a.materiaId)) return s
      const foco = a.rapido ? RAPIDO_SEG : FOCO_SEG
      const pomodoro: Pomodoro = {
        sessaoId: a.sessaoId,
        materiaId: a.materiaId,
        assunto: a.assunto,
        iniciadaEm: a.em,
        duracaoFocoSeg: foco,
        duracaoPausaSeg: a.rapido ? RAPIDO_SEG : PAUSA_SEG,
        duracaoPausaLongaSeg: a.rapido ? RAPIDO_SEG : PAUSA_LONGA_SEG,
        ...(a.rapido ? { rapido: true } : {}),
        bloco: 1,
        blocosEm: [],
        focoAcumuladoSeg: 0,
        fase: 'foco',
        terminaEm: iso(ms(a.em) + foco * 1000),
      }
      return { ...s, pomodoro, foco: { materiaId: a.materiaId, assunto: a.assunto } }
    }

    case 'estudos/pausarPomodoro': {
      const p = s.pomodoro
      if (!p || p.fase !== 'foco' || !p.terminaEm) return s
      // Sem arredondar (o Timer arredonda só na tela): pausar e retomar não ganha nem perde tempo.
      const restanteSeg = restanteDaFase(p, a.em)
      // O foco já acabou: não há o que pausar (a vigia conclui o bloco em terminaEm).
      if (restanteSeg <= 0) return s
      return { ...s, pomodoro: { ...p, terminaEm: undefined, restanteSeg } }
    }

    case 'estudos/retomarPomodoro': {
      const p = s.pomodoro
      if (!p || p.fase !== 'foco' || p.terminaEm) return s
      return { ...s, pomodoro: { ...p, terminaEm: iso(ms(a.em) + restanteDaFase(p, a.em) * 1000), restanteSeg: undefined } }
    }

    case 'estudos/concluirBloco':
      // Sem o foco mínimo, o bloco não conta (quem conclui cedo despacha 'estudos/pularParaPausa').
      return ehOBlocoAtual(s.pomodoro, a.sessaoId, a.bloco) && focoSuficiente(s.pomodoro, a.em) ? { ...s, pomodoro: encerrarFoco(s.pomodoro, a.em, 'concluido') } : s

    case 'estudos/pularParaPausa':
      return ehOBlocoAtual(s.pomodoro, a.sessaoId, a.bloco) ? { ...s, pomodoro: encerrarFoco(s.pomodoro, a.em, 'interrompido') } : s

    case 'estudos/proximoBloco': {
      const p = s.pomodoro
      if (!p || p.fase !== 'pausa') return s
      return {
        ...s,
        pomodoro: { ...p, fase: 'foco', bloco: p.bloco + 1, terminaEm: iso(ms(a.em) + p.duracaoFocoSeg * 1000), restanteSeg: undefined, ultimoFoco: undefined },
      }
    }

    case 'estudos/encerrarSessao': {
      const p = s.pomodoro
      if (!p) return s
      const minutos = minutosDaSessao(p, a.em)
      if (minutos < 1) return { ...s, pomodoro: null }
      const sessao: SessaoEstudo = {
        id: p.sessaoId,
        materiaId: p.materiaId,
        assunto: p.assunto,
        inicio: p.iniciadaEm,
        fim: a.em,
        minutos,
        blocosEm: p.blocosEm,
      }
      return { ...s, pomodoro: null, sessoes: [...s.sessoes.filter((x) => x.id !== sessao.id), sessao] }
    }

    case 'estudos/desfazerSessao': {
      // Com outro Pomodoro já aberto não dá para reabrir esta sessão: ela continua registrada (o foco e o XP dos
      // blocos não somem). Tirar só o registro apagaria um estudo que aconteceu.
      if (s.pomodoro) return s
      const tinha = s.sessoes.some((x) => x.id === a.sessaoId)
      return { ...s, sessoes: tinha ? s.sessoes.filter((x) => x.id !== a.sessaoId) : s.sessoes, pomodoro: a.pomodoro }
    }

    case 'estudos/concluirRevisao': {
      const r = s.revisoes.find((x) => x.id === a.id)
      if (!r || r.concluidaEm) return s
      return { ...s, revisoes: s.revisoes.map((x) => (x.id === a.id ? fazerRevisao(x, a.em) : x)) }
    }

    case 'estudos/desfazerRevisao':
      if (!s.revisoes.some((x) => x.id === a.id)) return s
      return { ...s, revisoes: s.revisoes.map((x) => (x.id === a.id ? a.retrato : x)) }

    case 'estudos/adicionarMateria': {
      const nome = a.materia.nome.trim().toLocaleLowerCase('pt-BR')
      if (s.materias.some((m) => m.id === a.materia.id || m.nome.trim().toLocaleLowerCase('pt-BR') === nome)) return s
      return { ...s, materias: [...s.materias, a.materia], foco: s.foco ?? { materiaId: a.materia.id } }
    }

    case 'estudos/adicionarRevisao':
      if (s.revisoes.some((r) => r.id === a.revisao.id) || !s.materias.some((m) => m.id === a.revisao.materiaId)) return s
      return { ...s, revisoes: [...s.revisoes, a.revisao] }

    case 'estudos/removerRevisao':
      if (!s.revisoes.some((r) => r.id === a.id && !r.feitas.length)) return s
      return { ...s, revisoes: s.revisoes.filter((r) => r.id !== a.id) }

    case 'estudos/removerMateria': {
      const emUso =
        s.sessoes.some((x) => x.materiaId === a.id) ||
        s.revisoes.some((x) => x.materiaId === a.id) ||
        s.pomodoro?.materiaId === a.id ||
        !!s.materiais?.some((x) => x.materiaId === a.id || x.sugestaoIA?.materiaId === a.id)
      if (emUso || !s.materias.some((m) => m.id === a.id)) return s
      const materias = s.materias.filter((m) => m.id !== a.id)
      const foco = s.foco?.materiaId === a.id ? (materias[0] ? { materiaId: materias[0].id } : null) : s.foco
      return { ...s, materias, foco }
    }

    case 'estudos/excluirMateria': {
      if (s.pomodoro?.materiaId === a.id || !s.materias.some((m) => m.id === a.id)) return s
      const materias = s.materias.filter((m) => m.id !== a.id)
      const foco = s.foco?.materiaId === a.id ? (materias[0] ? { materiaId: materias[0].id } : null) : s.foco
      return {
        ...s,
        materias,
        foco,
        revisoes: s.revisoes.filter((r) => r.materiaId !== a.id),
        ...(s.cartoes ? { cartoes: s.cartoes.filter((c) => c.materiaId !== a.id) } : {}),
        ...(s.simulados ? { simulados: s.simulados.filter((x) => x.materiaId !== a.id) } : {}),
        ...(s.materiais
          ? {
              materiais: s.materiais.map((m) =>
                m.materiaId === a.id || m.sugestaoIA?.materiaId === a.id
                  ? { ...m, materiaId: m.materiaId === a.id ? undefined : m.materiaId, sugestaoIA: m.sugestaoIA?.materiaId === a.id ? undefined : m.sugestaoIA }
                  : m,
              ),
            }
          : {}),
      }
    }

    case 'estudos/restaurarMateria': {
      const r = a.retrato
      if (s.materias.some((m) => m.id === r.materia.id)) return s
      const i = Math.max(0, Math.min(s.materias.length, r.posicao))
      const faltam = <T extends { id: string }>(atuais: readonly T[] | undefined, antes: readonly T[]) => antes.filter((x) => !(atuais ?? []).some((y) => y.id === x.id))
      const materiais = s.materiais?.map((m) => r.materiais.find((x) => x.id === m.id && !m.materiaId) ?? m)
      return {
        ...s,
        materias: [...s.materias.slice(0, i), r.materia, ...s.materias.slice(i)],
        foco: r.foco ?? s.foco,
        revisoes: [...s.revisoes, ...faltam(s.revisoes, r.revisoes)],
        ...(r.cartoes.length || s.cartoes ? { cartoes: [...(s.cartoes ?? []), ...faltam(s.cartoes, r.cartoes)] } : {}),
        ...(r.simulados.length || s.simulados ? { simulados: [...(s.simulados ?? []), ...faltam(s.simulados, r.simulados)] } : {}),
        ...(materiais ? { materiais } : {}),
      }
    }

    case 'estudos/alternarSom':
      return s.som === a.ligado ? s : { ...s, som: a.ligado }

    case 'estudos/definirPomodoro':
      return { ...s, pomodoro: a.pomodoro, foco: a.pomodoro ? { materiaId: a.pomodoro.materiaId, assunto: a.pomodoro.assunto } : s.foco }

    default: {
      if (!a.tipo.startsWith('estudos/')) return s
      const antes = s.materiais ?? []
      const materiais = reduzirMateriais(antes, a, new Set(s.materias.map((m) => m.id)))
      return materiais === antes ? s : { ...s, materiais }
    }
  }
}

// ---------------------------------------------------------------- leituras (puras, para a tela e os testes)

/** Segunda-feira da semana de um dia 'YYYY-MM-DD'. */
export function inicioDaSemana(dia: string): string {
  return adicionarDias(dia, -((diaDaSemana(dia) + 6) % 7))
}

/** Minutos estudados por matéria na semana (segunda a domingo) do dia dado. */
export function minutosNaSemana(s: EstadoEstudos, hoje: string): Map<string, number> {
  const ini = inicioDaSemana(hoje)
  const fim = adicionarDias(ini, 7)
  const porMateria = new Map<string, number>()
  for (const x of s.sessoes) {
    const dia = isoData(new Date(x.inicio))
    if (dia < ini || dia >= fim) continue
    porMateria.set(x.materiaId, (porMateria.get(x.materiaId) ?? 0) + x.minutos)
  }
  return porMateria
}

/** Revisões para fazer hoje (as do dia e as atrasadas), na ordem do dia marcado. */
export function revisoesDeHoje(s: EstadoEstudos, hoje: string): Revisao[] {
  return s.revisoes.filter((r) => !r.concluidaEm && r.data <= hoje).sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0))
}

/** Revisões dos próximos dias, por data. */
export function proximasRevisoes(s: EstadoEstudos, hoje: string): Revisao[] {
  return s.revisoes.filter((r) => !r.concluidaEm && r.data > hoje).sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0))
}

export interface ProvaMarcada {
  evento: Evento
  materia: Materia
  /** Dias de calendário até a prova (0 = hoje). */
  dias: number
}

export const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR')
export const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** O título cita a matéria como palavra inteira ("Física II" não casa com "Física III"). Os dois já sem acento. */
export const citaMateria = (titulo: string, nome: string) => new RegExp(`(^|[^a-z0-9])${escapar(nome.trim())}($|[^a-z0-9])`).test(titulo)

/**
 * Provas que ainda não acabaram, a partir da Agenda: eventos que começam com "Prova" e citam uma matéria cadastrada
 * (sem matéria, a prova não entra em Estudos). Em ordem de data.
 */
export function provasMarcadas(s: EstadoEstudos, eventos: Evento[], agoraMs: number): ProvaMarcada[] {
  const hoje = isoData(new Date(agoraMs))
  const lista: ProvaMarcada[] = []
  for (const evento of eventos) {
    if (!/^prova\b/.test(semAcento(evento.titulo))) continue
    if (instante(evento.data, evento.fim) <= agoraMs) continue
    const titulo = semAcento(evento.titulo)
    const materia = [...s.materias].sort((a, b) => b.nome.length - a.nome.length).find((m) => citaMateria(titulo, semAcento(m.nome)))
    if (materia) lista.push({ evento, materia, dias: diasEntre(hoje, evento.data) })
  }
  return lista.sort((a, b) => instante(a.evento.data, a.evento.inicio) - instante(b.evento.data, b.evento.inicio))
}

// ---------------------------------------------------------------- dados de exemplo (os do Figma, semana de 16 a 22/11)

const em = (data: string, hora: string) => new Date(instante(data, hora)).toISOString()
const fimDe = (data: string, hora: string, minutos: number) => new Date(instante(data, hora) + minutos * 60_000).toISOString()

function sessao(id: string, materiaId: string, data: string, hora: string, minutos: number, assunto?: string): SessaoEstudo {
  // Blocos de 25 min com pausas de 5: um bloco concluído a cada 30 min desde o início.
  const blocosEm = Array.from({ length: Math.floor(minutos / 30) }, (_, i) => fimDe(data, hora, 25 + i * 30))
  return { id, materiaId, assunto, inicio: em(data, hora), fim: fimDe(data, hora, minutos), minutos, blocosEm }
}

export function estudosDeExemplo(demo: Demo): EstadoEstudos {
  if (demo === 'vazio') return { materias: [], sessoes: [], revisoes: [], foco: null, pomodoro: null, som: true, materiais: [] }

  const materias: Materia[] = [
    { id: 'm-calculo', nome: 'Cálculo II', metaSemanaMin: 6 * 60 },
    { id: 'm-fisica', nome: 'Física II', metaSemanaMin: 6 * 60, ultimoSimulado: { nota: 6.5, total: 10, observacao: 'Os erros foram em atrito e plano inclinado.' } },
    { id: 'm-algoritmos', nome: 'Algoritmos', metaSemanaMin: 5 * 60 },
    { id: 'm-ingles', nome: 'Inglês instrumental', metaSemanaMin: 3 * 60 },
  ]

  // 12h30 de 20h na semana: Cálculo II 4h, Física II 5h30, Algoritmos 2h e Inglês 1h. A da semana passada não conta.
  const sessoes: SessaoEstudo[] = [
    sessao('s-calc-0', 'm-calculo', '2026-11-12', '19:00', 90, 'lista 2'),
    sessao('s-fis-1', 'm-fisica', '2026-11-16', '06:30', 150, 'leis de Newton'),
    sessao('s-ing-1', 'm-ingles', '2026-11-16', '12:00', 60),
    sessao('s-calc-1', 'm-calculo', '2026-11-16', '19:00', 120, 'integrais por partes'),
    sessao('s-alg-1', 'm-algoritmos', '2026-11-16', '21:10', 120, 'notação Big O'),
    sessao('s-calc-2', 'm-calculo', '2026-11-17', '08:00', 120, 'lista 3'),
    sessao('s-fis-2', 'm-fisica', '2026-11-17', '10:30', 180, 'atrito e plano inclinado'),
  ]

  const rev = (id: string, materiaId: string, tema: string, intervalo: IntervaloRevisao, data: string, duracaoMin: number, feitas: Revisao['feitas'] = []): Revisao => ({
    id,
    materiaId,
    tema,
    intervalo,
    data,
    duracaoMin,
    feitas,
  })
  const feita = (intervalo: IntervaloRevisao, data: string, hora = '07:30') => ({ intervalo, data, feitaEm: em(data, hora) })

  let revisoes: Revisao[] = [
    // As 3 de hoje, na ordem do Figma.
    rev('r-newton', 'm-fisica', 'Leis de Newton', 7, '2026-11-17', 15, [feita(1, '2026-11-10')]),
    rev('r-integrais', 'm-calculo', 'Integrais por partes', 1, '2026-11-17', 20),
    rev('r-bigo', 'm-algoritmos', 'Notação Big O', 30, '2026-11-17', 10, [feita(1, '2026-10-12'), feita(7, '2026-10-18')]),
    // As dos próximos dias.
    rev('r-arvores', 'm-algoritmos', 'Árvores binárias', 1, '2026-11-18', 15),
    rev('r-circular', 'm-fisica', 'Movimento circular', 7, '2026-11-19', 15, [feita(1, '2026-11-12')]),
    rev('r-skimming', 'm-ingles', 'Skimming e scanning', 7, '2026-11-21', 10, [feita(1, '2026-11-14')]),
    rev('r-cadeia', 'm-calculo', 'Regra da cadeia', 30, '2026-11-24', 20, [feita(1, '2026-10-19'), feita(7, '2026-10-25')]),
  ]

  // Tudo concluído: as 3 de hoje já feitas de manhã e reagendadas.
  if (demo === 'concluido') {
    revisoes = revisoes.map((r, i) => (i < 3 ? fazerRevisao(r, em('2026-11-17', ['07:10', '07:30', '07:45'][i])) : r))
  }

  return {
    materias,
    sessoes,
    revisoes,
    foco: { materiaId: 'm-calculo', assunto: 'lista 3' },
    pomodoro: null,
    som: true,
    materiais: materiaisDeExemplo(demo),
    cartoes: cartoesDeExemplo('2026-11-17', em('2026-11-10', '20:00')),
  }
}

/** O que sai quando a matéria é excluída (para o Desfazer pôr de volta). */
export interface RetratoMateria {
  materia: Materia
  posicao: number
  /** O foco do Pomodoro, se era nesta matéria. */
  foco?: EstadoEstudos['foco']
  revisoes: Revisao[]
  cartoes: Cartao[]
  simulados: Simulado[]
  /** Os materiais como estavam (com a matéria), para ela voltar neles. */
  materiais: Material[]
}

/** O retrato da matéria antes de excluir: a posição e tudo o que é dela. */
export function retratoDaMateria(s: EstadoEstudos, id: string): RetratoMateria | undefined {
  const posicao = s.materias.findIndex((m) => m.id === id)
  if (posicao < 0) return undefined
  return {
    materia: s.materias[posicao],
    posicao,
    ...(s.foco?.materiaId === id ? { foco: s.foco } : {}),
    revisoes: s.revisoes.filter((r) => r.materiaId === id),
    cartoes: (s.cartoes ?? []).filter((c) => c.materiaId === id),
    simulados: (s.simulados ?? []).filter((x) => x.materiaId === id),
    materiais: (s.materiais ?? []).filter((m) => m.materiaId === id || m.sugestaoIA?.materiaId === id),
  }
}
