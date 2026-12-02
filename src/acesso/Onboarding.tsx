import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Aviso } from '../componentes/Aviso'
import { Botao } from '../componentes/Botao'
import { Radio, Toggle } from '../componentes/Escolha'
import { Tag } from '../componentes/Etiquetas'
import { No, type EstadoNo } from '../componentes/Fio'
import { Icone } from '../componentes/Icone'
import { Secao } from '../componentes/Lista'
import { Assinatura } from '../componentes/Marca'
import type { Perfil } from '../dados/acesso'
import { horaMin } from '../dados/formato'
import { useLoja } from '../dados/loja'
import { moduloLigado, type EstadoConfig } from '../dados/pequenas'
import { conectarGoogle, useGoogle } from '../google/cliente'
import { publicado } from '../dados/chaveDeAcesso'
import { CampoTexto } from '../componentes/Campos'
import { persistenciaAtiva } from '../dados/persistencia'
import type { Ponto } from '../ponto'
import {
  acoesDoPerfil,
  contarLigados,
  descricaoDosModulos,
  emBreve,
  MODULOS_V1,
  PASSOS,
  PERFIS,
  perfilComTrabalho,
  TOTAL_PASSOS,
  type NumeroPasso,
} from './fluxo'

/** Tempo da conexão simulada com o Google Calendar. */
const CONEXAO_MS = 700

interface Props {
  ponto: Ponto
  passo: NumeroPasso
  aoIrPara: (passo: NumeroPasso) => void
  /** Começar (passo 4) ou Pular (passo 1): a sessão fica "dentro" e o app abre no Hoje. */
  /**
   * Fim do Onboarding, com a escolha do passo 1 (nome e como começar). O "Pular" também leva a escolha que está na tela:
   * num aparelho novo, pular não pode cair nos dados de exemplo (o padrão no uso normal é começar vazio).
   */
  aoConcluir: (escolha?: EscolhaDoComeco) => void
  /** O foco vai para o título de cada passo. A vitrine desliga. */
  focarTitulo?: boolean
}

/** Onboarding em 4 passos (Figma 02): Perfil, Módulos, Agenda e Assistente, com o fio de nós no topo. */
/** Como a pessoa quer começar: o app vazio, com os dados dela, ou os dados de exemplo para conhecer. */
export interface EscolhaDoComeco {
  comeco: 'vazio' | 'exemplo'
  nome: string
}

