import { useEffect, useState } from 'react'
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina'
import { EstadoVazio, Esqueleto } from '../../componentes/Estados'
import { plataformaDe, type Plataforma } from '../../componentes/plataforma'
import { lerJogador, virarSemana } from '../../dados/jogador'
import { useLoja } from '../../dados/loja'
import { useAgora } from '../../dados/relogio'
import type { Ponto } from '../../ponto'
import { useRota } from '../../rotas'
import { PainelJogador } from './PainelJogador'
import { historicoDoXp } from './historico'
import { conquistas } from '../../momentos/regras'
import './jogador.css'

/** O Jogador (#/jogador): XP e nível calculados do que já aconteceu nos outros módulos. */
export function TelaJogador({ ponto }: { ponto: Ponto }) {
  const { estado, despachar } = useLoja()
  const { ir } = useRota()
  // O XP só muda com a loja; o relógio entra pela penalidade (que vira à meia-noite) e pela virada da semana.
  const agora = useAgora(60_000)
  const plataforma = plataformaDe(ponto)
  const [tentativa, setTentativa] = useState(0)

  // A semana guardada acabou: grava a nova (gerada das tarefas reais), para as missões não mudarem com as tarefas.
  const virada = estado.demo === 'carregando' ? undefined : virarSemana(estado, agora)
  // A ação é um objeto novo a cada render: o efeito depende da semana dela (repetir não muda nada no redutor).
  const novaSemana = virada?.semana.inicio
  useEffect(() => {
    if (virada) despachar(virada)
  }, [novaSemana, despachar])

  if (estado.demo === 'carregando') {
    return <JogadorCarregando key={tentativa} plataforma={plataforma} aoTentarDeNovo={() => setTentativa((n) => n + 1)} />
  }
  const l = lerJogador(estado, agora)
  return <PainelJogador leitura={l} plataforma={plataforma} aoVerTarefas={() => ir('tarefas')} conquistas={conquistas(l, estado)} historico={historicoDoXp(l, estado)} />
}

type FaseEspera = 'inicio' | 'esqueleto' | 'demorou'

/** Esqueleto só depois de 300 ms; passou de 10 s, vira o Estado vazio de erro (ESPECIFICACAO-V1, tópico 2). */
function useFaseEspera(): FaseEspera {
  const [fase, setFase] = useState<FaseEspera>('inicio')
  useEffect(() => {
    const esqueleto = window.setTimeout(() => setFase('esqueleto'), 300)
    const demorou = window.setTimeout(() => setFase('demorou'), 10_000)
    return () => {
      window.clearTimeout(esqueleto)
      window.clearTimeout(demorou)
    }
  }, [])
  return fase
}

export function JogadorCarregando({ plataforma, aoTentarDeNovo, fase: faseFixa }: { plataforma: Plataforma; aoTentarDeNovo: () => void; fase?: FaseEspera }) {
  const faseReal = useFaseEspera()
  const fase = faseFixa ?? faseReal
  const celular = plataforma === 'celular'
  if (fase === 'demorou') {
    return (
      <div className={`jogador jogador--${plataforma}`}>
        <CabecalhoPagina titulo="Jogador" plataforma={plataforma} />
        <EstadoVazio
          tipo="erro"
          titulo="O Jogador não carregou"
          descricao="O XP vem dos outros módulos, e eles não responderam em 10 segundos. Nada do que você fez se perdeu."
          acao="Tentar de novo"
          aoAgir={aoTentarDeNovo}
        />
      </div>
    )
  }
  return (
    <div className={`jogador jogador--${plataforma}`} role="status" aria-label="Carregando o Jogador">
      <CabecalhoPagina titulo="Jogador" plataforma={plataforma} folio="carregando o seu XP…" />
      {fase === 'esqueleto' && (
        <>
          <div className="jogador__ficha jogador__ficha--esqueleto" aria-hidden="true">
            <span className="jogador__no-esqueleto" style={{ width: celular ? 96 : 120, height: celular ? 96 : 120 }} />
            <div className="jogador__nivel">
              <Esqueleto tipo="texto" quantidade={2} />
            </div>
          </div>
          <div className="jogador__colunas">
            <div className="jogador__principal">
              <Esqueleto tipo="linha" quantidade={4} />
            </div>
            {!celular && (
              <div className="jogador__lateral">
                <Esqueleto tipo="cartao" quantidade={2} />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
