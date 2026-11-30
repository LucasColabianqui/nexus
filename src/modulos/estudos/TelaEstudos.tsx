import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Abas, type Aba } from '../../componentes/Abas'
import { Aviso } from '../../componentes/Aviso'
import { Botao } from '../../componentes/Botao'
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina'
import { Toggle } from '../../componentes/Escolha'
import { EstadoVazio, Esqueleto } from '../../componentes/Estados'
import { Icone } from '../../componentes/Icone'
import { LinhaLista, Secao } from '../../componentes/Lista'
import { plataformaDe, type Plataforma } from '../../componentes/plataforma'
import { proximasRevisoes } from '../../dados/estudos'
import { useLoja, type Estado } from '../../dados/loja'
import { useAgora } from '../../dados/relogio'
import type { Ponto } from '../../ponto'
import { useRota } from '../../rotas'
import { contagemProva, contextoRevisao, filaDepois, lerEstudos, quandoProva, vistaDoPomodoro, type LeituraEstudos } from './leitura'
import { CartaoPomodoro, CartaoProva, FilaDepois, FormMateria, LinhaRevisao, ListaMaterias, SeletorMateria } from './Partes'
import { modoRapido, useAcoesEstudos, useDemonstracaoPomodoro } from './pomodoro'
import { AbaMateriais } from './materiais/AbaMateriais'
import { AbaFlashcards, MINIMO_SIMULADO, RevisaoCartoes } from './Flashcards'
import { PaginaSimulado } from './Simulado'
import { DialogoExcluirMateria } from './ExcluirMateria'
import { contagemPorMateria } from '../../dados/materiais'
import './estudos.css'

type IdAba = 'materias' | 'revisao' | 'flashcards' | 'provas' | 'materiais'

const ABAS: readonly Aba<IdAba>[] = [
  { id: 'materias', rotulo: 'Matérias' },
  { id: 'revisao', rotulo: 'Revisão' },
  { id: 'flashcards', rotulo: 'Flashcards' },
  { id: 'provas', rotulo: 'Provas' },
  { id: 'materiais', rotulo: 'Materiais' },
]

const DESCRICAO_VAZIO = 'Cadastre uma disciplina, curso ou livro com a meta de horas da semana. O Pomodoro, as revisões e as provas se organizam a partir dela.'

/**
 * Estudos (Figma, página 05, e o fluxo C da 07): #/estudos (Matérias), #/estudos/revisao, #/estudos/flashcards
 * (/revisar[/<matéria>] abre a revisão), #/estudos/provas, #/estudos/materiais (/<matéria> abre filtrado),
 * #/estudos/simulado/<matéria> e #/estudos/pomodoro. Sem matérias com ?estado=vazio.
 */
export function TelaEstudos({ ponto }: { ponto: Ponto }) {
  const { caminho } = useRota()
  useDemonstracaoPomodoro()
  const sub = caminho[1]
  const aba: IdAba = sub === 'revisao' || sub === 'flashcards' || sub === 'provas' || sub === 'materiais' ? sub : 'materias'
  // A VigiaPomodoro (fim do foco e da pausa) fica no App: vale em qualquer tela, e é uma só.
  if (sub === 'pomodoro') return <PaginaPomodoro ponto={ponto} />
  if (sub === 'simulado') return <PaginaSimulado key={caminho[2]} materiaId={caminho[2]} />
  if (sub === 'flashcards' && caminho[2] === 'revisar') return <RevisaoCartoes key={caminho[3] ?? 'todas'} materiaId={caminho[3]} />
  return <VisaoGeral ponto={ponto} aba={aba} />
}

/** O "agora" do Pomodoro: 4 vezes por segundo com o timer andando, senão a cada 30 s (a contagem da prova é por dia). */
function useAgoraEstudos(estado: Estado) {
  const andando = !!estado.estudos.pomodoro?.terminaEm
  return useAgora(andando ? 250 : 30_000)
}

