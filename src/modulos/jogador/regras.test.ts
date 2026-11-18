import { describe, expect, it } from 'vitest'
import type { Acao } from '../../dados/acoes'
import type { Lancamento } from '../../dados/financas'
import { adicionarDias, instante } from '../../dados/formato'
import { custoDoNivel, gerarSemana, lerJogador, limiarDoNivel, nivelDoXp, numeroDaSemana, reduzirJogador, virarSemana } from '../../dados/jogador'
import { estadoInicial, reduzir, type Estado } from '../../dados/loja'
import type { Tarefa } from '../../dados/tarefas'

const HOJE = '2026-11-17'
const AGORA = new Date(instante(HOJE, '14:32'))
const EM = new Date(instante(HOJE, '14:40')).toISOString()

const ler = (e: Estado, agora = AGORA) => lerJogador(e, agora)
const aplicar = (e: Estado, ...acoes: Acao[]) => acoes.reduce(reduzir, e)
const retrato = (e: Estado, ...ids: string[]) => e.tarefas.itens.filter((t) => ids.includes(t.id))

function tarefa(p: Partial<Tarefa> & Pick<Tarefa, 'id'>): Tarefa {
  return { versao: 1, titulo: `Tarefa ${p.id}`, area: 'Casa', etapa: 'pendente', paraHoje: false, subtarefas: [], criadaPor: 'voce', criadaEm: EM, ...p }
}

function gasto(id: string, p: Partial<Lancamento> = {}): Lancamento {
  return { id, versao: 1, descricao: 'Mercado', categoria: 'Mercado', valorCentavos: -4500, data: HOJE, hora: '14:35', origem: 'voz', ...p }
}

/** Soma XP à base do histórico (para testar perto da virada de nível). */
const comBase = (e: Estado, mais: number): Estado => ({ ...e, jogador: { ...e.jogador, xpBase: e.jogador.xpBase + mais } })

describe('nível', () => {
  it('passar do nível n para o n+1 custa 800 + 100·n', () => {
    expect(custoDoNivel(7)).toBe(1500)
    expect(limiarDoNivel(1)).toBe(0)
    expect(limiarDoNivel(2)).toBe(900)
    expect(limiarDoNivel(8) - limiarDoNivel(7)).toBe(1500)
    expect(nivelDoXp(899)).toBe(1)
    expect(nivelDoXp(900)).toBe(2)
    expect(nivelDoXp(limiarDoNivel(8) - 1)).toBe(7)
    expect(nivelDoXp(limiarDoNivel(8))).toBe(8)
  })

  it('17/11/2026 é da semana 47', () => {
    expect(numeroDaSemana(HOJE)).toBe(47)
    expect(numeroDaSemana('2026-01-01')).toBe(1)
  })
})

describe('dados de exemplo (Figma, Jogador)', () => {
  it('nível 7 com 1.240 de 1.500 XP, 2 de 4 missões e a penalidade do resumo de Física', () => {
    const l = ler(estadoInicial('cheio'))
    expect(l.manchete).toBe('Semana 47: o Nó segura a terça.')
    expect([l.nivel, l.xpNoNivel, l.custo, l.faltam, l.sequencia]).toEqual([7, 1240, 1500, 260, 6])
    expect(l.trilha.map((m) => [m.nivel, m.estado, m.legenda])).toEqual([
      [5, 'feito', '02/10'],
      [6, 'feito', '28/10'],
      [7, 'agora', 'agora'],
      [8, 'proximo', '260 XP'],
      [9, 'proximo', ''],
    ])
    expect(l.missoes.map((m) => [m.numero, m.titulo, m.xp, m.feita])).toEqual([
      [1, 'Missão 01: sobreviver à segunda-feira', 50, true],
      [2, 'Lavar a louça antes que ela crie consciência', 10, true],
      [3, 'Entregar o resumo de Física antes que vire lenda', 30, false],
      [4, 'Ler 20 min por 5 dias seguidos', 40, false],
    ])
    expect(l.penalidades).toEqual([{ tarefaId: 't-fisica', titulo: 'Resumo de Física atrasado', dias: 2, xp: 15 }])
    expect(l.atributos.map((a) => [a.nome, a.valor, a.naSemana])).toEqual([
      ['Foco', 12, 2],
      ['Constância', 9, 1],
      ['Saúde', 7, 0],
      ['Finanças', 8, 1],
    ])
  })

  it('no dia vazio o Nó acabou de chegar: nível 1, sem missões nem penalidades', () => {
    const l = ler(estadoInicial('vazio'))
    expect([l.nivel, l.xpNoNivel, l.custo, l.novato]).toEqual([1, 0, 900, true])
    expect(l.missoes).toEqual([])
    expect(l.penalidades).toEqual([])
    expect(l.manchete).toBe('Semana 47: as primeiras missões chegam na segunda.')
  })

  it('com tudo concluído, o XP do dia já entra', () => {
    const l = ler(estadoInicial('concluido'))
    expect(l.nivel).toBe(7)
    expect(l.xpNoNivel).toBeGreaterThan(1240)
    expect(l.penalidades).toEqual([])
    expect(l.missoes.filter((m) => m.feita).map((m) => m.id)).toEqual(['m-segunda', 'm-louca', 'm-fisica'])
  })
})

