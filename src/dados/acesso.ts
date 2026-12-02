/**
 * Acesso: Entrar com a chave de acesso e o Onboarding de 4 passos (ESPECIFICACAO-V1, tópico 1; Figma página 02).
 *
 * Não existe servidor nem credencial de verdade: a chave é o texto do e-mail de boas-vindas (CHAVE_DE_EXEMPLO) e a
 * validação é local. A fatia guarda a sessão, as tentativas erradas, o bloqueio e as escolhas do onboarding que não
 * moram em outra fatia (o perfil e a resposta sobre a agenda). Módulos e assistente vão para `config`, pelas ações
 * `config/modulo` e `config/assistente`.
 */
import type { Acao } from './acoes'
import { agora } from './formato'
import type { Estado } from './loja'
import type { Demo } from './tipos'

/** A chave do e-mail de boas-vindas (dado de exemplo, não é segredo). */
export const CHAVE_DE_EXEMPLO = '7KQ2-9FJD-P4LA'
/** Tentativas erradas seguidas antes do bloqueio. */
export const MAX_TENTATIVAS = 5
/** Duração do bloqueio. Pendência do dono (ESPECIFICACAO-V1, tópico 6, item 4): mude só aqui. */
export const BLOQUEIO_MIN = 15
const MINUTO_MS = 60_000
const BLOQUEIO_MS = BLOQUEIO_MIN * MINUTO_MS

/** Arredonda para cima até o próximo minuto cheio: o aviso diz "às HH:MM" e a entrada abre exatamente nesse minuto. */
function proximoMinutoCheio(ms: number): number {
  return Math.ceil(ms / MINUTO_MS) * MINUTO_MS
}

export type Perfil = 'estudante' | 'autonomo' | 'os-dois'
/** Resposta do passo Agenda: ainda não respondeu, conectou (simulado, só leitura) ou "Agora não". */
export type EscolhaAgenda = 'pendente' | 'conectada' | 'agora-nao'

export interface EstadoAcesso {
  /** 'dentro': entrou e passou do onboarding; 'fora': precisa entrar; 'onboarding': entrou e falta configurar. */
  sessao: 'dentro' | 'fora' | 'onboarding'
  /** Já passou pelo onboarding uma vez: entrar de novo vai direto para o Hoje. */
  onboardingFeito: boolean
  /** Tentativas erradas seguidas (zera ao acertar, ao pedir nova chave durante o bloqueio ou quando o bloqueio passa). */
  tentativas: number
  /** Instante (ms) em que o bloqueio acaba, sempre num minuto cheio; null = sem bloqueio. */
  bloqueadoAte: number | null
  /** Instante (ms) do último "Não recebi a chave" / "Pedir nova chave" (envio simulado). */
  chaveReenviadaEm: number | null
  /** Perfil escolhido no passo 1 (define os módulos sugeridos). */
  perfil: Perfil | null
  agenda: EscolhaAgenda
}

export type AcaoAcesso =
  /** Confere a chave no instante `em` (ms). Errada: conta a tentativa e, na 5ª, bloqueia. Ignorada durante o bloqueio. */
  /** `confere`: o resultado de conferir a chave no servidor (app publicado); sem ele, a conferência é a local. */
  | { tipo: 'acesso/entrar'; chave: string; em: number; confere?: boolean }
  /**
   * "Não recebi a chave" e "Pedir nova chave": simula o reenvio. Só durante o bloqueio ele libera a entrada e zera as
   * tentativas (a chave nova invalida a velha); fora dele, só registra o envio, para o reenvio não virar um jeito de
   * ganhar tentativas sem limite.
   */
  | { tipo: 'acesso/pedirChave'; em: number }
  | { tipo: 'acesso/perfil'; perfil: Perfil }
  | { tipo: 'acesso/agenda'; escolha: EscolhaAgenda }
  /** Fim do onboarding (Começar ou Pular): a sessão fica "dentro". */
  | { tipo: 'acesso/concluirOnboarding' }
  | { tipo: 'acesso/sair' }

/** Maiúsculas, sem hífens, espaços nem pontuação: "7kq2 9fjd-p4la" vira "7KQ29FJDP4LA". */
export function normalizarChave(chave: string): string {
  return chave.toUpperCase().replace(/[^0-9A-Z]/g, '')
}

export function chaveConfere(chave: string): boolean {
  const n = normalizarChave(chave)
  return n.length > 0 && n === normalizarChave(CHAVE_DE_EXEMPLO)
}

/** O bloqueio ainda vale no instante `em`? */
export function bloqueado(s: Pick<EstadoAcesso, 'bloqueadoAte'>, em: number): boolean {
  return s.bloqueadoAte !== null && em < s.bloqueadoAte
}

/** Tentativas que ainda contam: depois que o bloqueio passa, a contagem recomeça. */
function tentativasQueContam(s: EstadoAcesso, em: number): number {
  return s.bloqueadoAte !== null && em >= s.bloqueadoAte ? 0 : s.tentativas
}

