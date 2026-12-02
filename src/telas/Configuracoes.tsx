import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import type { Densidade, Tema } from '../aparencia'
import { Abas } from '../componentes/Abas'
import { CampoTexto } from '../componentes/Campos'
import { comecarDoZero } from '../dados/comeco'
import { consultarEstadoIa, iaPermitida } from '../assistente/ia/cliente'
import { esquecerChaveDeAcesso, publicado } from '../dados/chaveDeAcesso'
import { agendasEscolhidas, buscarAgendas, conectarGoogle, desconectarGoogle, jaSincronizou, sincronizarAgora, useGoogle, type AgendaDaConta } from '../google/cliente'
import type { EstadoIa } from '../assistente/ia/protocolo'
import { Aviso } from '../componentes/Aviso'
import { Botao } from '../componentes/Botao'
import { CabecalhoPagina } from '../componentes/CabecalhoPagina'
import { Radio, Toggle } from '../componentes/Escolha'
import { Icone } from '../componentes/Icone'
import { Secao } from '../componentes/Lista'
import { plataformaDe, type Plataforma } from '../componentes/plataforma'
import { Sobreposicao } from '../componentes/Sobreposicao'
import { agora, ancorarRelogio, dataCurta, horaMin, isoData, novoId } from '../dados/formato'
import { estadoInicial, useLoja, type Estado } from '../dados/loja'
import { adiantarRelogioAte, apagarGuardado, conferirGuardado, instanteDoArquivo, pagina, pedirExemploNaProximaCarga, persistenciaAtiva, suspenderGravacao } from '../dados/persistencia'
import { usePonto } from '../ponto'
import { useRota } from '../rotas'
import {
  ABAS_CONFIG,
  abaDaRota,
  contagemDoGrupo,
  lerModulos,
  mensagemDoToggle,
  nomeDoBackup,
  rotuloDaAba,
  tamanhoDoArquivo,
  textoDoBackup,
  type IdAba,
} from './configuracoesDados'
import { LinhaDestino } from './Mais'
import { marcarParaApagar } from '../modulos/estudos/materiais/cofre'
import './configuracoes.css'

interface Props {
  tema: Tema
  densidade: Densidade
  aoMudarTema: (t: Tema) => void
  aoMudarDensidade: (d: Densidade) => void
}

const NOME_TEMA: Record<Tema, string> = { light: 'claro', dark: 'escuro', system: 'segue o sistema' }

/**
 * Configurações (página 06 do Figma), com as abas da v1: Módulos, Assistente, Tema e Dados e backup.
 * Computador e tablet: título, fólio e as Abas (#/configuracoes/<aba>; sem aba, Módulos).
 * Celular: #/configuracoes é uma lista das seções, e cada seção abre numa tela própria com Voltar (como "Módulos" no Figma).
 */
export function Configuracoes(props: Props) {
  const plataforma = plataformaDe(usePonto())
  const { caminho, ir } = useRota()
  const { estado } = useLoja()
  const rotaAba = abaDaRota(caminho)
  const nome = estado.config.nome
  /** "conta de Ana", ou "sua conta" quem não deu nome. */
  const conta = nome ? `conta de ${nome}` : 'sua conta'
  const ia = useEstadoIa()
  const painel = (aba: IdAba) =>
    aba === 'modulos' ? <AbaModulos comFolio={plataforma !== 'celular'} /> : aba === 'assistente' ? <AbaAssistente /> : aba === 'tema' ? <AbaTema {...props} /> : <AbaDados plataforma={plataforma} />

  if (plataforma === 'celular') {
    if (!rotaAba) return <RaizCelular nome={nome} tema={props.tema} iaAtiva={!!ia?.ativa} aoAbrir={(aba) => ir(`configuracoes/${aba}`)} aoVoltar={() => ir('mais')} />
    const folio = rotaAba === 'modulos' ? lerModulos(estado.config).folio : rotaAba === 'dados' ? conta : undefined
    return (
      <div className="configuracoes configuracoes--celular">
        <CabecalhoPagina titulo={rotuloDaAba(rotaAba)} folio={folio} plataforma="celular" aoVoltar={() => ir('configuracoes')} rotuloVoltar="Voltar para Configurações" />
        <div className="configuracoes__painel">{painel(rotaAba)}</div>
      </div>
    )
  }

  const aba = rotaAba ?? 'modulos'
  const folio = ia?.ativa ? `${conta} · dados salvos neste navegador; ${AVISO_GROQ}` : `${conta} · dados só neste navegador`
  return (
    <div className="configuracoes">
      <CabecalhoPagina titulo="Configurações" folio={folio} plataforma={plataforma} />
      <Abas rotulo="Seções de Configurações" abas={ABAS_CONFIG} ativa={aba} aoTrocar={(id) => ir(`configuracoes/${id}`)} classePainel="configuracoes__painel" plataforma={plataforma}>
        {painel(aba)}
      </Abas>
    </div>
  )
}

