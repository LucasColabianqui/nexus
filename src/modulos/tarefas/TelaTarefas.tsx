import { useEffect, useRef, useState } from 'react'
import { Abas, type Aba } from '../../componentes/Abas'
import { Botao, BotaoIcone } from '../../componentes/Botao'
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina'
import { EstadoVazio, Esqueleto } from '../../componentes/Estados'
import { Icone } from '../../componentes/Icone'
import { plataformaDe } from '../../componentes/plataforma'
import { agora as relogioAgora, isoData, momento } from '../../dados/formato'
import { useLoja } from '../../dados/loja'
import { useAgora } from '../../dados/relogio'
import type { EtapaTarefa, Tarefa, VistaSalva } from '../../dados/tarefas'
import type { Ponto } from '../../ponto'
import { useRota } from '../../rotas'
import { lerHoje } from '../../telas/hojeDados'
import { aberta, aplicarFiltros, casa, eloDe, filtrosDaUrl, filtrosParaUrl, folioTarefas, porPrazo, SEM, temFiltro, visiveis, type Filtros } from './dados'
import { DialogoReagendar, gruposDoMenu, PainelDetalhe } from './Detalhe'
import { FiltrosTarefas } from './Filtros'
import { Kanban } from './Kanban'
import { AbaHoje, AbaLista, GrupoDeTarefas } from './Listas'
import { Menu } from './Menu'
import { Calendario } from './Calendario'
import { VistasSalvas } from './VistasSalvas'
import { useAcoesTarefas } from './usarAcoes'
import { AREA_PADRAO } from '../../captura/rascunho'
import './tarefas.css'

type Vista = 'hoje' | 'kanban' | 'calendario' | 'lista'
const VISTAS: readonly Aba<Vista>[] = [
  { id: 'hoje', rotulo: 'Hoje' },
  { id: 'kanban', rotulo: 'Kanban' },
  { id: 'calendario', rotulo: 'Calendário' },
  { id: 'lista', rotulo: 'Lista' },
]
const ehVista = (s: string): s is Vista => VISTAS.some((v) => v.id === s)

/** Antes de 300 ms, só o que já é conhecido (título); depois, o esqueleto; passou de 10 s, o erro com Tentar de novo. */
const ESQUELETO_MS = 300
const DEMOROU_MS = 10_000

/**
 * Tarefas (#/tarefas): Hoje, Kanban (padrão), Calendário e Lista; o Detalhe em #/tarefas/<id>.
 * Os filtros ficam no endereço (#/tarefas/kanban?projeto=Site%20da%20padaria&prazo=semana) e duram enquanto a pessoa
 * anda entre as vistas e o Detalhe. Demonstração: ?estado=vazio mostra Sem tarefas; ?estado=carregando, o esqueleto.
 */