describe('XP das tarefas', () => {
  it('concluída até o prazo vale +10', () => {
    const e = aplicar(estadoInicial('cheio'), { tipo: 'tarefas/concluir', id: 't-lista3', em: EM })
    expect(ler(e).xpNoNivel).toBe(1250)
  })

  it('sem prazo ou fora do prazo vale +5', () => {
    let e = aplicar(estadoInicial('cheio'), { tipo: 'tarefas/criar', tarefa: tarefa({ id: 't-sem-prazo' }) })
    e = aplicar(e, { tipo: 'tarefas/concluir', id: 't-sem-prazo', em: EM })
    expect(ler(e).xpNoNivel).toBe(1245)
    e = aplicar(e, { tipo: 'tarefas/criar', tarefa: tarefa({ id: 't-ontem', prazo: adicionarDias(HOJE, -1) }) }, { tipo: 'tarefas/concluir', id: 't-ontem', em: EM })
    expect(ler(e).xpNoNivel).toBe(1250)
  })

  it('entregar a tarefa atrasada tira a penalidade e fecha a missão ligada a ela', () => {
    const e = aplicar(estadoInicial('cheio'), { tipo: 'tarefas/concluir', id: 't-fisica', em: EM })
    const l = ler(e)
    expect(l.penalidades).toEqual([])
    expect(l.missoes.find((m) => m.id === 'm-fisica')!.feita).toBe(true)
    expect(l.xpNoNivel).toBe(1240 + 5 + 15 + 30)
  })

  it('o Desfazer do toast (retrato) devolve o XP, a penalidade e a missão', () => {
    const inicio = estadoInicial('cheio')
    const feito = aplicar(inicio, { tipo: 'tarefas/concluir', id: 't-fisica', em: EM })
    const desfeito = aplicar(feito, { tipo: 'tarefas/restaurarRetrato', itens: retrato(inicio, 't-fisica') })
    const l = ler(desfeito)
    expect(l.xpNoNivel).toBe(1240)
    expect(l.penalidades.map((p) => p.tarefaId)).toEqual(['t-fisica'])
    expect(l.missoes.find((m) => m.id === 'm-fisica')!.feita).toBe(false)
  })

  it('reabrir e mover de volta também devolvem o XP', () => {
    const feito = aplicar(estadoInicial('cheio'), { tipo: 'tarefas/concluir', id: 't-lista3', em: EM })
    expect(ler(aplicar(feito, { tipo: 'tarefas/reabrir', id: 't-lista3' })).xpNoNivel).toBe(1240)
    expect(ler(aplicar(feito, { tipo: 'tarefas/mover', id: 't-lista3', etapa: 'andamento' })).xpNoNivel).toBe(1240)
    // As feitas do exemplo também: reabrir o relatório (feito hoje, no prazo) tira os 10 dele.
    expect(ler(aplicar(estadoInicial('cheio'), { tipo: 'tarefas/reabrir', id: 't-relatorio' })).xpNoNivel).toBe(1230)
  })

  it('a feita que vai para a lixeira continua valendo; a criação desfeita, não', () => {
    let e = aplicar(estadoInicial('cheio'), { tipo: 'tarefas/remover', id: 't-relatorio', em: EM })
    expect(ler(e).xpNoNivel).toBe(1240)
    e = aplicar(estadoInicial('cheio'), { tipo: 'tarefas/criar', tarefa: tarefa({ id: 't-nova' }) }, { tipo: 'tarefas/concluir', id: 't-nova', em: EM })
    expect(ler(aplicar(e, { tipo: 'tarefas/excluir', id: 't-nova' })).xpNoNivel).toBe(1240)
  })

  it('mudar o prazo depois da entrega não muda o XP dela', () => {
    // Física entregue com atraso: +5 e a penalidade volta. Pôr o prazo em hoje depois não vira +10.
    const feita = aplicar(estadoInicial('cheio'), { tipo: 'tarefas/concluir', id: 't-fisica', em: EM })
    const xpFeita = ler(feita).xpNoNivel
    expect(ler(aplicar(feita, { tipo: 'tarefas/atualizar', id: 't-fisica', patch: { prazo: HOJE } })).xpNoNivel).toBe(xpFeita)
    expect(ler(aplicar(feita, { tipo: 'tarefas/reagendar', id: 't-fisica', para: HOJE, hoje: HOJE })).xpNoNivel).toBe(xpFeita)
    // Feita sem prazo e com prazo posto depois: continua +5.
    const semPrazo = aplicar(estadoInicial('cheio'), { tipo: 'tarefas/criar', tarefa: tarefa({ id: 't-sem' }) }, { tipo: 'tarefas/concluir', id: 't-sem', em: EM })
    expect(ler(aplicar(semPrazo, { tipo: 'tarefas/atualizar', id: 't-sem', patch: { prazo: HOJE } })).xpNoNivel).toBe(ler(semPrazo).xpNoNivel)
    // Pelo Kanban também: mover para Concluída guarda o prazo da entrega.
    const movida = aplicar(estadoInicial('cheio'), { tipo: 'tarefas/mover', id: 't-fisica', etapa: 'concluida', em: EM })
    expect(ler(aplicar(movida, { tipo: 'tarefas/atualizar', id: 't-fisica', patch: { prazo: HOJE } })).xpNoNivel).toBe(ler(movida).xpNoNivel)
  })
})