/** Celular: a raiz de Configurações é uma lista que leva a cada seção. */
function RaizCelular({ nome, tema, iaAtiva, aoAbrir, aoVoltar }: { nome: string; tema: Tema; iaAtiva: boolean; aoAbrir: (aba: IdAba) => void; aoVoltar: () => void }) {
  const { estado } = useLoja()
  const descricao: Record<IdAba, string> = {
    modulos: lerModulos(estado.config).folio,
    assistente: 'o que ele lê, voz e histórico',
    tema: `tema ${NOME_TEMA[tema]}`,
    dados: 'exportar, importar, recomeçar e sair',
  }
  const icone: Record<IdAba, string> = { modulos: 'grade', assistente: 'assistente', tema: tema === 'dark' ? 'lua' : 'sol', dados: 'pasta' }
  return (
    <div className="configuracoes configuracoes--celular">
      <CabecalhoPagina titulo="Configurações" folio={nome ? `conta de ${nome}` : 'sua conta'} plataforma="celular" aoVoltar={aoVoltar} rotuloVoltar="Voltar para Mais" />
      <nav aria-label="Seções de Configurações">
        <ul className="configuracoes__lista">
          {ABAS_CONFIG.map((a) => (
            <LinhaDestino key={a.id} icone={icone[a.id]} rotulo={a.rotulo} descricao={descricao[a.id]} aoAbrir={() => aoAbrir(a.id)} />
          ))}
        </ul>
      </nav>
      <p className="t-corpo-pequeno texto-2">
        {iaAtiva ? `Seus dados ficam salvos neste navegador; ${AVISO_GROQ}.` : 'Por enquanto, seus dados ficam só neste navegador.'}
      </p>
    </div>
  )
}

/** Um grupo de opções: o título visível (Secao) também dá nome ao grupo, para o leitor de tela anunciar uma vez só. */
function Grupo({ titulo, contagem, children }: { titulo: string; contagem?: string; children: ReactNode }) {
  const id = useId()
  return (
    <fieldset className="configuracoes__grupo" aria-labelledby={id}>
      <Secao idTitulo={id} titulo={titulo} contagem={contagem} />
      {children}
    </fieldset>
  )
}

// ---------------------------------------------------------------- Módulos

/**
 * Liga e desliga os módulos da v1. O menu mostra só os ligados; desligar não apaga nada, e o toast tem Desfazer.
 * `comFolio`: no computador e no tablet, o "N de 5 ligados" fica no topo da aba (no celular, ele já está no cabeçalho).
 */
function AbaModulos({ comFolio }: { comFolio: boolean }) {
  const { estado, despachar } = useLoja()
  const leitura = lerModulos(estado.config)
  const alternar = (id: string, rotulo: string, ligado: boolean) => {
    despachar({ tipo: 'config/modulo', id, ligado })
    // Um toast por módulo, sem empilhar: alternar de novo tira o anterior e põe um com id novo,
    // que monta do zero e fica os 10 s inteiros (com o mesmo id, herdaria só o tempo que sobrava).
    const prefixo = `toast-modulo-${id}`
    for (const t of estado.ui.toasts) if (t.id.startsWith(`${prefixo}-`)) despachar({ tipo: 'ui/removerToast', id: t.id })
    despachar({
      tipo: 'ui/toast',
      toast: { id: novoId(prefixo), mensagem: mensagemDoToggle(rotulo, ligado), tom: 'neutro', acao: { rotulo: 'Desfazer', despachar: { tipo: 'config/modulo', id, ligado: !ligado } } },
    })
  }
  return (
    <>
      {comFolio && <p className="t-numero-p texto-2">{leitura.folio}</p>}
      <p className="t-corpo-pequeno texto-2">O menu mostra só os módulos ligados. Desligar não apaga nada.</p>
      {leitura.ligados === 0 && (
        <Aviso tom="info" titulo="Nenhum módulo ligado" descricao="O menu fica só com Hoje e Assistente. Ligue um módulo quando quiser: tudo o que estava nele continua salvo." />
      )}
      {leitura.grupos.map((g) => (
        <Grupo key={g.id} titulo={g.rotulo} contagem={contagemDoGrupo(g)}>
          {g.modulos.map((m) => (
            <Toggle key={m.id} rotulo={m.rotulo} ligado={m.ligado} aoAlternar={(v) => alternar(m.id, m.rotulo, v)} />
          ))}
        </Grupo>
      ))}
      <p className="t-corpo-pequeno texto-2">Hoje e Assistente não são módulos: ficam sempre no menu.</p>
    </>
  )
}

