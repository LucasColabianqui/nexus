/**
 * Flashcards e simulados de Estudos (v1.1). Os cartões ficam em caixas de 1 a 5 (método Leitner): acertar sobe uma
 * caixa e o cartão volta mais tarde (1, 3, 7, 14 e 30 dias); errar volta para a caixa 1 e ele aparece amanhã. Assim os
 * difíceis voltam antes. O simulado usa os cartões de uma matéria, com tempo, e a nota vira o "último simulado" dela.
 * O Jogador dá +1 XP por cartão respondido (até 15 por dia) e +10 por simulado (ver jogador.ts).
 */
import type { Acao } from './acoes'
import type { EstadoEstudos } from './estudos'
import { adicionarDias } from './formato'

export type Caixa = 1 | 2 | 3 | 4 | 5

/** Em quantos dias o cartão volta, pela caixa em que ele está. */
export const DIAS_DA_CAIXA: Record<Caixa, number> = { 1: 1, 2: 3, 3: 7, 4: 14, 5: 30 }
/** Respostas guardadas por cartão (as mais antigas saem): o bastante para o XP do dia e o histórico recente. */
const RESPOSTAS_GUARDADAS = 30

export interface Cartao {
  id: string
  materiaId: string
  /** A pergunta (frente) e a resposta (verso). */
  frente: string
  verso: string
  caixa: Caixa
  /** Dia em que o cartão volta para revisar ('YYYY-MM-DD'). */
  proxima: string
  criadoEm: string
  /** As respostas na revisão (quando e se acertou): o XP do Jogador sai daqui. */
  respostas?: { em: string; acertou: boolean }[]
}

export interface Simulado {
  id: string
  materiaId: string
  /** Quando terminou (ISO). */
  feitoEm: string
  total: number
  acertos: number
  /** Quanto tempo levou e quanto tinha (segundos). */
  duracaoSeg: number
  tempoSeg: number
}

export type AcaoCartoes =
  | { tipo: 'estudos/criarCartao'; cartao: Cartao }
  | { tipo: 'estudos/editarCartao'; id: string; patch: Partial<Pick<Cartao, 'frente' | 'verso' | 'materiaId'>> }
  | { tipo: 'estudos/excluirCartao'; id: string }
  /** O Desfazer de excluir: o cartão volta no mesmo lugar. */
  | { tipo: 'estudos/restaurarCartao'; cartao: Cartao; posicao: number }
  /** Resposta na revisão: acertou sobe uma caixa; errou volta para a 1 (e o cartão vem amanhã). */
  | { tipo: 'estudos/responderCartao'; id: string; acertou: boolean; em: string; hoje: string }
  /**
   * Fim do simulado: guarda o resultado, vira o "último simulado" da matéria (nota de 0 a 10) e os cartões errados
   * voltam para a caixa 1. Acertar no simulado não sobe a caixa (o simulado mede; quem treina é a revisão).
   */
  | { tipo: 'estudos/registrarSimulado'; simulado: Simulado; errados: string[]; hoje: string; observacao?: string }
  | { tipo: 'estudos/desfazerSimulado'; id: string; materiaAntes: EstadoEstudos['materias'][number]; cartoesAntes: Cartao[] }

/** Onde o cartão vai depois de uma resposta. */
export function depoisDaResposta(c: Cartao, acertou: boolean, hoje: string): Pick<Cartao, 'caixa' | 'proxima'> {
  const caixa: Caixa = acertou ? (Math.min(5, c.caixa + 1) as Caixa) : 1
  return { caixa, proxima: adicionarDias(hoje, DIAS_DA_CAIXA[caixa]) }
}

/** Os cartões para revisar hoje (os vencidos também), os da caixa mais baixa primeiro. */
export function cartoesParaHoje(s: Pick<EstadoEstudos, 'cartoes'>, hoje: string, materiaId?: string): Cartao[] {
  return (s.cartoes ?? [])
    .filter((c) => c.proxima <= hoje && (!materiaId || c.materiaId === materiaId))
    .sort((a, b) => a.caixa - b.caixa || a.proxima.localeCompare(b.proxima) || a.criadoEm.localeCompare(b.criadoEm))
}

/** Nota de 0 a 10, com uma casa (8,5). */
export const notaDoSimulado = (acertos: number, total: number) => (total ? Math.round((acertos / total) * 100) / 10 : 0)

