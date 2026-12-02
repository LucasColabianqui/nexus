import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Aviso } from '../componentes/Aviso'
import { Botao } from '../componentes/Botao'
import { CampoTexto } from '../componentes/Campos'
import { Assinatura } from '../componentes/Marca'
import { plataformaDe } from '../componentes/plataforma'
import type { Acao } from '../dados/acoes'
import { BLOQUEIO_MIN, chaveConfere, normalizarChave, reduzirAcesso, situacaoDoEntrar, type EstadoAcesso } from '../dados/acesso'
import { conferirChaveNoServidor, guardarChaveDeAcesso, publicado } from '../dados/chaveDeAcesso'
import { agora } from '../dados/formato'
import { useLoja } from '../dados/loja'
import { useAgora } from '../dados/relogio'
import type { Ponto } from '../ponto'
import { mensagemDeErro, textoBloqueio } from './fluxo'

/** Tempo do envio simulado da chave (não existe e-mail de verdade). */
const ENVIO_MS = 600

interface Props {
  ponto: Ponto
  /** Chamado depois de uma chave certa, com o acesso que resultou (sessão 'onboarding' na primeira vez, 'dentro' depois). */
  aoEntrar: (depois: EstadoAcesso) => void
  /** Valor inicial do campo (a vitrine mostra o Erro com a chave errada do Figma). */
  valorInicial?: string
  /** O foco vai para o título ao abrir. A vitrine desliga, para não rolar a página até o último caso. */
  focarTitulo?: boolean
}

/**
 * Entrar (Figma 02): cartão de 560 no computador, coluna no celular. Estados Padrão, Erro (restam N tentativas) e
 * Bloqueio (depois de 5 erros, por 15 min). A chave aceita maiúsculas, minúsculas, hífens e espaços. Enter envia.
 */