export function Onboarding({ ponto, passo, aoIrPara, aoConcluir, focarTitulo = true }: Props) {
  const { estado, despachar } = useLoja()
  const celular = ponto === 'celular'
  const idTitulo = useId()
  const titulo = useRef<HTMLHeadingElement>(null)

  // Perfil: a escolha fica na tela até o Continuar (que aplica os módulos sugeridos).
  const [perfil, setPerfil] = useState<Perfil>(estado.acesso.perfil ?? 'estudante')
  // Uso normal: o padrão é começar vazio (os dados são da pessoa). Na demonstração (?acesso=onboarding), os de exemplo.
  const [comeco, setComeco] = useState<EscolhaDoComeco['comeco']>(persistenciaAtiva() ? 'vazio' : 'exemplo')
  const [nome, setNome] = useState(estado.config.nome === 'Bia' ? '' : estado.config.nome)
  const [conectando, setConectando] = useState(false)
  const conexao = useRef<number | undefined>(undefined)

  useEffect(() => {
    if (focarTitulo) titulo.current?.focus()
  }, [passo, focarTitulo])
  // O Onboarding não desmonta entre os passos: se o passo muda no meio da conexão simulada (Voltar do navegador),
  // a conexão é cancelada, para não marcar a agenda nem puxar o foco para um botão de outro passo.
  useEffect(
    () => () => {
      if (conexao.current === undefined) return
      window.clearTimeout(conexao.current)
      conexao.current = undefined
      setConectando(false)
    },
    [passo],
  )

  const conectada = estado.acesso.agenda === 'conectada'
  const google = useGoogle()

  const conectar = () => {
    if (conectando) return
    setConectando(true)
    // Google de verdade configurado no servidor: vai para o login e volta para este passo.
    if (google?.configurado) {
      conectarGoogle('#/onboarding/3')
      return
    }
    conexao.current = window.setTimeout(() => {
      conexao.current = undefined
      setConectando(false)
      despachar({
        tipo: 'sistema/lote',
        acoes: [
          { tipo: 'acesso/agenda', escolha: 'conectada' },
          { tipo: 'agenda/sincronizar', estado: 'ok', salvoAs: horaMin() },
        ],
      })
      // O botão de conectar some: o foco vai para o Continuar, que passa a ser o próximo passo.
      requestAnimationFrame(() => document.getElementById(`${idTitulo}-avancar`)?.focus())
    }, CONEXAO_MS)
  }

  let textos: { titulo: string; descricao: string }
  let corpo: ReactNode
  let voltar: ReactNode
  let avancar: ReactNode
  const idAvancar = `${idTitulo}-avancar`

  if (passo === 1) {
    textos = { titulo: 'Como você vai usar o Nexus?', descricao: 'Isso só define os módulos sugeridos; dá para mudar depois.' }
    corpo = (
      <>
        <CampoTexto rotulo="Como devo te chamar?" valor={nome} aoMudar={setNome} exemplo="ex.: Lucas" plataforma={celular ? 'celular' : 'computador'} />
        <PassoPerfil rotulo={idTitulo} perfil={perfil} aoEscolher={setPerfil} celular={celular} />
        <PassoComeco comeco={comeco} aoEscolher={setComeco} celular={celular} />
      </>
    )
    voltar = (
      <Botao tipo="texto" onClick={() => aoConcluir({ comeco, nome })}>
        Pular
      </Botao>
    )
    avancar = (
      <Botao
        id={idAvancar}
        tipo="primario"
        onClick={() => {
          const acoes = acoesDoPerfil(estado.acesso, perfil)
          if (acoes.length) despachar({ tipo: 'sistema/lote', acoes })
          aoIrPara(2)
        }}
      >
        Continuar
      </Botao>
    )
  } else if (passo === 2) {
    textos = { titulo: 'Ligue o que faz sentido agora', descricao: descricaoDosModulos(estado.acesso.perfil) }
    corpo = <PassoModulos config={estado.config} perfil={estado.acesso.perfil} aoAlternar={(id, ligado) => despachar({ tipo: 'config/modulo', id, ligado })} />
    voltar = <BotaoVoltar aoVoltar={() => aoIrPara(1)} />
    avancar = (
      <Botao id={idAvancar} tipo="primario" onClick={() => aoIrPara(3)}>
        Continuar
      </Botao>
    )
  } else if (passo === 3) {
    textos = {
      titulo: 'Conectar o Google Calendar?',
      descricao: 'Seus eventos aparecem no Hoje e na Agenda, misturados com as tarefas. O Nexus só lê a agenda; nada é criado lá sem você pedir.',
    }
    corpo = conectada ? (
      <Aviso tom="sucesso" titulo="Google Calendar conectado" descricao="Só leitura: os eventos aparecem no Hoje e na Agenda, ao lado das tarefas." />
    ) : publicado() ? (
      // No app publicado o Google ainda não existe (o login precisa de um lugar no servidor para o token).
      <Aviso tom="info" titulo="Por enquanto, só no computador" descricao="O Google Calendar funciona no Nexus do computador. Aqui, a Agenda mostra os compromissos que você criar no app." />
    ) : (
      <>
        <div>
          <Botao tipo="secundario" icone="calendario" carregando={conectando} onClick={conectar}>
            {conectando ? 'Conectando…' : 'Conectar Google Calendar'}
          </Botao>
        </div>
        <p className="t-corpo-pequeno texto-2">Opcional. Dá para conectar depois.</p>
      </>
    )
    // Durante "Conectando…", Voltar e "Agora não" esperam a conexão simulada terminar.
    voltar = <BotaoVoltar aoVoltar={() => aoIrPara(2)} desabilitado={conectando} />
    avancar = conectada ? (
      <Botao id={idAvancar} tipo="primario" onClick={() => aoIrPara(4)}>
        Continuar
      </Botao>
    ) : (
      <Botao
        id={idAvancar}
        tipo="secundario"
        disabled={conectando}
        onClick={() => {
          despachar({ tipo: 'acesso/agenda', escolha: 'agora-nao' })
          aoIrPara(4)
        }}
      >
        {publicado() ? 'Continuar' : 'Agora não'}
      </Botao>
    )
  } else {
    textos = { titulo: 'Conheça o assistente', descricao: 'Peça em palavras normais. Ele mostra o que vai mudar e só aplica depois de você confirmar.' }
    corpo = <PassoAssistente config={estado.config} aoMudar={(patch) => despachar({ tipo: 'config/assistente', patch })} />
    voltar = <BotaoVoltar aoVoltar={() => aoIrPara(3)} />
    avancar = (
      <Botao id={idAvancar} tipo="primario" onClick={() => aoConcluir({ comeco, nome })}>
        Começar
      </Botao>
    )
  }

  return (
    <div className={`acesso__coluna onboarding onboarding--passo-${passo}`}>
      <Assinatura />
      <FioDoOnboarding passo={passo} />
      <div className="acesso__textos">
        <h1 ref={titulo} id={idTitulo} tabIndex={-1} className={celular ? 't-titulo' : 't-display'}>
          {textos.titulo}
        </h1>
        <p className="t-corpo texto-2">{textos.descricao}</p>
      </div>
      <div className="onboarding__escolhas">{corpo}</div>
      {celular && <div className="onboarding__espaco" />}
      <div className="onboarding__rodape">
        {voltar}
        {avancar}
      </div>
    </div>
  )
}