// ---------------------------------------------------------------- Assistente e Tema (já existiam)

/** A IA está ligada no servidor local? `null` enquanto confere. (Nos testes, nunca: o assistente usa o modo simples.) */
function useEstadoIa(): EstadoIa | null {
  const [ia, setIa] = useState<EstadoIa | null>(iaPermitida() ? null : { ativa: false })
  useEffect(() => {
    if (!iaPermitida()) return
    let vivo = true
    void consultarEstadoIa().then((x) => vivo && setIa(x))
    return () => {
      vivo = false
    }
  }, [])
  return ia
}

/** O fólio e as frases sobre onde ficam os dados: com a IA ligada, a conversa e o resumo liberado saem para a Groq. */
const AVISO_GROQ = 'o assistente envia a conversa e o resumo que você liberou para a Groq'

function AbaAssistente() {
  const { estado, despachar } = useLoja()
  const a = estado.config.assistente
  const mudar = (patch: Partial<typeof a>) => despachar({ tipo: 'config/assistente', patch })
  const ia = useEstadoIa()
  return (
    <>
      <Aviso tom="info" titulo="Confirmação sempre ligada" descricao="O assistente nunca altera seus dados sem você confirmar. Isso não pode ser desligado." />
      <Grupo titulo="Inteligência">
        {ia === null ? (
          <p className="configuracoes__estado t-corpo-pequeno texto-2">
            <Icone nome="relogio" tamanho={16} />
            Conferindo se a IA está ligada…
          </p>
        ) : ia.ativa ? (
          <>
            <p className="configuracoes__estado t-corpo texto-2">
              <Icone nome="sucesso" tamanho={16} />
              IA ligada: Groq{ia.modelo ? <> · <span className="t-numero-p">{ia.modelo}</span></> : null}.
            </p>
            <p className="t-corpo-pequeno texto-2">
              Para responder, o texto da conversa e o resumo do que você liberou acima vão para a Groq. Se a IA falhar, o assistente responde no modo simples.
            </p>
          </>
        ) : (
          <>
            <p className="configuracoes__estado t-corpo texto-2">
              <Icone nome="info" tamanho={16} />
              Modo simples: o assistente entende pedidos diretos (montar o dia, mover tarefas, registrar gastos), sem IA.
            </p>
            <p className="t-corpo-pequeno texto-2">Para ligar a IA, ponha a chave da Groq (GROQ_API_KEY) no arquivo .env do projeto e reinicie o servidor.</p>
          </>
        )}
      </Grupo>
      <Grupo titulo="O que o assistente pode ler">
        <Toggle rotulo="Agenda e tarefas" ligado={a.lerAgendaTarefas} aoAlternar={(v) => mudar({ lerAgendaTarefas: v })} />
        <Toggle rotulo="Notas e estudos" ligado={a.lerNotasEstudos} aoAlternar={(v) => mudar({ lerNotasEstudos: v })} />
        <Toggle
          rotulo="Valores de Finanças"
          ligado={a.lerValoresFinancas}
          aoAlternar={(v) => mudar({ lerValoresFinancas: v })}
          ajuda="Desligado: o assistente vê só que existe um gasto e a categoria, nunca o valor, a menos que você peça na hora."
        />
      </Grupo>
      <Grupo titulo="Voz">
        <Radio nome="transcricao" valor="aparelho" atual={a.transcricao} rotulo="Transcrever no aparelho (mais privado)" aoEscolher={(v) => mudar({ transcricao: v })} />
        <Radio nome="transcricao" valor="nuvem" atual={a.transcricao} rotulo="Transcrever na nuvem (mais preciso)" aoEscolher={(v) => mudar({ transcricao: v })} />
        <p className="t-corpo-pequeno texto-2">O áudio nunca é guardado; só o texto transcrito.</p>
      </Grupo>
      <Grupo titulo="Histórico">
        <Toggle rotulo="Guardar conversas por 30 dias" ligado={a.guardarConversas} aoAlternar={(v) => mudar({ guardarConversas: v })} />
        <div>
          <Botao
            tipo="perigo"
            icone="lixeira"
            onClick={() => {
              despachar({ tipo: 'assistente/limparHistorico' })
              despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), mensagem: 'Histórico do assistente apagado.', tom: 'neutro' } })
            }}
          >
            Apagar histórico agora
          </Botao>
        </div>
      </Grupo>
    </>
  )
}

