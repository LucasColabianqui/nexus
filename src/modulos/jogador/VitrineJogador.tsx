import { useState, type ReactNode } from 'react'
import { Botao } from '../../componentes/Botao'
import { MomentoNaTela } from '../../momentos/Momentos'
import type { Momento } from '../../momentos/regras'
import { plataformaDe, type Plataforma } from '../../componentes/plataforma'
import { instante } from '../../dados/formato'
import { lerJogador } from '../../dados/jogador'
import { estadoInicial, reduzir, type Estado } from '../../dados/loja'
import type { Ponto } from '../../ponto'
import { ONo } from './ONo'
import { PainelJogador } from './PainelJogador'
import { JogadorCarregando } from './TelaJogador'
import './jogador.css'

/** O agora do Figma: terça, 17/11, 14:32. A vitrine não anda com o relógio. */
const AGORA = new Date(instante('2026-11-17', '14:32'))
const EM = new Date(instante('2026-11-17', '14:40')).toISOString()

function Caso({ titulo, nota, largura, children }: { titulo: string; nota: string; largura?: number; children: ReactNode }) {
  return (
    <section className="vitrine-jogador__caso">
      <div className="vitrine-jogador__cabecalho">
        <h2 className="t-subtitulo">{titulo}</h2>
        <p className="t-corpo-pequeno texto-2">{nota}</p>
      </div>
      <div className="vitrine-jogador__quadro" style={largura ? { width: `min(${largura}px, 100%)` } : undefined}>
        {children}
      </div>
    </section>
  )
}

/** Estados do Jogador com dados fixos (#/vitrine/jogador). */
export function VitrineJogador({ ponto }: { ponto: Ponto }) {
  const plataforma = plataformaDe(ponto)
  const cheio = estadoInicial('cheio')
  const entregue = reduzir(cheio, { tipo: 'tarefas/concluir', id: 't-fisica', em: EM })
  // 255 XP a mais no histórico: concluir a lista 3 (+10) vira o nível 8.
  const quaseOito: Estado = { ...cheio, jogador: { ...cheio.jogador, xpBase: cheio.jogador.xpBase + 255 } }
  const subiu = reduzir(quaseOito, { tipo: 'tarefas/concluir', id: 't-lista3', em: EM })
  const painel = (e: Estado, p: Plataforma = plataforma) => <PainelJogador leitura={lerJogador(e, AGORA)} plataforma={p} />

  return (
    <div className="vitrine-jogador">
      <Caso
        titulo="Momentos de recompensa"
        nota="Cada um do tamanho da importância (docs/MOVIMENTO.md): o XP sobe do item Jogador do menu; meta do dia, missões, conquista e recorde vêm num cartão no topo; subir de nível mostra o Nó no meio da tela."
      >
        <MomentosDeTeste />
      </Caso>
      <Caso titulo="Semana cheia" nota="Os dados de exemplo (Figma, página 05): nível 7 com 1.240 de 1.500 XP, 2 de 4 missões e o resumo de Física atrasado.">
        {painel(cheio)}
      </Caso>
      <Caso
        titulo="Resumo de Física entregue"
        nota="Concluir a tarefa no Hoje: +5 (fora do prazo), a penalidade some (+15) e a missão 03 fecha (+30). Fica 1.290 de 1.500, sem penalidades."
      >
        {painel(entregue)}
      </Caso>
      <Caso titulo="Subiu de nível" nota="O nível 8 chegou agora: o 7 vira feito na trilha, com a data dele, e a barra recomeça (5 de 1.600). Desfazer a conclusão volta para o 7.">
        {painel(subiu)}
      </Caso>
      <Caso titulo="Celular" nota="Uma coluna: ficha com o Nó de 96, trilha, missões em linhas de 48, penalidades e atributos." largura={390}>
        {painel(cheio, 'celular')}
      </Caso>
      <Caso titulo="Vazio: o Nó acabou de chegar" nota="Sem histórico (?estado=vazio): nível 1, 0 de 900 XP, sem missões até a segunda e sem penalidades.">
        {painel(estadoInicial('vazio'))}
      </Caso>
      <Caso titulo="Carregando" nota="O título aparece na hora; as formas, depois de 300 ms, em superfície 2 e sem brilho.">
        <JogadorCarregando plataforma={plataforma} fase="esqueleto" aoTentarDeNovo={() => undefined} />
      </Caso>
      <Caso titulo="Demorou" nota="Passou de 10 s: o esqueleto vira o Estado vazio de erro, com Tentar de novo.">
        <JogadorCarregando plataforma={plataforma} fase="demorou" aoTentarDeNovo={() => undefined} />
      </Caso>
      <Caso titulo="O Nó" nota="O personagem em 120 (ficha no computador), 96 (celular) e 48. Linha de 2 px em qualquer tamanho; o centro é cobre.">
        <div className="vitrine-jogador__nos">
          <ONo tamanho={120} />
          <ONo tamanho={96} />
          <ONo tamanho={48} />
        </div>
      </Caso>
    </div>
  )
}

const EXEMPLOS: Momento[] = [
  { id: 'v-xp', tipo: 'xp', importancia: 1, titulo: '+10 XP', xp: 10 },
  { id: 'v-dia', tipo: 'meta-do-dia', importancia: 2, titulo: 'Tudo feito por hoje', descricao: 'As 7 tarefas do dia estão concluídas.' },
  { id: 'v-conquista', tipo: 'conquista', importancia: 2, titulo: 'Conquista: Foco em blocos', descricao: 'Ela fica na aba Jogador.' },
  { id: 'v-recorde', tipo: 'recorde', importancia: 2, titulo: 'Novo recorde: 8 dias seguidos', descricao: 'A maior sequência de dias com XP até agora.' },
  { id: 'v-nivel', tipo: 'nivel', importancia: 3, titulo: 'Nível 8', descricao: 'O Nó ficou mais forte. O XP do próximo nível começa agora.', nivel: 8 },
]

/** Botões que mostram cada momento (só na vitrine). */
function MomentosDeTeste() {
  const [atual, setAtual] = useState<Momento | null>(null)
  const [n, setN] = useState(0)
  return (
    <div className="vitrine-jogador__nos">
      {EXEMPLOS.map((m) => (
        <Botao
          key={m.id}
          tipo="secundario"
          onClick={() => {
            setN((x) => x + 1)
            setAtual(m)
          }}
        >
          {m.titulo}
        </Botao>
      ))}
      {atual && <MomentoNaTela key={`${atual.id}-${n}`} momento={atual} aoAcabar={() => setAtual(null)} />}
    </div>
  )
}