export type SituacaoEntrar =
  | { tipo: 'padrao' }
  /** Errou e ainda pode tentar: restam N tentativas. */
  | { tipo: 'erro'; restam: number }
  /** Bloqueado até o instante `ate` (ms). */
  | { tipo: 'bloqueio'; ate: number }

/** Como a tela Entrar está no instante `em`: Padrão, Erro ou Bloqueio. O bloqueio acaba sozinho pelo relógio. */
export function situacaoDoEntrar(s: EstadoAcesso, em: number): SituacaoEntrar {
  if (bloqueado(s, em)) return { tipo: 'bloqueio', ate: s.bloqueadoAte! }
  const t = tentativasQueContam(s, em)
  return t > 0 ? { tipo: 'erro', restam: MAX_TENTATIVAS - t } : { tipo: 'padrao' }
}

export function reduzirAcesso(s: EstadoAcesso, a: Acao): EstadoAcesso {
  switch (a.tipo) {
    case 'acesso/entrar': {
      if (bloqueado(s, a.em)) return s
      if (a.confere ?? chaveConfere(a.chave))
        return { ...s, sessao: s.onboardingFeito ? 'dentro' : 'onboarding', tentativas: 0, bloqueadoAte: null, chaveReenviadaEm: null }
      const tentativas = tentativasQueContam(s, a.em) + 1
      return tentativas >= MAX_TENTATIVAS
        ? { ...s, tentativas: MAX_TENTATIVAS, bloqueadoAte: proximoMinutoCheio(a.em + BLOQUEIO_MS), chaveReenviadaEm: null }
        : // O aviso "Chave reenviada" sai: o erro desta tentativa é o que vale agora.
          { ...s, tentativas, bloqueadoAte: null, chaveReenviadaEm: null }
    }
    case 'acesso/pedirChave':
      return bloqueado(s, a.em)
        ? { ...s, tentativas: 0, bloqueadoAte: null, chaveReenviadaEm: a.em }
        : { ...s, chaveReenviadaEm: a.em }
    case 'acesso/perfil':
      return s.perfil === a.perfil ? s : { ...s, perfil: a.perfil }
    case 'acesso/agenda':
      return s.agenda === a.escolha ? s : { ...s, agenda: a.escolha }
    case 'acesso/concluirOnboarding':
      return s.sessao === 'dentro' && s.onboardingFeito ? s : { ...s, sessao: 'dentro', onboardingFeito: true }
    case 'acesso/sair':
      return s.sessao === 'fora' ? s : { ...s, sessao: 'fora', tentativas: 0, bloqueadoAte: null, chaveReenviadaEm: null }
    default:
      return s
  }
}

// ---------------------------------------------------------------- parâmetro de demonstração ?acesso=fora|onboarding

type SessaoDemo = 'fora' | 'onboarding' | null
let sessaoDaUrlLida: SessaoDemo | undefined

/**
 * Lê ?acesso=fora|onboarding uma vez só e tira o parâmetro da URL, como os outros parâmetros de demonstração.
 * Guarda a resposta: o StrictMode chama o inicializador da loja duas vezes, e a segunda já não acha o parâmetro.
 */
function sessaoDaUrl(): SessaoDemo {
  if (sessaoDaUrlLida !== undefined) return sessaoDaUrlLida
  sessaoDaUrlLida = null
  if (typeof window === 'undefined') return null
  const url = new URL(window.location.href)
  const v = url.searchParams.get('acesso')
  if (v === 'fora' || v === 'onboarding') sessaoDaUrlLida = v
  if (v !== null) {
    url.searchParams.delete('acesso')
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  }
  return sessaoDaUrlLida
}

// ---------------------------------------------------------------- o acesso sobrevive a recarregar (sessionStorage)

/**
 * O que fica guardado na aba para recarregar a página não desfazer o Sair, o bloqueio nem o meio do onboarding.
 * O relógio de demonstração recomeça às 14:32 a cada carga, então o bloqueio vai como tempo restante (e o instante
 * real em que foi guardado), não como instante absoluto. O aviso "Chave reenviada" é passageiro e não vai.
 */
export interface AcessoGuardado {
  sessao: EstadoAcesso['sessao']
  onboardingFeito: boolean
  tentativas: number
  /** Quanto faltava do bloqueio (ms) quando foi guardado; null = sem bloqueio. */
  bloqueioRestanteMs: number | null
  perfil: Perfil | null
  agenda: EscolhaAgenda
  /** Date.now() de quando foi guardado (relógio de verdade, não o de demonstração). */
  salvoEm: number
}

const CHAVE_GUARDADA = 'nexus.acesso'

