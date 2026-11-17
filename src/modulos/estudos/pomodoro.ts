import { useEffect } from 'react'
import type { Acao } from '../../dados/acoes'
import {
  BLOCOS_POR_CICLO,
  blocoNoCiclo,
  FOCO_MINIMO_FRACAO,
  FOCO_SEG,
  focoSuficiente,
  minutosDaSessao,
  PAUSA_LONGA_SEG,
  PAUSA_SEG,
  proximoIntervalo,
  type EstadoEstudos,
  type Pomodoro,
  type Revisao,
} from '../../dados/estudos'
import { adicionarDias, agora, dataCurta, isoData, momento, novoId } from '../../dados/formato'
import { useLoja } from '../../dados/loja'
import type { TomToast } from '../../dados/ui'
import { mensagemDaSessao } from './leitura'
import { prepararSom, tocarAviso } from './som'

/** ?pomodoro=rapido (só em desenvolvimento): blocos de 10 s para conferir o fluxo inteiro. */
export function modoRapido(): boolean {
  return import.meta.env.DEV && new URLSearchParams(window.location.search).get('pomodoro') === 'rapido'
}

/**
 * Fins de fase já avisados nesta página: `${sessaoId}#${bloco}#${fase}`. Fica fora do React para valer entre vigias
 * e no StrictMode (que roda os efeitos duas vezes): cada bloco é concluído uma vez só, e o Jogador ganha +5 uma vez só.
 */
const avisados = new Set<string>()
const chave = (p: Pomodoro) => `${p.sessaoId}#${p.bloco}#${p.fase}`

const naTelaDeEstudos = () => window.location.hash.startsWith('#/estudos')

/**
 * Vigia do Pomodoro: quando o foco acaba, conclui o bloco no instante exato (em = terminaEm) e toca o aviso;
 * quando a pausa acaba, toca o aviso. Não conta tempo: agenda um único setTimeout para o fim da fase.
 * Fora da tela de Estudos, avisa também por toast. Monte uma vez só: ela fica no App (vale em qualquer tela).
 */
export function VigiaPomodoro(): null {
  const { estado, despachar } = useLoja()
  const p = estado.estudos.pomodoro
  const som = estado.estudos.som
  useEffect(() => {
    if (!p?.terminaEm) return
    const fim = Date.parse(p.terminaEm)
    const disparar = () => {
      const k = chave(p)
      if (avisados.has(k)) return
      avisados.add(k)
      const n = blocoNoCiclo(p.bloco)
      if (p.fase === 'foco') {
        despachar({ tipo: 'estudos/concluirBloco', sessaoId: p.sessaoId, bloco: p.bloco, materiaId: p.materiaId, em: p.terminaEm! })
        if (som) tocarAviso('fimDoFoco')
        if (!naTelaDeEstudos()) toast(despachar, `Bloco ${n} de ${BLOCOS_POR_CICLO} concluído. Hora da pausa.`, 'sucesso')
      } else {
        if (som) tocarAviso('fimDaPausa')
        if (!naTelaDeEstudos()) toast(despachar, `A pausa acabou. Hora do bloco ${blocoNoCiclo(p.bloco + 1)} de ${BLOCOS_POR_CICLO}.`, 'neutro')
      }
    }
    const falta = fim - agora().getTime()
    if (falta <= 0) {
      disparar()
      return
    }
    const t = window.setTimeout(disparar, falta)
    return () => window.clearTimeout(t)
  }, [p, som, despachar])
  return null
}

function toast(despachar: (a: Acao) => void, mensagem: string, tom: TomToast, desfazer?: Acao) {
  despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), mensagem, tom, acao: desfazer ? { rotulo: 'Desfazer', despachar: desfazer } : undefined } })
}