function BotaoVoltar({ aoVoltar, desabilitado }: { aoVoltar: () => void; desabilitado?: boolean }) {
  return (
    <Botao tipo="texto" onClick={aoVoltar} disabled={desabilitado}>
      Voltar
    </Botao>
  )
}

/** Nós feitos, o de agora em cobre e os próximos vazados; o fio fica tracejado depois do passo atual. */
function FioDoOnboarding({ passo }: { passo: NumeroPasso }) {
  const itens: ReactNode[] = []
  for (let i = 1; i <= TOTAL_PASSOS; i++) {
    if (i > 1) itens.push(<span key={`f${i}`} className={`onboarding__traco${i > passo ? ' onboarding__traco--tracejado' : ''}`} />)
    const e: EstadoNo = i < passo ? 'feito' : i === passo ? 'agora' : 'proximo'
    itens.push(<No key={`n${i}`} estado={e} />)
  }
  return (
    <div className="onboarding__progresso">
      <div className="onboarding__fio" aria-hidden="true">
        {itens}
      </div>
      <p className="t-numero-p texto-2">
        Passo {passo} de {TOTAL_PASSOS} · {PASSOS[passo - 1]}
      </p>
    </div>
  )
}

/** Passo 1: escolha única (rádios por baixo), em linhas com ícone, título e descrição. A escolhida tem borda e visto. */
function PassoPerfil({ rotulo, perfil, aoEscolher, celular }: { rotulo: string; perfil: Perfil; aoEscolher: (p: Perfil) => void; celular: boolean }) {
  const nome = useId()
  return (
    <>
      <div className={`onboarding__perfis${celular ? ' onboarding__perfis--celular' : ''}`} role="radiogroup" aria-labelledby={rotulo}>
        {PERFIS.map((p) => {
          const marcado = p.id === perfil
          return (
            <label key={p.id} className={`onboarding__perfil${marcado ? ' onboarding__perfil--marcado' : ''}`}>
              <input type="radio" className="visualmente-oculto" name={nome} value={p.id} checked={marcado} onChange={() => aoEscolher(p.id)} />
              <Icone nome={p.icone} className="texto-2" />
              <span className="onboarding__perfil-texto">
                <span className="t-corpo-forte">{p.titulo}</span>
                <span className="t-corpo-pequeno texto-2">{p.descricao}</span>
              </span>
              {marcado && <Icone nome="visto" className="onboarding__perfil-visto" />}
            </label>
          )
        })}
      </div>
      {perfilComTrabalho(perfil) && (
        <p className="onboarding__nota t-corpo-pequeno texto-2">
          <Icone nome="info" tamanho={16} />
          <span>Clientes e Projetos chegam em breve. Por enquanto, Tarefas, Agenda e Finanças cuidam do trabalho.</span>
        </p>
      )}
    </>
  )
}