describe('XP dos gastos', () => {
  // Sem os lançamentos de exemplo, para a conta não depender deles (o teto é por dia).
  const semLancamentos = (): Estado => {
    const e = estadoInicial('cheio')
    return { ...e, financas: { ...e.financas, lancamentos: [] } }
  }
  const xp = (e: Estado) => ler(e).xpTotal

  it('gasto registrado no mesmo dia vale +2, e excluir (o Desfazer da captura) devolve', () => {
    const inicio = semLancamentos()
    const e = aplicar(inicio, { tipo: 'financas/lancar', lancamento: gasto('l-mercado') })
    expect(xp(e) - xp(inicio)).toBe(2)
    expect(xp(aplicar(e, { tipo: 'financas/excluir', id: 'l-mercado' }))).toBe(xp(inicio))
  })

  it('gasto lançado hoje com data de outro dia não vale, nem trocar a data depois', () => {
    const inicio = semLancamentos()
    const velho = gasto('l-velho', { data: '2026-11-10', hora: undefined, criadoEm: EM })
    expect(xp(aplicar(inicio, { tipo: 'financas/lancar', lancamento: velho })) - xp(inicio)).toBe(0)
    const deHoje = aplicar(inicio, { tipo: 'financas/lancar', lancamento: gasto('l-hoje', { criadoEm: EM }) })
    expect(xp(deHoje) - xp(inicio)).toBe(2)
    expect(xp(aplicar(deHoje, { tipo: 'financas/atualizar', id: 'l-hoje', patch: { data: '2026-11-16' } })) - xp(inicio)).toBe(0)
  })

  it('no máximo 10 XP por dia', () => {
    const inicio = semLancamentos()
    const lancar = (id: string, hora: string): Acao => ({ tipo: 'financas/lancar', lancamento: gasto(id, { hora }) })
    const e = aplicar(inicio, ...['10:00', '10:10', '10:20', '10:30', '10:40', '10:50'].map((h, i) => lancar(`l-${i}`, h)))
    expect(xp(e) - xp(inicio)).toBe(10)
    // Outro dia tem o seu próprio teto.
    expect(xp(aplicar(e, lancar('l-ontem', '09:00'), { tipo: 'financas/atualizar', id: 'l-ontem', patch: { data: '2026-11-16' } })) - xp(inicio)).toBe(12)
  })

  it('receita e extrato importado não contam', () => {
    const inicio = semLancamentos()
    const e = aplicar(
      inicio,
      { tipo: 'financas/lancar', lancamento: gasto('l-receita', { valorCentavos: 160000 }) },
      { tipo: 'financas/lancar', lancamento: gasto('l-importado', { origem: 'importacao' }) },
    )
    expect(xp(e)).toBe(xp(inicio))
  })

  it('gasto com data futura (conta agendada) ainda não vale', () => {
    const inicio = semLancamentos()
    expect(xp(aplicar(inicio, { tipo: 'financas/lancar', lancamento: gasto('l-agendado', { data: '2026-11-25' }) }))).toBe(xp(inicio))
  })

  it('com o lançamento de exemplo do Figma, a ficha soma 2', () => {
    const e = aplicar(estadoInicial('cheio'), { tipo: 'financas/lancar', lancamento: gasto('l-mercado') })
    expect(ler(e).xpNoNivel).toBe(1242)
  })
})