/** No cartão da prova, só um indicador curto; o Aviso com a ação fica no topo da página. */
function indicadorAgenda(estado: Estado): string | undefined {
  const sinc = estado.agenda.sincronizacao
  if (sinc.estado !== 'sem-resposta') return undefined
  return sinc.salvoAs ? `Data salva às ${sinc.salvoAs}: pode ter mudado` : 'A data pode ter mudado'
}

/**
 * Erro de integração (ESPECIFICACAO-V1, tópico 2): Aviso no topo da página com o fato, a consequência e a ação.
 * As provas vêm da Agenda, e é lá que se tenta de novo ou se reconecta o Google.
 */
function AvisoAgenda({ estado, aoAbrirAgenda }: { estado: Estado; aoAbrirAgenda: () => void }) {
  const sinc = estado.agenda.sincronizacao
  if (sinc.estado === 'sem-resposta') {
    return (
      <Aviso
        tom="alerta"
        titulo={`Google Calendar sem resposta${sinc.salvoAs ? ` desde ${sinc.salvoAs}` : ''}`}
        descricao={`A data da prova pode ter mudado: a contagem usa o que estava salvo${sinc.salvoAs ? ` às ${sinc.salvoAs}` : ''}. Tente de novo pela Agenda.`}
        acao="Abrir a Agenda"
        aoAgir={aoAbrirAgenda}
      />
    )
  }
  if (sinc.estado === 'desconectado') {
    return (
      <Aviso
        tom="info"
        titulo="Google Calendar desconectado"
        descricao="As provas marcadas no Google não aparecem aqui até você conectar de novo pela Agenda."
        acao="Abrir a Agenda"
        aoAgir={aoAbrirAgenda}
      />
    )
  }
  return null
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

interface PropsCarregando {
  titulo: string
  /** O esqueleto da tela (aparece só depois de 300 ms). */
  esqueleto: ReactNode
  plataforma: Plataforma
  /** Na tela do Pomodoro: o "Estudos" de volta no cabeçalho. */
  aoVoltar?: () => void
}

/** Carregando: o título na hora, o esqueleto depois de 300 ms e, passados 10 s, o erro com "Tentar de novo". */
function Carregando(props: PropsCarregando) {
  const [tentativa, setTentativa] = useState(0)
  return <CarregandoTentativa key={tentativa} {...props} aoTentarDeNovo={() => setTentativa((n) => n + 1)} />
}

function CarregandoTentativa({ titulo, esqueleto, plataforma, aoVoltar, aoTentarDeNovo }: PropsCarregando & { aoTentarDeNovo: () => void }) {
  const fase = useFaseEspera()
  const voltar = aoVoltar ? { caminho: 'Estudos', aoVoltar, rotuloVoltar: 'Voltar para Estudos' } : {}
  if (fase === 'demorou') {
    return (
      <div className="estudos">
        <CabecalhoPagina titulo={titulo} plataforma={plataforma} {...voltar} />
        <EstadoVazio
          tipo="erro"
          titulo="Estudos não carregou"
          descricao="As matérias, as revisões e o Pomodoro não responderam em 10 segundos. Nada do que você estudou se perdeu."
          acao="Tentar de novo"
          aoAgir={aoTentarDeNovo}
        />
      </div>
    )
  }
  return (
    <div className="estudos" role="status" aria-label={`Carregando ${titulo}`}>
      <CabecalhoPagina titulo={titulo} folio="carregando…" plataforma={plataforma} {...voltar} />
      {fase === 'esqueleto' && esqueleto}
    </div>
  )
}

function VisaoGeral({ ponto, aba }: { ponto: Ponto; aba: IdAba }) {
  const { estado } = useLoja()
  const { ir, caminho } = useRota()
  const agora = useAgoraEstudos(estado)
  const acoes = useAcoesEstudos()
  const [formAberto, setFormAberto] = useState(false)
  const [excluindo, setExcluindo] = useState<string | null>(null)
  const plataforma = plataformaDe(ponto)
  const celular = ponto === 'celular'
  const s = estado.estudos
  const agoraMs = agora.getTime()

  if (estado.demo === 'carregando') {
    return (
      <Carregando
        titulo="Estudos"
        plataforma={plataforma}
        esqueleto={
          <div className="estudos__colunas">
            <div className="estudos__principal">
              <Esqueleto tipo="texto" quantidade={4} />
              <Esqueleto tipo="linha" quantidade={3} />
            </div>
            {!celular && (
              <div className="estudos__lateral">
                <Esqueleto tipo="cartao" quantidade={2} />
              </div>
            )}
          </div>
        }
      />
    )
  }

  const l = lerEstudos(estado, agoraMs)
  const form = <FormMateria aberto={formAberto} aoFechar={() => setFormAberto(false)} aoAdicionar={acoes.adicionarMateria} plataforma={plataforma} />

  if (!s.materias.length) {
    return (
      <div className="estudos">
        <CabecalhoPagina titulo="Estudos" folio={celular ? l.folioCurto : l.folio} plataforma={plataforma} />
        <EstadoVazio tipo="vazio" titulo="Nenhuma matéria ainda" descricao={DESCRICAO_VAZIO} acao="Adicionar matéria" aoAgir={() => setFormAberto(true)} />
        {form}
      </div>
    )
  }

  const pomodoroAtivo = !!s.pomodoro
  const acaoCabecalho = celular ? (
    <Botao
      tipo="primario"
      icone="relogio"
      onClick={() => {
        acoes.iniciar()
        ir('estudos/pomodoro')
      }}
    >
      {pomodoroAtivo ? 'Voltar ao Pomodoro' : 'Iniciar Pomodoro'}
    </Botao>
  ) : (
    <Botao tipo="secundario" icone="mais" onClick={() => setFormAberto(true)}>
      Adicionar matéria
    </Botao>
  )

  const prova = (
    <CartaoProva
      prova={l.proxima}
      avisoAgenda={indicadorAgenda(estado)}
      materiais={l.proxima ? (contagemPorMateria(s.materiais ?? []).get(l.proxima.materia.id) ?? 0) : 0}
      aoVerMateriais={l.proxima ? () => ir(`estudos/materiais/${l.proxima!.materia.id}`) : undefined}
      cartoes={l.proxima ? (s.cartoes ?? []).filter((c) => c.materiaId === l.proxima!.materia.id).length : 0}
      aoSimulado={l.proxima ? () => ir(`estudos/simulado/${l.proxima!.materia.id}`) : undefined}
    />
  )
  const vista = vistaDoPomodoro(s, agoraMs, modoRapido())
  const lateral = !celular && (
    <div className="estudos__lateral">
      {vista && (
        <CartaoPomodoro
          vista={vista}
          seletor={<SeletorMateria materias={s.materias} valor={s.foco?.materiaId ?? ''} aoMudar={acoes.escolher} plataforma={plataforma} />}
          aoIniciar={acoes.iniciar}
          aoPausar={acoes.pausar}
          aoRetomar={acoes.retomar}
          aoConcluirBloco={acoes.concluirBloco}
          aoPular={acoes.pular}
          aoProximoBloco={acoes.proximoBloco}
          aoEncerrar={acoes.encerrar}
        />
      )}
      {aba !== 'provas' && prova}
    </div>
  )

  let principal: ReactNode
  if (aba === 'materias') {
    principal = (
      <>
        {celular && prova}
        <ListaMaterias
          materias={l.materias}
          materiais={contagemPorMateria(s.materiais ?? [])}
          aoVerMateriais={(id) => ir(`estudos/materiais/${id}`)}
          aoExcluir={setExcluindo}
          rodape={
            celular && (
              <Botao tipo="texto" icone="mais" className="estudos__adicionar" onClick={() => setFormAberto(true)}>
                Adicionar matéria
              </Botao>
            )
          }
        />
        <RevisoesDeHoje l={l} titulo="Revisões de hoje" aoFazer={acoes.fazerRevisao} />
      </>
    )
  } else if (aba === 'revisao') {
    const proximas = proximasRevisoes(s, l.hoje)
    principal = (
      <>
        <p className="t-corpo-pequeno texto-2">Cada assunto volta 1, 7 e 30 dias depois. Marcar como feita agenda a próxima a partir de hoje.</p>
        <RevisoesDeHoje l={l} titulo="Para hoje" aoFazer={acoes.fazerRevisao} />
        <section className="estudos__secao" aria-labelledby="secao-proximas">
          <Secao id="secao-proximas" titulo="Próximas" contagem={String(proximas.length)} />
          {proximas.length ? (
            <ul>
              {proximas.map((r) => (
                <LinhaRevisao key={r.id} revisao={r} contexto={contextoRevisao(s, r)} hoje={l.hoje} />
              ))}
            </ul>
          ) : (
            <p className="estudos__nota t-corpo-pequeno texto-2">Nenhuma revisão marcada para os próximos dias.</p>
          )}
        </section>
      </>
    )
  } else if (aba === 'materiais') {
    principal = <AbaMateriais plataforma={plataforma} materiaInicial={caminho[2]} />
  } else if (aba === 'provas') {
    principal = (
      <section className="estudos__secao" aria-labelledby="secao-provas">
        <Secao id="secao-provas" titulo="Provas marcadas" contagem={String(l.provas.length)} />
        {l.provas.length ? (
          <ul>
            {l.provas.map((p) => (
              <LinhaLista key={p.evento.id} icone="livro" titulo={p.evento.titulo} descricao={quandoProva(p)} valor={contagemProva(p.dias)} />
            ))}
          </ul>
        ) : (
          <p className="estudos__nota t-corpo-pequeno texto-2">Nenhuma prova marcada. Marque na Agenda um evento como “Prova de Cálculo II”.</p>
        )}
        <p className="estudos__nota t-corpo-pequeno texto-2">
          <Icone nome="info" tamanho={16} />O simulado cronometrado usa os flashcards da matéria (pelo menos {MINIMO_SIMULADO}). O calendário de provas chega na v1.1.
        </p>
      </section>
    )
  } else {
    principal = <AbaFlashcards plataforma={plataforma} />
  }

  return (
    <div className="estudos">
      <CabecalhoPagina titulo="Estudos" folio={celular ? l.folioCurto : l.folio} acoes={acaoCabecalho} plataforma={plataforma} />
      <AvisoAgenda estado={estado} aoAbrirAgenda={() => ir('agenda')} />
      <Abas
        rotulo="Seções de Estudos"
        abas={ABAS}
        ativa={aba}
        aoTrocar={(id) => ir(id === 'materias' ? 'estudos' : `estudos/${id}`)}
        plataforma={plataforma}
        classePainel="estudos__painel"
      >
        <div className="estudos__colunas">
          <div className="estudos__principal">{principal}</div>
          {lateral}
        </div>
      </Abas>
      {form}
      {excluindo && <DialogoExcluirMateria id={excluindo} plataforma={plataforma} aoFechar={() => setExcluindo(null)} />}
    </div>
  )
}

/**
 * Revisões de hoje. "Feita" tira a linha da lista; o foco do teclado não cai no <body>: vai para o "Feita" da linha
 * que ficou no lugar (ou da anterior, se era a última) e, sem nenhuma, para o título da seção.
 */
function RevisoesDeHoje({ l, titulo, aoFazer }: { l: LeituraEstudos; titulo: string; aoFazer: (r: LeituraEstudos['revisoesHoje'][number]) => void }) {
  const { estado } = useLoja()
  const id = titulo === 'Para hoje' ? 'secao-revisoes-para-hoje' : 'secao-revisoes-hoje'
  const secao = useRef<HTMLElement>(null)
  /** Posição da linha que acabou de ser feita: o foco vai para a que ocupar o lugar dela. */
  const focarEm = useRef<number | null>(null)
  const quantas = l.revisoesHoje.length

  useLayoutEffect(() => {
    const i = focarEm.current
    if (i === null) return
    focarEm.current = null
    const botoes = secao.current?.querySelectorAll<HTMLButtonElement>('.linha-revisao__feita')
    if (botoes?.length) return botoes[Math.min(i, botoes.length - 1)].focus()
    const h = document.getElementById(id)
    if (!h) return
    h.tabIndex = -1
    h.focus()
  }, [quantas, id])

  const fazer = (r: LeituraEstudos['revisoesHoje'][number]) => {
    focarEm.current = l.revisoesHoje.findIndex((x) => x.id === r.id)
    aoFazer(r)
  }

  return (
    <section className="estudos__secao" aria-labelledby={id} ref={secao}>
      <Secao id={id} titulo={titulo} contagem={String(quantas)} />
      {quantas ? (
        <ul>
          {l.revisoesHoje.map((r) => (
            <LinhaRevisao key={r.id} revisao={r} contexto={contextoRevisao(estado.estudos, r)} hoje={l.hoje} aoFazer={fazer} />
          ))}
        </ul>
      ) : (
        <p className="estudos__nota t-corpo-pequeno texto-2">
          <Icone nome="sucesso" tamanho={16} />
          {l.feitasHoje ? `Nenhuma revisão pendente hoje: ${l.feitasHoje === 1 ? '1 feita' : `${l.feitasHoje} feitas`}.` : 'Nenhuma revisão para hoje.'}
        </p>
      )}
    </section>
  )
}

/** #/estudos/pomodoro: o Pomodoro inteiro (no celular, a tela do fluxo C). Encerrar volta para Estudos. */
function PaginaPomodoro({ ponto }: { ponto: Ponto }) {
  const { estado } = useLoja()
  const { ir } = useRota()
  const agora = useAgoraEstudos(estado)
  const acoes = useAcoesEstudos()
  const plataforma = plataformaDe(ponto)
  const s = estado.estudos
  const agoraMs = agora.getTime()
  const vista = vistaDoPomodoro(s, agoraMs, modoRapido())
  const voltar = () => ir('estudos')
  const [formAberto, setFormAberto] = useState(false)

  if (estado.demo === 'carregando') {
    return <Carregando titulo="Pomodoro" aoVoltar={voltar} plataforma={plataforma} esqueleto={<Esqueleto tipo="cartao" />} />
  }

  let corpo: ReactNode
  if (!vista) {
    // Sem matérias: o "Adicionar matéria" abre o formulário aqui mesmo (com a matéria criada, o Pomodoro aparece).
    corpo = (
      <>
        <EstadoVazio tipo="vazio" titulo="Nenhuma matéria ainda" descricao={DESCRICAO_VAZIO} acao="Adicionar matéria" aoAgir={() => setFormAberto(true)} />
        <FormMateria aberto={formAberto} aoFechar={() => setFormAberto(false)} aoAdicionar={acoes.adicionarMateria} plataforma={plataforma} />
      </>
    )
  } else {
    corpo = (
      <div className="estudos__colunas">
        <div className="estudos__principal">
          <CartaoPomodoro
            vista={vista}
            comPular
            seletor={<SeletorMateria materias={s.materias} valor={s.foco?.materiaId ?? ''} aoMudar={acoes.escolher} plataforma={plataforma} />}
            aoIniciar={acoes.iniciar}
            aoPausar={acoes.pausar}
            aoRetomar={acoes.retomar}
            aoConcluirBloco={acoes.concluirBloco}
            aoPular={acoes.pular}
            aoProximoBloco={acoes.proximoBloco}
            aoEncerrar={() => {
              acoes.encerrar()
              voltar()
            }}
          />
        </div>
        <div className="estudos__lateral">
          <FilaDepois itens={filaDepois(s, agoraMs)} />
          <Toggle rotulo="Aviso sonoro no fim do foco e da pausa" ligado={s.som} aoAlternar={acoes.alternarSom} />
        </div>
      </div>
    )
  }

  return (
    <div className="estudos estudos--pomodoro">
      <CabecalhoPagina titulo="Pomodoro" caminho="Estudos" aoVoltar={voltar} rotuloVoltar="Voltar para Estudos" plataforma={plataforma} />
      {corpo}
    </div>
  )
}