/** Passo 1, embaixo: começar vazio ou com os dados de exemplo (escolha única, no mesmo desenho dos perfis). */
function PassoComeco({ comeco, aoEscolher, celular }: { comeco: EscolhaDoComeco['comeco']; aoEscolher: (c: EscolhaDoComeco['comeco']) => void; celular: boolean }) {
  const nome = useId()
  const rotulo = useId()
  const OPCOES = [
    { id: 'vazio' as const, icone: 'mais', titulo: 'Começar vazio', descricao: 'Para usar com as suas tarefas, compromissos e gastos. O relógio é o de hoje.' },
    { id: 'exemplo' as const, icone: 'grade', titulo: 'Ver com dados de exemplo', descricao: 'Uma semana de estudante já preenchida, para conhecer o app. Dá para começar do zero depois.' },
  ]
  return (
    <div className="onboarding__comeco">
      <p id={rotulo} className="t-rotulo">
        Como você quer começar?
      </p>
      <div className={`onboarding__perfis${celular ? ' onboarding__perfis--celular' : ''}`} role="radiogroup" aria-labelledby={rotulo}>
        {OPCOES.map((o) => {
          const marcado = o.id === comeco
          return (
            <label key={o.id} className={`onboarding__perfil${marcado ? ' onboarding__perfil--marcado' : ''}`}>
              <input type="radio" className="visualmente-oculto" name={nome} value={o.id} checked={marcado} onChange={() => aoEscolher(o.id)} />
              <Icone nome={o.icone} className="texto-2" />
              <span className="onboarding__perfil-texto">
                <span className="t-corpo-forte">{o.titulo}</span>
                <span className="t-corpo-pequeno texto-2">{o.descricao}</span>
              </span>
              {marcado && <Icone nome="visto" className="onboarding__perfil-visto" />}
            </label>
          )
        })}
      </div>
    </div>
  )
}

