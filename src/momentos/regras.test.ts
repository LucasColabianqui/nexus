import { describe, expect, it } from 'vitest'
import { instante } from '../dados/formato'
import { lerJogador, type EventoXp } from '../dados/jogador'
import { estadoInicial } from '../dados/loja'
import { historicoDoXp } from '../modulos/jogador/historico'
import { conquistas, maiorSequencia, momentosEntre, retratoDosMarcos, type RetratoDosMarcos } from './regras'

const AGORA = new Date(instante('2026-11-17', '14:32'))
const base: RetratoDosMarcos = { xpTotal: 1000, nivel: 6, hojeFeitas: 2, hojeTotal: 5, missoesFeitas: 1, missoesTotal: 4, sequencia: 3, recorde: 5, conquistas: ['primeiro-fio'] }
const nomes = (id: string) => ({ foco: 'Foco em blocos' })[id] ?? id

describe('momentos: o que comemorar, do tamanho certo', () => {
  it('XP que entrou sozinho é pequeno', () => {
    expect(momentosEntre(base, { ...base, xpTotal: 1010 }, nomes)).toEqual([{ id: 'm-xp', tipo: 'xp', importancia: 1, titulo: '+10 XP', xp: 10 }])
  })

  it('subir de nível é grande e vem primeiro; o XP não aparece sozinho junto', () => {
    const m = momentosEntre(base, { ...base, xpTotal: 1030, nivel: 7 }, nomes)
    expect(m.map((x) => [x.tipo, x.importancia])).toEqual([['nivel', 3]])
    expect(m[0].titulo).toBe('Nível 7')
  })

  it('meta do dia, missões, conquista e recorde são médios', () => {
    const depois = { ...base, xpTotal: 1050, hojeFeitas: 5, missoesFeitas: 4, sequencia: 6, recorde: 6, conquistas: ['primeiro-fio', 'foco'] }
    const m = momentosEntre(base, depois, nomes)
    expect(m.map((x) => x.tipo)).toEqual(['conquista', 'recorde', 'missoes', 'meta-do-dia'])
    expect(m.every((x) => x.importancia === 2)).toBe(true)
    expect(m[0].titulo).toBe('Conquista: Foco em blocos')
    expect(m[1].titulo).toBe('Novo recorde: 6 dias seguidos')
  })

  it('o que já estava feito não comemora de novo; troca de dados (importar, recomeçar) não comemora', () => {
    const feito = { ...base, hojeFeitas: 5 }
    expect(momentosEntre(feito, { ...feito, xpTotal: 1000 }, nomes)).toEqual([])
    expect(momentosEntre(base, { ...base, xpTotal: 3000, nivel: 12 }, nomes)).toEqual([])
    expect(momentosEntre(base, { ...base, nivel: 2, xpTotal: 100 }, nomes)).toEqual([])
    // Desfazer (o XP volta) não é comemoração.
    expect(momentosEntre(base, { ...base, xpTotal: 990 }, nomes)).toEqual([])
  })
})

describe('sequência e conquistas', () => {
  const ev = (dia: string, xp = 5): EventoXp => ({ em: instante(dia, '10:00'), xp, fonte: 'tarefa' })

  it('a maior sequência conta dias seguidos com XP ganho', () => {
    expect(maiorSequencia([ev('2026-11-01'), ev('2026-11-02'), ev('2026-11-02'), ev('2026-11-03'), ev('2026-11-05'), ev('2026-11-06')])).toBe(3)
    expect(maiorSequencia([ev('2026-11-01', -15)])).toBe(0)
  })

  it('as conquistas saem dos dados do Jogador, com quanto falta', () => {
    const e = estadoInicial('cheio')
    const l = lerJogador(e, AGORA)
    const lista = conquistas(l, e)
    expect(lista.find((c) => c.id === 'nivel-5')).toMatchObject({ alcancada: true, progresso: { feito: 5, meta: 5 } })
    expect(lista.find((c) => c.id === 'nivel-10')).toMatchObject({ alcancada: false })
    expect(lista.find((c) => c.id === 'nivel-10')!.progresso.feito).toBe(l.nivel)
    const r = retratoDosMarcos(l, e, 2, 7)
    expect(r.conquistas).toContain('nivel-5')
    expect(r.nivel).toBe(l.nivel)
  })

  it('o histórico lista os últimos XP, do mais novo, com o nome do item', () => {
    const e = estadoInicial('cheio')
    const h = historicoDoXp(lerJogador(e, AGORA), e, 5)
    expect(h).toHaveLength(5)
    expect(h.every((x) => x.xp !== 0)).toBe(true)
    expect(h.some((x) => x.titulo.includes(': '))).toBe(true)
  })
})
