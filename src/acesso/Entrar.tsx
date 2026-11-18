import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Aviso } from '../componentes/Aviso'
import { Botao } from '../componentes/Botao'
import { CampoTexto } from '../componentes/Campos'
import { Assinatura } from '../componentes/Marca'
import { plataformaDe } from '../componentes/plataforma'
import type { Acao } from '../dados/acoes'
import { BLOQUEIO_MIN, chaveConfere, normalizarChave, reduzirAcesso, situacaoDoEntrar, type EstadoAcesso } from '../dados/acesso'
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
  /** Texto da região viva: muda a cada envio errado, para o leitor de tela anunciar de novo. */
  const [anuncio, setAnuncio] = useState('')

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
      ? 'Digite a chave de acesso. Ela está no e-mail de boas-vindas do Nexus.'
      : situacao.tipo === 'erro' && !editado
        ? mensagemDeErro(situacao.restam)
        : undefined

  const enviar = (ev: FormEvent) => {
    ev.preventDefault()
    if (bloqueio || enviando) return
    if (!normalizarChave(chave)) {
      setVazio(true)
      setAnuncio('Digite a chave de acesso.')
      campo.current?.focus()
      return
    }
    const acao: Acao = { tipo: 'acesso/entrar', chave, em: agora().getTime() }
    const depois = reduzirAcesso(s, acao)
    despachar(acao)
    setVazio(false)
    setEditado(false)
    if (chaveConfere(chave)) {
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

  const pedirChave = () => {
    if (enviando) return
    setEnviando(true)
    envio.current = window.setTimeout(() => {
      setEnviando(false)
      setVazio(false)
      setEditado(false)
      setAnuncio('')
      despachar({ tipo: 'acesso/pedirChave', em: agora().getTime() })
      // Saindo do bloqueio, o botão some: o foco vai para o campo, que volta a aceitar a chave.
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
        <p className="t-corpo texto-2">Use a chave de acesso que enviamos para o seu e-mail. Não precisa de senha.</p>
      </div>

      {bloqueio && <Aviso tom="perigo" titulo={`Entrada bloqueada por ${BLOQUEIO_MIN} min`} descricao={textoBloqueio(situacao.ate)} />}
      {reenviada && (
        <Aviso tom="sucesso" titulo="Chave reenviada" descricao="Enviamos a chave de acesso de novo para o seu e-mail. Pode levar alguns minutos; confira também o spam." />
      )}

      <form className="acesso__formulario" onSubmit={enviar} noValidate>
        <CampoTexto
          ref={campo}
          rotulo="Chave de acesso"
          exemplo="ex.: 7KQ2-9FJD-P4LA"
          ajuda="Está no e-mail de boas-vindas do Nexus."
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
        <Botao type="submit" tipo={bloqueio ? 'secundario' : 'primario'} largo disabled={bloqueio}>
          Entrar
        </Botao>
      </form>

      {bloqueio ? (
        <Botao id={idPedir} tipo="primario" largo carregando={enviando} onClick={pedirChave}>
          {enviando ? 'Enviando a chave…' : 'Pedir nova chave'}
        </Botao>
      ) : (
        <div className="acesso__ajuda">
          <Botao tipo="texto" carregando={enviando} onClick={pedirChave}>
            {enviando ? 'Enviando a chave…' : 'Não recebi a chave'}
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
