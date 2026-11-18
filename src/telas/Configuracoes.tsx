import { useId, useState, type ReactNode } from 'react'
import type { Densidade, Tema } from '../aparencia'
import { Abas } from '../componentes/Abas'
import { Aviso } from '../componentes/Aviso'
import { Botao } from '../componentes/Botao'
import { CabecalhoPagina } from '../componentes/CabecalhoPagina'
import { Radio, Toggle } from '../componentes/Escolha'
import { Icone } from '../componentes/Icone'
import { Secao } from '../componentes/Lista'
import { plataformaDe, type Plataforma } from '../componentes/plataforma'
import { Sobreposicao } from '../componentes/Sobreposicao'
import { agora, horaMin, novoId } from '../dados/formato'
import { useLoja } from '../dados/loja'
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
  const painel = (aba: IdAba) =>
    aba === 'modulos' ? <AbaModulos comFolio={plataforma !== 'celular'} /> : aba === 'assistente' ? <AbaAssistente /> : aba === 'tema' ? <AbaTema {...props} /> : <AbaDados plataforma={plataforma} />

  if (plataforma === 'celular') {
    if (!rotaAba) return <RaizCelular nome={nome} tema={props.tema} aoAbrir={(aba) => ir(`configuracoes/${aba}`)} aoVoltar={() => ir('mais')} />
    const folio = rotaAba === 'modulos' ? lerModulos(estado.config).folio : rotaAba === 'dados' ? `conta de ${nome}` : undefined
    return (
      <div className="configuracoes configuracoes--celular">
        <CabecalhoPagina titulo={rotuloDaAba(rotaAba)} folio={folio} plataforma="celular" aoVoltar={() => ir('configuracoes')} rotuloVoltar="Voltar para Configurações" />
        <div className="configuracoes__painel">{painel(rotaAba)}</div>
      </div>
    )
  }

  const aba = rotaAba ?? 'modulos'
  return (
    <div className="configuracoes">
      <CabecalhoPagina titulo="Configurações" folio={`conta de ${nome} · dados só neste navegador`} plataforma={plataforma} />
      <Abas rotulo="Seções de Configurações" abas={ABAS_CONFIG} ativa={aba} aoTrocar={(id) => ir(`configuracoes/${id}`)} classePainel="configuracoes__painel" plataforma={plataforma}>
        {painel(aba)}
      </Abas>
    </div>
  )
}

/** Celular: a raiz de Configurações é uma lista que leva a cada seção. */
function RaizCelular({ nome, tema, aoAbrir, aoVoltar }: { nome: string; tema: Tema; aoAbrir: (aba: IdAba) => void; aoVoltar: () => void }) {
  const { estado } = useLoja()
  const descricao: Record<IdAba, string> = {
    modulos: lerModulos(estado.config).folio,
    assistente: 'o que ele lê, voz e histórico',
    tema: `tema ${NOME_TEMA[tema]}`,
    dados: 'exportar tudo e sair da conta',
  }
  const icone: Record<IdAba, string> = { modulos: 'grade', assistente: 'assistente', tema: tema === 'dark' ? 'lua' : 'sol', dados: 'pasta' }
  return (
    <div className="configuracoes configuracoes--celular">
      <CabecalhoPagina titulo="Configurações" folio={`conta de ${nome}`} plataforma="celular" aoVoltar={aoVoltar} rotuloVoltar="Voltar para Mais" />
      <nav aria-label="Seções de Configurações">
        <ul className="configuracoes__lista">
          {ABAS_CONFIG.map((a) => (
            <LinhaDestino key={a.id} icone={icone[a.id]} rotulo={a.rotulo} descricao={descricao[a.id]} aoAbrir={() => aoAbrir(a.id)} />
          ))}
        </ul>
      </nav>
      <p className="t-corpo-pequeno texto-2">Por enquanto, seus dados ficam só neste navegador.</p>
    </div>
  )
}

function Grupo({ titulo, contagem, children }: { titulo: string; contagem?: string; children: ReactNode }) {
  return (
    <fieldset className="configuracoes__grupo">
      <legend className="visualmente-oculto">{titulo}</legend>
      <Secao titulo={titulo} contagem={contagem} />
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

function AbaAssistente() {
  const { estado, despachar } = useLoja()
  const a = estado.config.assistente
  const mudar = (patch: Partial<typeof a>) => despachar({ tipo: 'config/assistente', patch })
  return (
    <>
      <Aviso tom="info" titulo="Confirmação sempre ligada" descricao="O assistente nunca altera seus dados sem você confirmar. Isso não pode ser desligado." />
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

  const sair = () => {
    setConfirmarSair(false)
    // Sair interrompe o que está aberto: a captura e a gaveta do assistente fecham antes de voltar para Entrar.
    despachar({ tipo: 'ui/fecharCaptura' })
    despachar({ tipo: 'ui/fecharAssistente' })
    despachar({ tipo: 'acesso/sair' })
    ir('entrar')
  }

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
          Por enquanto, seus dados ficam só neste navegador: nada vai para um servidor. A sincronização entre aparelhos chega junto com a conta. Até lá, exporte um
          backup de vez em quando.
        </p>
        <div className={`configuracoes__backup${celular ? ' configuracoes__backup--celular' : ''}`}>
          <div className="configuracoes__backup-textos">
            <p className="t-corpo-forte">Exportar tudo</p>
            <p className="t-corpo-pequeno texto-2">Um arquivo JSON com tarefas, agenda, estudos, finanças, Jogador e configurações.</p>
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
        <p className="configuracoes__nota t-corpo-pequeno texto-2">Importar um backup chega junto com a sincronização.</p>
      </Grupo>
      <Grupo titulo="Conta">
        <p className="t-corpo texto-2">Você entrou como {estado.config.nome}, com a chave de acesso do e-mail de boas-vindas.</p>
        <div>
          <Botao icone="sair" onClick={() => setConfirmarSair(true)} largo={celular}>
            Sair
          </Botao>
        </div>
      </Grupo>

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