/** Passo 2: os módulos da v1 com toggle (ação config/modulo) e os que chegam depois como "em breve", sem toggle. */
function PassoModulos({ config, perfil, aoAlternar }: { config: EstadoConfig; perfil: Perfil | null; aoAlternar: (id: string, ligado: boolean) => void }) {
  return (
    <>
      <fieldset className="onboarding__grupo">
        <legend className="visualmente-oculto">Módulos da v1</legend>
        {MODULOS_V1.map((m) => (
          <Toggle key={m.id} rotulo={m.rotulo} ligado={moduloLigado(config, m.id)} aoAlternar={(v) => aoAlternar(m.id, v)} />
        ))}
        <p className="t-numero-p texto-2">
          {contarLigados(config)} de {MODULOS_V1.length} ligados
        </p>
      </fieldset>
      {emBreve(perfil).length > 0 && (
        <div className="onboarding__grupo">
          <Secao titulo="Chegam depois" />
          <ul className="onboarding__em-breve">
            {emBreve(perfil).map((nome) => (
              <li key={nome}>
                <span className="t-corpo texto-2">{nome}</span>
                <Tag tom="neutro" icone="relogio">
                  em breve
                </Tag>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}

/** Passo 4: um exemplo de proposta e as mesmas escolhas de Configurações > Assistente (ação config/assistente). */
function PassoAssistente({ config, aoMudar }: { config: EstadoConfig; aoMudar: (patch: Partial<EstadoConfig['assistente']>) => void }) {
  const a = config.assistente
  const nome = useId()
  return (
    <>
      <figure className="onboarding__exemplo">
        <div className="onboarding__mensagem">
          <Icone nome="assistente" className="texto-2" />
          <div>
            <p className="t-corpo-pequeno texto-2">Assistente</p>
            <p className="t-corpo">Encontrei 2 mudanças para a sua terça. Revise antes de confirmar: nada muda até lá.</p>
          </div>
        </div>
        <ul className="onboarding__proposta" aria-label="Exemplo de proposta">
          <LinhaExemplo glifo="→" primeira titulo="Reunião de alinhamento com a Ana" tipo="Movida" antes="Ter 14:30" depois="Qua 10:00" />
          <LinhaExemplo glifo="+" titulo="Ler capítulo 4 de Algoritmos" tipo="Criada" depois="Ter 19:30" detalhe="45 min" />
        </ul>
        <figcaption className="t-legenda texto-3">Exemplo: nada disso foi aplicado.</figcaption>
      </figure>

      <GrupoComTitulo titulo="O que o assistente pode ler">
        <Toggle rotulo="Agenda e tarefas" ligado={a.lerAgendaTarefas} aoAlternar={(v) => aoMudar({ lerAgendaTarefas: v })} />
        <Toggle rotulo="Notas e estudos" ligado={a.lerNotasEstudos} aoAlternar={(v) => aoMudar({ lerNotasEstudos: v })} />
        <Toggle
          rotulo="Valores de Finanças"
          ligado={a.lerValoresFinancas}
          aoAlternar={(v) => aoMudar({ lerValoresFinancas: v })}
          ajuda="Desligado: o assistente vê só que existe um gasto e a categoria, nunca o valor, a menos que você peça na hora."
        />
      </GrupoComTitulo>
      <GrupoComTitulo titulo="Voz">
        <Radio nome={nome} valor="aparelho" atual={a.transcricao} rotulo="Transcrever no aparelho (mais privado)" aoEscolher={(v) => aoMudar({ transcricao: v })} />
        <Radio nome={nome} valor="nuvem" atual={a.transcricao} rotulo="Transcrever na nuvem (mais preciso)" aoEscolher={(v) => aoMudar({ transcricao: v })} />
        <p className="t-corpo-pequeno texto-2">O áudio nunca é guardado; só o texto transcrito.</p>
      </GrupoComTitulo>
      <GrupoComTitulo titulo="Histórico">
        <Toggle rotulo="Guardar conversas por 30 dias" ligado={a.guardarConversas} aoAlternar={(v) => aoMudar({ guardarConversas: v })} />
      </GrupoComTitulo>
      <p className="t-corpo-pequeno texto-2">Tudo isso fica em Configurações &gt; Assistente.</p>
    </>
  )
}

/** Grupo de opções com o título visível dando nome ao grupo (o leitor de tela anuncia uma vez só). */
function GrupoComTitulo({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = useId()
  return (
    <fieldset className="onboarding__grupo" aria-labelledby={id}>
      <Secao idTitulo={id} titulo={titulo} />
      {children}
    </fieldset>
  )
}

interface PropsExemplo {
  glifo: string
  titulo: string
  tipo: string
  antes?: string
  depois: string
  detalhe?: string
  primeira?: boolean
}

/** Alteração proposta (tracejada: ainda não aconteceu), no desenho do cartão do assistente. */
function LinhaExemplo({ glifo, titulo, tipo, antes, depois, detalhe, primeira }: PropsExemplo) {
  const sep = (
    <span className="texto-3" aria-hidden="true">
      ·
    </span>
  )
  return (
    <li className="onboarding__alteracao">
      <span className={`calha calha--tracejado ${primeira ? 'calha--inicio' : 'calha--fim'}`}>
        <span className="calha__seg calha__seg--cima" />
        <span className="no no--pendente onboarding__no" aria-hidden="true">
          <span className="t-numero-p">{glifo}</span>
        </span>
        <span className="calha__seg calha__seg--baixo" />
      </span>
      <div className="onboarding__alteracao-texto">
        <p className="t-corpo-forte">{titulo}</p>
        <p className="onboarding__alteracao-detalhe">
          <span className="t-corpo-pequeno texto-2">{tipo}</span>
          {sep}
          {antes && (
            <>
              <span className="visualmente-oculto">de</span>
              <s className="t-numero-p-riscado texto-3">{antes}</s>
              <span className="t-numero-p texto-3" aria-hidden="true">
                →
              </span>
              <span className="visualmente-oculto">para</span>
            </>
          )}
          <span className="t-numero-p">{depois}</span>
          {detalhe && sep}
          {detalhe && <span className="t-numero-p">{detalhe}</span>}
        </p>
      </div>
    </li>
  )
}
