import type { ReactNode } from 'react'
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina'
import { plataformaDe } from '../../componentes/plataforma'
import { Segmentado } from '../../componentes/Segmentado'
import type { Proposta } from '../../dados/assistente'
import { estadoInicial, type Estado } from '../../dados/loja'
import type { Ponto } from '../../ponto'
import { agrupar, filtrar, FILTROS, folioAlertas, lerAlertas, type Filtro } from './leitura'
import { AvisoAgendaAlertas, ErroAlertas, EsqueletoAlertas, ListaAlertas, SemAlertas } from './Partes'
import './alertas.css'

/** Terça, 17/11/2026, 14:32 em Recife: o "agora" do Figma. */
const AGORA = new Date(Date.UTC(2026, 10, 17, 17, 32))
const HOJE = '2026-11-17'

/** Depois do "Monte meu dia" confirmado às 14:32: a Proposta nº 14 aplicada entra em Hoje. */
const PROPOSTA: Proposta = {
  id: 'p-vitrine',
  numero: 14,
  pedido: 'Monte meu dia.',
  resumo: '3 mudanças na sua terça',
  estado: 'aplicada',
  alteracoes: [],
  decisoes: [],
  removidas: [],
  criadaEm: '2026-11-17T17:31:00.000Z',
  aplicadaEm: '2026-11-17T17:32:00.000Z',
}
/**
 * Os estados da vitrine, montados só quando ela abre (não na importação do módulo): montar os dados de exemplo lê
 * parâmetros da URL (?acesso=) que o main.tsx ainda precisa ver para saber se a carga é de demonstração.
 */
let estados: { BASE: Estado; COM_PROPOSTA: Estado; TUDO_LIDO: Estado; SO_EVENTOS: Estado; VAZIO: Estado } | null = null
function estadosDaVitrine() {
  if (estados) return estados
  const BASE = estadoInicial('cheio')
  estados = {
    BASE,
    COM_PROPOSTA: { ...BASE, assistente: { ...BASE.assistente, propostas: [PROPOSTA] } },
    TUDO_LIDO: { ...BASE, alertas: { lidos: lerAlertas(BASE, AGORA).todos.map((a) => a.id) } },
    SO_EVENTOS: { ...BASE, tarefas: { itens: [] }, estudos: { ...BASE.estudos, materias: [] }, financas: { ...BASE.financas, lancamentos: BASE.financas.lancamentos.filter((l) => l.id !== 'l-fatura') } },
    VAZIO: estadoInicial('vazio'),
  }
  return estados
}

const nada = () => {}

function Secao({ titulo, nota, children }: { titulo: string; nota: string; children: ReactNode }) {
  return (
    <section className="vitrine-alertas__secao">
      <div className="vitrine-alertas__nota">
        <h2 className="t-subtitulo">{titulo}</h2>
        <p className="t-corpo-pequeno texto-2">{nota}</p>
      </div>
      {children}
    </section>
  )
}

function Caso({ legenda, celular, children }: { legenda: string; celular?: boolean; children: ReactNode }) {
  return (
    <figure className={`vitrine-alertas__caso${celular ? ' vitrine-alertas__caso--celular alertas--celular' : ''}`}>
      <figcaption className="t-legenda texto-3">{legenda}</figcaption>
      {children}
    </figure>
  )
}

/** A tela montada com um estado fixo, sem a loja: cabeçalho, filtro e lista (ou o vazio do filtro). */
function Tela({ estado, filtro = 'todos', celular, ponto }: { estado: Estado; filtro?: Filtro; celular: boolean; ponto: Ponto }) {
  const leitura = lerAlertas(estado, AGORA)
  const grupos = agrupar(filtrar(leitura.todos, filtro), HOJE)
  const plataforma = celular ? 'celular' : plataformaDe(ponto)
  return (
    <div className={`alertas alertas--${celular ? 'celular' : 'desktop'}`}>
      <CabecalhoPagina titulo="Alertas" folio={folioAlertas(leitura, celular)} plataforma={plataforma} />
      {leitura.todos.length > 0 && <Segmentado opcoes={FILTROS} valor={filtro} aoMudar={nada} rotulo="Mostrar alertas (vitrine)" plataforma={plataforma} />}
      <div className="alertas__coluna">
        {grupos.length > 0 ? <ListaAlertas grupos={grupos} aoAbrir={nada} /> : <SemAlertas filtro={filtro} total={leitura.todos.length} aoVoltar={nada} aoVerTodos={nada} />}
      </div>
    </div>
  )
}

