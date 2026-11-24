import { useCallback, useEffect } from 'react'
import type { Acao } from '../../dados/acoes'
import { agora, dataMedia, isoData, momento, novoId } from '../../dados/formato'
import { useLoja } from '../../dados/loja'
import { retratoAindaVale, type EtapaTarefa, type Tarefa } from '../../dados/tarefas'
import { acoesParaMover, desfazerDe, juntar, NOME_ETAPA } from './dados'

/** O fim da frase do toast quando o Desfazer deixa de valer. */
export const SEM_DESFAZER = 'Não dá mais para desfazer: a tarefa mudou depois.'

/**
 * As mudanças que o módulo faz na fatia. Toda mudança feita aqui (fora do Hoje) que desfaz algo sai com um toast
 * e o Desfazer, que volta o retrato de antes (tarefas/restaurarRetrato); a criação se desfaz com tarefas/excluir.
 * Cada função devolve a frase do que aconteceu, para o aviso falado (aria-live) de quem chamou.
 */
export function useAcoesTarefas() {
  const { estado, despachar } = useLoja()
  const tarefas = estado.tarefas

  // O Desfazer vale até o item ser mudado de novo: o toast cujo retrato deixou de valer perde o botão e diz por quê.
  // (O redutor também confere as versões; isto só evita oferecer um Desfazer que não faria nada.)
  const toasts = estado.ui.toasts
  useEffect(() => {
    for (const toast of toasts) {
      const a = toast.acao?.despachar
      if (a?.tipo !== 'tarefas/restaurarRetrato' || !a.versoes || retratoAindaVale(tarefas, a.versoes)) continue
      despachar({ tipo: 'ui/toast', toast: { ...toast, tom: 'neutro', mensagem: `${toast.mensagem} ${SEM_DESFAZER}`, acao: undefined } })
    }
  }, [tarefas, toasts, despachar])

  const avisar = useCallback(
    (mensagem: string, desfazer?: Acao) =>
      despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), mensagem, tom: 'sucesso', acao: desfazer ? { rotulo: 'Desfazer', despachar: desfazer } : undefined } }),
    [despachar],
  )

  /** Despacha as ações (num lote só) e avisa com o Desfazer do retrato de antes. */
  const aplicar = useCallback(
    (acoes: Acao[], mensagem: string) => {
      if (!acoes.length) return
      despachar(juntar(acoes))
      avisar(mensagem, desfazerDe(tarefas, acoes))
    },
    [tarefas, despachar, avisar],
  )

  const mover = useCallback(
    (t: Tarefa, para: EtapaTarefa): string => {
      if (t.etapa === para) return `“${t.titulo}” já está em ${NOME_ETAPA[para]}.`
      const msg =
        para === 'concluida'
          ? `“${t.titulo}” concluída.`
          : t.etapa === 'concluida'
            ? `“${t.titulo}” reaberta em ${NOME_ETAPA[para]}.`
            : `“${t.titulo}” movida para ${NOME_ETAPA[para]}.`
      aplicar(acoesParaMover(t, para, momento(agora())), msg)
      return msg
    },
    [aplicar],
  )

  const remover = useCallback(
    (t: Tarefa): string => {
      const msg = `“${t.titulo}” foi para a lixeira, onde fica por 30 dias.`
      aplicar([{ tipo: 'tarefas/remover', id: t.id, em: momento(agora()) }], msg)
      return msg
    },
    [aplicar],
  )

  const reagendar = useCallback(
    (t: Tarefa, para: string | undefined, horario: { hora?: string; duracaoMin?: number } = {}): string => {
      const hoje = isoData(agora())
      const dia = para === hoje ? 'hoje' : para ? dataMedia(para).toLowerCase() : ''
      const msg = para ? `“${t.titulo}” reagendada para ${dia}${horario.hora ? ` às ${horario.hora}` : ''}.` : `“${t.titulo}” ficou sem prazo.`
      aplicar([{ tipo: 'tarefas/reagendar', id: t.id, para, hoje, ...horario }], msg)
      return msg
    },
    [aplicar],
  )

  const alternarSubtarefa = useCallback((t: Tarefa, subId: string) => despachar({ tipo: 'tarefas/alternarSubtarefa', id: t.id, subId }), [despachar])

  /** Cria na etapa pedida. Na Concluída, cria e conclui (o Jogador conta o XP); o Desfazer reabre e apaga. */
  const criar = useCallback(
    (dados: Pick<Tarefa, 'titulo' | 'area'> & Partial<Tarefa>, etapa: EtapaTarefa): { tarefa: Tarefa; mensagem: string } => {
      const em = momento(agora())
      const tarefa: Tarefa = {
        id: novoId('t'),
        versao: 1,
        etapa: etapa === 'concluida' ? 'pendente' : etapa,
        paraHoje: false,
        subtarefas: [],
        criadaPor: 'voce',
        criadaEm: em,
        ...dados,
      }
      const acoes: Acao[] = [{ tipo: 'tarefas/criar', tarefa }]
      const desfazer: Acao[] = [{ tipo: 'tarefas/excluir', id: tarefa.id }]
      if (etapa === 'concluida') {
        acoes.push({ tipo: 'tarefas/concluir', id: tarefa.id, em })
        desfazer.unshift({ tipo: 'tarefas/reabrir', id: tarefa.id })
      }
      despachar(juntar(acoes))
      const mensagem = `Tarefa criada em ${NOME_ETAPA[etapa]}: “${tarefa.titulo}”.`
      avisar(mensagem, juntar(desfazer))
      return { tarefa, mensagem }
    },
    [despachar, avisar],
  )

  return { mover, remover, reagendar, alternarSubtarefa, criar, avisar }
}