/** As ações de cartões e simulados (devolve o mesmo estado para as outras ações de Estudos). */
export function reduzirCartoes(s: EstadoEstudos, a: Acao): EstadoEstudos {
  const cartoes = s.cartoes ?? []
  switch (a.tipo) {
    case 'estudos/criarCartao':
      return cartoes.some((c) => c.id === a.cartao.id) ? s : { ...s, cartoes: [...cartoes, a.cartao] }
    case 'estudos/editarCartao':
      if (!cartoes.some((c) => c.id === a.id)) return s
      return { ...s, cartoes: cartoes.map((c) => (c.id === a.id ? { ...c, ...a.patch } : c)) }
    case 'estudos/excluirCartao':
      return cartoes.some((c) => c.id === a.id) ? { ...s, cartoes: cartoes.filter((c) => c.id !== a.id) } : s
    case 'estudos/restaurarCartao': {
      if (cartoes.some((c) => c.id === a.cartao.id)) return s
      const i = Math.max(0, Math.min(cartoes.length, a.posicao))
      return { ...s, cartoes: [...cartoes.slice(0, i), a.cartao, ...cartoes.slice(i)] }
    }
    case 'estudos/responderCartao': {
      if (!cartoes.some((c) => c.id === a.id)) return s
      return {
        ...s,
        cartoes: cartoes.map((c) =>
          c.id === a.id ? { ...c, ...depoisDaResposta(c, a.acertou, a.hoje), respostas: [...(c.respostas ?? []), { em: a.em, acertou: a.acertou }].slice(-RESPOSTAS_GUARDADAS) } : c,
        ),
      }
    }
    case 'estudos/registrarSimulado': {
      const { simulado: sim } = a
      if ((s.simulados ?? []).some((x) => x.id === sim.id)) return s
      const errados = new Set(a.errados)
      return {
        ...s,
        simulados: [...(s.simulados ?? []), sim],
        materias: s.materias.map((m) =>
          m.id === sim.materiaId ? { ...m, ultimoSimulado: { nota: notaDoSimulado(sim.acertos, sim.total), total: 10, ...(a.observacao ? { observacao: a.observacao } : {}) } } : m,
        ),
        cartoes: cartoes.map((c) => (errados.has(c.id) ? { ...c, caixa: 1 as Caixa, proxima: adicionarDias(a.hoje, DIAS_DA_CAIXA[1]) } : c)),
      }
    }
    case 'estudos/desfazerSimulado': {
      const antes = new Map(a.cartoesAntes.map((c) => [c.id, c]))
      return {
        ...s,
        simulados: (s.simulados ?? []).filter((x) => x.id !== a.id),
        materias: s.materias.map((m) => (m.id === a.materiaAntes.id ? a.materiaAntes : m)),
        cartoes: cartoes.map((c) => antes.get(c.id) ?? c),
      }
    }
    default:
      return s
  }
}

/** Cartões de exemplo (?estado=cheio): alguns para hoje, em caixas diferentes. Sem respostas (não mexem no XP). */
export function cartoesDeExemplo(hoje: string, criadoEm: string): Cartao[] {
  const c = (id: string, materiaId: string, frente: string, verso: string, caixa: Caixa, emDias: number): Cartao => ({
    id,
    materiaId,
    frente,
    verso,
    caixa,
    proxima: adicionarDias(hoje, emDias),
    criadoEm,
  })
  return [
    c('c-partes', 'm-calculo', 'Fórmula da integração por partes', '∫u dv = uv − ∫v du', 1, 0),
    c('c-cadeia', 'm-calculo', 'Regra da cadeia para f(g(x))', 'f′(g(x)) · g′(x)', 2, 0),
    c('c-lhopital', 'm-calculo', 'Quando usar L’Hôpital?', 'Em limites de forma 0/0 ou ∞/∞: derive em cima e embaixo.', 3, 2),
    c('c-serie', 'm-calculo', 'Série geométrica converge quando…', '|r| < 1, e a soma é a/(1 − r).', 2, 1),
    c('c-newton2', 'm-fisica', 'Segunda lei de Newton', 'F = m · a (a força resultante)', 2, 0),
    c('c-atrito', 'm-fisica', 'Força de atrito cinético', 'Fat = μc · N', 1, 0),
    c('c-plano', 'm-fisica', 'Componente do peso ao longo do plano inclinado', 'P · sen θ', 1, 0),
    c('c-centripeta', 'm-fisica', 'Aceleração centrípeta', 'v² / r', 3, 4),
    c('c-bigo', 'm-algoritmos', 'Busca binária: complexidade', 'O(log n)', 4, 0),
    c('c-pilha', 'm-algoritmos', 'Pilha ou fila: qual é LIFO?', 'Pilha (o último a entrar é o primeiro a sair).', 2, 3),
  ]
}