/** Alertas em todos os estados, com os dados de exemplo fixos na terça, 17/11, 14:32 (#/vitrine/alertas). */
export function VitrineAlertas({ ponto }: { ponto: Ponto }) {
  const { BASE, COM_PROPOSTA, TUDO_LIDO, SO_EVENTOS, VAZIO } = estadosDaVitrine()
  return (
    <div className="vitrine-alertas">
      <header className="vitrine-alertas__nota">
        <h1 className="t-titulo">Alertas · vitrine</h1>
        <p className="t-corpo-pequeno texto-2">
          Os alertas saem dos dados de exemplo, por regras: a fatura de R$ 860,00 em 25/11, a prova de Física II na sexta, o resumo de Física atrasado e
          os envelopes de Transporte e Lazer (esses dois já lidos). Não lido: título em peso 600 e o nó cheio no ícone.
        </p>
      </header>

      <Secao titulo="Lista" nota="Agrupada em Hoje e Esta semana (os 6 dias antes). Os lembretes chegam no resumo das 09:00; nos outros dias, a hora vira o dia da semana.">
        <div className="vitrine-alertas__grade">
          <Caso legenda="Dados de exemplo (3 não lidos · 5 nesta semana)">
            <Tela estado={BASE} celular={false} ponto={ponto} />
          </Caso>
          <Caso legenda="Depois da Proposta nº 14 aplicada">
            <Tela estado={COM_PROPOSTA} celular={false} ponto={ponto} />
          </Caso>
        </div>
      </Secao>

      <Secao titulo="Filtros" nota="Não lidos mostra só o que falta ver; Lembretes, só o que tem data para agir (contas, provas e tarefas atrasadas).">
        <div className="vitrine-alertas__grade">
          <Caso legenda="Não lidos">
            <Tela estado={BASE} filtro="naoLidos" celular={false} ponto={ponto} />
          </Caso>
          <Caso legenda="Lembretes">
            <Tela estado={BASE} filtro="lembretes" celular={false} ponto={ponto} />
          </Caso>
        </div>
      </Secao>

      <Secao titulo="Vazios" nota="Sem nada na semana: Nada novo, com a volta ao Hoje. Filtro sem resultado: Tudo lido ou Nenhum lembrete, com Ver todos.">
        <div className="vitrine-alertas__grade">
          <Caso legenda="Nada novo (?estado=vazio)">
            <Tela estado={VAZIO} celular={false} ponto={ponto} />
          </Caso>
          <Caso legenda="Não lidos · tudo lido">
            <Tela estado={TUDO_LIDO} filtro="naoLidos" celular={false} ponto={ponto} />
          </Caso>
          <Caso legenda="Lembretes · nenhum">
            <Tela estado={SO_EVENTOS} filtro="lembretes" celular={false} ponto={ponto} />
          </Caso>
        </div>
      </Secao>

      <Secao titulo="Carregando e erros" nota="Esqueleto em superfície 2 depois de 300 ms; passou de 10 s, o erro com Tentar de novo. Agenda sem resposta: aviso no topo, com a hora do que estava salvo.">
        <div className="vitrine-alertas__grade">
          <Caso legenda="Carregando">
            <div className="alertas">
              <CabecalhoPagina titulo="Alertas" folio="carregando…" plataforma={plataformaDe(ponto)} />
              <EsqueletoAlertas celular={false} />
            </div>
          </Caso>
          <Caso legenda="Demorou (passou de 10 s)">
            <div className="alertas">
              <CabecalhoPagina titulo="Alertas" plataforma={plataformaDe(ponto)} />
              <div className="alertas__coluna">
                <ErroAlertas aoTentar={nada} />
              </div>
            </div>
          </Caso>
          <Caso legenda="Erro de integração (?estado=erro)">
            <AvisoAgendaAlertas salvoAs="13:10" desconectada={false} aoAbrirAgenda={nada} />
          </Caso>
        </div>
      </Secao>

      <Secao titulo="Celular" nota="Aberta pelo sino do Hoje e pelo Mais. Título em 22 px, fólio curto e linhas de 48 px.">
        <div className="vitrine-alertas__grade">
          <Caso legenda="Celular 390" celular>
            <Tela estado={BASE} celular ponto="celular" />
          </Caso>
          <Caso legenda="Celular 390 · depois da proposta" celular>
            <Tela estado={COM_PROPOSTA} celular ponto="celular" />
          </Caso>
        </div>
      </Secao>
    </div>
  )
}
