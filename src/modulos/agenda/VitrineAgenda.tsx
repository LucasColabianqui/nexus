import { useMemo, useState, type ReactNode } from 'react'
import { responder } from '../../assistente/simulador'
import { plataformaDe } from '../../componentes/plataforma'
import { estadoInicial, ProvedorLoja, reduzir, type Estado } from '../../dados/loja'
import type { Ponto } from '../../ponto'
import { itensDaGrade, itensPropostos, type ItemDaAgenda } from './agendaDados'
import { DetalheItem } from './DetalheItem'
import { FormEvento } from './FormEvento'
import { Grade } from './Grade'
import { TelaAgenda } from './TelaAgenda'
import './agenda.css'

/** O "agora" do Figma: terça, 17/11/2026, 14:32 em Recife. */
const AGORA = new Date(Date.UTC(2026, 10, 17, 17, 32))
const HOJE = '2026-11-17'
const AGORA_MIN = 14 * 60 + 32
const h = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3))

function item(tipo: ItemDaAgenda['tipo'], titulo: string, data: string, ini: string, fim: string, extra: Partial<ItemDaAgenda> = {}): ItemDaAgenda {
  const origem: ItemDaAgenda['origem'] = tipo === 'tarefa' ? 'tarefas' : tipo === 'proposta' ? 'assistente' : 'google'
  return { chave: `${data}-${ini}-${titulo}`, tipo, titulo, data, inicio: h(ini), fim: h(fim), origem, numeroProposta: tipo === 'proposta' ? 4 : undefined, ...extra }
}

/** Todos os tipos e tamanhos de bloco, em três dias fixos. */
const BLOCOS: ItemDaAgenda[] = [
  item('evento', 'Aula de Cálculo II', '2026-11-16', '09:00', '11:00', { local: 'Sala A3' }),
  item('evento', 'Dentista', '2026-11-16', '14:00', '15:00', { origem: 'nexus', local: 'Clínica Boa Vista' }),
  item('tarefa', 'Ligar para o banco', '2026-11-16', '16:00', '16:15', { area: 'Casa' }),
  item('tarefa', 'Pagar a conta de luz', '2026-11-16', '17:00', '17:30', { area: 'Casa' }),
  item('tarefa', 'Revisar lista 3 de Cálculo II', HOJE, '08:00', '09:30', { area: 'Cálculo II' }),
  item('evento', 'Reunião com a Ana', HOJE, '14:30', '15:30'),
  item('evento', 'Plantão de dúvidas de Cálculo', HOJE, '16:00', '17:00', { local: 'Sala B12' }),
  item('proposta', 'Ler capítulo 4 de Algoritmos', HOJE, '19:30', '20:15', { area: 'Algoritmos' }),
  item('evento', 'Reunião com a Ana', '2026-11-18', '10:00', '11:00'),
  item('tarefa', 'Estudar Algoritmos', '2026-11-18', '10:00', '11:00', { area: 'Algoritmos' }),
  item('evento', 'Estágio', '2026-11-18', '14:00', '18:00'),
  item('proposta', 'Estudar para a prova de Física II', '2026-11-18', '14:30', '15:15', { area: 'Física II' }),
  item('tarefa', 'Texto da seção Sobre', '2026-11-18', '16:00', '16:30', { area: 'Site da padaria' }),
]

/** "Monte meu dia." respondido pelo simulador e com a decisão tomada: a proposta aberta aparece tracejada. */
function estadoComProposta(): Estado {
  const em = AGORA.toISOString()
  let e = estadoInicial('cheio')
  e = reduzir(e, { tipo: 'assistente/enviar', mensagem: { id: 'vit-agenda-voce', autor: 'voce', tipo: 'texto', texto: 'Monte meu dia.', em } })
  e = reduzir(e, { tipo: 'assistente/responder', ...responder(e, 'Monte meu dia.', AGORA, 'vit-agenda') })
  const p = e.assistente.propostas.at(-1)
  for (const d of p?.decisoes ?? []) e = reduzir(e, { tipo: 'assistente/decidir', propostaId: p!.id, decisaoId: d.id, opcaoId: d.opcoes[0].id })
  return e
}

function Caso({ titulo, largura, children }: { titulo: string; largura?: number; children: ReactNode }) {
  return (
    <figure className="vitrine-agenda__caso" style={largura ? { width: `min(${largura}px, 100%)` } : undefined}>
      <figcaption className="t-legenda texto-3">{titulo}</figcaption>
      {children}
    </figure>
  )
}

/**
 * Vitrine (#/vitrine/agenda): os blocos em todos os tipos e tamanhos, a semana com uma proposta aberta,
 * o dia do celular, o detalhe de cada origem, o Novo evento e os estados Sem conexão e Carregando. Dados fixos.
 */
