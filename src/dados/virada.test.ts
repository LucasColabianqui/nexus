import { describe, expect, it } from 'vitest'
import { planejado } from '../assistente/tempo'
import { lerHoje } from '../telas/hojeDados'
import { instante } from './formato'
import { estadoInicial, reduzir } from './loja'
import { virarDia, type EstadoTarefas } from './tarefas'

const ONTEM = '2026-11-17'
const HOJE = '2026-11-18'
const EM = new Date(instante(HOJE, '07:00')).toISOString()

/** As tarefas do exemplo (terça, 17/11), com o Hoje guardado como sendo de terça. */
function deOntem(): EstadoTarefas {
  const e = estadoInicial('cheio')
  return { ...e.tarefas, diaDoHoje: ONTEM }
}

describe('virada do dia', () => {
  it('as feitas de ontem saem do Hoje e continuam concluídas; as abertas vêm para hoje sem hora', () => {
    const s = deOntem()
    const doHojeAntes = s.itens.filter((t) => t.paraHoje && !t.removidaEm)
    const { estado, vieram, sairam } = virarDia(s, HOJE, EM)
    expect(estado.diaDoHoje).toBe(HOJE)
    expect(sairam.length).toBe(doHojeAntes.filter((t) => t.etapa === 'concluida').length)
    expect(vieram.length).toBe(doHojeAntes.filter((t) => t.etapa !== 'concluida').length)
    for (const t of sairam) {
      const depois = estado.itens.find((x) => x.id === t.id)!
      expect(depois).toMatchObject({ paraHoje: false, etapa: 'concluida', feitaEm: t.feitaEm })
    }
    for (const t of vieram) {
      const depois = estado.itens.find((x) => x.id === t.id)!
      expect(depois.paraHoje).toBe(true)
      expect(depois.hora).toBeUndefined()
      expect(depois.eventoId).toBeUndefined()
      // O prazo não muda: atrasada continua atrasada (e a penalidade do Jogador também).
      expect(depois.prazo).toBe(t.prazo)
    }
  })

  it('as feitas param de contar no planejado e a lista do Hoje fica só com as abertas', () => {
    const e = estadoInicial('cheio')
    const virado = reduzir({ ...e, tarefas: deOntem() }, { tipo: 'tarefas/virarDia', hoje: HOJE, em: EM })
    const h = lerHoje(virado, new Date(EM))
    expect(h.feitas).toHaveLength(0)
    expect(h.planejadoMin).toBe(h.faltaMin)
    expect(planejado(virado, HOJE, HOJE)).toBe(h.pendentes.concat(h.agora ? [h.agora] : []).reduce((s, t) => s + (t.duracaoMin ?? 0), 0))
  })

  it('o bloco que estava correndo fica pausado com o que faltava', () => {
    const s = deOntem()
    const id = s.itens.find((t) => t.paraHoje && t.etapa !== 'concluida')!.id
    const termina = new Date(instante(HOJE, '07:10')).toISOString()
    const comBloco = { ...s, itens: s.itens.map((t) => (t.id === id ? { ...t, etapa: 'andamento' as const, bloco: { terminaEm: termina } } : t)) }
    const depois = virarDia(comBloco, HOJE, EM).estado.itens.find((t) => t.id === id)!
    expect(depois.bloco).toEqual({ restanteSeg: 600 })
    // Bloco que já tinha acabado ontem: começa inteiro (a duração da tarefa).
    const acabou = { ...s, itens: s.itens.map((t) => (t.id === id ? { ...t, etapa: 'andamento' as const, bloco: { terminaEm: new Date(instante(ONTEM, '20:00')).toISOString() } } : t)) }
    const t = virarDia(acabou, HOJE, EM).estado.itens.find((x) => x.id === id)!
    expect(t.bloco).toEqual({ restanteSeg: (t.duracaoMin ?? 25) * 60 })
  })

  it('no mesmo dia não muda nada; sem o dia guardado, só tira as feitas de dias anteriores', () => {
    const s = deOntem()
    const mesmo = { ...s, diaDoHoje: HOJE }
    expect(virarDia(mesmo, HOJE, EM).estado).toBe(mesmo)
    const semDia: EstadoTarefas = { itens: s.itens }
    const r = virarDia(semDia, HOJE, EM)
    expect(r.vieram).toEqual([])
    expect(r.estado.diaDoHoje).toBe(HOJE)
    // As abertas ficam como estavam (podem ser o plano de hoje).
    const aberta = s.itens.find((t) => t.paraHoje && t.hora && t.etapa !== 'concluida')!
    expect(r.estado.itens.find((t) => t.id === aberta.id)!.hora).toBe(aberta.hora)
  })

  it('as outras ações não perdem o dia guardado', () => {
    const e = estadoInicial('cheio')
    const virado = reduzir({ ...e, tarefas: deOntem() }, { tipo: 'tarefas/virarDia', hoje: HOJE, em: EM })
    const id = virado.tarefas.itens.find((t) => t.paraHoje && t.etapa !== 'concluida')!.id
    const depois = reduzir(virado, { tipo: 'tarefas/concluir', id, em: EM })
    expect(depois.tarefas.diaDoHoje).toBe(HOJE)
  })
})
