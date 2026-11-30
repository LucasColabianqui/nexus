import { useEffect, useId, useRef } from 'react'
import { Botao, BotaoIcone } from '../../componentes/Botao'
import { No } from '../../componentes/Fio'
import { EstadoVazio } from '../../componentes/Estados'
import { cronometro, momento } from '../../dados/formato'
import { useLoja } from '../../dados/loja'
import { useAgora } from '../../dados/relogio'
import { useRota } from '../../rotas'
import { VigiaMomentos } from '../../momentos/Momentos'
import { Passos } from './Detalhe'
import { eloDe } from './dados'
import { useAcoesTarefas } from './usarAcoes'
import './modo-foco.css'

/** Minutos que o "+ 10 min" acrescenta quando o tempo planejado acaba. */
export const MAIS_TEMPO_MIN = 10

/**
 * O Modo foco (#/foco/<id>): a tela inteira só para uma tarefa, fora da moldura. O relógio é o mesmo do cartão Agora
 * do Hoje (o bloco da tarefa): um anel cobre que esvazia com o tempo, os passos marcáveis, Concluir e Pausar.
 * Quando o tempo planejado acaba com a tela aberta, o bloco conta (+5 XP no Jogador) e aparecem "+ 10 min" e Concluir.
 * Espaço pausa e retoma; Esc sai (volta para onde estava).
 */
export function ModoFoco({ id }: { id?: string }) {
  const { estado, despachar } = useLoja()
  const { ir } = useRota()
  const acoes = useAcoesTarefas()
  const agora = useAgora(1000)
  const idTitulo = useId()
  const t = estado.tarefas.itens.find((x) => x.id === id && !x.removidaEm)

  const terminaEm = t?.bloco?.terminaEm
  const pausado = !terminaEm
  const restante = terminaEm ? Math.max(0, (Date.parse(terminaEm) - agora.getTime()) / 1000) : (t?.bloco?.restanteSeg ?? 0)
  const total = Math.max((t?.duracaoMin ?? 25) * 60, restante, 1)
  const acabou = !!terminaEm && restante <= 0
  const feita = t?.etapa === 'concluida'

  // O tempo acabou com a tela aberta: o bloco conta uma vez (o instante é o fim do bloco).
  useEffect(() => {
    if (t && acabou && terminaEm && !t.focoEm?.includes(terminaEm)) despachar({ tipo: 'tarefas/focoCumprido', id: t.id, fimDoBloco: terminaEm })
  }, [t, acabou, terminaEm, despachar])

  const sair = () => (window.history.length > 1 ? window.history.back() : ir('hoje'))
  const pausarOuRetomar = () => t && despachar({ tipo: pausado ? 'tarefas/retomar' : 'tarefas/pausar', id: t.id, em: momento(agora) })
  const concluir = () => {
    if (!t) return
    acoes.mover(t, 'concluida')
    ir('hoje')
  }

  // Espaço pausa e retoma (fora de botões e caixas, que têm o próprio Espaço); Esc sai.
  const atalhos = useRef({ sair, pausarOuRetomar })
  atalhos.current = { sair, pausarOuRetomar }
  useEffect(() => {
    const aoTeclar = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') atalhos.current.sair()
      const alvo = ev.target as HTMLElement | null
      if (ev.key === ' ' && !alvo?.closest('button, input, label, textarea, select, a')) {
        ev.preventDefault()
        atalhos.current.pausarOuRetomar()
      }
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [])

  if (!t || feita) {
    return (
      <main className="modo-foco modo-foco--vazio">
        <EstadoVazio
          tipo="vazio"
          titulo={feita ? 'Esta tarefa já foi concluída' : 'Não achei esta tarefa'}
          descricao={feita ? 'Escolha outra tarefa para focar.' : 'Ela pode ter ido para a lixeira.'}
          acao="Voltar para o Hoje"
          aoAgir={() => ir('hoje')}
        />
      </main>
    )
  }

  // O anel: a parte cobre é o que falta do bloco.
  const raio = 46
  const volta = 2 * Math.PI * raio
  const fracao = Math.min(1, restante / total)
  const elo = eloDe(t)

  return (
    <main className={`modo-foco${pausado ? ' modo-foco--pausado' : ''}${acabou ? ' modo-foco--acabou' : ''}`} aria-labelledby={idTitulo}>
      <VigiaMomentos />
      <header className="modo-foco__topo">
        <span className="modo-foco__marca t-rotulo texto-2">
          <No estado="agora" pequeno />
          Modo foco
        </span>
        <BotaoIcone icone="fechar" rotulo="Sair do modo foco" onClick={sair} />
      </header>

      <section className="modo-foco__centro">
        {elo && <p className="modo-foco__elo t-corpo texto-2">{elo}</p>}
        <h1 id={idTitulo} className="modo-foco__titulo t-display">
          {t.titulo}
        </h1>

        <div className="modo-foco__relogio">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle className="modo-foco__trilho" cx="50" cy="50" r={raio} />
            <circle
              className="modo-foco__arco"
              cx="50"
              cy="50"
              r={raio}
              strokeDasharray={`${volta * fracao} ${volta}`}
              transform="rotate(-90 50 50)"
            />
          </svg>
          <p className={`modo-foco__tempo${restante >= 3600 ? ' modo-foco__tempo--longo' : ''}`}>
            <span className="t-numero-g" role="timer" aria-label={`${cronometro(restante)} ${acabou ? 'tempo planejado acabou' : pausado ? 'restantes, pausado' : 'restantes'}`}>
              {cronometro(restante)}
            </span>
            <span className="t-legenda texto-2" aria-hidden="true">
              {acabou ? 'tempo planejado acabou' : pausado ? 'pausado' : 'restantes'}
            </span>
          </p>
        </div>

        {acabou && (
          <p className="modo-foco__cumprido t-corpo" role="status">
            Bloco de foco cumprido: +5 XP. Terminou ou quer mais um pouco?
          </p>
        )}

        <div className="modo-foco__acoes">
          <Botao tipo="primario" icone="visto" onClick={concluir}>
            Concluir
          </Botao>
          {acabou ? (
            <Botao tipo="secundario" icone="mais" onClick={() => despachar({ tipo: 'tarefas/estender', id: t.id, min: MAIS_TEMPO_MIN, em: momento(agora) })}>
              + {MAIS_TEMPO_MIN} min
            </Botao>
          ) : (
            <Botao tipo="secundario" onClick={pausarOuRetomar}>
              {pausado ? 'Retomar' : 'Pausar'}
            </Botao>
          )}
        </div>
        <p className="modo-foco__dica t-legenda texto-3">Espaço pausa e retoma · Esc sai</p>
      </section>

      {t.subtarefas.length > 0 && (
        <aside className="modo-foco__passos">
          <Passos tarefa={t} aoAlternar={(subId) => acoes.alternarSubtarefa(t, subId)} />
        </aside>
      )}
    </main>
  )
}
