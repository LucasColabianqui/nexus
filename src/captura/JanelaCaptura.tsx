import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Botao } from '../componentes/Botao'
import { CampoIA } from '../componentes/CampoIA'
import { Chip } from '../componentes/Escolha'
import { Sobreposicao } from '../componentes/Sobreposicao'
import { agora, horaMin, isoData, momento, novoId } from '../dados/formato'
import { useLoja, type Estado } from '../dados/loja'
import type { ModoCaptura } from '../dados/ui'
import type { Ponto } from '../ponto'
import { CartaoConfirmacao } from './CartaoConfirmacao'
import { interpretar, type Agora, type TipoCaptura } from './interpretar'
import {
  areasDe,
  chipDoTipo,
  CHIPS,
  confirmarRascunho,
  editar,
  faltando,
  novoRascunho,
  ROTULO_TIPO,
  TITULO_CONFIRMACAO,
  trocarTipo,
  type OrigemCaptura,
  type Rascunho,
} from './rascunho'
import './captura.css'

/** Por onde a captura começa: texto já escrito (paleta, ?capturar=) e tipo escolhido. */
export interface Semente {
  texto: string
  tipo?: TipoCaptura
  /** Vai direto para o cartão de confirmação. */
  confirmar: boolean
  origem: OrigemCaptura
}

const agoraDoApp = (): Agora => {
  const a = agora()
  return { data: isoData(a), hora: horaMin(a) }
}

export const AJUDA_CAPTURA = 'Fale ou escreva do seu jeito. O assistente transforma em tarefa, gasto ou evento e pede sua confirmação.'

interface PropsEntrada {
  texto: string
  aoMudar: (v: string) => void
  aoEnviar: (texto: string, origem: OrigemCaptura) => void
  /** Tipo do texto (o escolhido ou o detectado); receita acende o chip Gasto. */
  tipo?: TipoCaptura
  aoEscolherTipo: (t: TipoCaptura) => void
  comecarGravando?: boolean
  aoMudarGravacao?: (gravando: boolean, transcricao: string) => void
}

/** Campo (texto e voz), chips de tipo e a ajuda. É o miolo do modal "Capturar" e da folha do celular. */
export function CorpoEntrada({ texto, aoMudar, aoEnviar, tipo, aoEscolherTipo, comecarGravando, aoMudarGravacao }: PropsEntrada) {
  return (
    <>
      <CampoIA
        valor={texto}
        aoMudar={aoMudar}
        aoEnviar={aoEnviar}
        rotulo="O que você quer capturar?"
        exemplo="Ex.: gastei 45 no mercado"
        comecarGravando={comecarGravando}
        aoMudarGravacao={aoMudarGravacao}
        autoFoco
      />
      <div className="captura__tipos" role="group" aria-label="Tipo">
        {CHIPS.map((t) => (
          <Chip key={t} selecionado={!!tipo && chipDoTipo(tipo) === t} aoAlternar={() => aoEscolherTipo(t)}>
            {ROTULO_TIPO[t]}
          </Chip>
        ))}
      </div>
      <p className="visualmente-oculto" aria-live="polite">
        {tipo ? `Tipo: ${ROTULO_TIPO[tipo]}` : ''}
      </p>
      <p className="t-corpo-pequeno texto-2">{AJUDA_CAPTURA}</p>
    </>
  )
}

const trecho = (s: string) => (s.length > 60 ? `${s.slice(0, 59).trimEnd()}…` : s)

export const tituloDescarte = (falou: boolean) => (falou ? 'Descartar o que você falou?' : 'Descartar o que você escreveu?')

interface PropsDescarte {
  texto: string
  /** Veio da fala (ou a gravação está em andamento). */
  falou: boolean
  celular: boolean
  aoContinuar: () => void
  aoDescartar: () => void
}

/** Fechar com texto ou gravação: pergunta antes de descartar, sem perder nada em silêncio. */
export function PerguntaDescartar({ texto, falou, celular, aoContinuar, aoDescartar }: PropsDescarte) {
  const t = texto.trim()
  const frase = t
    ? `“${trecho(t)}” ainda não foi salvo. Se descartar, ${falou ? 'a fala se perde' : 'o texto se perde'}.`
    : falou
      ? 'A gravação ainda não foi salva. Se descartar, ela se perde.'
      : 'O que você começou ainda não foi salvo.'
  return (
    <>
      <p className="t-corpo texto-2">{frase}</p>
      <div className={`captura__acoes${celular ? ' captura__acoes--celular' : ''}`}>
        <Botao tipo="secundario" data-foco="continuar" onClick={aoContinuar}>
          Continuar
        </Botao>
        <Botao tipo="perigo" icone="lixeira" onClick={aoDescartar}>
          Descartar
        </Botao>
      </div>
    </>
  )
}