export function Entrar({ ponto, aoEntrar, valorInicial = '', focarTitulo = true }: Props) {
  const { estado, despachar } = useLoja()
  const instante = useAgora(1000).getTime()
  const s = estado.acesso
  const situacao = situacaoDoEntrar(s, instante)
  const bloqueio = situacao.tipo === 'bloqueio'
  const celular = ponto === 'celular'
  const plataforma = plataformaDe(ponto)

  const [chave, setChave] = useState(valorInicial)
  /** Enviou com o campo vazio: não gasta tentativa, só pede a chave. */
  const [vazio, setVazio] = useState(false)
  /** Mexeu no campo depois do erro: a mensagem sai até o próximo envio. */
  const [editado, setEditado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  /** Conferindo a chave no servidor (app publicado). */
  const [conferindo, setConferindo] = useState(false)
  /** A última conferência não chegou ao servidor (sem internet). */
  const [semRede, setSemRede] = useState(false)
  /** Texto da região viva: muda a cada envio errado, para o leitor de tela anunciar de novo. */
  const [anuncio, setAnuncio] = useState('')
  /** "Não recebi a chave" abriu o pedido: o e-mail da conta, para reenviar. Fica só na tela, nunca é guardado. */
  const [pedindo, setPedindo] = useState(false)
  const [email, setEmail] = useState('')
  const [erroEmail, setErroEmail] = useState<string>()
  /** Para onde a chave foi pedida (o aviso de reenvio cita o e-mail). */
  const [emailPedido, setEmailPedido] = useState<string | null>(null)
  const campoEmail = useRef<HTMLInputElement>(null)

  const titulo = useRef<HTMLHeadingElement>(null)
  const campo = useRef<HTMLInputElement>(null)
  const envio = useRef<number | undefined>(undefined)
  const idPedir = useId()
  /** A 5ª chave errada acabou de bloquear: o foco vai para "Pedir nova chave" assim que ele aparecer. */
  const focarPedir = useRef(false)
  const estavaBloqueado = useRef(bloqueio)

  useEffect(() => {
    if (focarTitulo) titulo.current?.focus()
  }, [focarTitulo])
  useEffect(() => () => window.clearTimeout(envio.current), [])

  // O campo e o Entrar ficam desabilitados no bloqueio: o foco não pode ficar num campo morto nem cair no body.
  useEffect(() => {
    const saiu = estavaBloqueado.current && !bloqueio
    estavaBloqueado.current = bloqueio
    if (bloqueio && focarPedir.current) {
      focarPedir.current = false
      document.getElementById(idPedir)?.focus()
    } else if (saiu) {
      // O bloqueio acabou pelo relógio: "Pedir nova chave" sumiu. Se o foco estava nele (ou se perdeu), volta ao campo.
      const ativo = document.activeElement
      if (!ativo || ativo === document.body) campo.current?.focus()
    }
  }, [bloqueio, idPedir])

  const erro = bloqueio
    ? undefined
    : vazio
      ? 'Digite a chave de acesso. É a do seu convite para o Nexus.'
      : semRede && !editado
        ? 'Sem conexão: a chave é conferida pela internet. Tente de novo quando estiver on-line.'
        : situacao.tipo === 'erro' && !editado
          ? mensagemDeErro(situacao.restam)
          : undefined

  const enviar = async (ev: FormEvent) => {
    ev.preventDefault()
    if (bloqueio || enviando || conferindo) return
    if (!normalizarChave(chave)) {
      setVazio(true)
      setAnuncio('Digite a chave de acesso.')
      campo.current?.focus()
      return
    }
    // Publicado, a chave é conferida no servidor (a do código é só a de exemplo). Sem rede, não gasta tentativa.
    let confere: boolean | undefined
    if (publicado()) {
      setConferindo(true)
      const r = await conferirChaveNoServidor(chave)
      setConferindo(false)
      if (r === 'sem-rede') {
        setSemRede(true)
        setAnuncio('Sem conexão: a chave é conferida pela internet. Tente de novo.')
        return
      }
      confere = r === 'certa'
    }
    setSemRede(false)
    const acao: Acao = { tipo: 'acesso/entrar', chave, em: agora().getTime(), confere }
    const depois = reduzirAcesso(s, acao)
    despachar(acao)
    setVazio(false)
    setEditado(false)
    if (confere ?? chaveConfere(chave)) {
      // A chave vai em cada pedido à IA (o servidor publicado confere).
      guardarChaveDeAcesso(chave)
      setAnuncio('')
      aoEntrar(depois)
      return
    }
    const nova = situacaoDoEntrar(depois, acao.em)
    if (nova.tipo === 'bloqueio') {
      setChave('')
      setAnuncio('') // o Aviso de bloqueio é role="alert" e já anuncia
      focarPedir.current = true
    } else if (nova.tipo === 'erro') {
      setAnuncio(mensagemDeErro(nova.restam))
    }
  }

  const abrirPedido = () => {
    setPedindo(true)
    setErroEmail(undefined)
    requestAnimationFrame(() => campoEmail.current?.focus())
  }

  /** Reenviar a chave para o e-mail da conta (envio simulado: na v1 não há servidor de e-mail). */
  const pedirChave = (ev: FormEvent) => {
    ev.preventDefault()
    if (enviando) return
    const destino = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destino)) {
      setErroEmail(destino ? 'Confira o e-mail: falta o @ ou o domínio (ex.: nome@gmail.com).' : 'Digite o e-mail em que você recebe o Nexus.')
      campoEmail.current?.focus()
      return
    }
    setErroEmail(undefined)
    setEnviando(true)
    envio.current = window.setTimeout(() => {
      setEnviando(false)
      setVazio(false)
      // O erro da chave anterior sai: o que vale agora é o aviso do reenvio (volta na próxima tentativa errada).
      setEditado(true)
      setAnuncio('')
      setPedindo(false)
      setEmailPedido(destino)
      despachar({ tipo: 'acesso/pedirChave', em: agora().getTime() })
      // Saindo do pedido (e do bloqueio), o foco vai para o campo da chave, que volta a aceitar a chave.
      requestAnimationFrame(() => campo.current?.focus())
    }, ENVIO_MS)
  }

  const reenviada = !bloqueio && s.chaveReenviadaEm !== null

  const conteudo = (
    <>
      <Assinatura />
      <div className="acesso__textos">
        <h1 ref={titulo} tabIndex={-1} className={celular ? 't-titulo' : 't-display'}>
          Entrar no Nexus
        </h1>
        <p className="t-corpo texto-2">Use a sua chave de acesso. Não precisa de senha.</p>
      </div>

      {bloqueio && <Aviso tom="perigo" titulo={`Entrada bloqueada por ${BLOQUEIO_MIN} min`} descricao={textoBloqueio(situacao.ate)} />}
      {reenviada && (
        <Aviso
          tom="info"
          titulo="O Nexus ainda não envia e-mails"
          descricao={`Nesta versão nenhuma mensagem sai do app${emailPedido ? `, então nada vai chegar em ${emailPedido}` : ''}. Use a chave de acesso do seu convite: ela é sempre a mesma.`}
        />
      )}

      <form className="acesso__formulario" onSubmit={enviar} noValidate>
        <CampoTexto
          ref={campo}
          rotulo="Chave de acesso"
          exemplo="ex.: XXXX-XXXX-XXXX"
          ajuda="A chave do seu convite para o Nexus."
          icone="cadeado"
          plataforma={plataforma}
          valor={bloqueio ? '' : chave}
          aoMudar={(v) => {
            setChave(v)
            setEditado(true)
            setVazio(false)
          }}
          erro={erro}
          desabilitado={bloqueio}
          autoComplete="one-time-code"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
        />
        <Botao type="submit" tipo={bloqueio ? 'secundario' : 'primario'} largo disabled={bloqueio} carregando={conferindo}>
          Entrar
        </Botao>
      </form>

      {pedindo ? (
        <form className="acesso__pedido" onSubmit={pedirChave} noValidate>
          <CampoTexto
            ref={campoEmail}
            rotulo="E-mail da sua conta"
            tipo="email"
            exemplo="nome@gmail.com"
            ajuda="A chave nova vai para ele."
            plataforma={plataforma}
            valor={email}
            aoMudar={(v) => {
              setEmail(v)
              setErroEmail(undefined)
            }}
            erro={erroEmail}
            autoComplete="email"
            enterKeyHint="send"
          />
          <div className="acesso__pedido-acoes">
            <Botao type="submit" tipo={bloqueio ? 'primario' : 'secundario'} carregando={enviando}>
              {enviando ? 'Enviando a chave…' : 'Reenviar a chave'}
            </Botao>
            <Botao tipo="texto" onClick={() => setPedindo(false)}>
              Cancelar
            </Botao>
          </div>
        </form>
      ) : bloqueio ? (
        <Botao id={idPedir} tipo="primario" largo onClick={abrirPedido}>
          Pedir nova chave
        </Botao>
      ) : (
        <div className="acesso__ajuda">
          <Botao tipo="texto" onClick={abrirPedido}>
            Não recebi a chave
          </Botao>
        </div>
      )}

      <p className="visualmente-oculto" aria-live="assertive" aria-atomic="true">
        {anuncio}
      </p>
    </>
  )

  return celular ? <div className="acesso__coluna acesso__coluna--entrar">{conteudo}</div> : <div className="acesso__cartao">{conteudo}</div>
}
