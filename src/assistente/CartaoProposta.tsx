import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Botao } from '../componentes/Botao'
import { Radio } from '../componentes/Escolha'
import { No } from '../componentes/Fio'
import { Icone } from '../componentes/Icone'
import { alteracoesEfetivas, decisoesAbertas, PRAZO_DESFAZER_MS, type Alteracao, type Proposta, type TipoAlteracao } from '../dados/assistente'
import { horaMin } from '../dados/formato'
import { useLoja } from '../dados/loja'
import { useAgora } from '../dados/relogio'
import { versaoDe } from '../dados/transacao'
import { fraseDaProposta, plural } from './simulador'
import { useAcoesAssistente, useComRede } from './usarAssistente'
import './cartao.css'

const GLIFO: Record<TipoAlteracao, string> = { criada: '+', movida: '→', alterada: '~', removida: '−' }
const NOME_TIPO: Record<TipoAlteracao, string> = { criada: 'Criada', movida: 'Movida', alterada: 'Alterada', removida: 'Removida' }

/** Estado de uma linha do diff. */
type EstadoLinha = 'proposta' | 'fora' | 'aplicada' | 'desfeita' | 'travada'

/** "3 alterações · 1 decisão · nada aplicado ainda" (cabeçalho, em mono). */
export function resumoDoCabecalho(p: Proposta): string {
  const efetivas = alteracoesEfetivas(p)
  const n = plural(efetivas.length, 'alteração', 'alterações')
  const dec = decisoesAbertas(p)
  switch (p.estado) {
    case 'aberta':
      return [n, dec ? plural(dec, 'decisão', 'decisões') : null, 'nada aplicado ainda'].filter(Boolean).join(' · ')
    case 'aplicada': {
      const desfeitas = efetivas.filter((a) => a.desfeita).length
      return `${n} ${efetivas.length === 1 ? 'aplicada' : 'aplicadas'}${desfeitas ? ` · ${desfeitas} ${desfeitas === 1 ? 'desfeita' : 'desfeitas'}` : ''}`
    }
    case 'desfeita':
      return `${n} ${efetivas.length === 1 ? 'desfeita' : 'desfeitas'}`
    default:
      return `${n} · nada aplicado`
  }
}

function tituloDoCartao(p: Proposta): string {
  switch (p.estado) {
    case 'aplicada':
      return `Proposta nº ${p.numero} · aplicada às ${p.aplicadaEm ? horaMin(new Date(p.aplicadaEm)) : ''}`
    case 'cancelada':
      return `Proposta nº ${p.numero} · cancelada`
    case 'desfeita':
      return `Proposta nº ${p.numero} · desfeita`
    default:
      return `Proposta do assistente · nº ${p.numero}`
  }
}

/** Cartão da proposta (IA/Proposta) a partir do id, lendo a loja. */
export function CartaoProposta({ propostaId }: { propostaId: string }) {
  const { estado } = useLoja()
  const p = estado.assistente.propostas.find((x) => x.id === propostaId)
  if (!p) return null
  return <Cartao p={p} />
}

/**
 * IA/Proposta: documento, não bolha. Cabeçalho com número e resumo em mono, o pedido citado, o diff no fio
 * (tracejado enquanto é proposta, contínuo depois de aplicado), a decisão, a garantia e o rodapé.
 * Só a proposta que espera por você (aberta ou com erro) tem contorno inteiro em borda forte.
 */