describe('XP dos estudos', () => {
  const xp = (e: Estado) => ler(e).xpTotal
  const iniciar: Acao = { tipo: 'estudos/iniciarPomodoro', sessaoId: 'sess-1', materiaId: 'm-calculo', em: EM }
  const bloco1: Acao = { tipo: 'estudos/concluirBloco', sessaoId: 'sess-1', bloco: 1, materiaId: 'm-calculo', em: new Date(instante(HOJE, '15:05')).toISOString() }

  it('bloco de Pomodoro concluído vale +5, uma vez por bloco (lido do Estudos)', () => {
    const inicio = aplicar(estadoInicial('cheio'), iniciar)
    const e = aplicar(inicio, bloco1, bloco1)
    expect(xp(e) - xp(inicio)).toBe(5)
    expect(e.estudos.pomodoro!.blocosEm).toEqual([new Date(instante(HOJE, '15:05')).toISOString()])
    expect(ler(e).eventos.filter((x) => x.fonte === 'pomodoro' && x.ref?.startsWith('sess-1#')).map((x) => x.ref)).toEqual(['sess-1#0'])
  })

  it('o bloco que o Estudos recusa não vale XP (sem Pomodoro aberto, ou bloco que não é o atual)', () => {
    const cheio = estadoInicial('cheio')
    expect(cheio.estudos.pomodoro).toBeNull()
    const fantasma: Acao = { tipo: 'estudos/concluirBloco', sessaoId: 'fantasma', bloco: 1, materiaId: 'm-calculo', em: EM }
    expect(xp(aplicar(cheio, fantasma))).toBe(xp(cheio))
    const aberto = aplicar(cheio, iniciar)
    expect(xp(aplicar(aberto, { ...bloco1, bloco: 2 }))).toBe(xp(aberto))
    expect(xp(aplicar(aberto, { ...bloco1, sessaoId: 'outra' }))).toBe(xp(aberto))
  })

  it('o XP dos blocos é sempre 5 × os blocos que o Estudos guarda (Pomodoro aberto e sessões), inclusive se ele descarta a sessão', () => {
    const blocosNoEstudos = (e: Estado) => e.estudos.sessoes.reduce((n, x) => n + x.blocosEm.length, 0) + (e.estudos.pomodoro?.blocosEm.length ?? 0)
    const confere = (e: Estado, base: Estado) => expect(xp(e) - xp(base)).toBe(5 * (blocosNoEstudos(e) - blocosNoEstudos(base)))
    const inicio = aplicar(estadoInicial('cheio'), iniciar)
    const mais = (s: number) => new Date(Date.parse(EM) + s * 1000).toISOString()
    // Concluir cedo (20 s) e encerrar logo (menos de 1 min): o que o Estudos fizer com o bloco, o XP acompanha.
    const cedo = aplicar(inicio, { ...bloco1, em: mais(20) })
    confere(cedo, inicio)
    const encerrada = aplicar(cedo, { tipo: 'estudos/encerrarSessao', em: mais(25) })
    confere(encerrada, inicio)
    // No tempo certo, o bloco entra e vale 5; encerrar e desfazer a sessão não mudam a conta.
    const noTempo = aplicar(inicio, bloco1)
    expect(blocosNoEstudos(noTempo) - blocosNoEstudos(inicio)).toBe(1)
    confere(noTempo, inicio)
    confere(aplicar(noTempo, { tipo: 'estudos/encerrarSessao', em: new Date(instante(HOJE, '15:10')).toISOString() }), inicio)
  })

  it('pular para a pausa não conta; encerrar e desfazer a sessão não mexem no XP dos blocos', () => {
    const inicio = aplicar(estadoInicial('cheio'), iniciar)
    expect(xp(aplicar(inicio, { tipo: 'estudos/pularParaPausa', sessaoId: 'sess-1', bloco: 1, em: EM }))).toBe(xp(inicio))
    const feito = aplicar(inicio, bloco1)
    const pomodoro = feito.estudos.pomodoro!
    const encerrada = aplicar(feito, { tipo: 'estudos/encerrarSessao', em: new Date(instante(HOJE, '15:10')).toISOString() })
    expect(xp(encerrada)).toBe(xp(feito))
    expect(xp(aplicar(encerrada, { tipo: 'estudos/desfazerSessao', sessaoId: 'sess-1', pomodoro }))).toBe(xp(feito))
  })

  it('revisão feita no dia marcado vale +5, e o Desfazer devolve', () => {
    const inicio = estadoInicial('cheio')
    const r = inicio.estudos.revisoes.find((x) => x.id === 'r-integrais')!
    expect(r.data).toBe(HOJE)
    const feita = aplicar(inicio, { tipo: 'estudos/concluirRevisao', id: r.id, em: EM, noDia: true })
    expect(xp(feita) - xp(inicio)).toBe(5)
    expect(ler(feita).xpNoNivel).toBe(1245)
    expect(xp(aplicar(feita, { tipo: 'estudos/desfazerRevisao', id: r.id, retrato: r, feitaEm: EM, noDia: true }))).toBe(xp(inicio))
  })

  it('revisão feita fora do dia marcado não vale XP', () => {
    const inicio = estadoInicial('cheio')
    const amanha = inicio.estudos.revisoes.find((x) => x.data === adicionarDias(HOJE, 1))!
    expect(xp(aplicar(inicio, { tipo: 'estudos/concluirRevisao', id: amanha.id, em: EM, noDia: false }))).toBe(xp(inicio))
  })

  it('o extrato importado não vale XP', () => {
    const inicio = estadoInicial('cheio')
    const e = aplicar(inicio, { tipo: 'financas/importar', arquivo: 'extrato.ofx', em: EM, lancamentos: [gasto('l-ofx-1', { origem: 'importacao' }), gasto('l-ofx-2', { origem: 'importacao' })] })
    expect(e.financas.lancamentos.some((l) => l.id === 'l-ofx-1')).toBe(true)
    expect(xp(e)).toBe(xp(inicio))
  })
})