function AbaTema({ tema, densidade, aoMudarTema, aoMudarDensidade }: Props) {
  return (
    <>
      <Grupo titulo="Tema">
        <Radio nome="tema" valor="light" atual={tema} rotulo="Claro (padrão)" aoEscolher={aoMudarTema} />
        <Radio nome="tema" valor="dark" atual={tema} rotulo="Escuro" aoEscolher={aoMudarTema} />
        <Radio nome="tema" valor="system" atual={tema} rotulo="Seguir o sistema" aoEscolher={aoMudarTema} />
      </Grupo>
      <Grupo titulo="Densidade no computador">
        <Radio nome="densidade" valor="comfortable" atual={densidade} rotulo="Confortável: alvos de 44 px" aoEscolher={aoMudarDensidade} />
        <Radio nome="densidade" valor="compact" atual={densidade} rotulo="Compacta: alvos de 36 px, para quem usa mouse" aoEscolher={aoMudarDensidade} />
        <p className="t-corpo-pequeno texto-2">No celular, os alvos ficam sempre com 48 px.</p>
      </Grupo>
    </>
  )
}

// ---------------------------------------------------------------- Nome

/** O nome que o app usa ("Boa tarde, Bia"): salva ao sair do campo ou com Enter. */
function CampoNome({ nome, aoSalvar, celular }: { nome: string; aoSalvar: (nome: string) => void; celular: boolean }) {
  const [valor, setValor] = useState(nome)
  useEffect(() => setValor(nome), [nome])
  const salvar = () => {
    if (valor.trim() && valor.trim() !== nome) aoSalvar(valor)
    else setValor(nome)
  }
  return (
    <div onBlur={salvar} onKeyDown={(e) => e.key === 'Enter' && salvar()}>
      <CampoTexto rotulo="Seu nome" valor={valor} aoMudar={setValor} ajuda="Aparece na saudação do Hoje e é como o assistente te chama." plataforma={celular ? 'celular' : 'computador'} />
    </div>
  )
}

// ---------------------------------------------------------------- Google Calendar

/** A conexão com o Google Calendar: só aparece quando o servidor tem as credenciais (GOOGLE_CLIENT_ID no .env). */
/** No app publicado, o Google Calendar ainda não existe: só a explicação, sem o botão de conectar. */
function GrupoGoogle({ celular }: { celular: boolean }) {
  if (publicado())
    return (
      <Grupo titulo="Google Calendar">
        <p className="configuracoes__estado t-corpo texto-2">
          <Icone nome="info" tamanho={16} />
          Por enquanto, o Google Calendar funciona só no Nexus do computador. Aqui, a Agenda mostra os compromissos que você criar no app.
        </p>
      </Grupo>
    )
  return <GrupoGoogleConectavel celular={celular} />
}