/** As ações da tela de Estudos, com os toasts e o Desfazer. O instante é sempre o do relógio do app. */
export function useAcoesEstudos() {
  const { estado, despachar } = useLoja()
  const s = estado.estudos
  const p = s.pomodoro
  const em = () => momento(agora())

  return {
    iniciar() {
      if (!s.foco || p) return
      prepararSom()
      despachar({ tipo: 'estudos/iniciarPomodoro', sessaoId: novoId('sessao'), materiaId: s.foco.materiaId, assunto: s.foco.assunto, em: em(), ...(modoRapido() ? { rapido: true } : {}) })
    },
    pausar() {
      despachar({ tipo: 'estudos/pausarPomodoro', em: em() })
    },
    retomar() {
      prepararSom()
      despachar({ tipo: 'estudos/retomarPomodoro', em: em() })
    },
    /** Com o foco mínimo feito, conta o bloco (+5 XP no Jogador); antes disso, encerra o foco sem contar e explica. */
    concluirBloco() {
      if (!p || p.fase !== 'foco') return
      const k = chave(p)
      if (avisados.has(k)) return
      avisados.add(k)
      const t = em()
      if (focoSuficiente(p, t)) {
        despachar({ tipo: 'estudos/concluirBloco', sessaoId: p.sessaoId, bloco: p.bloco, materiaId: p.materiaId, em: t })
        return
      }
      despachar({ tipo: 'estudos/pularParaPausa', sessaoId: p.sessaoId, bloco: p.bloco, em: t })
      const minimo = Math.round((FOCO_SEG * FOCO_MINIMO_FRACAO) / 60)
      toast(despachar, `Bloco interrompido: ele conta a partir de ${minimo} min de foco. O tempo focado entra na sessão.`, 'neutro')
    },
    pular() {
      if (!p || p.fase !== 'foco') return
      const k = chave(p)
      if (avisados.has(k)) return
      avisados.add(k)
      despachar({ tipo: 'estudos/pularParaPausa', sessaoId: p.sessaoId, bloco: p.bloco, em: em() })
    },
    proximoBloco() {
      prepararSom()
      despachar({ tipo: 'estudos/proximoBloco', em: em() })
    },
    encerrar() {
      if (!p) return
      const t = em()
      const minutos = minutosDaSessao(p, t)
      despachar({ tipo: 'estudos/encerrarSessao', em: t })
      toast(despachar, mensagemDaSessao(s, p, minutos), minutos >= 1 ? 'sucesso' : 'neutro', minutos >= 1 ? { tipo: 'estudos/desfazerSessao', sessaoId: p.sessaoId, pomodoro: p } : undefined)
    },
    escolher(materiaId: string) {
      if (s.foco?.materiaId === materiaId) return
      despachar({ tipo: 'estudos/escolherFoco', materiaId })
    },
    fazerRevisao(r: Revisao) {
      const t = em()
      const hoje = isoData(new Date(t))
      const noDia = r.data === hoje
      despachar({ tipo: 'estudos/concluirRevisao', id: r.id, em: t, noDia })
      const prox = proximoIntervalo(r.intervalo)
      const depois = prox ? `A próxima é em ${prox} ${prox === 1 ? 'dia' : 'dias'}, ${dataCurta(adicionarDias(hoje, prox))}.` : 'Ciclo de revisões completo.'
      toast(despachar, `Revisão feita: ${r.tema}. ${depois}`, 'sucesso', { tipo: 'estudos/desfazerRevisao', id: r.id, retrato: r, feitaEm: t, noDia })
    },
    alternarSom(ligado: boolean) {
      if (ligado) prepararSom()
      despachar({ tipo: 'estudos/alternarSom', ligado })
    },
    /** Devolve o erro do nome, ou nada se adicionou. */
    adicionarMateria(nome: string, metaMin: number): string | undefined {
      const igual = s.materias.some((m) => m.nome.trim().toLocaleLowerCase('pt-BR') === nome.toLocaleLowerCase('pt-BR'))
      if (igual) return 'Já existe uma matéria com esse nome.'
      const id = novoId('materia')
      despachar({ tipo: 'estudos/adicionarMateria', materia: { id, nome, metaSemanaMin: metaMin } })
      toast(despachar, `Matéria adicionada: ${nome}.`, 'sucesso', { tipo: 'estudos/removerMateria', id })
      return undefined
    },
  }
}

// ---------------------------------------------------------------- demonstração (?pomodoro=rodando|pausa, só em desenvolvimento)

/**
 * Sessão pronta para as capturas, com os números do Figma: "rodando" é o bloco 2 de 4 com 18:45 (o 1º já concluído);
 * "pausa" é a pausa curta depois do bloco 2 de 4, com 03:10 (encerrar registra 50 min, como no fluxo C).
 */
export function pomodoroDeDemonstracao(tipo: 'rodando' | 'pausa', foco: NonNullable<EstadoEstudos['foco']>, agoraMs: number): Pomodoro {
  const iso = (t: number) => new Date(t).toISOString()
  const min = 60_000
  const base = {
    sessaoId: novoId('sessao'),
    materiaId: foco.materiaId,
    assunto: foco.assunto,
    duracaoFocoSeg: FOCO_SEG,
    duracaoPausaSeg: PAUSA_SEG,
    duracaoPausaLongaSeg: PAUSA_LONGA_SEG,
    bloco: 2,
  }
  if (tipo === 'rodando') {
    const feito = FOCO_SEG - (18 * 60 + 45)
    const inicio = agoraMs - 30 * min - feito * 1000
    return { ...base, iniciadaEm: iso(inicio), blocosEm: [iso(inicio + 25 * min)], focoAcumuladoSeg: FOCO_SEG, fase: 'foco', terminaEm: iso(agoraMs + (18 * 60 + 45) * 1000) }
  }
  const restante = 3 * 60 + 10
  const inicio = agoraMs - (55 * 60 + (PAUSA_SEG - restante)) * 1000
  return {
    ...base,
    iniciadaEm: iso(inicio),
    blocosEm: [iso(inicio + 25 * min), iso(inicio + 55 * min)],
    focoAcumuladoSeg: 2 * FOCO_SEG,
    fase: 'pausa',
    terminaEm: iso(agoraMs + restante * 1000),
    ultimoFoco: 'concluido',
  }
}

let demonstracaoLida = false

/** Lê ?pomodoro=rodando|pausa uma vez por carregamento e tira o parâmetro da URL (o hash fica). */
export function useDemonstracaoPomodoro() {
  const { estado, despachar } = useLoja()
  const foco = estado.estudos.foco
  const ocupado = !!estado.estudos.pomodoro
  useEffect(() => {
    if (!import.meta.env.DEV || demonstracaoLida) return
    const url = new URL(window.location.href)
    const v = url.searchParams.get('pomodoro')
    if (v !== 'rodando' && v !== 'pausa') return
    demonstracaoLida = true
    url.searchParams.delete('pomodoro')
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    if (!foco || ocupado) return
    despachar({ tipo: 'estudos/definirPomodoro', pomodoro: pomodoroDeDemonstracao(v, foco, agora().getTime()) })
  }, [foco, ocupado, despachar])
}