describe('penalidade', () => {
  it('vale a partir de 2 dias de atraso, uma vez por tarefa', () => {
    const umDia = aplicar(estadoInicial('cheio'), { tipo: 'tarefas/criar', tarefa: tarefa({ id: 't-1d', prazo: adicionarDias(HOJE, -1) }) })
    expect(ler(umDia).penalidades.map((p) => p.tarefaId)).toEqual(['t-fisica'])
    expect(ler(umDia).xpNoNivel).toBe(1240)
    // No dia seguinte, a de ontem completa 2 dias; a de Física, 3: ainda −15 cada.
    const amanha = new Date(instante(adicionarDias(HOJE, 1), '09:00'))
    expect(ler(umDia, amanha).penalidades.map((p) => [p.tarefaId, p.dias])).toEqual([
      ['t-fisica', 3],
      ['t-1d', 2],
    ])
    expect(ler(umDia, amanha).xpNoNivel).toBe(1225)
  })

  it('dia de descanso e semana de provas não contam', () => {
    const descanso = aplicar(estadoInicial('cheio'), { tipo: 'jogador/marcarDescanso', data: '2026-11-16', descanso: true })
    expect(ler(descanso).penalidades).toEqual([])
    expect(ler(descanso).xpNoNivel).toBe(1255)
    const provas = aplicar(estadoInicial('cheio'), { tipo: 'jogador/marcarSemanaDeProvas', data: '2026-11-18', ativa: true })
    expect(provas.jogador.semanasDeProva).toEqual(['2026-11-16'])
    expect(ler(provas).penalidades).toEqual([])
  })

  it('adiar ou reagendar a tarefa atrasada não apaga a penalidade; só a entrega apaga', () => {
    const inicio = estadoInicial('cheio')
    const xp0 = ler(inicio).xpNoNivel
    const amanha = adicionarDias(HOJE, 1)
    for (const acao of [
      { tipo: 'tarefas/adiar', id: 't-fisica', para: amanha, hoje: HOJE },
      { tipo: 'tarefas/reagendar', id: 't-fisica', para: amanha, hoje: HOJE },
      { tipo: 'tarefas/reagendar', id: 't-fisica', para: HOJE, hoje: HOJE },
      { tipo: 'tarefas/reagendar', id: 't-fisica', hoje: HOJE },
    ] as Acao[]) {
      const e = aplicar(inicio, acao)
      expect(ler(e).penalidades.map((p) => [p.tarefaId, p.dias])).toEqual([['t-fisica', 2]])
      expect(ler(e).xpNoNivel).toBe(xp0)
      // Entregar depois do novo prazo: +5 (fora do prazo que contava) e a penalidade volta.
      expect(ler(aplicar(e, { tipo: 'tarefas/concluir', id: 't-fisica', em: EM })).xpNoNivel).toBe(xp0 + 5 + 15 + 30)
    }
  })

  it('remarcar antes de vencer não deixa marca de atraso', () => {
    const e = aplicar(estadoInicial('cheio'), { tipo: 'tarefas/adiar', id: 't-lista3', para: adicionarDias(HOJE, 2), hoje: HOJE })
    expect(e.tarefas.itens.find((t) => t.id === 't-lista3')!.vencidaEm).toBeUndefined()
  })

  it('a tarefa atrasada que foi para a lixeira não pesa mais', () => {
    const e = aplicar(estadoInicial('cheio'), { tipo: 'tarefas/remover', id: 't-fisica', em: EM })
    expect(ler(e).penalidades).toEqual([])
  })
})