export function TelaTarefas({ ponto }: { ponto: Ponto }) {
  const { estado, despachar } = useLoja()
  const { caminho, ir } = useRota()
  const agora = useAgora(30_000)
  const hoje = isoData(agora)
  const celular = ponto === 'celular'
  const plataforma = plataformaDe(ponto)
  const acoes = useAcoesTarefas()

  const sub = (caminho[1] ?? '').split('?')[0]
  const vista: Vista | undefined = sub ? (ehVista(sub) ? sub : undefined) : 'kanban'
  const idDetalhe = vista ? undefined : sub

  const [filtros, setFiltros] = useState<Filtros>(() => filtrosDaUrl(window.location.hash.split('?')[1] ?? ''))
  const [etapaCelular, setEtapaCelular] = useState<EtapaTarefa>('andamento')
  const [reagendando, setReagendando] = useState<Tarefa | null>(null)
  // A vista de onde a pessoa veio, com os filtros (ex.: "kanban?projeto=…"), para o Voltar do Detalhe.
  const ultimaVista = useRef<string>('kanban')
  if (vista) {
    const busca = window.location.hash.split('?')[1]
    ultimaVista.current = busca ? `${vista}?${busca}` : vista
  }

  // Os filtros vão para o endereço (sem criar histórico), para a página voltar igual.
  useEffect(() => {
    if (!vista) return
    const q = filtrosParaUrl(filtros)
    const alvo = `#/tarefas/${vista}${q ? `?${q}` : ''}`
    if (window.location.hash !== alvo && (sub || q)) window.history.replaceState(null, '', alvo)
  }, [filtros, vista, sub])

  const todas = visiveis(estado.tarefas.itens, estado.demo)
  const filtradas = aplicarFiltros(todas, filtros, hoje)
  const comFiltros = temFiltro(filtros)
  const folio = folioTarefas(todas, hoje)

  // Abrir uma vista salva: os filtros dela e a aba dela (o endereço leva os dois).
  const abrirVista = (v: VistaSalva) => {
    setFiltros(filtrosDaUrl(v.filtros))
    ir(`tarefas/${v.vista}${v.filtros ? `?${v.filtros}` : ''}`)
  }
  const vistaDoMenu: Vista = vista ?? (ehVista(ultimaVista.current.split('?')[0]) ? (ultimaVista.current.split('?')[0] as Vista) : 'kanban')
  const capturar = () => despachar({ tipo: 'ui/abrirCaptura', modo: 'digitar' })

  const acoesDoCabecalho = (novaPrimaria: boolean) =>
    celular ? (
      <BotaoIcone icone="busca" rotulo="Buscar tarefas" onClick={() => despachar({ tipo: 'ui/abrirCaptura', modo: 'busca' })} />
    ) : (
      <>
        <VistasSalvas vista={vistaDoMenu} filtros={filtros} aoAbrir={abrirVista} />
        <Botao tipo={novaPrimaria ? 'primario' : 'secundario'} icone="mais" onClick={capturar}>
          Nova tarefa
        </Botao>
      </>
    )

  if (estado.demo === 'carregando') return <Carregando celular={celular} plataforma={plataforma} />

  // Sem tarefas: nada aberto (as concluídas do mês só aparecem no fólio).
  if (!todas.some(aberta) && !idDetalhe) {
    return (
      <div className="tarefas">
        <CabecalhoPagina
          titulo="Tarefas"
          folio={celular ? '0 abertas' : folio}
          plataforma={plataforma}
          acoes={
            celular ? undefined : <VistasSalvas vista={vistaDoMenu} filtros={filtros} aoAbrir={abrirVista} />
          }
        />
        <EstadoVazio
          tipo="vazio"
          titulo="Nenhuma tarefa aberta"
          descricao="Tudo o que você capturar com + ou Ctrl K aparece aqui. Também dá para pedir ao assistente: “cria as tarefas do trabalho de Física”."
          acao="Capturar tarefa"
          aoAgir={capturar}
        />
      </div>
    )
  }

  // ------------------------------------------------------------ detalhe
  if (idDetalhe) {
    const t = estado.tarefas.itens.find((x) => x.id === idDetalhe)
    const voltar = () => ir(`tarefas/${ultimaVista.current}`)
    if (!t || t.removidaEm) {
      return (
        <div className="tarefas">
          <CabecalhoPagina titulo="Tarefas" folio={folio} plataforma={plataforma} aoVoltar={voltar} rotuloVoltar="Voltar para as tarefas" />
          <EstadoVazio
            tipo="erro"
            titulo={t ? 'Esta tarefa está na lixeira' : 'Tarefa não encontrada'}
            descricao={t ? `“${t.titulo}” fica na lixeira por 30 dias. Dá para trazer de volta agora.` : 'Ela pode ter sido apagada ou o endereço está incompleto.'}
            acao={t ? 'Restaurar' : 'Voltar para as tarefas'}
            aoAgir={() => (t ? despachar({ tipo: 'tarefas/restaurar', id: t.id }) : voltar())}
          />
        </div>
      )
    }
    const mover = (para: EtapaTarefa) => acoes.mover(t, para)
    const remover = () => {
      acoes.remover(t)
      voltar()
    }
    const painel = (
      <PainelDetalhe
        tarefa={t}
        todas={estado.tarefas.itens}
        hoje={hoje}
        celular={celular}
        aoMover={mover}
        aoReagendar={() => setReagendando(t)}
        aoRemover={remover}
        aoAlternarPasso={(subId) => acoes.alternarSubtarefa(t, subId)}
        aoIniciarFoco={() => {
          despachar({ tipo: 'tarefas/focar', id: t.id, em: momento(relogioAgora()) })
          ir(`foco/${t.id}`)
        }}
      />
    )
    const dialogo = <DialogoReagendar tarefa={reagendando} hoje={hoje} celular={celular} aoFechar={() => setReagendando(null)} aoReagendar={acoes.reagendar} />

    if (celular) {
      return (
        <div className="tarefas tarefas--detalhe">
          <CabecalhoPagina
            titulo={t.titulo}
            plataforma={plataforma}
            aoVoltar={voltar}
            rotuloVoltar="Voltar para as tarefas"
            acoes={
              <Menu
                rotulo={`Ações de “${t.titulo}”`}
                celular
                grupos={gruposDoMenu(t, mover, () => setReagendando(t), remover)}
                gatilho={(p) => (
                  <button type="button" className="botao-icone botao-icone--texto" aria-label="Mais opções" title="Mais opções" {...p}>
                    <Icone nome="mais-opcoes" />
                  </button>
                )}
              />
            }
          />
          {painel}
          {dialogo}
        </div>
      )
    }

    // Computador: a lista do mesmo projeto (ou área) ao lado; as abertas, mais a aberta agora se já foi feita.
    const grupo = eloDe(t)
    const doGrupo = todas.filter((x) => eloDe(x) === grupo && (aberta(x) || x.id === t.id)).sort(porPrazo)
    return (
      <div className="tarefas tarefas--detalhe">
        <CabecalhoPagina
          titulo="Tarefas"
          folio={folio}
          plataforma={plataforma}
          aoVoltar={voltar}
          rotuloVoltar={`Voltar para ${VISTAS.find((v) => v.id === ultimaVista.current.split('?')[0])?.rotulo ?? 'as tarefas'}`}
          acoes={acoesDoCabecalho(false)}
        />
        <div className="tarefas-detalhe-layout">
          <nav className="tarefas-detalhe-layout__lista" aria-label={`Tarefas de ${grupo}`}>
            <GrupoDeTarefas titulo={grupo} tarefas={doGrupo} hoje={hoje} selecionada={t.id} contagem={String(doGrupo.filter(aberta).length)} />
          </nav>
          {painel}
        </div>
        {dialogo}
      </div>
    )
  }

  // ------------------------------------------------------------ vistas
  const atual = vista ?? 'kanban'
  // Um Primário por contexto: no Hoje sem nada, o estado vazio já traz o Primário dele.
  const vistaVazia = atual === 'hoje' && !lerHoje(estado, agora).doDia.length
  const filtrosUi = <FiltrosTarefas filtros={filtros} aoMudar={setFiltros} tarefas={todas} hoje={hoje} resultado={filtradas.length} celular={celular} />
  return (
    <div className="tarefas">
      <CabecalhoPagina titulo="Tarefas" folio={folio} plataforma={plataforma} acoes={acoesDoCabecalho(!vistaVazia)} />
      <Abas rotulo="Vistas de Tarefas" abas={VISTAS} ativa={atual} aoTrocar={(v) => ir(`tarefas/${v}`)} classePainel="tarefas__painel">
        {atual === 'kanban' && (
          <>
            {filtrosUi}
            <Kanban
              tarefas={filtradas}
              hoje={hoje}
              celular={celular}
              comFiltros={comFiltros}
              etapaCelular={etapaCelular}
              aoTrocarEtapaCelular={setEtapaCelular}
              aoMover={acoes.mover}
              aoRemover={acoes.remover}
              aoCriar={(titulo, etapa) => acoes.criar(dadosDaNova(titulo, filtros, todas), etapa)}
              visivel={(t) => casa(t, filtros, hoje)}
            />
          </>
        )}
        {atual === 'lista' && (
          <>
            {filtrosUi}
            <AbaLista tarefas={filtradas} hoje={hoje} comFiltros={comFiltros} aoLimpar={() => setFiltros({})} />
          </>
        )}
        {atual === 'hoje' && <AbaHoje estado={estado} agora={agora} aoAlternar={(t) => acoes.mover(t, t.etapa === 'concluida' ? 'pendente' : 'concluida')} aoAbrirHoje={() => ir('hoje')} />}
        {atual === 'calendario' && (
          <>
            {filtrosUi}
            <Calendario
              tarefas={filtradas}
              hoje={hoje}
              celular={celular}
              aoReagendar={(t, dia) => acoes.reagendar(t, dia)}
              aoCriar={(titulo, dia) => acoes.criar({ ...dadosDaNova(titulo, filtros, todas), prazo: dia }, 'pendente')}
            />
          </>
        )}
      </Abas>
    </div>
  )
}

