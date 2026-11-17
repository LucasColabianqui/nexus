import type { ReactNode } from 'react'
import { EstadoVazio, Esqueleto } from '../../componentes/Estados'
import { plataformaDe } from '../../componentes/plataforma'
import { estudosDeExemplo, provasMarcadas, proximasRevisoes, type EstadoEstudos, type Pomodoro } from '../../dados/estudos'
import { instante, novoId } from '../../dados/formato'
import { agendaDeExemplo } from '../../dados/agenda'
import { useLoja } from '../../dados/loja'
import type { Ponto } from '../../ponto'
import { contextoRevisao, filaDepois, vistaDoPomodoro } from './leitura'
import { CartaoPomodoro, CartaoProva, FilaDepois, LinhaRevisao, ListaMaterias, SeletorMateria, type AcoesCartaoPomodoro } from './Partes'
import { pomodoroDeDemonstracao } from './pomodoro'
import { Timer } from './Timer'
import './estudos.css'

/** O "agora" da vitrine: terça, 17/11, 14:32 (fixo, para os textos não mudarem). */
const AGORA = instante('2026-11-17', '14:32')
const HOJE = '2026-11-17'
const iso = (t: number) => new Date(t).toISOString()

const base = estudosDeExemplo('cheio')
const foco = base.foco!
const com = (pomodoro: Pomodoro | null, extra: Partial<EstadoEstudos> = {}): EstadoEstudos => ({ ...base, pomodoro, ...extra })

const rodando = pomodoroDeDemonstracao('rodando', foco, AGORA)
const pausa = pomodoroDeDemonstracao('pausa', foco, AGORA)
const ESTADOS: { titulo: string; nota?: string; estado: EstadoEstudos; rapido?: boolean; comPular?: boolean }[] = [
  { titulo: 'Parado', nota: 'Escolha da matéria e Iniciar Pomodoro (o Primário no computador).', estado: com(null) },
  { titulo: 'Rodando', nota: 'O nó cobre na ponta do anel. Na tela do Pomodoro aparece também "Pular para a pausa".', estado: com(rodando), comPular: true },
  { titulo: 'Pausado', nota: 'Nó vazado; Retomar no lugar de Pausar.', estado: com({ ...rodando, terminaEm: undefined, restanteSeg: 18 * 60 + 45 }) },
  { titulo: 'Pausa curta (fluxo C3)', nota: 'Nó tracejado e a sugestão; Encerrar sessão registra 50 min.', estado: com(pausa) },
  { titulo: 'A pausa acabou', nota: 'O aviso sonoro toca; o próximo bloco espera você.', estado: com({ ...pausa, terminaEm: iso(AGORA - 1000) }) },
  { titulo: 'Bloco interrompido', nota: '"Pular para a pausa": o tempo conta, o bloco não (sem XP).', estado: com({ ...pausa, blocosEm: pausa.blocosEm.slice(0, 1), ultimoFoco: 'interrompido' }) },
  { titulo: 'Pausa longa', nota: 'Depois do 4º bloco do ciclo: 15 min.', estado: com({ ...pausa, bloco: 4, blocosEm: [...pausa.blocosEm, iso(AGORA - 33 * 60_000), iso(AGORA - 3 * 60_000)], terminaEm: iso(AGORA + 12 * 60_000) }) },
  {
    titulo: 'Sem revisão pendente',
    nota: 'Na volta da pausa, o próximo bloco.',
    estado: com(pausa, { revisoes: base.revisoes.map((r) => (r.data === HOJE ? { ...r, data: '2026-11-25' } : r)) }),
  },
  { titulo: 'Modo rápido (?pomodoro=rapido)', nota: 'Só em desenvolvimento: blocos de 10 s.', estado: com(null), rapido: true },
]

function Bloco({ titulo, nota, largo, children }: { titulo: string; nota?: string; largo?: boolean; children: ReactNode }) {
  return (
    <section className="vitrine-estudos__bloco" style={largo ? { gridColumn: '1 / -1' } : undefined}>
      <h2 className="t-subtitulo">{titulo}</h2>
      {nota && <p className="t-corpo-pequeno texto-2">{nota}</p>}
      {children}
    </section>
  )
}