describe('o nível nunca cai', () => {
  it('a penalidade tira XP da barra até zero, sem descer de nível', () => {
    // Fora dos exemplos (o dia vazio não tem gastos, sessões nem missões): 20 XP dentro do nível 8.
    const vazio = estadoInicial('vazio')
    const base: Estado = { ...vazio, jogador: { ...vazio.jogador, xpBase: limiarDoNivel(8) + 20 } }
    expect([ler(base).nivel, ler(base).xpNoNivel]).toEqual([8, 20])
    const prazo = adicionarDias(HOJE, -2)
    const e = aplicar(base, { tipo: 'tarefas/criar', tarefa: tarefa({ id: 't-a', prazo }) }, { tipo: 'tarefas/criar', tarefa: tarefa({ id: 't-b', prazo }) })
    const l = ler(e)
    // A 1ª tira 15; a 2ª, só os 5 que sobravam. O total para no começo do nível, sem déficit escondido.
    expect([l.nivel, l.xpNoNivel, l.faltam]).toEqual([8, 0, 1600])
    expect(l.xpTotal).toBe(limiarDoNivel(8))
    expect(l.penalidades.map((p) => [p.tarefaId, p.xp])).toEqual([
      ['t-a', 15],
      ['t-b', 5],
    ])
  })

  it('com a barra em zero, o próximo ganho aparece inteiro, e a entrega devolve só o que foi tirado', () => {
    const vazio = estadoInicial('vazio')
    const base: Estado = { ...vazio, jogador: { ...vazio.jogador, xpBase: limiarDoNivel(8) + 20 } }
    const prazo = adicionarDias(HOJE, -2)
    const e = aplicar(
      base,
      { tipo: 'tarefas/criar', tarefa: tarefa({ id: 't-a', prazo }) },
      { tipo: 'tarefas/criar', tarefa: tarefa({ id: 't-b', prazo }) },
      { tipo: 'tarefas/criar', tarefa: tarefa({ id: 't-hoje', prazo: HOJE }) },
    )
    expect(ler(e).xpNoNivel).toBe(0)
    // +10 no prazo: a barra mostra 10, não 5.
    const noPrazo = aplicar(e, { tipo: 'tarefas/concluir', id: 't-hoje', em: EM })
    expect(ler(noPrazo).xpNoNivel).toBe(10)
    // Entregar a atrasada: +5 da entrega e os 5 que a penalidade dela tirou de fato.
    const b = aplicar(noPrazo, { tipo: 'tarefas/concluir', id: 't-b', em: EM })
    expect(ler(b).xpNoNivel).toBe(20)
    // A outra devolve os 15 dela: entregue tudo, fica como se não houvesse penalidade (20 + 10 + 5 + 5).
    const tudo = aplicar(b, { tipo: 'tarefas/concluir', id: 't-a', em: EM })
    expect(ler(tudo).xpNoNivel).toBe(40)
    expect(ler(tudo).penalidades).toEqual([])
    // Desfazer a entrega volta ao mesmo ponto.
    expect(ler(aplicar(tudo, { tipo: 'tarefas/reabrir', id: 't-a' })).xpNoNivel).toBe(20)
  })

  it('desfazer o ganho que subiu o nível volta o nível (o ganho deixa de existir)', () => {
    const inicio = comBase(estadoInicial('cheio'), 255)
    expect([ler(inicio).nivel, ler(inicio).xpNoNivel]).toEqual([7, 1495])
    const subiu = aplicar(inicio, { tipo: 'tarefas/concluir', id: 't-lista3', em: EM })
    expect([ler(subiu).nivel, ler(subiu).xpNoNivel]).toEqual([8, 5])
    expect(ler(subiu).trilha[1]).toEqual({ nivel: 7, estado: 'feito', legenda: '08/11' })
    const desfeito = aplicar(subiu, { tipo: 'tarefas/restaurarRetrato', itens: retrato(inicio, 't-lista3', 't-fisica') })
    expect([ler(desfeito).nivel, ler(desfeito).xpNoNivel]).toEqual([7, 1495])
  })

  it('o nível alcançado agora entra na trilha com a data do dia', () => {
    const subiu = aplicar(comBase(estadoInicial('cheio'), 255), { tipo: 'tarefas/concluir', id: 't-lista3', em: EM })
    const semana = subiu.jogador.semana!
    const grande = { id: 'm-grande', titulo: 'Missão grande', xp: 1600, criterio: { tipo: 'fechada' as const, em: new Date(instante(HOJE, '15:00')).toISOString() } }
    const e: Estado = { ...subiu, jogador: { ...subiu.jogador, semana: { ...semana, missoes: [...semana.missoes, grande] } } }
    const l = ler(e, new Date(instante(HOJE, '15:10')))
    expect(l.nivel).toBe(9)
    expect(l.trilha.slice(0, 3).map((m) => m.legenda)).toEqual(['08/11', '17/11', 'agora'])
  })
})

