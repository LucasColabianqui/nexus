/**
 * Ganchos do assistente: o respondedor (a IA pelo servidor local, com o simulador como reserva) e as ações da conversa
 * e do cartão de proposta.
 * Confirmar e Desfazer só despacham: quem aplica tudo ou nada é a raiz da loja (src/dados/transacao.ts).
 */
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'
import type { Acao } from '../dados/acoes'
import { alteracoesEfetivas, type Mensagem, type Proposta } from '../dados/assistente'
import { agora, horaMin, isoData, momento, novoId } from '../dados/formato'
import { reduzir, useLoja, type Estado } from '../dados/loja'
import { avisoDeFalha, consultarEstadoIa, iaPermitida, montarPedido, pedirIa, perguntaQuePediuValores, traduzirResposta } from './ia/cliente'
import { plural, responder, type Resposta } from './simulador'
import { frasePlanejado, maiuscula, planoDoDia, seuDia } from './tempo'

/** Quanto o assistente "pensa" antes de responder. */
export const ESPERA_RESPOSTA_MS = 700

/** Mensagens sendo respondidas agora (pela IA, que demora): fechar e reabrir a gaveta não responde duas vezes. */
const emAndamento = new Set<string>()

/** Pedidos que vêm de botões do app (não da pessoa) vão direto ao planejador, sem passar pela IA. */
const doApp = (texto: string) => /^\s*pode (ver|ler) os valores/i.test(texto)

/**
 * A resposta a uma mensagem: pela IA quando ela está ligada no servidor (o planejador monta a proposta da ferramenta
 * que ela escolher); senão, ou se a IA falhar, pelo planejador direto (o modo simples), com um aviso quando a IA falhou.
 * `atual` dá o estado de agora DEPOIS da espera da rede: a proposta é montada com os dados que valem quando chega.
 */
export async function responderPedido(atual: () => Estado, mensagemId: string, texto: string, reserva: string = texto): Promise<Resposta> {
  const base = novoId('r')
  if ((await consultarEstadoIa()).ativa) {
    const pedido = montarPedido(atual(), mensagemId, agora())
    if (pedido) {
      const r = await pedirIa(pedido)
      if (r.ok) return traduzirResposta(r.resposta, atual(), texto, agora(), base)
      const aviso = avisoDeFalha(r.erro)
      const simples = responder(atual(), reserva, agora(), base)
      if (!aviso) return simples
      const em = momento(agora())
      return { ...simples, mensagens: [{ id: `${base}-aviso`, autor: 'assistente', tipo: 'texto', texto: aviso, em }, ...simples.mensagens] }
    }
  }
  return responder(atual(), reserva, agora(), base)
}

/**
 * Depois de "Liberar só nesta conversa" (`texto` é a frase do botão): com a IA ligada, ela responde de novo a
 * pergunta que pediu a permissão, como a pessoa escreveu, agora vendo os valores. Sem IA, ou se ela falhar, o
 * planejador responde como antes.
 */
export async function responderLiberacao(atual: () => Estado, texto: string): Promise<Resposta> {
  const e = atual()
  const pergunta = e.assistente.valoresLiberados ? perguntaQuePediuValores(e.assistente.conversa) : undefined
  if (pergunta?.texto && (await consultarEstadoIa()).ativa) return responderPedido(atual, pergunta.id, pergunta.texto, texto)
  return responder(atual(), texto, agora())
}

/**
 * Respondedor: responde, na ordem, as mensagens suas que estão na fila (uma por vez, depois de uma pequena espera).
 * Não depende de a sua mensagem ser a última da conversa (um "Pronto" do Confirmar pode vir depois dela).
 * Guarda o id da última respondida: os efeitos duplos do StrictMode (e re-renderizações) não respondem duas vezes.
 */
