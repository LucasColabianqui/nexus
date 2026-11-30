import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { Botao, BotaoIcone } from '../../componentes/Botao'
import { CampoSelect, CampoTexto } from '../../componentes/Campos'
import { EstadoVazio } from '../../componentes/Estados'
import { No } from '../../componentes/Fio'
import { Secao } from '../../componentes/Lista'
import type { Plataforma } from '../../componentes/plataforma'
import { Sobreposicao } from '../../componentes/Sobreposicao'
import { cartoesParaHoje, DIAS_DA_CAIXA, type Cartao } from '../../dados/cartoes'
import { dataMedia, diasEntre, isoData, momento, novoId } from '../../dados/formato'
import { REGRAS } from '../../dados/jogador'
import { useLoja } from '../../dados/loja'
import { useAgora } from '../../dados/relogio'
import { useRota } from '../../rotas'
import './flashcards.css'

/** Um simulado precisa de pelo menos 3 cartões da matéria. */
export const MINIMO_SIMULADO = 3

/** As 5 caixas como 5 nós: cheios até a caixa do cartão (o quanto ele já está guardado). */
export function NosDaCaixa({ caixa }: { caixa: number }) {
  return (
    <span className="caixa-nos" role="img" aria-label={`caixa ${caixa} de 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={`caixa-nos__no${i <= caixa ? ' caixa-nos__no--cheio' : ''}`} style={{ '--i': i } as CSSProperties} />
      ))}
    </span>
  )
}

/**
 * O fio de hoje: um nó por cartão a revisar (até 12), costurados por um fio que se desenha da esquerda para a direita ao
 * abrir a aba, bojando para cima e para baixo como os elos das Provas, e termina numa voltinha. O primeiro nó é cobre
 * (o próximo a revisar). Sem nada para hoje, o fio está todo costurado: um traço em tinta que fecha num nó.
 */
export function FioDeHoje({ quantos }: { quantos: number }) {
  const n = Math.min(quantos, 12)
  const y = 18
  const x0 = 6
  const passo = 22
  const pontos = Array.from({ length: n }, (_, i) => ({ x: x0 + 14 + i * passo, y }))
  const partes = [`M ${x0} ${y}`]
  let ultimo = { x: x0, y }
  pontos.forEach((pt, i) => {
    const bojo = i % 2 ? 7 : -7
    partes.push(`C ${ultimo.x + 7} ${y + bojo}, ${pt.x - 7} ${y + bojo}, ${pt.x} ${pt.y}`)
    ultimo = pt
  })
  // A ponta: uma voltinha em gota, alongada e meio torta, e o fio segue um pouco.
  const vx = ultimo.x + 20
  partes.push(`C ${ultimo.x + 8} ${y + 6}, ${vx - 6} ${y + 6}, ${vx} ${y}`)
  partes.push(`C ${vx + 14} ${y - 10}, ${vx + 2} ${y - 16}, ${vx - 3} ${y - 9}`)
  partes.push(`C ${vx - 7} ${y - 3}, ${vx + 4} ${y + 6}, ${vx + 24} ${y + 2}`)
  const largura = vx + 30
  return (
    <svg className={`fio-de-hoje${n ? '' : ' fio-de-hoje--costurado'}`} viewBox={`0 0 ${largura} 36`} width={largura} height={36} aria-hidden="true">
      <path className="fio-de-hoje__linha" d={partes.join(' ')} pathLength={1} />
      {pontos.map((pt, i) => (
        <circle key={i} className={`fio-de-hoje__no${i === 0 ? ' fio-de-hoje__no--proximo' : ''}`} cx={pt.x} cy={pt.y} r={i === 0 ? 5 : 4} style={{ '--i': i } as CSSProperties} />
      ))}
    </svg>
  )
}

/** "volta hoje", "volta amanhã", "volta em 3 dias", "volta sáb, 21/11". */
function quandoVolta(proxima: string, hoje: string): string {
  const d = diasEntre(hoje, proxima)
  if (d <= 0) return 'para hoje'
  if (d === 1) return 'volta amanhã'
  if (d < 7) return `volta em ${d} dias`
  return `volta ${dataMedia(proxima).toLowerCase()}`
}

/**
 * Aba Flashcards de Estudos: quantos cartões para hoje (com "Revisar agora"), cada matéria com os dela (revisar e
 * simulado) e a lista de cartões (com a caixa em nós), com criar, editar e excluir (com Desfazer).
 */
export function AbaFlashcards({ plataforma }: { plataforma: Plataforma }) {
  const { estado, despachar } = useLoja()
  const { ir } = useRota()
  const agora = useAgora(60_000)
  const hoje = isoData(agora)
  const s = estado.estudos
  const cartoes = s.cartoes ?? []
  const [filtro, setFiltro] = useState('')
  const [form, setForm] = useState<{ cartao?: Cartao } | null>(null)
  const paraHoje = cartoesParaHoje(s, hoje)
  const nomeDa = (id: string) => s.materias.find((m) => m.id === id)?.nome ?? 'Sem matéria'
  const idHoje = useId()

  const excluir = (c: Cartao) => {
    const posicao = cartoes.findIndex((x) => x.id === c.id)
    despachar({ tipo: 'estudos/excluirCartao', id: c.id })
    despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), tom: 'sucesso', mensagem: `Cartão “${c.frente}” excluído.`, acao: { rotulo: 'Desfazer', despachar: { tipo: 'estudos/restaurarCartao', cartao: c, posicao } } } })
  }

  if (!cartoes.length) {
    return (
      <>
        <EstadoVazio
          tipo="vazio"
          titulo="Nenhum flashcard ainda"
          descricao="Escreva uma pergunta na frente e a resposta no verso. Os que você erra voltam antes; os que acerta, cada vez mais tarde (1, 3, 7, 14 e 30 dias)."
          acao="Criar o primeiro cartão"
          aoAgir={() => setForm({})}
        />
        {form && <FormCartao cartao={form.cartao} plataforma={plataforma} aoFechar={() => setForm(null)} />}
      </>
    )
  }

  const visiveis = cartoes.filter((c) => !filtro || c.materiaId === filtro).sort((a, b) => a.proxima.localeCompare(b.proxima) || a.caixa - b.caixa)
  const materiasComCartao = s.materias.filter((m) => cartoes.some((c) => c.materiaId === m.id))

  return (
    <div className="flashcards">
      <section className="flashcards__hoje" aria-labelledby={idHoje}>
        <div>
          <h2 id={idHoje} className="t-subtitulo">
            {paraHoje.length ? `${paraHoje.length} ${paraHoje.length === 1 ? 'cartão' : 'cartões'} para revisar hoje` : 'Nada para revisar hoje'}
          </h2>
          <p className="t-corpo-pequeno texto-2">
            {paraHoje.length ? `+${REGRAS.cartao} XP por cartão, até ${REGRAS.cartoesPorDia} por dia.` : proximoDia(cartoes, hoje)}
          </p>
          <FioDeHoje quantos={paraHoje.length} />
        </div>
        <div className="flashcards__hoje-acoes">
          <Botao tipo="primario" icone="tocar" disabled={!paraHoje.length} onClick={() => ir('estudos/flashcards/revisar')}>
            Revisar agora
          </Botao>
          <Botao tipo="secundario" icone="mais" onClick={() => setForm({})}>
            Novo cartão
          </Botao>
        </div>
      </section>

      <section className="estudos__secao" aria-labelledby="secao-por-materia">
        <Secao id="secao-por-materia" titulo="Por matéria" contagem={String(materiasComCartao.length)} />
        <ul className="flashcards__materias">
          {materiasComCartao.map((m, i) => {
            const total = cartoes.filter((c) => c.materiaId === m.id).length
            const hojeM = paraHoje.filter((c) => c.materiaId === m.id).length
            return (
              <li key={m.id} className="flashcards__materia" style={{ '--i': Math.min(i, 8) } as CSSProperties}>
                <span className="flashcards__materia-texto">
                  <span className="t-corpo-forte">{m.nome}</span>
                  <span className="t-corpo-pequeno texto-2">
                    {total} {total === 1 ? 'cartão' : 'cartões'} · {hojeM} para hoje
                  </span>
                </span>
                <span className="flashcards__materia-acoes">
                  <Botao tipo="texto" disabled={!hojeM} onClick={() => ir(`estudos/flashcards/revisar/${m.id}`)}>
                    Revisar
                  </Botao>
                  <Botao tipo="texto" icone="relogio" disabled={total < MINIMO_SIMULADO} onClick={() => ir(`estudos/simulado/${m.id}`)}>
                    Simulado
                  </Botao>
                </span>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="estudos__secao" aria-labelledby="secao-cartoes">
        <Secao id="secao-cartoes" titulo="Cartões" contagem={String(visiveis.length)} />
        <CampoSelect
          rotulo="Matéria"
          valor={filtro}
          aoMudar={setFiltro}
          opcoes={[{ valor: '', rotulo: 'Todas as matérias' }, ...materiasComCartao.map((m) => ({ valor: m.id, rotulo: m.nome }))]}
          plataforma={plataforma}
          className="flashcards__filtro"
        />
        <ul className="flashcards__lista">
          {visiveis.map((c, i) => (
            <li key={c.id} className="flashcards__cartao" style={{ '--i': Math.min(i, 10) } as CSSProperties}>
              <button type="button" className="flashcards__abrir" onClick={() => setForm({ cartao: c })} aria-label={`Editar o cartão “${c.frente}”`}>
                <span className="flashcards__frente t-corpo">{c.frente}</span>
                <span className="flashcards__verso t-corpo-pequeno texto-2">{c.verso}</span>
                <span className="flashcards__meta t-legenda texto-2">
                  {!filtro && <span>{nomeDa(c.materiaId)}</span>}
                  <NosDaCaixa caixa={c.caixa} />
                  <span>{quandoVolta(c.proxima, hoje)}</span>
                </span>
              </button>
              <BotaoIcone icone="lixeira" rotulo={`Excluir o cartão “${c.frente}”`} onClick={() => excluir(c)} />
            </li>
          ))}
        </ul>
      </section>
      {form && <FormCartao cartao={form.cartao} plataforma={plataforma} materiaInicial={filtro || undefined} aoFechar={() => setForm(null)} />}
    </div>
  )
}

function proximoDia(cartoes: readonly Cartao[], hoje: string): string {
  const prox = cartoes.map((c) => c.proxima).filter((d) => d > hoje).sort()[0]
  return prox ? `Os próximos voltam ${diasEntre(hoje, prox) === 1 ? 'amanhã' : dataMedia(prox).toLowerCase()}.` : 'Crie cartões para começar.'
}

/** Novo cartão ou edição: matéria, frente (pergunta) e verso (resposta). "Salvar e criar outro" mantém a matéria. */
function FormCartao({ cartao, plataforma, materiaInicial, aoFechar }: { cartao?: Cartao; plataforma: Plataforma; materiaInicial?: string; aoFechar: () => void }) {
  const { estado, despachar } = useLoja()
  const materias = estado.estudos.materias
  const [materiaId, setMateriaId] = useState(cartao?.materiaId ?? materiaInicial ?? estado.estudos.foco?.materiaId ?? materias[0]?.id ?? '')
  const [frente, setFrente] = useState(cartao?.frente ?? '')
  const [verso, setVerso] = useState(cartao?.verso ?? '')
  const [erro, setErro] = useState<string>()
  const primeiro = useRef<HTMLInputElement>(null)

  const salvar = (outro: boolean) => {
    const f = frente.trim()
    const v = verso.trim()
    if (!materiaId) return setErro('Escolha a matéria.')
    if (!f || !v) return setErro('Escreva a pergunta e a resposta.')
    if (cartao) {
      despachar({ tipo: 'estudos/editarCartao', id: cartao.id, patch: { frente: f, verso: v, materiaId } })
      return aoFechar()
    }
    const hoje = isoData(new Date(momento()))
    despachar({ tipo: 'estudos/criarCartao', cartao: { id: novoId('cartao'), materiaId, frente: f, verso: v, caixa: 1, proxima: hoje, criadoEm: momento() } })
    despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), tom: 'sucesso', mensagem: `Cartão criado em ${materias.find((m) => m.id === materiaId)?.nome}. Ele já entra na revisão de hoje.` } })
    if (!outro) return aoFechar()
    setFrente('')
    setVerso('')
    setErro(undefined)
    primeiro.current?.focus()
  }
  const enviar = (ev: FormEvent) => {
    ev.preventDefault()
    salvar(false)
  }
  return (
    <Sobreposicao aberto aoFechar={aoFechar} titulo={cartao ? 'Editar cartão' : 'Novo cartão'} variante={plataforma === 'celular' ? 'folha' : 'modal'} largura={plataforma === 'celular' ? undefined : 480}>
      <form className="flashcards__form" onSubmit={enviar}>
        <CampoSelect rotulo="Matéria" valor={materiaId} aoMudar={setMateriaId} opcoes={materias.map((m) => ({ valor: m.id, rotulo: m.nome }))} plataforma={plataforma} />
        <CampoTexto ref={primeiro} rotulo="Frente (a pergunta)" valor={frente} aoMudar={(v) => (setFrente(v), setErro(undefined))} exemplo="ex.: Fórmula da integração por partes" maxLength={200} plataforma={plataforma} autoFocus />
        <CampoTexto rotulo="Verso (a resposta)" valor={verso} aoMudar={(v) => (setVerso(v), setErro(undefined))} exemplo="ex.: ∫u dv = uv − ∫v du" maxLength={300} plataforma={plataforma} erro={erro} />
        <div className="flashcards__form-acoes">
          {!cartao && (
            <Botao tipo="secundario" onClick={() => salvar(true)}>
              Salvar e criar outro
            </Botao>
          )}
          <Botao tipo="primario" icone="visto" type="submit">
            Salvar
          </Botao>
        </div>
      </form>
    </Sobreposicao>
  )
}

/**
 * O cartão que vira: a frente com a pergunta; virado, o verso com a resposta. Ele fica pendurado num fio de cobre que
 * entra por um furo no alto (o mesmo furo dos cartões das Provas): chega descendo pelo fio e balança até parar.
 */
export function CartaoVirando({ materia, cartao, virado }: { materia: string; cartao: Pick<Cartao, 'frente' | 'verso'>; virado: boolean }) {
  return (
    <div className={`cartao-virando${virado ? ' cartao-virando--virado' : ''}`}>
      <svg className="cartao-virando__fio" viewBox="0 0 24 64" aria-hidden="true">
        <path d="M 12 0 C 5 18, 19 34, 12 64" pathLength={1} />
      </svg>
      <div className="cartao-virando__interno">
        <div className="cartao-virando__face cartao-virando__frente" aria-hidden={virado}>
          <span className="t-legenda texto-2">{materia} · pergunta</span>
          <p className="cartao-virando__texto">{cartao.frente}</p>
        </div>
        <div className="cartao-virando__face cartao-virando__verso" aria-hidden={!virado}>
          <span className="t-legenda texto-2">resposta</span>
          <p className="cartao-virando__texto">{cartao.verso}</p>
        </div>
      </div>
    </div>
  )
}

/**
 * Revisão (#/estudos/flashcards/revisar[/<matéria>]): os cartões de hoje, um por vez. "Mostrar resposta" (Espaço) vira
 * o cartão; "Errei" (1) e "Acertei" (2) mudam a caixa. O errado volta no fim da fila uma vez, só para treinar (a
 * resposta que conta é a primeira). O fio no topo mostra o caminho: nó cheio = acertou, tracejado = errou.
 */
export function RevisaoCartoes({ materiaId }: { materiaId?: string }) {
  const { estado, despachar } = useLoja()
  const { ir } = useRota()
  const hoje = isoData(useAgora(60_000))
  const [fila, setFila] = useState(() => cartoesParaHoje(estado.estudos, hoje, materiaId).map((c) => c.id))
  const [respondidos, setRespondidos] = useState<Record<string, boolean>>({})
  const [i, setI] = useState(0)
  const [virado, setVirado] = useState(false)
  // O cartão que acabou de ser respondido, desenhado por cima um instante para sair com movimento (o próximo já entrou).
  const [saindo, setSaindo] = useState<{ cartao: Cartao; acertou: boolean; vez: number }>()
  const total = new Set(fila).size
  const id = fila[i]
  const cartao = (estado.estudos.cartoes ?? []).find((c) => c.id === id)
  const nomeDa = (mid: string) => estado.estudos.materias.find((m) => m.id === mid)?.nome ?? ''
  const fim = i >= fila.length
  const acertos = Object.values(respondidos).filter(Boolean).length

  const responder = (acertou: boolean) => {
    if (!cartao) return
    if (!(cartao.id in respondidos)) {
      despachar({ tipo: 'estudos/responderCartao', id: cartao.id, acertou, em: momento(), hoje })
      setRespondidos((r) => ({ ...r, [cartao.id]: acertou }))
      // O errado volta no fim da fila uma vez, para treinar.
      if (!acertou) setFila((f) => [...f, cartao.id])
    }
    setSaindo({ cartao, acertou, vez: i })
    setVirado(false)
    setI((x) => x + 1)
  }

  useEffect(() => {
    if (!saindo) return
    const t = window.setTimeout(() => setSaindo(undefined), 700)
    return () => window.clearTimeout(t)
  }, [saindo])

  const atalhos = useRef({ virar: () => setVirado(true), responder, virado, fim })
  atalhos.current = { virar: () => setVirado(true), responder, virado, fim }
  useEffect(() => {
    const aoTeclar = (ev: KeyboardEvent) => {
      const a = atalhos.current
      if (a.fim || (ev.target as HTMLElement | null)?.closest('input, textarea, select')) return
      if (ev.key === ' ' && !a.virado && !(ev.target as HTMLElement | null)?.closest('button')) {
        ev.preventDefault()
        a.virar()
      } else if (a.virado && ev.key === '1') a.responder(false)
      else if (a.virado && ev.key === '2') a.responder(true)
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [])

  const voltar = () => ir('estudos/flashcards')
  const titulo = materiaId ? `Revisão de ${nomeDa(materiaId)}` : 'Revisão de flashcards'

  return (
    <div className="revisao-cartoes">
      <header className="revisao-cartoes__topo">
        <BotaoIcone icone="seta-esquerda" rotulo="Voltar para Flashcards" onClick={voltar} />
        <h1 className="t-titulo">{titulo}</h1>
        {!fim && total > 0 && (
          <span className="t-numero-p texto-2">
            {Math.min(Object.keys(respondidos).length + 1, total)} de {total}
          </span>
        )}
      </header>

      {total > 0 && (
        <ol className="revisao-cartoes__fio" aria-label="Progresso da revisão">
          {[...new Set(fila)].map((cid, k, ids) => {
            const r = respondidos[cid]
            // O trecho de fio que chega a este nó: costurado (em tinta) se o anterior acertou, tracejado se errou.
            const antes = k > 0 ? respondidos[ids[k - 1]] : undefined
            const elo = antes === undefined ? '' : antes ? ' revisao-cartoes__elo--andado' : ' revisao-cartoes__elo--errado'
            return (
              <li key={cid} className={`revisao-cartoes__elo${elo}`} aria-label={r === undefined ? 'a responder' : r ? 'acertou' : 'errou'}>
                <No estado={cid === id && !fim ? 'agora' : r === undefined ? 'proximo' : r ? 'feito' : 'pendente'} pequeno />
              </li>
            )
          })}
        </ol>
      )}

      {total === 0 ? (
        <EstadoVazio tipo="vazio" titulo="Nada para revisar agora" descricao="Os cartões de hoje já foram revisados. Volte amanhã ou crie novos cartões." acao="Voltar para Flashcards" aoAgir={voltar} />
      ) : fim ? (
        <section className="revisao-cartoes__fim" aria-live="polite">
          {/* O fio chega, dá uma voltinha e fecha no nó: a revisão de hoje está costurada. */}
          <span className="revisao-cartoes__arremate" aria-hidden="true">
            <svg viewBox="0 0 240 64">
              <path d="M 2 40 C 30 40, 52 26, 80 32 C 98 4, 64 6, 80 32 C 88 40, 106 32, 120 32 C 150 32, 170 46, 200 38 C 220 33, 228 28, 238 30" pathLength={1} />
            </svg>
            <No estado="feito" />
          </span>
          <h2 className="t-titulo">Revisão concluída</h2>
          <p className="t-corpo">
            {acertos} de {Object.keys(respondidos).length} na primeira tentativa.{' '}
            {Object.keys(respondidos).length - acertos > 0 ? 'Os que você errou voltam amanhã.' : 'Todos subiram de caixa.'}
          </p>
          <Botao tipo="primario" onClick={voltar}>
            Voltar para Flashcards
          </Botao>
        </section>
      ) : cartao ? (
        <section className="revisao-cartoes__palco" aria-live="polite">
          {saindo && (
            <div key={saindo.vez} className={`revisao-cartoes__saindo revisao-cartoes__saindo--${saindo.acertou ? 'acertou' : 'errou'}`} aria-hidden="true">
              <CartaoVirando materia={nomeDa(saindo.cartao.materiaId)} cartao={saindo.cartao} virado />
            </div>
          )}
          <CartaoVirando key={`${cartao.id}-${i}`} materia={nomeDa(cartao.materiaId)} cartao={cartao} virado={virado} />
          <p className="t-legenda texto-2 revisao-cartoes__caixa">
            <NosDaCaixa caixa={cartao.caixa} /> {cartao.id in respondidos ? 'treino (a resposta já contou)' : `caixa ${cartao.caixa}: acertando, volta em ${DIAS_DA_CAIXA[Math.min(5, cartao.caixa + 1) as 1]} dias`}
          </p>
          {virado ? (
            <div className="revisao-cartoes__acoes">
              <Botao tipo="secundario" onClick={() => responder(false)}>
                Errei
              </Botao>
              <Botao tipo="primario" icone="visto" onClick={() => responder(true)}>
                Acertei
              </Botao>
            </div>
          ) : (
            <div className="revisao-cartoes__acoes">
              <Botao tipo="primario" onClick={() => setVirado(true)}>
                Mostrar resposta
              </Botao>
            </div>
          )}
          <p className="t-legenda texto-3 revisao-cartoes__dica">Espaço mostra a resposta · 1 errei · 2 acertei</p>
        </section>
      ) : null}
    </div>
  )
}