function GrupoGoogleConectavel({ celular }: { celular: boolean }) {
  const { estado, despachar } = useLoja()
  const google = useGoogle()
  const [ocupado, setOcupado] = useState(false)
  const [contas, setContas] = useState<AgendaDaConta[] | null>(null)
  const estadoAtual = useRef(estado)
  estadoAtual.current = estado
  useEffect(() => {
    if (!google?.conectado) return
    let vivo = true
    void buscarAgendas().then((a) => vivo && setContas(a))
    return () => {
      vivo = false
    }
  }, [google?.conectado])
  if (!google?.configurado) return null
  const escolhidas = contas ? agendasEscolhidas(estado.config, contas) : new Set<string>()
  const alternar = (id: string, ligado: boolean) => {
    const novas = new Set(escolhidas)
    if (ligado) novas.add(id)
    else novas.delete(id)
    // Pelo menos uma agenda fica: sem nenhuma, a Agenda ficaria vazia sem motivo aparente.
    if (novas.size === 0) return
    despachar({ tipo: 'config/googleAgendas', ids: [...novas] })
    // Já busca de novo, com a escolha nova (passada direto: a loja só muda no próximo render).
    void sincronizarAgora(() => estadoAtual.current, despachar, fetch, [...novas])
  }
  const desconectar = async () => {
    setOcupado(true)
    const ok = await desconectarGoogle()
    setOcupado(false)
    if (ok) despachar({ tipo: 'agenda/sincronizar', estado: 'desconectado' })
    despachar({
      tipo: 'ui/toast',
      toast: { id: novoId('toast'), tom: ok ? 'neutro' : 'perigo', mensagem: ok ? 'Google Calendar desconectado. Os eventos já salvos ficam até você conectar de novo.' : 'Não deu para desconectar agora. Tente de novo.' },
    })
  }
  return (
    <Grupo titulo="Google Calendar">
      <p className="configuracoes__estado t-corpo texto-2">
        <Icone nome={google.conectado ? 'sucesso' : 'info'} tamanho={16} />
        {google.conectado ? (google.email ? `Conectado como ${google.email}. O Nexus só lê a agenda.` : 'Conectado. O Nexus só lê a agenda.') : jaSincronizou(estado) ? 'Não conectado. Os eventos que já vieram do Google continuam na Agenda; conecte de novo para atualizar.' : 'Não conectado: a Agenda mostra eventos de exemplo.'}
      </p>
      {google.conectado && contas && contas.length > 0 && (
        <div className="configuracoes__agendas">
          <p className="t-rotulo">Agendas que entram na Agenda</p>
          {contas.map((a) => (
            <Toggle
              key={a.id}
              rotulo={a.principal ? `${a.nome} (principal)` : a.nome}
              ligado={escolhidas.has(a.id)}
              aoAlternar={(v) => alternar(a.id, v)}
            />
          ))}
          <p className="t-corpo-pequeno texto-2">Eventos de dia inteiro, como feriados e aniversários, aparecem numa faixa no topo do dia.</p>
        </div>
      )}
      <div>
        {google.conectado ? (
          <Botao onClick={desconectar} carregando={ocupado} largo={celular}>
            Desconectar
          </Botao>
        ) : (
          <Botao icone="calendario" onClick={() => conectarGoogle('#/configuracoes/dados')} largo={celular}>
            Conectar Google Calendar
          </Botao>
        )}
      </div>
    </Grupo>
  )
}

// ---------------------------------------------------------------- Dados e backup

/** Entrega o texto como um arquivo baixado pelo navegador (o link temporário some logo depois). */
export function baixarArquivo(nome: string, texto: string, tipo = 'application/json') {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }))
  const link = document.createElement('a')
  link.href = url
  link.download = nome
  link.rel = 'noopener'
  document.body.append(link)
  try {
    link.click()
  } finally {
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }
}

interface Exportado {
  nome: string
  hora: string
  tamanho: string
}