function Cartao({ p }: { p: Proposta }) {
  const { estado } = useLoja()
  const acoes = useAcoesAssistente()
  const agora = useAgora(30_000)
  const comRede = useComRede()
  const [editando, setEditando] = useState(false)
  const raiz = useRef<HTMLElement>(null)
  const titulo = useRef<HTMLHeadingElement>(null)
  const focarTitulo = useRef(false)
  const idTitulo = useId()
  const idMotivo = useId()
  const idMotivoDesfazer = useId()

  const aberta = p.estado === 'aberta'
  const pendente = aberta || p.estado === 'erro'

  // Depois de Confirmar, Cancelar ou Desfazer o botão some: o foco vai para o título do cartão, que diz o novo estado.
  useEffect(() => {
    if (!focarTitulo.current) return
    focarTitulo.current = false
    const ativo = document.activeElement
    if (!ativo || ativo === document.body || !raiz.current?.contains(ativo)) titulo.current?.focus()
  }, [p])
  const agir = (fn: () => void) => () => {
    focarTitulo.current = true
    fn()
  }

  const escolhidas = p.decisoes.flatMap((d) => d.opcoes.find((o) => o.id === d.escolhida)?.alteracoes ?? [])
  const linhas = [...p.alteracoes.map((alt) => ({ alt, daDecisao: false })), ...escolhidas.map((alt) => ({ alt, daDecisao: true }))].filter(
    ({ alt }) => (aberta && editando) || !p.removidas.includes(alt.id),
  )

  const dentroDoPrazo = !!p.aplicadaEm && agora.getTime() - Date.parse(p.aplicadaEm) <= PRAZO_DESFAZER_MS
  const estadoDaLinha = (a: Alteracao): EstadoLinha => {
    if (p.removidas.includes(a.id)) return 'fora'
    if (p.estado === 'aplicada' || p.estado === 'desfeita') {
      if (a.desfeita) return 'desfeita'
      return dentroDoPrazo && versaoDe(estado, a.alvo) === a.versaoAplicada ? 'aplicada' : 'travada'
    }
    return 'proposta'
  }
  const desfaziveis = linhas.filter(({ alt }) => estadoDaLinha(alt) === 'aplicada')

  const efetivas = alteracoesEfetivas(p)
  const abertas = decisoesAbertas(p)
  const motivo = !aberta
    ? undefined
    : abertas
      ? `${abertas === 1 ? 'Falta 1 decisão' : `Faltam ${abertas} decisões`} para confirmar.`
      : efetivas.length === 0
        ? 'A proposta ficou sem alterações. Volte alguma ou cancele.'
        : !comRede
          ? 'Sem conexão: dá para confirmar quando a rede voltar.'
          : undefined

  // Desfazer tudo é tudo ou nada: só vale se cada alteração que falta desfazer ainda pode ser desfeita.
  const faltaDesfazer = efetivas.filter((a) => !a.desfeita)
  const travada = faltaDesfazer.find((a) => estadoDaLinha(a) !== 'aplicada')
  const motivoDesfazerTudo = !travada
    ? undefined
    : dentroDoPrazo
      ? `“${travada.rotulo}” mudou depois de aplicada; desfaça as outras linhas uma a uma.`
      : 'O prazo de 24 horas para desfazer passou.'

  // Um Primário por contexto: só a proposta pendente mais recente leva o cobre.
  const propostas = estado.assistente.propostas
  const maisRecentePendente = propostas.filter((x) => x.estado === 'aberta' || x.estado === 'erro').reduce<Proposta | undefined>((m, x) => (!m || x.numero > m.numero ? x : m), undefined)
  const confirmarPrincipal = maisRecentePendente?.id === p.id
  // "Refazer a proposta" perde o cobre quando já existe uma proposta mais nova (de qualquer estado).
  const refazerPrincipal = confirmarPrincipal && !propostas.some((x) => x.numero > p.numero)

  return (
    <article ref={raiz} className={`proposta proposta--${p.estado}${pendente ? ' proposta--pendente' : ''}`} aria-labelledby={idTitulo}>
      <div className="proposta__cartao">
        <header className="proposta__cabecalho">
          <span className="proposta__icone">
            <Icone nome="assistente" />
          </span>
          <div className="proposta__titulos">
            <h3 ref={titulo} id={idTitulo} className="t-subtitulo" tabIndex={-1}>
              {tituloDoCartao(p)}
            </h3>
            <p className="t-numero-p texto-2">{resumoDoCabecalho(p)}</p>
          </div>
        </header>

        <div className="proposta__pedido">
          <p className="t-legenda texto-3">Você pediu</p>
          <blockquote className="t-corpo texto-2">“{p.pedido}”</blockquote>
          <p className="t-corpo-forte">{fraseDaProposta(p)}</p>
        </div>

        {p.estado === 'cancelada' ? (
          <p className="proposta__estado t-corpo-pequeno texto-2">
            <Icone nome="fechar" tamanho={16} />
            Você cancelou esta proposta. Nada foi aplicado.
          </p>
        ) : (
          <>
            {linhas.length > 0 && (
              <ul className="proposta__alteracoes" aria-label="Alterações">
                {linhas.map(({ alt, daDecisao }, i) => {
                  const e = estadoDaLinha(alt)
                  let acao: ReactNode = null
                  if (aberta && editando && !daDecisao) {
                    acao =
                      e === 'fora' ? (
                        <Botao tipo="texto" aria-label={`Voltar “${alt.rotulo}” para a proposta`} onClick={() => acoes.devolver(p.id, alt.id)}>
                          Voltar
                        </Botao>
                      ) : (
                        <Botao tipo="texto" aria-label={`Tirar “${alt.rotulo}” da proposta`} onClick={() => acoes.tirar(p.id, alt.id)}>
                          Tirar
                        </Botao>
                      )
                  } else if (e === 'aplicada' && p.estado === 'aplicada') {
                    acao = (
                      <Botao tipo="texto" aria-label={`Desfazer “${alt.rotulo}”`} onClick={agir(() => acoes.desfazer(p.id, alt.id))}>
                        Desfazer
                      </Botao>
                    )
                  }
                  return (
                    <LinhaAlteracao
                      key={alt.id}
                      alt={alt}
                      estado={e}
                      primeira={i === 0}
                      ultima={i === linhas.length - 1}
                      nota={aberta && editando && daDecisao ? 'pela sua decisão' : undefined}
                      acao={acao}
                    />
                  )
                })}
              </ul>
            )}

            {p.decisoes.map((d) =>
              aberta || p.estado === 'erro' ? (
                <Decisao key={d.id} p={p} decisaoId={d.id} desabilitada={!aberta} aoEscolher={(o) => acoes.decidir(p.id, d.id, o)} />
              ) : d.escolhida ? (
                <p key={d.id} className="proposta__estado t-corpo-pequeno texto-2">
                  <Icone nome="visto" tamanho={16} />
                  Sua decisão: {d.opcoes.find((o) => o.id === d.escolhida)?.rotulo}
                </p>
              ) : null,
            )}

            {p.estado === 'erro' && (
              <div className="proposta__erro" role="alert">
                <Icone nome="erro" />
                <p className="t-corpo-pequeno">Não deu para aplicar: {p.erro ?? 'algo mudou enquanto você revisava. Nada foi aplicado.'}</p>
              </div>
            )}

            {pendente && <p className="t-corpo-pequeno texto-2">Nada muda nos seus dados antes de você confirmar.</p>}

            {p.estado === 'desfeita' && (
              <p className="proposta__estado t-corpo-pequeno texto-2">
                <Icone nome="desfazer" tamanho={16} />
                Tudo desfeito: seus dados voltaram a ser como antes.
              </p>
            )}
          </>
        )}

        {aberta && (
          <div className="proposta__rodape">
            <Botao
              tipo={confirmarPrincipal ? 'primario' : 'secundario'}
              className="proposta__confirmar"
              disabled={!!motivo}
              aria-describedby={motivo ? idMotivo : undefined}
              onClick={agir(() => acoes.confirmar(p.id))}
            >
              Confirmar
            </Botao>
            <Botao tipo="secundario" className="proposta__editar" aria-pressed={editando} onClick={() => setEditando((x) => !x)}>
              {editando ? 'Concluir edição' : 'Editar'}
            </Botao>
            <Botao tipo="texto" className="proposta__cancelar" onClick={agir(() => acoes.cancelar(p.id))}>
              Cancelar
            </Botao>
            {motivo && (
              <p id={idMotivo} className="proposta__motivo t-corpo-pequeno texto-2">
                {motivo}
              </p>
            )}
          </div>
        )}

        {p.estado === 'erro' && (
          <div className="proposta__rodape proposta__rodape--linha">
            <Botao tipo={refazerPrincipal ? 'primario' : 'secundario'} icone="repetir" onClick={() => acoes.refazer(p)}>
              Refazer a proposta
            </Botao>
          </div>
        )}

        {p.estado === 'aplicada' && (
          <div className="proposta__rodape proposta__rodape--linha">
            {/* Aplicada sempre tem algo por desfazer (quando tudo foi desfeito, a proposta vira "desfeita"). */}
            <Botao
              tipo="secundario"
              icone="desfazer"
              disabled={!!motivoDesfazerTudo}
              aria-describedby={motivoDesfazerTudo ? idMotivoDesfazer : undefined}
              onClick={agir(() => acoes.desfazer(p.id))}
            >
              Desfazer tudo
            </Botao>
            {motivoDesfazerTudo ? (
              <p id={idMotivoDesfazer} className="proposta__estado t-corpo-pequeno texto-2">
                <Icone nome={dentroDoPrazo ? 'cadeado' : 'relogio'} tamanho={16} />
                {motivoDesfazerTudo}
              </p>
            ) : (
              desfaziveis.length > 1 && <p className="t-corpo-pequeno texto-2">Ou desfaça uma linha só.</p>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

interface PropsLinha {
  alt: Alteracao
  estado: EstadoLinha
  primeira: boolean
  ultima: boolean
  nota?: string
  acao?: ReactNode
}

/** IA/Alteração: uma linha do diff presa ao fio. Glifo do tipo em mono; o antes riscado em texto 3 e o depois em texto 1. */
function LinhaAlteracao({ alt, estado, primeira, ultima, nota, acao }: PropsLinha) {
  const feita = estado === 'aplicada' || estado === 'travada'
  const apagada = estado === 'fora' || estado === 'desfeita'
  const calha = ['calha', feita ? '' : 'calha--tracejado', primeira ? 'calha--inicio' : '', ultima ? 'calha--fim' : ''].filter(Boolean).join(' ')
  const sep = (
    <span className="t-corpo-pequeno texto-3" aria-hidden="true">
      ·
    </span>
  )
  const estadoTexto =
    estado === 'fora' ? (
      <span className="alteracao__estado t-corpo-pequeno texto-2">
        <Icone nome="menos" tamanho={16} />
        Fora da proposta
      </span>
    ) : estado === 'desfeita' ? (
      <span className="alteracao__estado t-corpo-pequeno texto-2">
        <Icone nome="desfazer" tamanho={16} />
        Desfeita
      </span>
    ) : estado === 'travada' ? (
      <span className="alteracao__estado t-corpo-pequeno texto-2">
        <Icone nome="cadeado" tamanho={16} />
        Não dá mais para desfazer
      </span>
    ) : null

  return (
    <li className={`alteracao alteracao--${estado}`}>
      <span className={calha}>
        <span className="calha__seg calha__seg--cima" />
        {feita ? (
          <No estado="feito" />
        ) : (
          <span className="no no--pendente alteracao__no" aria-hidden="true">
            <span className="t-numero-p">{GLIFO[alt.tipo]}</span>
          </span>
        )}
        <span className="calha__seg calha__seg--baixo" />
      </span>
      <div className="alteracao__conteudo">
        <p className={`${alt.tipo === 'removida' || apagada ? 't-corpo-forte-riscado texto-3' : 't-corpo-forte'}`}>{alt.rotulo}</p>
        <p className="alteracao__detalhe">
          <span className="t-corpo-pequeno texto-2">{NOME_TIPO[alt.tipo]}</span>
          {(alt.antes || alt.depois || alt.detalhe || alt.campo) && sep}
          {alt.campo && <span className="t-corpo-pequeno texto-2">{alt.campo}</span>}
          {alt.antes && (
            <>
              <span className="visualmente-oculto">de</span>
              <s className="t-numero-p-riscado texto-3">{alt.antes}</s>
              <span className="t-numero-p texto-3" aria-hidden="true">
                →
              </span>
            </>
          )}
          {alt.depois && (
            <>
              <span className="visualmente-oculto">para</span>
              <span className="t-numero-p">{alt.depois}</span>
            </>
          )}
          {alt.detalhe && (alt.antes || alt.depois) && sep}
          {alt.detalhe && <span className={alt.tipo === 'removida' ? 't-corpo-pequeno texto-2' : 't-numero-p'}>{alt.detalhe}</span>}
          {nota && sep}
          {nota && <span className="t-corpo-pequeno texto-2">{nota}</span>}
        </p>
        {estadoTexto}
      </div>
      {acao}
    </li>
  )
}

/** Decisão: "Precisa da sua decisão", a pergunta e as opções em Rádios. */
function Decisao({ p, decisaoId, desabilitada, aoEscolher }: { p: Proposta; decisaoId: string; desabilitada: boolean; aoEscolher: (opcaoId: string) => void }) {
  const d = p.decisoes.find((x) => x.id === decisaoId)!
  const idRotulo = useId()
  const idPergunta = useId()
  return (
    <>
      <hr className="proposta__divisor" />
      <div className="proposta__decisao" role="radiogroup" aria-labelledby={idRotulo} aria-describedby={idPergunta}>
        <p id={idRotulo} className="proposta__decisao-titulo t-rotulo">
          <Icone nome="pergunta" />
          Precisa da sua decisão
        </p>
        <p id={idPergunta} className="t-corpo texto-2">
          {d.pergunta}
        </p>
        <div className="proposta__opcoes">
          {d.opcoes.map((o) => (
            <Radio key={o.id} nome={`${p.id}-${d.id}`} valor={o.id} atual={d.escolhida} rotulo={o.rotulo} desabilitado={desabilitada} aoEscolher={aoEscolher} />
          ))}
        </div>
      </div>
    </>
  )
}