type Etapa = 'entrada' | 'confirmacao' | 'descartar'

interface EstadoJanela {
  etapa: Etapa
  /** Para onde volta quem desiste de descartar. */
  voltarPara: 'entrada' | 'confirmacao'
  texto: string
  tipoForcado?: TipoCaptura
  rascunho?: Rascunho
  editando: boolean
  /** Gravação em andamento e o que já foi transcrito (conta como conteúdo: fechar pergunta antes). */
  gravando: boolean
  transcricao: string
  /** Já gravou uma vez nesta janela: o microfone não abre sozinho de novo. */
  jaGravou: boolean
}

function inicial(semente: Semente | null, estado: Estado): EstadoJanela {
  const vazio = { gravando: false, transcricao: '', jaGravou: false, editando: false }
  if (semente?.confirmar && semente.texto.trim()) {
    const r = novoRascunho(semente.texto, semente.origem, agoraDoApp(), estado, semente.tipo)
    return { ...vazio, etapa: 'confirmacao', voltarPara: 'confirmacao', texto: semente.texto, tipoForcado: semente.tipo, rascunho: r, editando: !!faltando(r) }
  }
  return { ...vazio, etapa: 'entrada', voltarPara: 'entrada', texto: semente?.texto ?? '', tipoForcado: semente?.tipo }
}

interface Props {
  ponto: Ponto
  modo: ModoCaptura
  semente: Semente | null
  aoFechar: () => void
}

/**
 * A captura do + (e do "Capturar…" da paleta): modal "Capturar" no computador, folha inferior no celular.
 * Montada só enquanto aberta. Entrada → cartão de confirmação → Confirmar cria o item, fecha e mostra o toast com Desfazer.
 * Texto digitado, gravação em andamento ou cartão aberto: x, Esc, véu e arrastar a folha perguntam antes de descartar.
 */