/** A tarefa criada pelo + da coluna herda o projeto, a área e a prioridade dos filtros ligados, para continuar à vista. */
function dadosDaNova(titulo: string, f: Filtros, todas: readonly Tarefa[]): Pick<Tarefa, 'titulo' | 'area'> & Partial<Tarefa> {
  const projeto = f.projeto && f.projeto !== SEM ? f.projeto : undefined
  return {
    titulo,
    area: f.area ?? todas.find((t) => projeto && t.projeto === projeto)?.area ?? AREA_PADRAO,
    ...(projeto ? { projeto } : {}),
    ...(f.prioridade && f.prioridade !== SEM ? { prioridade: f.prioridade } : {}),
  }
}

function Carregando({ celular, plataforma }: { celular: boolean; plataforma: 'computador' | 'celular' }) {
  const [fase, setFase] = useState<'nada' | 'esqueleto' | 'demorou'>('nada')
  const [tentativa, setTentativa] = useState(0)
  useEffect(() => {
    setFase('nada')
    const a = window.setTimeout(() => setFase('esqueleto'), ESQUELETO_MS)
    const b = window.setTimeout(() => setFase('demorou'), DEMOROU_MS)
    return () => {
      window.clearTimeout(a)
      window.clearTimeout(b)
    }
  }, [tentativa])
  return (
    <div className="tarefas" role="status" aria-label="Carregando as tarefas">
      <CabecalhoPagina titulo="Tarefas" folio="carregando as tarefas…" plataforma={plataforma} />
      {fase === 'demorou' ? (
        <EstadoVazio
          tipo="erro"
          titulo="As tarefas não carregaram"
          descricao="Passaram 10 segundos sem resposta. O que você já tinha salvo continua guardado."
          acao="Tentar de novo"
          aoAgir={() => setTentativa((n) => n + 1)}
        />
      ) : (
        fase === 'esqueleto' && (
          <div className="tarefas-esqueleto">
            {celular ? (
              <Esqueleto tipo="linha" quantidade={4} />
            ) : (
              [0, 1, 2].map((i) => (
                <div key={i} className="tarefas-esqueleto__coluna">
                  <Esqueleto tipo="cartao" />
                  <Esqueleto tipo="linha" quantidade={2} />
                </div>
              ))
            )}
          </div>
        )
      )}
    </div>
  )
}