/** Estados do módulo com dados fixos, em #/vitrine/estudos. Os botões só avisam: na vitrine nada muda. */
export function VitrineEstudos({ ponto }: { ponto: Ponto }) {
  const { despachar } = useLoja()
  const plataforma = plataformaDe(ponto)
  const avisar = () => despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), mensagem: 'Na vitrine nada muda.', tom: 'neutro' } })
  const acoes: AcoesCartaoPomodoro = { aoIniciar: avisar, aoPausar: avisar, aoRetomar: avisar, aoConcluirBloco: avisar, aoPular: avisar, aoProximoBloco: avisar, aoEncerrar: avisar }
  const eventos = agendaDeExemplo('cheio').eventos
  const [prova] = provasMarcadas(base, eventos, AGORA)
  const materias = base.materias.map((m, i) => ({ id: m.id, nome: m.nome, metaMin: m.metaSemanaMin, feitoMin: [240, 330, 120, 60][i] }))
  const hoje = base.revisoes.filter((r) => r.data === HOJE)
  const atrasada = { ...hoje[1], id: 'r-atrasada', data: '2026-11-15' }

  return (
    <div className="vitrine-estudos">
      <header>
        <h1 className="t-display">Vitrine · Estudos</h1>
        <p className="t-numero-p texto-2">terça, 17/11, 14:32 · dados fixos</p>
      </header>

      <Bloco titulo="Timer" nota="Parado, Rodando, Pausado, Pausa e Concluído, em Grande (240) e Compacto (64)." largo>
        <div className="vitrine-estudos__linha">
          <Timer estado="parado" restanteSeg={1500} totalSeg={1500} legenda="foco · pronto para começar" />
          <Timer estado="rodando" restanteSeg={1125} totalSeg={1500} legenda="foco · bloco 2 de 4" />
          <Timer estado="pausado" restanteSeg={1125} totalSeg={1500} legenda="pausado" />
          <Timer estado="pausa" restanteSeg={180} totalSeg={300} legenda="pausa curta" />
          <Timer estado="concluido" restanteSeg={1500} totalSeg={1500} legenda="bloco concluído" />
        </div>
        <div className="vitrine-estudos__linha">
          <Timer compacto estado="parado" restanteSeg={1500} totalSeg={1500} />
          <Timer compacto estado="rodando" restanteSeg={1125} totalSeg={1500} />
          <Timer compacto estado="pausado" restanteSeg={1125} totalSeg={1500} />
          <Timer compacto estado="pausa" restanteSeg={180} totalSeg={300} />
          <Timer compacto estado="concluido" restanteSeg={1500} totalSeg={1500} />
        </div>
      </Bloco>

      {ESTADOS.map((e) => {
        const vista = vistaDoPomodoro(e.estado, AGORA, e.rapido)!
        return (
          <Bloco key={e.titulo} titulo={`Pomodoro · ${e.titulo}`} nota={e.nota}>
            <CartaoPomodoro
              vista={vista}
              comPular={e.comPular}
              seletor={<SeletorMateria materias={base.materias} valor={foco.materiaId} aoMudar={avisar} plataforma={plataforma} />}
              {...acoes}
            />
            <FilaDepois itens={filaDepois(e.estado, AGORA)} />
          </Bloco>
        )
      })}

      <Bloco titulo="Próxima prova" nota="A contagem vem da Agenda; o simulado cronometrado é da v1.1.">
        <CartaoProva prova={prova} />
        <CartaoProva prova={{ ...prova, dias: 1 }} />
        <CartaoProva prova={{ ...prova, dias: 0 }} avisoAgenda="Data salva às 13:10: pode ter mudado" />
        <CartaoProva />
      </Bloco>

      <Bloco titulo="Matérias e revisões" nota="Meta de horas da semana (Progresso/Barra sempre Normal: passar da meta não é ruim).">
        <ListaMaterias materias={[...materias, { id: 'm-meta', nome: 'Meta cumprida', metaMin: 180, feitoMin: 200 }]} />
        <section className="estudos__secao">
          <ul>
            <LinhaRevisao revisao={hoje[0]} contexto={contextoRevisao(base, hoje[0])} hoje={HOJE} aoFazer={avisar} />
            <LinhaRevisao revisao={atrasada} contexto={contextoRevisao(base, atrasada)} hoje={HOJE} aoFazer={avisar} />
            {proximasRevisoes(base, HOJE)
              .slice(0, 2)
              .map((r) => (
                <LinhaRevisao key={r.id} revisao={r} contexto={contextoRevisao(base, r)} hoje={HOJE} />
              ))}
          </ul>
        </section>
      </Bloco>

      <Bloco titulo="Estados" nota="Sem matérias (?estado=vazio), Flashcards da v1.1 e Carregando.">
        <EstadoVazio
          tipo="vazio"
          titulo="Nenhuma matéria ainda"
          descricao="Cadastre uma disciplina, curso ou livro com a meta de horas da semana. O Pomodoro, as revisões e as provas se organizam a partir dela."
          acao="Adicionar matéria"
          aoAgir={avisar}
        />
        <EstadoVazio tipo="vazio" titulo="Flashcards chegam na v1.1" descricao="Cartões de pergunta e resposta, com caixas de repetição." />
        <Esqueleto tipo="cartao" />
      </Bloco>
    </div>
  )
}