export function JanelaCaptura({ ponto, modo, semente, aoFechar }: Props) {
  const { estado, despachar } = useLoja()
  const celular = ponto === 'celular'
  const [s, setS] = useState<EstadoJanela>(() => inicial(semente, estado))
  const corpo = useRef<HTMLDivElement>(null)
  const areas = useMemo(() => areasDe(estado), [estado])

  // Foco: o campo (ou "Concluir gravação") na entrada; o cartão no resumo (Enter repetido não confirma sem querer);
  // na edição, o campo que falta (valor vago chega vazio e em foco); "Continuar" na pergunta de descarte.
  useEffect(() => {
    const c = corpo.current
    if (!c) return
    let alvo: HTMLElement | null = null
    if (s.etapa === 'entrada') alvo = c.querySelector('textarea') ?? c.querySelector('button[aria-label="Concluir gravação"]')
    else if (s.etapa === 'descartar') alvo = c.querySelector('[data-foco="continuar"]')
    else if (s.editando) {
      const f = s.rascunho && faltando(s.rascunho)
      alvo = c.querySelector(f ? `[data-campo="${f.campo}"]` : '[data-campo]')
    } else alvo = c.querySelector('.confirmacao')
    alvo?.focus()
    // Só ao trocar de etapa ou entrar na edição (nunca a cada tecla): por isso o rascunho fica fora das dependências.
  }, [s.etapa, s.editando])

  const naEntrada = s.etapa === 'entrada' || (s.etapa === 'descartar' && s.voltarPara === 'entrada')
  const gravacaoComConteudo = naEntrada && (s.gravando || s.transcricao.trim() !== '')
  const temConteudo = s.etapa === 'confirmacao' || s.texto.trim() !== '' || gravacaoComConteudo
  const falou = s.voltarPara === 'confirmacao' || s.etapa === 'confirmacao' ? s.rascunho?.origem === 'voz' : gravacaoComConteudo
  const textoDoDescarte = s.etapa === 'confirmacao' || s.voltarPara === 'confirmacao' ? (s.rascunho?.texto ?? s.texto) : gravacaoComConteudo ? s.transcricao : s.texto

  /** x, Esc, véu e arrastar a folha. Devolve true quando pode fechar já. */
  const podeFechar = () => {
    if (s.etapa === 'descartar') {
      setS((x) => ({ ...x, etapa: x.voltarPara }))
      return false
    }
    if (temConteudo) {
      setS((x) => ({ ...x, etapa: 'descartar', voltarPara: x.etapa === 'confirmacao' ? 'confirmacao' : 'entrada' }))
      return false
    }
    return true
  }

  const aoTeclar = (ev: KeyboardEvent<HTMLDivElement>) => {
    // Esc tratado aqui (e não no "cancel" do <dialog>, que o navegador pode pular), para nunca fechar sem perguntar.
    if (ev.key !== 'Escape' || ev.defaultPrevented) return
    ev.preventDefault()
    ev.stopPropagation()
    if (podeFechar()) aoFechar()
  }

  const enviar = (texto: string, origem: OrigemCaptura) => {
    const r = novoRascunho(texto, origem, agoraDoApp(), estado, s.tipoForcado)
    setS((x) => ({ ...x, etapa: 'confirmacao', voltarPara: 'confirmacao', texto, rascunho: r, editando: !!faltando(r), gravando: false, transcricao: '' }))
  }

  const confirmar = () => {
    const r = s.rascunho
    if (!r || faltando(r)) return
    const a = agora()
    const c = confirmarRascunho(r, { em: momento(a), hoje: isoData(a) })
    despachar(c.acao)
    aoFechar()
    despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), mensagem: c.mensagem, tom: 'sucesso', acao: { rotulo: 'Desfazer', despachar: c.desfazer } } })
  }

  const tipoNaEntrada = s.tipoForcado ?? (s.texto.trim() ? interpretar(s.texto, agoraDoApp(), { areas }).tipo : undefined)
  const titulo =
    s.etapa === 'descartar' ? tituloDescarte(falou) : s.etapa === 'confirmacao' && s.rascunho ? TITULO_CONFIRMACAO[s.rascunho.tipo] : 'Capturar'

  return (
    <Sobreposicao aberto aoFechar={aoFechar} podeFechar={podeFechar} titulo={titulo} variante={celular ? 'folha' : 'modal'} largura={celular ? undefined : 560} className="captura-janela">
      <div ref={corpo} className="captura__conteudo" onKeyDown={aoTeclar}>
        {/* A entrada fica montada (escondida) durante a pergunta: a gravação continua e "Continuar" volta a ela sem regravar. */}
        {naEntrada && (
          <div className="captura__entrada" hidden={s.etapa !== 'entrada'}>
            <CorpoEntrada
              texto={s.texto}
              aoMudar={(texto) => setS((x) => ({ ...x, texto }))}
              aoEnviar={enviar}
              tipo={tipoNaEntrada}
              aoEscolherTipo={(t) =>
                setS((x) => {
                  // O chip Gasto num texto de receita mantém a receita.
                  const alvo = t === 'gasto' && tipoNaEntrada === 'receita' ? 'receita' : t
                  return { ...x, tipoForcado: x.tipoForcado === alvo ? undefined : alvo }
                })
              }
              comecarGravando={modo === 'voz' && !s.jaGravou}
              aoMudarGravacao={(gravando, transcricao) =>
                setS((x) =>
                  x.gravando === gravando && x.transcricao === transcricao && (x.jaGravou || !gravando)
                    ? x
                    : { ...x, gravando, transcricao, jaGravou: x.jaGravou || gravando },
                )
              }
            />
          </div>
        )}
        {s.etapa === 'confirmacao' && s.rascunho && (
          <CartaoConfirmacao
            rascunho={s.rascunho}
            editando={s.editando}
            celular={celular}
            envelopes={estado.financas.envelopes}
            areas={areas}
            hoje={isoData(agora())}
            aoMudar={(patch) => setS((x) => (x.rascunho ? { ...x, rascunho: editar(x.rascunho, patch) } : x))}
            aoTrocarTipo={(t) => setS((x) => (x.rascunho ? { ...x, tipoForcado: t, rascunho: trocarTipo(x.rascunho, t, agoraDoApp(), estado) } : x))}
            aoConfirmar={confirmar}
            aoEditar={() => setS((x) => ({ ...x, editando: true }))}
          />
        )}
        {s.etapa === 'descartar' && (
          <PerguntaDescartar texto={textoDoDescarte} falou={falou} celular={celular} aoContinuar={() => setS((x) => ({ ...x, etapa: x.voltarPara }))} aoDescartar={aoFechar} />
        )}
      </div>
    </Sobreposicao>
  )
}
