import { useEffect, useRef, useState } from 'react'
import { Botao, BotaoIcone } from '../../componentes/Botao'
import { EstadoVazio } from '../../componentes/Estados'
import { No } from '../../componentes/Fio'
import { notaDoSimulado, type Cartao } from '../../dados/cartoes'
import { agora as relogio, cronometro, dataCurta, isoData, momento, novoId } from '../../dados/formato'
import { REGRAS } from '../../dados/jogador'
import { useLoja } from '../../dados/loja'
import { useAgora } from '../../dados/relogio'
import { useRota } from '../../rotas'
import { CartaoVirando, MINIMO_SIMULADO } from './Flashcards'
import './flashcards.css'

/** No máximo 20 questões; 1 minuto por questão. */
export const MAXIMO_QUESTOES = 20
export const SEGUNDOS_POR_QUESTAO = 60

/** Embaralha (Fisher-Yates). `aleatorio` vem de fora para os testes. */
export function embaralhar<T>(itens: readonly T[], aleatorio: () => number = Math.random): T[] {
  const a = [...itens]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

type Fase = { tipo: 'inicio' } | { tipo: 'rodando'; comecouEm: number } | { tipo: 'fim'; duracaoSeg: number; simuladoId: string }

/**
 * Simulado cronometrado (#/estudos/simulado/<matéria>): as questões são os flashcards da matéria, embaralhados, com 1
 * minuto por questão. Mostrar a resposta, marcar Errei ou Acertei, e a próxima. Acabou o tempo, o que faltou conta como
 * erro. No fim: a nota de 0 a 10 vira o "último simulado" da matéria (aparece na próxima prova), os errados voltam para
 * a caixa 1 dos flashcards, e o Jogador dá +10 XP. O toast tem Desfazer.
 */
export function PaginaSimulado({ materiaId }: { materiaId?: string }) {
  const { estado, despachar } = useLoja()
  const { ir } = useRota()
  const agora = useAgora(250)
  const materia = estado.estudos.materias.find((m) => m.id === materiaId)
  const daMateria = (estado.estudos.cartoes ?? []).filter((c) => c.materiaId === materiaId)
  const [questoes] = useState<Cartao[]>(() => embaralhar(daMateria).slice(0, MAXIMO_QUESTOES))
  const [fase, setFase] = useState<Fase>({ tipo: 'inicio' })
  const [i, setI] = useState(0)
  const [virado, setVirado] = useState(false)
  const [respostas, setRespostas] = useState<Record<string, boolean>>({})
  const tempoSeg = questoes.length * SEGUNDOS_POR_QUESTAO
  const restante = fase.tipo === 'rodando' ? Math.max(0, tempoSeg - (agora.getTime() - fase.comecouEm) / 1000) : tempoSeg
  const voltar = () => (window.history.length > 1 ? window.history.back() : ir('estudos/flashcards'))

  const terminar = (resp: Record<string, boolean>) => {
    if (fase.tipo !== 'rodando' || !materia) return
    const acertos = questoes.filter((q) => resp[q.id]).length
    const errados = questoes.filter((q) => !resp[q.id]).map((q) => q.id)
    // O relógio do app (o mesmo do cronômetro): na demonstração ele não é o do computador.
    const duracaoSeg = Math.min(tempoSeg, Math.round((relogio().getTime() - fase.comecouEm) / 1000))
    const simuladoId = novoId('simulado')
    const naoRespondidas = questoes.filter((q) => !(q.id in resp)).length
    const observacao = `${acertos} de ${questoes.length} no simulado de ${dataCurta(isoData(relogio()))}${naoRespondidas ? ` (${naoRespondidas} sem resposta)` : ''}.`
    const hoje = isoData(new Date(momento()))
    despachar({
      tipo: 'estudos/registrarSimulado',
      simulado: { id: simuladoId, materiaId: materia.id, feitoEm: momento(), total: questoes.length, acertos, duracaoSeg, tempoSeg },
      errados,
      hoje,
      observacao,
    })
    despachar({
      tipo: 'ui/toast',
      toast: {
        id: novoId('toast'),
        tom: 'sucesso',
        mensagem: `Simulado de ${materia.nome}: nota ${String(notaDoSimulado(acertos, questoes.length)).replace('.', ',')}. +${REGRAS.simulado} XP.`,
        acao: { rotulo: 'Desfazer', despachar: { tipo: 'estudos/desfazerSimulado', id: simuladoId, materiaAntes: materia, cartoesAntes: daMateria } },
      },
    })
    setFase({ tipo: 'fim', duracaoSeg, simuladoId })
  }

  // Acabou o tempo: termina com o que foi respondido.
  const fimRef = useRef(terminar)
  fimRef.current = terminar
  useEffect(() => {
    if (fase.tipo === 'rodando' && restante <= 0) fimRef.current(respostas)
  }, [fase, restante, respostas])

  const responder = (acertou: boolean) => {
    const q = questoes[i]
    if (!q) return
    const novas = { ...respostas, [q.id]: acertou }
    setRespostas(novas)
    setVirado(false)
    if (i + 1 >= questoes.length) terminar(novas)
    else setI(i + 1)
  }

  // Espaço mostra a resposta; 1 errei, 2 acertei.
  const atalhos = useRef({ virado, responder, rodando: fase.tipo === 'rodando' })
  atalhos.current = { virado, responder, rodando: fase.tipo === 'rodando' }
  useEffect(() => {
    const aoTeclar = (ev: KeyboardEvent) => {
      const a = atalhos.current
      if (!a.rodando || (ev.target as HTMLElement | null)?.closest('input, textarea, select')) return
      if (ev.key === ' ' && !a.virado && !(ev.target as HTMLElement | null)?.closest('button')) {
        ev.preventDefault()
        setVirado(true)
      } else if (a.virado && ev.key === '1') a.responder(false)
      else if (a.virado && ev.key === '2') a.responder(true)
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [])

  if (!materia || daMateria.length < MINIMO_SIMULADO) {
    return (
      <div className="simulado">
        <EstadoVazio
          tipo="vazio"
          titulo={materia ? `Poucos cartões de ${materia.nome}` : 'Matéria não encontrada'}
          descricao={`O simulado usa os flashcards da matéria como questões. Crie pelo menos ${MINIMO_SIMULADO} cartões para fazer um.`}
          acao="Ir para Flashcards"
          aoAgir={() => ir('estudos/flashcards')}
        />
      </div>
    )
  }

  const raio = 22
  const volta = 2 * Math.PI * raio
  const fracao = restante / Math.max(1, tempoSeg)
  const acertos = questoes.filter((q) => respostas[q.id]).length

  return (
    <div className="simulado">
      <header className="revisao-cartoes__topo">
        <BotaoIcone icone="seta-esquerda" rotulo="Sair do simulado" onClick={voltar} />
        <h1 className="t-titulo">Simulado de {materia.nome}</h1>
        {fase.tipo === 'rodando' && (
          <span className={`simulado__relogio${restante < 60 ? ' simulado__relogio--fim' : ''}`}>
            <svg viewBox="0 0 50 50" aria-hidden="true">
              <circle className="simulado__trilho" cx="25" cy="25" r={raio} />
              <circle className="simulado__arco" cx="25" cy="25" r={raio} strokeDasharray={`${volta * fracao} ${volta}`} transform="rotate(-90 25 25)" />
            </svg>
            <span className="t-numero-p" role="timer" aria-label={`${cronometro(restante)} restantes`}>
              {cronometro(restante)}
            </span>
          </span>
        )}
      </header>

      {fase.tipo === 'inicio' && (
        <section className="simulado__inicio">
          <No estado="agora" />
          <h2 className="t-titulo">
            {questoes.length} questões em {Math.round(tempoSeg / 60)} minutos
          </h2>
          <p className="t-corpo texto-2">
            As questões são os seus flashcards de {materia.nome}, embaralhados. Veja a pergunta, responda de cabeça, mostre a resposta e marque se acertou. Se o tempo
            acabar, o que faltou conta como erro.
          </p>
          {materia.ultimoSimulado && (
            <p className="t-corpo-pequeno texto-2">
              Último simulado: nota {String(materia.ultimoSimulado.nota).replace('.', ',')} de {materia.ultimoSimulado.total}.
            </p>
          )}
          <Botao tipo="primario" icone="tocar" onClick={() => setFase({ tipo: 'rodando', comecouEm: relogio().getTime() })}>
            Começar
          </Botao>
        </section>
      )}

      {fase.tipo === 'rodando' && questoes[i] && (
        <section className="revisao-cartoes__palco" aria-live="polite">
          <p className="t-numero-p texto-2">
            Questão {i + 1} de {questoes.length}
          </p>
          <CartaoVirando key={questoes[i].id} materia={materia.nome} cartao={questoes[i]} virado={virado} />
          <div className="revisao-cartoes__acoes">
            {virado ? (
              <>
                <Botao tipo="secundario" onClick={() => responder(false)}>
                  Errei
                </Botao>
                <Botao tipo="primario" icone="visto" onClick={() => responder(true)}>
                  Acertei
                </Botao>
              </>
            ) : (
              <Botao tipo="primario" onClick={() => setVirado(true)}>
                Mostrar resposta
              </Botao>
            )}
          </div>
          <p className="t-legenda texto-3 revisao-cartoes__dica">Espaço mostra a resposta · 1 errei · 2 acertei</p>
        </section>
      )}

      {fase.tipo === 'fim' && (
        <section className="simulado__fim" aria-live="polite">
          <p className="simulado__nota t-numero-g">{String(notaDoSimulado(acertos, questoes.length)).replace('.', ',')}</p>
          <p className="t-corpo">
            {acertos} de {questoes.length} certas em {cronometro(fase.duracaoSeg)}. A nota vira o último simulado de {materia.nome}, na próxima prova.
          </p>
          {acertos < questoes.length && (
            <div className="simulado__erros">
              <p className="t-rotulo">Para revisar (voltam amanhã nos flashcards)</p>
              <ul>
                {questoes
                  .filter((q) => !respostas[q.id])
                  .map((q) => (
                    <li key={q.id} className="t-corpo-pequeno">
                      <span className="t-corpo-forte">{q.frente}</span> — {q.verso}
                    </li>
                  ))}
              </ul>
            </div>
          )}
          <div className="revisao-cartoes__acoes">
            <Botao tipo="secundario" onClick={() => ir('estudos/provas')}>
              Ver provas
            </Botao>
            <Botao tipo="primario" onClick={() => ir('estudos/flashcards')}>
              Voltar para Flashcards
            </Botao>
          </div>
        </section>
      )}
    </div>
  )
}