/** O que guardar de `s` no instante `em` (relógio do app) e `real` (Date.now()). Puro, para testar sem navegador. */
export function paraGuardar(s: EstadoAcesso, em: number, real: number): AcessoGuardado {
  const preso = bloqueado(s, em)
  return {
    sessao: s.sessao,
    onboardingFeito: s.onboardingFeito,
    tentativas: tentativasQueContam(s, em),
    bloqueioRestanteMs: preso ? s.bloqueadoAte! - em : null,
    perfil: s.perfil,
    agenda: s.agenda,
    salvoEm: real,
  }
}

const SESSOES = ['dentro', 'fora', 'onboarding']
const PERFIS = ['estudante', 'autonomo', 'os-dois']
const AGENDAS = ['pendente', 'conectada', 'agora-nao']

/** Devolve o acesso guardado no instante `em` (relógio do app) e `real` (Date.now()), ou null se não serve. Puro. */
export function doGuardado(g: unknown, em: number, real: number): EstadoAcesso | null {
  if (typeof g !== 'object' || g === null) return null
  const v = g as Partial<AcessoGuardado>
  if (!SESSOES.includes(v.sessao as string) || typeof v.onboardingFeito !== 'boolean') return null
  if (typeof v.tentativas !== 'number' || typeof v.salvoEm !== 'number') return null
  if (v.perfil !== null && !PERFIS.includes(v.perfil as string)) return null
  if (!AGENDAS.includes(v.agenda as string)) return null
  const restante = typeof v.bloqueioRestanteMs === 'number' ? v.bloqueioRestanteMs - Math.max(0, real - v.salvoEm) : 0
  const preso = restante > 0
  const esgotado = typeof v.bloqueioRestanteMs === 'number' && !preso
  return {
    sessao: v.sessao!,
    onboardingFeito: v.onboardingFeito,
    // O bloqueio passou com a página fechada: a contagem recomeça, como no relógio que anda.
    tentativas: preso ? MAX_TENTATIVAS : esgotado ? 0 : Math.min(Math.max(0, Math.floor(v.tentativas)), MAX_TENTATIVAS - 1),
    bloqueadoAte: preso ? proximoMinutoCheio(em + restante) : null,
    chaveReenviadaEm: null,
    perfil: v.perfil ?? null,
    agenda: v.agenda!,
  }
}

function armazenamento(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage
  } catch {
    return null
  }
}

/**
 * Guarda o acesso nesta aba. A tela de Acesso chama a cada mudança e na saída (entrou ou concluiu); o Sair cai no
 * Entrar, que guarda o "fora". Uma aba nova começa do exemplo, como sempre.
 */
export function guardarAcesso(s: EstadoAcesso) {
  try {
    armazenamento()?.setItem(CHAVE_GUARDADA, JSON.stringify(paraGuardar(s, agora().getTime(), Date.now())))
  } catch {
    // Sem armazenamento (aba privada, cota): recarregar volta ao exemplo, como antes.
  }
}

function lerAcessoGuardado(): EstadoAcesso | null {
  try {
    const bruto = armazenamento()?.getItem(CHAVE_GUARDADA)
    return bruto ? doGuardado(JSON.parse(bruto), agora().getTime(), Date.now()) : null
  } catch {
    return null
  }
}

/**
 * A Bia já entrou e já passou pelo onboarding (estudante, Google Calendar conectado): o app abre "dentro".
 * ?acesso=fora começa em Entrar; ?acesso=onboarding começa no passo 1, como numa conta nova. Sem o parâmetro, vale o
 * que esta aba guardou (Sair, bloqueio, meio do onboarding), para recarregar a página não desfazer nada disso.
 */
export function acessoDeExemplo(_demo: Demo): EstadoAcesso {
  const demo = sessaoDaUrl()
  if (demo === null) {
    const guardado = lerAcessoGuardado()
    if (guardado) return guardado
  }
  const nova = demo === 'onboarding'
  return {
    sessao: demo ?? 'dentro',
    onboardingFeito: !nova,
    tentativas: 0,
    bloqueadoAte: null,
    chaveReenviadaEm: null,
    perfil: nova ? null : 'estudante',
    agenda: nova ? 'pendente' : 'conectada',
  }
}

/**
 * Um aparelho que nunca usou o Nexus (nada guardado): começa em Entrar e depois no onboarding, onde o padrão é
 * começar vazio. Se esta aba já estava no meio desse caminho (recarregou no passo 2), continua de onde parou.
 */
export function acessoDeContaNova(): EstadoAcesso {
  return (
    lerAcessoGuardado() ?? {
      sessao: 'fora',
      onboardingFeito: false,
      tentativas: 0,
      bloqueadoAte: null,
      chaveReenviadaEm: null,
      perfil: null,
      agenda: 'pendente',
    }
  )
}

/** Fora da moldura: o App mostra a tela de Acesso (Entrar ou Onboarding) no lugar do app. */
export function precisaDeAcesso(e: Estado): boolean {
  return e.acesso.sessao !== 'dentro'
}