function AbaDados({ plataforma }: { plataforma: Plataforma }) {
  const { estado, despachar } = useLoja()
  const { ir } = useRota()
  const [exportado, setExportado] = useState<Exportado | null>(null)
  const [falhou, setFalhou] = useState(false)
  const [confirmarSair, setConfirmarSair] = useState(false)
  // Backup lido do arquivo, esperando o "Trocar os dados". `instante`: quando o arquivo foi feito, no relógio do app.
  const [importando, setImportando] = useState<{ estado: Estado; nome: string; data?: string; instante?: number; descartados: number } | null>(null)
  const [arquivoRuim, setArquivoRuim] = useState<string | null>(null)
  const [confirmarRecomeco, setConfirmarRecomeco] = useState(false)
  const googleConta = useGoogle()
  // "Começar do zero": o app vazio, com o nome que a pessoa escrever.
  const [zerando, setZerando] = useState(false)
  const [nomeNovo, setNomeNovo] = useState(estado.config.nome === 'Bia' ? '' : estado.config.nome)
  const comecarVazio = () => {
    const nome = nomeNovo.trim() || estado.config.nome
    setZerando(false)
    comecarDoZero(estado, nome, despachar)
    despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), tom: 'sucesso', mensagem: `Pronto${nome ? `, ${nome}` : ''}: o Nexus começou do zero, com o relógio de hoje.` } })
  }
  const seletor = useRef<HTMLInputElement>(null)
  const guardando = persistenciaAtiva()
  const ia = useEstadoIa()
  const idMotivo = useId()
  const celular = plataforma === 'celular'
  // Na demonstração "carregando", os módulos ainda não chegaram: exportar agora daria um backup pela metade.
  const carregando = estado.demo === 'carregando'
  const nomeHoje = nomeDoBackup(agora())

  const exportar = () => {
    try {
      const quando = agora()
      const nome = nomeDoBackup(quando)
      const texto = textoDoBackup(estado, quando)
      baixarArquivo(nome, texto)
      setFalhou(false)
      setExportado({ nome, hora: horaMin(quando), tamanho: tamanhoDoArquivo(new Blob([texto]).size) })
      despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), mensagem: `Backup baixado: ${nome}.`, tom: 'sucesso' } })
    } catch {
      setExportado(null)
      setFalhou(true)
    }
  }

  const lerArquivo = async (ev: ChangeEvent<HTMLInputElement>) => {
    const arquivo = ev.target.files?.[0]
    ev.target.value = ''
    if (!arquivo) return
    try {
      const bruto: unknown = JSON.parse(await arquivo.text())
      const lido = conferirGuardado(bruto)
      if (!lido) throw new Error('não é do Nexus')
      const instante = instanteDoArquivo(bruto)
      const data = instante !== undefined ? dataCurta(isoData(new Date(instante))) : undefined
      setArquivoRuim(null)
      setImportando({ estado: lido.estado, nome: arquivo.name, data, instante, descartados: lido.descartados })
    } catch {
      setImportando(null)
      setArquivoRuim(arquivo.name)
    }
  }

  const importar = () => {
    if (!importando) return
    const anterior = estado
    const importado = importando.estado
    // A sessão é desta aba: o backup não desloga nem pula o onboarding de quem está aqui (sistema/carregar a mantém).
    despachar({ tipo: 'sistema/carregar', estado: importado })
    // Um backup de dias depois não pode ficar no futuro: o relógio do app anda até o instante do arquivo (nunca volta).
    if (importando.instante !== undefined) adiantarRelogioAte(importando.instante)
    despachar({
      tipo: 'ui/toast',
      toast: {
        id: novoId('toast'),
        tom: 'sucesso',
        mensagem: `Backup importado: ${importando.nome}.`,
        // Só desfaz calado se nada mudou desde a importação (ver sistema/desfazerImportacao).
        acao: { rotulo: 'Desfazer', despachar: { tipo: 'sistema/desfazerImportacao', anterior, importado } },
      },
    })
    setImportando(null)
  }

  const recomecar = async () => {
    setConfirmarRecomeco(false)
    if (persistenciaAtiva()) {
      // Com o Google conectado, a Agenda e o relógio voltariam a ser os de verdade na próxima carga: desconecta antes.
      if (googleConta?.conectado) await desconectarGoogle()
      // Nada de gravar o estado atual na saída da página: o próximo carregamento começa do exemplo.
      suspenderGravacao()
      marcarParaApagar((estado.estudos.materiais ?? []).map((m) => m.id))
      apagarGuardado()
      pedirExemploNaProximaCarga()
      pagina.recarregar()
      return
    }
    // Demonstração (ou navegador sem armazenamento): nada guardado é tocado. Só esta visita volta ao começo.
    ancorarRelogio(Date.now())
    despachar({ tipo: 'sistema/carregar', estado: estadoInicial(estado.demo) })
    despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), tom: 'sucesso', mensagem: 'Esta visita voltou aos dados de exemplo.' } })
  }

  const sair = () => {
    setConfirmarSair(false)
    // Sair interrompe o que está aberto: a captura e a gaveta do assistente fecham antes de voltar para Entrar.
    despachar({ tipo: 'ui/fecharCaptura' })
    despachar({ tipo: 'ui/fecharAssistente' })
    despachar({ tipo: 'acesso/sair' })
    // A chave guardada (que vai nos pedidos à IA) sai junto: para voltar, entra de novo com ela.
    esquecerChaveDeAcesso()
    ir('entrar')
  }

  const naoImportar = (
    <Botao key="cancelar" onClick={() => setImportando(null)}>
      Cancelar
    </Botao>
  )
  const simImportar = (
    <Botao key="importar" tipo="primario" onClick={importar}>
      Trocar os dados
    </Botao>
  )
  const naoRecomecar = (
    <Botao key="cancelar" onClick={() => setConfirmarRecomeco(false)}>
      Cancelar
    </Botao>
  )
  const simRecomecar = (
    <Botao key="recomecar" tipo="perigo" onClick={recomecar}>
      {guardando ? 'Apagar e recomeçar' : 'Recomeçar'}
    </Botao>
  )
  const cancelar = (
    <Botao key="cancelar" onClick={() => setConfirmarSair(false)}>
      Cancelar
    </Botao>
  )
  const confirmar = (
    <Botao key="sair" tipo="primario" icone="sair" onClick={sair}>
      Sair da conta
    </Botao>
  )

  return (
    <>
      {falhou && (
        <Aviso
          tom="perigo"
          titulo="O backup não foi baixado"
          descricao="O navegador não deixou gerar o arquivo. Confira se este site pode baixar arquivos e tente de novo."
          acao="Tentar de novo"
          aoAgir={exportar}
          aoFechar={() => setFalhou(false)}
        />
      )}
      <Grupo titulo="Backup">
        <p className="t-corpo texto-2">
          {guardando
            ? `Seus dados ficam guardados neste navegador e continuam aqui quando você volta. ${
                ia?.ativa ? `Nenhum servidor guarda seus dados (só ${AVISO_GROQ}, para responder)` : 'Nada vai para um servidor'
              }: a sincronização entre aparelhos chega junto com a conta. Até lá, exporte um backup de vez em quando.`
            : 'Nesta visita nada fica guardado (demonstração, aba privada ou armazenamento bloqueado): ao recarregar, o app volta aos dados de exemplo. Exporte um backup para não perder o que fez.'}
        </p>
        <div className={`configuracoes__backup${celular ? ' configuracoes__backup--celular' : ''}`}>
          <div className="configuracoes__backup-textos">
            <p className="t-corpo-forte">Exportar tudo</p>
            <p className="t-corpo-pequeno texto-2">Um arquivo JSON com todos os dados: tarefas, agenda, estudos, finanças, hábitos, notas, Jogador, assistente e configurações. Dos materiais de estudo vão só os dados: os arquivos ficam neste navegador.</p>
            <p className="t-numero-p texto-2">{nomeHoje}</p>
          </div>
          <Botao tipo="primario" onClick={exportar} disabled={carregando} aria-describedby={carregando ? idMotivo : undefined} largo={celular}>
            Exportar tudo
          </Botao>
        </div>
        {carregando && (
          <p id={idMotivo} className="configuracoes__estado t-corpo-pequeno texto-2">
            <Icone nome="relogio" tamanho={16} />
            Espere os módulos terminarem de carregar para exportar tudo.
          </p>
        )}
        {exportado && (
          <p className="configuracoes__estado t-corpo-pequeno texto-2">
            <Icone nome="sucesso" tamanho={16} />
            Baixado às <span className="t-numero-p">{exportado.hora}</span> · <span className="t-numero-p">{exportado.nome}</span> · {exportado.tamanho}
          </p>
        )}
      </Grupo>
      <Grupo titulo="Importar e recomeçar">
        {arquivoRuim && (
          <Aviso
            tom="perigo"
            titulo="Esse arquivo não é um backup do Nexus"
            descricao={`Não deu para ler ${arquivoRuim}. Use o arquivo baixado em "Exportar tudo" (nexus-AAAA-MM-DD.json).`}
            aoFechar={() => setArquivoRuim(null)}
          />
        )}
        <p className="t-corpo texto-2">
          {guardando
            ? 'Importar troca os dados deste navegador pelos do arquivo. Dá para desfazer logo depois.'
            : 'Importar troca os dados desta visita pelos do arquivo. Dá para desfazer logo depois. Os dados guardados neste navegador não são tocados.'}
        </p>
        <div className={`configuracoes__acoes-dados${celular ? ' configuracoes__acoes-dados--celular' : ''}`}>
          <Botao onClick={() => seletor.current?.click()} disabled={carregando} largo={celular}>
            Importar backup
          </Botao>
          <Botao tipo="texto" onClick={() => setZerando(true)} largo={celular}>
            Começar do zero
          </Botao>
          <Botao tipo="texto" onClick={() => setConfirmarRecomeco(true)} largo={celular}>
            Voltar aos dados de exemplo
          </Botao>
        </div>
        <input ref={seletor} type="file" accept=".json,application/json" hidden onChange={lerArquivo} aria-label="Arquivo de backup" tabIndex={-1} />
      </Grupo>
      <GrupoGoogle celular={celular} />
      <Grupo titulo="Conta">
        <p className="t-corpo texto-2">
          {estado.config.nome ? `Você entrou como ${estado.config.nome}, com` : 'Você entrou com'} a sua chave de acesso.
        </p>
        <CampoNome celular={celular} nome={estado.config.nome} aoSalvar={(nome) => despachar({ tipo: 'config/nome', nome })} />
        <div>
          <Botao icone="sair" onClick={() => setConfirmarSair(true)} largo={celular}>
            Sair
          </Botao>
        </div>
      </Grupo>

      <Sobreposicao
        aberto={importando !== null}
        aoFechar={() => setImportando(null)}
        titulo={guardando ? 'Trocar os dados deste navegador?' : 'Trocar os dados desta visita?'}
        variante={celular ? 'folha' : 'modal'}
        largura={celular ? undefined : 480}
      >
        <p className="t-corpo texto-2">
          {importando?.data ? `O backup de ${importando.data}` : 'O backup'} ({importando?.nome}) substitui todos os dados que estão aqui agora: tarefas, agenda,
          estudos, finanças, hábitos, notas, Jogador, alertas lidos, a conversa e as propostas do assistente e as configurações. Você continua com a mesma sessão.
          Logo depois, dá para desfazer pelo aviso.
        </p>
        {importando && importando.descartados > 0 && (
          <p className="t-corpo texto-2">
            {importando.descartados === 1 ? '1 item do arquivo está incompleto e fica' : `${importando.descartados} itens do arquivo estão incompletos e ficam`} de
            fora.
          </p>
        )}
        <div className={`configuracoes__acoes${celular ? ' configuracoes__acoes--celular' : ''}`}>
          {celular ? [simImportar, naoImportar] : [naoImportar, simImportar]}
        </div>
      </Sobreposicao>

      <Sobreposicao aberto={zerando} aoFechar={() => setZerando(false)} titulo="Começar do zero?" variante={celular ? 'folha' : 'modal'} largura={celular ? undefined : 480}>
        <p className="t-corpo texto-2">
          O Nexus fica vazio para você usar com os seus dados: sem as tarefas, eventos, lançamentos, matérias e hábitos de exemplo, e com o relógio de hoje. Ficam as
          suas configurações (módulos, assistente, tema) e a conexão com o Google Calendar. Isso não tem Desfazer: exporte um backup antes se quiser guardar.
        </p>
        <CampoTexto rotulo="Como devo te chamar?" valor={nomeNovo} aoMudar={setNomeNovo} exemplo="ex.: Lucas" plataforma={celular ? 'celular' : 'computador'} />
        <div className={`configuracoes__acoes${celular ? ' configuracoes__acoes--celular' : ''}`}>
          {(() => {
            const nao = (
              <Botao key="cancelar" onClick={() => setZerando(false)}>
                Cancelar
              </Botao>
            )
            const sim = (
              <Botao key="zerar" tipo="perigo" onClick={comecarVazio}>
                Começar do zero
              </Botao>
            )
            return celular ? [sim, nao] : [nao, sim]
          })()}
        </div>
      </Sobreposicao>

      <Sobreposicao
        aberto={confirmarRecomeco}
        aoFechar={() => setConfirmarRecomeco(false)}
        titulo="Voltar aos dados de exemplo?"
        variante={celular ? 'folha' : 'modal'}
        largura={celular ? undefined : 480}
      >
        <p className="t-corpo texto-2">
          {guardando
            ? `Tudo o que você fez neste navegador será apagado e o app recomeça na terça, 17/11, com os dados de exemplo.${googleConta?.conectado ? ' O Google Calendar é desconectado (dá para conectar de novo depois).' : ''} Isso não tem Desfazer: exporte um backup antes se quiser guardar.`
            : 'O que você fez nesta visita será descartado e o app recomeça na terça, 17/11, com os dados de exemplo. Nada guardado neste navegador é apagado. Isso não tem Desfazer.'}
        </p>
        <div className={`configuracoes__acoes${celular ? ' configuracoes__acoes--celular' : ''}`}>
          {celular ? [simRecomecar, naoRecomecar] : [naoRecomecar, simRecomecar]}
        </div>
      </Sobreposicao>

      {/* Sempre montada: fechar passa pelo close() do <dialog>, e o navegador devolve o foco ao botão Sair. */}
      <Sobreposicao aberto={confirmarSair} aoFechar={() => setConfirmarSair(false)} titulo="Sair da conta?" variante={celular ? 'folha' : 'modal'} largura={celular ? undefined : 480}>
        <p className="t-corpo texto-2">
          Sair fecha o que estiver aberto agora, como a captura e o assistente. Seus dados continuam neste navegador: para voltar, entre com a chave de acesso.
        </p>
        <div className={`configuracoes__acoes${celular ? ' configuracoes__acoes--celular' : ''}`}>{celular ? [confirmar, cancelar] : [cancelar, confirmar]}</div>
      </Sobreposicao>
    </>
  )
}
