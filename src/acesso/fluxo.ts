/**
 * Leituras puras do Acesso: os passos do onboarding, os perfis e os módulos sugeridos, a rota certa para cada sessão
 * e os textos que dependem de número ou hora. A tela só lê daqui e despacha as ações.
 */
import type { Acao } from '../dados/acoes'
import { MAX_TENTATIVAS, type EstadoAcesso, type Perfil } from '../dados/acesso'
import { horaMin } from '../dados/formato'
import { gruposDeModulos } from '../dados/modulos'
import { moduloLigado, type EstadoConfig } from '../dados/pequenas'

export const PASSOS = ['Perfil', 'Módulos', 'Agenda', 'Assistente'] as const
export type NumeroPasso = 1 | 2 | 3 | 4
export const TOTAL_PASSOS = PASSOS.length

export interface OpcaoPerfil {
  id: Perfil
  titulo: string
  descricao: string
  icone: string
}

/** Passo 1, com os textos do Figma (tela-acesso.js). */
export const PERFIS: readonly OpcaoPerfil[] = [
  { id: 'estudante', titulo: 'Estudante', descricao: 'faculdade, estágio e casa', icone: 'livro' },
  { id: 'autonomo', titulo: 'Profissional autônomo', descricao: 'clientes, projetos e finanças', icone: 'pasta' },
  { id: 'os-dois', titulo: 'Os dois', descricao: 'estudo e trabalho no mesmo lugar', icone: 'grade' },
]

/** Os módulos da v1, na ordem do menu (Tarefas, Agenda, Estudos, Finanças, Jogador). */
export const MODULOS_V1 = gruposDeModulos.flatMap((g) => g.modulos.map((m) => ({ id: m.id, rotulo: m.rotulo, icone: m.icone })))

/**
 * Módulos desenhados que chegam na v1.1: aparecem como "em breve", sem toggle (ESPECIFICACAO-V1, tópico 1). Hábitos
 * não entra: o Hoje já tem o painel de hábitos.
 */
export function emBreve(perfil: Perfil | null): string[] {
  const trabalho = perfil === 'autonomo' || perfil === 'os-dois'
  return trabalho ? ['Clientes', 'Projetos'] : []
}

/** O autônomo ainda não tem Clientes e Projetos: o perfil avisa já no passo 1. */
export const perfilComTrabalho = (perfil: Perfil | null) => perfil === 'autonomo' || perfil === 'os-dois'

/** Módulos sugeridos por perfil. Estudos fica de fora só para o autônomo. */
export function sugestaoDoPerfil(perfil: Perfil): Record<string, boolean> {
  return Object.fromEntries(MODULOS_V1.map((m) => [m.id, !(perfil === 'autonomo' && m.id === 'estudos')]))
}

/** Descrição do passo 2: quantos módulos o perfil sugere ("4 módulos e o Jogador", como no Figma). */
export function descricaoDosModulos(perfil: Perfil | null): string {
  const p = perfil ?? 'estudante'
  const sugeridos = Object.entries(sugestaoDoPerfil(p)).filter(([id, ligado]) => ligado && id !== 'jogador').length
  const para = p === 'estudante' ? 'Para estudante' : p === 'autonomo' ? 'Para profissional autônomo' : 'Para estudo e trabalho'
  return `${para}, sugerimos ${sugeridos} módulos e o Jogador. O menu mostra só o que estiver ligado.`
}

/**
 * Continuar no passo 1: guarda o perfil e, se ele mudou, liga e desliga os módulos sugeridos. Se o perfil é o mesmo,
 * não mexe nos módulos: a pessoa pode ter ajustado no passo 2 e voltado.
 */
export function acoesDoPerfil(acesso: EstadoAcesso, perfil: Perfil): Acao[] {
  if (acesso.perfil === perfil) return []
  const sugestao = sugestaoDoPerfil(perfil)
  return [{ tipo: 'acesso/perfil', perfil }, ...MODULOS_V1.map((m): Acao => ({ tipo: 'config/modulo', id: m.id, ligado: sugestao[m.id] }))]
}

export function contarLigados(config: Pick<EstadoConfig, 'modulos'>): number {
  return MODULOS_V1.filter((m) => moduloLigado(config, m.id)).length
}

/** Passo da rota #/onboarding/<n>; qualquer outra coisa vira o passo 1. */
export function passoDaRota(segmento: string | undefined): NumeroPasso {
  const n = Number(segmento)
  return n === 1 || n === 2 || n === 3 || n === 4 ? n : 1
}

/**
 * Para onde a tela de Acesso aponta, dada a sessão e a rota atual:
 * - fora: sempre Entrar (não dá para pular o Entrar pela URL);
 * - onboarding: o passo da rota, ou o passo 1;
 * - dentro: Entrar ou o passo pedido (dá para rever o onboarding). Em outra rota, null: a pessoa acabou de entrar
 *   ou de concluir, e o App já vai trocar esta tela pela moldura (não redireciona de volta).
 */
export function rotaDoAcesso(sessao: EstadoAcesso['sessao'], caminho: string[]): string | null {
  if (sessao === 'fora') return 'entrar'
  if (caminho[0] === 'onboarding') return `onboarding/${passoDaRota(caminho[1])}`
  if (sessao === 'dentro') return caminho[0] === 'entrar' ? 'entrar' : null
  return 'onboarding/1'
}

/** "restam 2 tentativas" / "resta 1 tentativa". */
export function textoTentativas(restam: number): string {
  return restam === 1 ? 'resta 1 tentativa' : `restam ${restam} tentativas`
}

export function mensagemDeErro(restam: number): string {
  return `Chave não encontrada. Confira letras e números: ${textoTentativas(restam)}.`
}

/** "Tente de novo às 14:47", na hora de Recife. */
export function textoBloqueio(ate: number): string {
  return `Depois de ${MAX_TENTATIVAS} tentativas, a entrada fica bloqueada para proteger sua conta. Tente de novo às ${horaMin(new Date(ate))} ou peça uma nova chave.`
}
