import { useEffect } from 'react'
import { isoData, momento, novoId } from '../dados/formato'
import { useLoja } from '../dados/loja'
import { useAgora } from '../dados/relogio'
import { virarDia } from '../dados/tarefas'

const plural = (n: number, um: string, varios: string) => (n === 1 ? `1 ${um}` : `${n} ${varios}`)

/**
 * A virada do dia (tarefas.ts, `virarDia`): ao abrir o app num dia novo, ou quando passa da meia-noite com ele aberto,
 * o plano de ontem sai do Hoje. As feitas ficam no histórico; as abertas vêm para hoje sem horário, e um aviso oferece
 * replanejar com o assistente. Monte uma vez (no App).
 */
export function VigiaDoDia(): null {
  const { estado, despachar } = useLoja()
  const agora = useAgora(60_000)
  const hoje = isoData(agora)
  const diaGuardado = estado.tarefas.diaDoHoje
  const carregando = estado.demo === 'carregando'

  useEffect(() => {
    if (carregando || diaGuardado === hoje) return
    const em = momento(agora)
    const { vieram, sairam } = virarDia(estado.tarefas, hoje, em)
    despachar({ tipo: 'tarefas/virarDia', hoje, em })
    if (!vieram.length && !sairam.length) return
    const partes: string[] = []
    if (vieram.length) partes.push(`${plural(vieram.length, 'tarefa aberta veio', 'tarefas abertas vieram')} para hoje, sem horário`)
    if (sairam.length) partes.push(`${plural(sairam.length, 'feita ficou', 'feitas ficaram')} no histórico`)
    despachar({
      tipo: 'ui/toast',
      toast: {
        id: novoId('toast'),
        tom: 'neutro',
        mensagem: `Novo dia: ${partes.join('; ')}.`,
        acao: vieram.length
          ? {
              rotulo: 'Replanejar',
              despachar: {
                tipo: 'sistema/lote',
                acoes: [
                  { tipo: 'ui/abrirAssistente' },
                  { tipo: 'assistente/enviar', mensagem: { id: novoId('msg'), autor: 'voce', tipo: 'texto', texto: 'Monte meu dia.', em } },
                ],
              },
            }
          : undefined,
      },
    })
    // Roda quando o dia muda (ou quando os dados trocam de dia guardado); o resto é lido na hora.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoje, diaGuardado, carregando])
  return null
}