export function useRespondedor() {
  const { estado, despachar } = useLoja()
  const respondida = useRef<string | null>(null)
  const atual = useRef(estado)
  useEffect(() => {
    atual.current = estado
  })
  const proxima = estado.assistente.fila?.[0]

  useEffect(() => {
    if (!proxima || respondida.current === proxima) return
    const t = window.setTimeout(async () => {
      if (respondida.current === proxima || emAndamento.has(proxima)) return
      respondida.current = proxima
      const em = momento(agora())
      const erro = (texto: string): Mensagem => ({ id: novoId('msg'), autor: 'assistente', tipo: 'erro', texto, em })
      const pedido = atual.current.assistente.conversa.find((m) => m.id === proxima)
      if (!pedido) {
        despachar({ tipo: 'assistente/responder', mensagens: [], respondeA: proxima })
        return
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        despachar({ tipo: 'assistente/responder', mensagens: [erro('Sem conexão agora: não consegui ler sua agenda e suas tarefas. Nada foi alterado.')], respondeA: proxima })
        return
      }
      const texto = pedido.texto ?? ''
      // Sem IA possível (testes): o planejador responde na hora, como sempre.
      if (!iaPermitida()) {
        try {
          despachar({ tipo: 'assistente/responder', ...responder(atual.current, texto, agora()), respondeA: proxima })
        } catch {
          despachar({ tipo: 'assistente/responder', mensagens: [erro('Algo deu errado do meu lado e não consegui responder. Nada foi alterado.')], respondeA: proxima })
        }
        return
      }
      emAndamento.add(proxima)
      try {
        // A frase do botão "Liberar" não vai para a IA: vai a pergunta que pediu a permissão.
        const resposta = doApp(texto) ? await responderLiberacao(() => atual.current, texto) : await responderPedido(() => atual.current, proxima, texto)
        // A conversa foi apagada enquanto a IA pensava: só tira o pedido da fila.
        const aindaExiste = atual.current.assistente.conversa.some((m) => m.id === proxima)
        despachar({ tipo: 'assistente/responder', ...(aindaExiste ? resposta : { mensagens: [] }), respondeA: proxima })
      } catch {
        despachar({ tipo: 'assistente/responder', mensagens: [erro('Algo deu errado do meu lado e não consegui responder. Nada foi alterado.')], respondeA: proxima })
      } finally {
        emAndamento.delete(proxima)
      }
    }, ESPERA_RESPOSTA_MS)
    return () => window.clearTimeout(t)
  }, [proxima, despachar])
}

function assinarRede(aviso: () => void) {
  window.addEventListener('online', aviso)
  window.addEventListener('offline', aviso)
  return () => {
    window.removeEventListener('online', aviso)
    window.removeEventListener('offline', aviso)
  }
}

/** Há rede? (navigator.onLine, atualizado pelos eventos online/offline.) */
export function useComRede(): boolean {
  return useSyncExternalStore(
    assinarRede,
    () => navigator.onLine !== false,
    () => true,
  )
}

/** "Pronto: apliquei as 4 mudanças às 14:32. Sua terça ficou com 4h50 planejadas." */
export function textoAplicada(e: Estado, p: Proposta): string {
  const efetivas = alteracoesEfetivas(p)
  const n = efetivas.length
  const hora = p.aplicadaEm ? horaMin(new Date(p.aplicadaEm)) : ''
  const soDinheiro = efetivas.every((a) => a.alvo.colecao === 'lancamentos')
  const soCartoes = efetivas.every((a) => a.alvo.colecao === 'cartoes')
  const oQue = soDinheiro
    ? n === 1
      ? 'registrei o lançamento'
      : `registrei os ${n} lançamentos`
    : soCartoes
      ? n === 1
        ? 'criei o flashcard'
        : `criei os ${n} flashcards`
      : n === 1
        ? 'apliquei a mudança'
        : `apliquei as ${n} mudanças`
  let texto = `Pronto: ${oQue} às ${hora}.`
  if (p.dia) {
    const hoje = isoData(p.aplicadaEm ? new Date(p.aplicadaEm) : agora())
    texto += ` ${maiuscula(seuDia(p.dia))} ficou com ${frasePlanejado(planoDoDia(e, p.dia, hoje))}.`
  }
  return `${texto} Dá para desfazer por 24 horas.`
}

/** Aviso (toast) depois de aplicar. */
export function avisoAplicada(p: Proposta): string {
  if (p.avisoAplicada) return p.avisoAplicada
  const n = alteracoesEfetivas(p).length
  return p.dia ? `Seu dia foi atualizado: ${plural(n, 'mudança', 'mudanças')}.` : `Proposta nº ${p.numero} aplicada: ${plural(n, 'mudança', 'mudanças')}.`
}

