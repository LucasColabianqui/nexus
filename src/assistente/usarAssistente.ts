/**
 * Ganchos do assistente: o respondedor (que chama o simulador) e as ações da conversa e do cartão de proposta.
 * Confirmar e Desfazer só despacham: quem aplica tudo ou nada é a raiz da loja (src/dados/transacao.ts).
 */
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'
import type { Acao } from '../dados/acoes'
import { alteracoesEfetivas, type Mensagem, type Proposta } from '../dados/assistente'
import { agora, duracao, horaMin, isoData, momento, novoId } from '../dados/formato'
import { reduzir, useLoja, type Estado } from '../dados/loja'
import { plural, responder } from './simulador'
import { maiuscula, planejado, seuDia } from './tempo'

/** Quanto o assistente "pensa" antes de responder. */
export const ESPERA_RESPOSTA_MS = 700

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
    const t = window.setTimeout(() => {
      if (respondida.current === proxima) return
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
      try {
        despachar({ tipo: 'assistente/responder', ...responder(atual.current, pedido.texto ?? '', agora()), respondeA: proxima })
      } catch {
        despachar({ tipo: 'assistente/responder', mensagens: [erro('Algo deu errado do meu lado e não consegui responder. Nada foi alterado.')], respondeA: proxima })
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
  const oQue = soDinheiro ? (n === 1 ? 'registrei o lançamento' : `registrei os ${n} lançamentos`) : n === 1 ? 'apliquei a mudança' : `apliquei as ${n} mudanças`
  let texto = `Pronto: ${oQue} às ${hora}.`
  if (p.dia) {
    const hoje = isoData(p.aplicadaEm ? new Date(p.aplicadaEm) : agora())
    texto += ` ${maiuscula(seuDia(p.dia))} ficou com ${duracao(planejado(e, p.dia, hoje))} planejadas.`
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