describe('missões', () => {
  it('a de leitura fecha quando o hábito chega a 5 dias seguidos', () => {
    const e = estadoInicial('cheio')
    const cinco: Estado = { ...e, habitos: { itens: e.habitos.itens.map((h) => (h.id === 'h-ler' ? { ...h, sequencia: 5 } : h)) } }
    expect(ler(cinco).missoes.find((m) => m.id === 'm-ler')!.feita).toBe(true)
    expect(ler(cinco).xpNoNivel).toBe(1280)
  })

  it('entregar depois do fim da semana não fecha a missão da semana que acabou', () => {
    const segunda = new Date(instante('2026-11-23', '10:00')).toISOString()
    const e = aplicar(estadoInicial('cheio'), { tipo: 'tarefas/concluir', id: 't-fisica', em: segunda })
    const l = ler(e, new Date(segunda))
    expect(l.eventos.some((x) => x.ref === '2026-11-16/m-fisica')).toBe(false)
    expect(l.missoes.some((m) => m.id === 'm-fisica')).toBe(false)
    expect(l.penalidades.map((p) => p.tarefaId)).not.toContain('t-fisica')
  })

  it('"sobreviver à segunda" só fecha quando a segunda acaba', () => {
    const vazio = estadoInicial('vazio')
    const missao = (agora: Date) => ler(vazio, agora).missoes.find((m) => m.titulo === 'Missão 01: sobreviver à segunda-feira')!
    expect(missao(new Date(instante('2026-11-23', '09:00'))).feita).toBe(false)
    expect(missao(new Date(instante('2026-11-24', '09:00'))).feita).toBe(true)
  })
})