/** Ações da conversa e das propostas, prontas para os botões. */
export function useAcoesAssistente() {
  const { estado, despachar } = useLoja()
  const atual = useRef(estado)
  useEffect(() => {
    atual.current = estado
  })

  const enviar = useCallback(
    (texto: string, origem: 'texto' | 'voz' = 'texto') => {
      const t = texto.trim()
      if (!t) return
      despachar({ tipo: 'assistente/enviar', mensagem: { id: novoId('msg'), autor: 'voce', tipo: origem === 'voz' ? 'voz' : 'texto', texto: t, em: momento(agora()) } })
    },
    [despachar],
  )

  const anotar = useCallback(
    (texto: string) => despachar({ tipo: 'assistente/anotar', mensagem: { id: novoId('msg'), autor: 'assistente', tipo: 'texto', texto, em: momento(agora()) } }),
    [despachar],
  )

  /**
   * Confirmar: despacha para a raiz (tudo ou nada). O resultado é previsto com o mesmo redutor puro,
   * para avisar na hora: aplicada → toast com Desfazer tudo e a mensagem "Pronto"; erro → o que mudou.
   */
  const confirmar = useCallback(
    (propostaId: string) => {
      const em = momento(agora())
      const acao: Acao = { tipo: 'assistente/confirmar', propostaId, em }
      const previsto = reduzir(atual.current, acao)
      despachar(acao)
      const p = previsto.assistente.propostas.find((x) => x.id === propostaId)
      if (p?.estado === 'aplicada') {
        despachar({
          tipo: 'ui/toast',
          toast: { id: novoId('toast'), mensagem: avisoAplicada(p), tom: 'sucesso', acao: { rotulo: 'Desfazer tudo', despachar: { tipo: 'assistente/desfazer', propostaId, em } } },
        })
        anotar(textoAplicada(previsto, p))
      } else if (p?.estado === 'erro') {
        anotar(`Tentei aplicar, mas não deu: ${p.erro ?? 'algo mudou enquanto você revisava.'} Posso refazer a proposta com os dados de agora.`)
      }
    },
    [despachar, anotar],
  )

  const desfazer = useCallback(
    (propostaId: string, alteracaoId?: string) => despachar({ tipo: 'assistente/desfazer', propostaId, alteracaoId, em: momento(agora()) }),
    [despachar],
  )

  const cancelar = useCallback((propostaId: string) => despachar({ tipo: 'assistente/cancelar', propostaId, em: momento(agora()) }), [despachar])

  const decidir = useCallback(
    (propostaId: string, decisaoId: string, opcaoId: string) => despachar({ tipo: 'assistente/decidir', propostaId, decisaoId, opcaoId }),
    [despachar],
  )

  const tirar = useCallback((propostaId: string, alteracaoId: string) => despachar({ tipo: 'assistente/removerAlteracao', propostaId, alteracaoId }), [despachar])
  const devolver = useCallback((propostaId: string, alteracaoId: string) => despachar({ tipo: 'assistente/devolverAlteracao', propostaId, alteracaoId }), [despachar])

  /** Refazer a proposta: manda o mesmo pedido de novo; a nova proposta lê os dados de agora. */
  const refazer = useCallback((p: Proposta) => enviar(p.pedido), [enviar])

  /** Liberar os valores de Finanças só nesta conversa, e responder a pergunta que estava esperando. */
  const liberarValores = useCallback(() => {
    despachar({ tipo: 'assistente/liberarValores', valor: true })
    enviar('Pode ver os valores só nesta conversa.')
  }, [despachar, enviar])

  const recusarValores = useCallback(() => anotar('Tudo bem: sigo sem ver valores. Dá para mudar isso em Configurações > Assistente.'), [anotar])

  /** Apagar a conversa: descarta as propostas abertas; as aplicadas há menos de 24 h ficam, com o Desfazer. */
  const apagarConversa = useCallback(() => {
    despachar({ tipo: 'assistente/limparHistorico', em: momento(agora()) })
    despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), mensagem: 'Conversa apagada.', tom: 'neutro' } })
  }, [despachar])

  return { enviar, confirmar, desfazer, cancelar, decidir, tirar, devolver, refazer, liberarValores, recusarValores, apagarConversa }
}