export function VitrineAgenda({ ponto }: { ponto: Ponto }) {
  const plataforma = plataformaDe(ponto)
  const comProposta = useMemo(estadoComProposta, [])
  const propostas = useMemo(() => itensPropostos(comProposta, HOJE), [comProposta])
  const semana = ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22']
  const [escolhido, setEscolhido] = useState<ItemDaAgenda>(BLOCOS[0])

  return (
    <div className="vitrine-agenda">
      <header className="vitrine-agenda__cabecalho">
        <h1 className="t-display">Agenda · vitrine</h1>
        <p className="t-corpo texto-2">
          Terça, 17/11, 14:32. Grade das 08 às 21h a 52 px por hora; blocos de até 1 h sem o horário; o alvo nunca fica abaixo de 44 px (o de 15 min desenha 22 px, com o título dentro). Clique num bloco para ver o detalhe.
        </p>
      </header>

      <section className="vitrine-agenda__secao">
        <h2 className="t-subtitulo">Agenda/Bloco: Evento, Evento do Nexus, Tarefa e Proposta</h2>
        <div className="vitrine-agenda__lado">
          <Caso titulo="Três dias: 2 h, 1 h, 15 e 30 min, lado a lado e o agora" largura={720}>
            <Grade dias={semana.slice(0, 3)} itensDe={(d) => BLOCOS.filter((b) => b.data === d)} hoje={HOJE} agoraMin={AGORA_MIN} rotulo="Blocos de exemplo" aoAbrir={setEscolhido} />
          </Caso>
          <Caso titulo={`Detalhe: ${escolhido.titulo}`} largura={420}>
            <div className="vitrine-agenda__painel">
              <h3 className="t-subtitulo">{escolhido.titulo}</h3>
              <DetalheItem item={escolhido} plataforma={plataforma} aoEditar={() => {}} aoExcluir={() => {}} aoVerProposta={() => {}} />
            </div>
          </Caso>
        </div>
      </section>

      <section className="vitrine-agenda__secao">
        <h2 className="t-subtitulo">Semana com o “Monte meu dia” aberto (propostas tracejadas)</h2>
        <Caso titulo="Dados de exemplo + proposta do simulador, com a decisão tomada (ainda sem Confirmar)">
          <Grade dias={semana} itensDe={(d) => itensDaGrade(comProposta, d, HOJE, propostas)} hoje={HOJE} agoraMin={AGORA_MIN} rotulo="Semana com proposta" aoAbrir={setEscolhido} />
        </Caso>
      </section>

      <section className="vitrine-agenda__secao">
        <h2 className="t-subtitulo">Dia (celular) e detalhe de cada origem</h2>
        <div className="vitrine-agenda__lado">
          <Caso titulo="Dia · terça, 17/11" largura={358}>
            <Grade dias={[HOJE]} itensDe={(d) => itensDaGrade(comProposta, d, HOJE)} hoje={HOJE} agoraMin={AGORA_MIN} rotulo="Dia de exemplo" aoAbrir={setEscolhido} />
          </Caso>
          <div className="vitrine-agenda__coluna">
            {BLOCOS.filter((b) => ['Reunião com a Ana', 'Dentista', 'Revisar lista 3 de Cálculo II', 'Ler capítulo 4 de Algoritmos'].includes(b.titulo))
              .filter((b, i, todos) => todos.findIndex((x) => x.titulo === b.titulo) === i)
              .map((b) => (
                <Caso key={b.chave} titulo={b.tipo === 'evento' ? (b.origem === 'google' ? 'Evento do Google (só leitura)' : 'Evento do Nexus') : b.tipo === 'tarefa' ? 'Tarefa com hora' : 'Proposta do assistente'} largura={420}>
                  <div className="vitrine-agenda__painel">
                    <h3 className="t-subtitulo">{b.titulo}</h3>
                    <DetalheItem item={b} plataforma={plataforma} aoEditar={() => {}} aoExcluir={() => {}} aoVerProposta={() => {}} />
                  </div>
                </Caso>
              ))}
          </div>
        </div>
      </section>

      <section className="vitrine-agenda__secao">
        <h2 className="t-subtitulo">Novo evento (só no Nexus)</h2>
        <div className="vitrine-agenda__lado">
          <Caso titulo="Padrão: o dia em foco, na próxima hora cheia" largura={420}>
            <div className="vitrine-agenda__painel">
              <FormEvento modo="criar" plataforma={plataforma} inicial={{ titulo: '', data: HOJE, inicio: '15:00', fim: '16:00', comFim: false, local: '' }} aoSalvar={() => {}} aoCancelar={() => {}} focoInicial={false} />
            </div>
          </Caso>
          <Caso titulo="Erros: sem nome e com o fim antes do início" largura={420}>
            <div className="vitrine-agenda__painel">
              <FormEvento modo="criar" plataforma={plataforma} inicial={{ titulo: ' ', data: HOJE, inicio: '16:00', fim: '15:00', comFim: true, local: '' }} aoSalvar={() => {}} aoCancelar={() => {}} validarAoAbrir focoInicial={false} />
            </div>
          </Caso>
        </div>
      </section>

      <section className="vitrine-agenda__secao">
        <h2 className="t-subtitulo">Sem conexão (?estado=erro) e Carregando</h2>
        <div className="vitrine-agenda__lado">
          <Caso titulo="Google Calendar sem resposta desde 13:10" largura={720}>
            <ProvedorLoja demo="erro">
              <TelaAgenda ponto={ponto} />
            </ProvedorLoja>
          </Caso>
          <Caso titulo="Carregando" largura={720}>
            <ProvedorLoja demo="carregando">
              <TelaAgenda ponto={ponto} />
            </ProvedorLoja>
          </Caso>
        </div>
      </section>
    </div>
  )
}