describe('semana nova', () => {
  const TERCA_48 = new Date(instante('2026-11-24', '10:00'))

  it('depois do domingo, a manchete e as missões são da semana atual, geradas das tarefas reais', () => {
    const l = ler(estadoInicial('cheio'), TERCA_48)
    expect(l.manchete).toMatch(/^Semana 48: /)
    expect(l.missoes).toHaveLength(4)
    expect(l.missoes.every((m) => m.id.startsWith('m-2026-11-23-'))).toBe(true)
    expect(l.missoes.map((m) => [m.titulo, m.xp])).toEqual([
      ['Missão 01: sobreviver à segunda-feira', 20],
      ['Entregar resumo de Física II', 30],
      ['Ler capítulo 4 de Algoritmos antes que vire lenda', 10],
      ['Ler 20 min por 5 dias seguidos', 40],
    ])
    // A semana nova ainda não subiu atributo.
    expect(l.atributos.every((a) => a.naSemana === 0)).toBe(true)
  })

  it('a virada guarda as missões fechadas da semana que acabou: o XP e o nível não caem', () => {
    const inicio = estadoInicial('cheio')
    const domingo = ler(inicio, new Date(instante('2026-11-22', '23:00')))
    const antes = ler(inicio, TERCA_48)
    const virada = virarSemana(inicio, TERCA_48)!
    expect(virada.semana.inicio).toBe('2026-11-23')
    expect(virada.anteriores.map((m) => [m.ref, m.xp])).toEqual([
      ['2026-11-16/m-segunda', 50],
      ['2026-11-16/m-louca', 10],
    ])
    const depois = aplicar(inicio, virada)
    expect(depois.jogador.semana!.inicio).toBe('2026-11-23')
    expect(ler(depois, TERCA_48).xpTotal).toBe(antes.xpTotal)
    expect(ler(depois, TERCA_48).nivel).toBeGreaterThanOrEqual(domingo.nivel)
    expect(ler(depois, TERCA_48).missoes).toEqual(antes.missoes)
    expect(depois.jogador.atributos.every((a) => a.naSemana === 0)).toBe(true)
    // Uma vez por semana: repetir (StrictMode, relógio parado) não muda nada, e não há outra virada a fazer.
    expect(aplicar(depois, virada)).toBe(depois)
    expect(virarSemana(depois, TERCA_48)).toBeUndefined()
  })

  it('as missões gravadas não mudam com as tarefas, e a da tarefa fecha quando ela é entregue', () => {
    const inicio = estadoInicial('cheio')
    const virada = aplicar(inicio, virarSemana(inicio, TERCA_48)!)
    const nova = aplicar(virada, { tipo: 'tarefas/criar', tarefa: tarefa({ id: 't-nova', prazo: '2026-11-20' }) })
    expect(ler(nova, TERCA_48).missoes.map((m) => m.id)).toEqual(ler(virada, TERCA_48).missoes.map((m) => m.id))
    const entregue = aplicar(nova, { tipo: 'tarefas/concluir', id: 't-fisica', em: TERCA_48.toISOString() })
    expect(ler(entregue, TERCA_48).missoes.find((m) => m.id === 'm-2026-11-23-t-fisica')!.feita).toBe(true)
  })

  it('na primeira semana do Nó não há missões; elas chegam na segunda', () => {
    const vazio = estadoInicial('vazio')
    expect(ler(vazio).missoes).toEqual([])
    expect(virarSemana(vazio, AGORA)).toBeUndefined()
    const segunda = new Date(instante('2026-11-23', '09:00'))
    expect(ler(vazio, segunda).manchete).toMatch(/^Semana 48: /)
    expect(ler(vazio, segunda).missoes.length).toBeGreaterThan(0)
  })

  it('sem tarefas nem hábitos, nenhuma missão', () => {
    const vazio = estadoInicial('vazio')
    const nada: Estado = { ...vazio, tarefas: { ...vazio.tarefas, itens: [] }, habitos: { itens: [] } }
    expect(gerarSemana(nada, '2026-11-23').missoes).toEqual([])
  })
})

describe('redutor do Jogador', () => {
  it('as ações dos outros módulos não mudam a fatia (o XP é derivado)', () => {
    const s = estadoInicial('cheio').jogador
    expect(reduzirJogador(s, { tipo: 'tarefas/concluir', id: 't-fisica', em: EM })).toBe(s)
    expect(reduzirJogador(s, { tipo: 'financas/excluir', id: 'l-uber' })).toBe(s)
  })

  it('marcar o que já está marcado devolve o mesmo estado', () => {
    const s = estadoInicial('cheio').jogador
    const marcado = reduzirJogador(s, { tipo: 'jogador/marcarDescanso', data: '2026-11-21', descanso: true })
    expect(marcado.descanso).toEqual(['2026-11-21'])
    expect(reduzirJogador(marcado, { tipo: 'jogador/marcarDescanso', data: '2026-11-21', descanso: true })).toBe(marcado)
    expect(reduzirJogador(marcado, { tipo: 'jogador/marcarDescanso', data: '2026-11-21', descanso: false }).descanso).toEqual([])
  })
})
