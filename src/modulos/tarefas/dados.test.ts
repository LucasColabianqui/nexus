import { describe, expect, it } from 'vitest'
import { diaDaSemana } from '../../dados/formato'
import { estadoInicial, reduzir, type Estado } from '../../dados/loja'
import type { Tarefa } from '../../dados/tarefas'
import {
  acoesParaMover,
  aplicarFiltros,
  contarSemFiltro,
  desfazerDe,
  filtrosDaUrl,
  filtrosParaUrl,
  folioTarefas,
  juntar,
  opcoesDe,
  porEtapa,
  previsaoDeEntrega,
  quandoDe,
  retratoAntes,
  rotuloDoChip,
  SEM,
  textoDaPrevisao,
  visiveis,
  type Filtros,
} from './dados'

const HOJE = '2026-11-17'
const EM = '2026-11-17T17:40:00.000Z'
const t = (e: Estado, id: string) => e.tarefas.itens.find((x) => x.id === id)!
const titulos = (ts: Tarefa[]) => ts.map((x) => x.titulo)

/** Move como a tela: as ações da etapa num lote, com o retrato de antes para o Desfazer. */
function mover(e: Estado, id: string, para: Tarefa['etapa']) {
  const acoes = acoesParaMover(t(e, id), para, EM)
  const antes = retratoAntes(e.tarefas, acoes)
  return { depois: reduzir(e, juntar(acoes)), desfazer: { tipo: 'tarefas/restaurarRetrato' as const, itens: antes } }
}

describe('mover entre etapas', () => {
  it('Pendente → Em andamento → Concluída → Pendente, com as ações que o Jogador ouve', () => {
    const e0 = estadoInicial('cheio')
    expect(acoesParaMover(t(e0, 't-padaria-wireframe'), 'andamento', EM)).toEqual([{ tipo: 'tarefas/mover', id: 't-padaria-wireframe', etapa: 'andamento', em: EM }])
    expect(acoesParaMover(t(e0, 't-padaria-wireframe'), 'concluida', EM)).toEqual([{ tipo: 'tarefas/concluir', id: 't-padaria-wireframe', em: EM }])
    expect(acoesParaMover(t(e0, 't-padaria-briefing'), 'pendente', EM)).toEqual([{ tipo: 'tarefas/reabrir', id: 't-padaria-briefing' }])
    expect(acoesParaMover(t(e0, 't-padaria-briefing'), 'andamento', EM).map((a) => a.tipo)).toEqual(['tarefas/reabrir', 'tarefas/mover'])
    expect(acoesParaMover(t(e0, 't-padaria-wireframe'), 'pendente', EM)).toEqual([])

    let e = mover(e0, 't-padaria-wireframe', 'andamento').depois
    expect(t(e, 't-padaria-wireframe').etapa).toBe('andamento')
    e = mover(e, 't-padaria-wireframe', 'concluida').depois
    expect(t(e, 't-padaria-wireframe')).toMatchObject({ etapa: 'concluida', feitaEm: EM })
    e = mover(e, 't-padaria-wireframe', 'pendente').depois
    expect(t(e, 't-padaria-wireframe')).toMatchObject({ etapa: 'pendente', feitaEm: undefined })
  })

  it('reabrir em Em andamento tira o feitaEm e deixa a tarefa na coluna certa', () => {
    const { depois } = mover(estadoInicial('cheio'), 't-padaria-contrato', 'andamento')
    expect(t(depois, 't-padaria-contrato')).toMatchObject({ etapa: 'andamento', feitaEm: undefined })
    expect(titulos(porEtapa(depois.tarefas.itens).andamento)).toContain('Contrato assinado')
  })

  it('o Desfazer volta o retrato, inclusive a próxima do Hoje que assumiu o agora', () => {
    const e0 = estadoInicial('cheio')
    const { depois, desfazer } = mover(e0, 't-lista3', 'concluida')
    expect(t(depois, 't-fisica').etapa).toBe('andamento')
    expect(desfazer.itens.map((x) => x.id).sort()).toEqual(['t-fisica', 't-lista3'])
    const volta = reduzir(depois, desfazer)
    expect(t(volta, 't-lista3').etapa).toBe('andamento')
    expect(t(volta, 't-fisica').etapa).toBe('pendente')
    expect(t(volta, 't-lista3').versao).toBeGreaterThan(t(e0, 't-lista3').versao)
  })

  it('tarefas/mover para Concluída usa o em quando a tarefa não tinha feitaEm', () => {
    const e = reduzir(estadoInicial('cheio'), { tipo: 'tarefas/mover', id: 't-padaria-fotos', etapa: 'concluida', em: EM })
    expect(t(e, 't-padaria-fotos')).toMatchObject({ etapa: 'concluida', feitaEm: EM })
  })
})

describe('mover e o Hoje', () => {
  it('o agora do Hoje volta a Pendente: perde o bloco e a próxima da ordem assume o cartão, pausada', () => {
    const e0 = estadoInicial('cheio')
    const { depois, desfazer } = mover(e0, 't-lista3', 'pendente')
    expect(t(depois, 't-lista3')).toMatchObject({ etapa: 'pendente', bloco: undefined, paraHoje: true })
    expect(t(depois, 't-fisica')).toMatchObject({ etapa: 'andamento', bloco: { restanteSeg: 45 * 60 } })
    expect(depois.tarefas.itens.filter((x) => x.paraHoje && x.etapa === 'andamento').map((x) => x.id)).toEqual(['t-fisica'])
    // O Desfazer volta as duas.
    const volta = reduzir(depois, desfazer)
    expect(t(volta, 't-lista3')).toMatchObject({ etapa: 'andamento', bloco: t(e0, 't-lista3').bloco })
    expect(t(volta, 't-fisica').etapa).toBe('pendente')
    expect(t(volta, 't-fisica').bloco).toBeUndefined()
  })

  it('tarefa do Hoje que entra em Em andamento ganha o bloco pausado com a duração dela', () => {
    let e = mover(estadoInicial('cheio'), 't-lista3', 'concluida').depois // t-fisica assume o agora
    e = mover(e, 't-fisica', 'pendente').depois // e volta: ninguém mais no agora, t-ana assume
    expect(t(e, 't-fisica')).toMatchObject({ etapa: 'pendente', bloco: undefined })
    expect(t(e, 't-ana')).toMatchObject({ etapa: 'andamento', bloco: { restanteSeg: 60 * 60 } })
    e = mover(e, 't-fisica', 'andamento').depois
    expect(t(e, 't-fisica')).toMatchObject({ etapa: 'andamento', bloco: { restanteSeg: 45 * 60 } })
  })

  it('mover pelo Kanban uma tarefa fora do Hoje não mexe em bloco nem no Hoje', () => {
    const e0 = estadoInicial('cheio')
    const e = mover(e0, 't-padaria-sobre', 'pendente').depois
    expect(t(e, 't-padaria-sobre').bloco).toBeUndefined()
    expect(t(e, 't-fisica')).toBe(t(e0, 't-fisica'))
    expect(t(mover(e0, 't-padaria-wireframe', 'andamento').depois, 't-padaria-wireframe').bloco).toBeUndefined()
  })
})

describe('Desfazer com versão', () => {
  const paleta = (e: Estado) => t(e, 't-padaria-paleta')

  it('sem mudança depois, o Desfazer volta o retrato', () => {
    const e0 = estadoInicial('cheio')
    const desfazer = desfazerDe(e0.tarefas, acoesParaMover(paleta(e0), 'pendente', EM))
    expect(desfazer.versoes).toEqual({ 't-padaria-paleta': paleta(e0).versao + 1 })
    const e1 = reduzir(e0, juntar(acoesParaMover(paleta(e0), 'pendente', EM)))
    expect(paleta(reduzir(e1, desfazer)).etapa).toBe('andamento')
  })

  it('se o item mudou depois (passo marcado, título editado), o Desfazer não apaga essas mudanças', () => {
    const e0 = estadoInicial('cheio')
    const acoes = acoesParaMover(paleta(e0), 'pendente', EM)
    const desfazer = desfazerDe(e0.tarefas, acoes)
    let e = reduzir(e0, juntar(acoes))
    e = reduzir(e, { tipo: 'tarefas/alternarSubtarefa', id: 't-padaria-paleta', subId: 's2' })
    e = reduzir(e, { tipo: 'tarefas/atualizar', id: 't-padaria-paleta', patch: { titulo: 'Novo titulo' } })
    const depois = reduzir(e, desfazer)
    expect(depois.tarefas).toBe(e.tarefas)
    expect(paleta(depois)).toMatchObject({ etapa: 'pendente', titulo: 'Novo titulo' })
    expect(paleta(depois).subtarefas.map((x) => x.feita)).toEqual([true, true, false])
  })

  it('com várias tarefas no retrato, ou volta tudo ou nada (o Hoje não fica com dois agoras)', () => {
    const e0 = estadoInicial('cheio')
    const acoes = acoesParaMover(t(e0, 't-lista3'), 'concluida', EM)
    const desfazer = desfazerDe(e0.tarefas, acoes)
    let e = reduzir(e0, juntar(acoes))
    e = reduzir(e, { tipo: 'tarefas/pausar', id: 't-fisica', em: EM }) // a nova do agora mudou
    const depois = reduzir(e, desfazer)
    expect(t(depois, 't-lista3').etapa).toBe('concluida')
    expect(t(depois, 't-fisica').etapa).toBe('andamento')
  })

  it('o retrato sem versões (o do Hoje) continua voltando sempre', () => {
    const e0 = estadoInicial('cheio')
    const { depois, desfazer } = mover(e0, 't-padaria-paleta', 'pendente')
    const mudou = reduzir(depois, { tipo: 'tarefas/alternarSubtarefa', id: 't-padaria-paleta', subId: 's2' })
    expect(paleta(reduzir(mudou, desfazer)).etapa).toBe('andamento')
  })
})

describe('reagendar', () => {
  it('para outro dia: troca o prazo e mantém a etapa', () => {
    const e = reduzir(estadoInicial('cheio'), { tipo: 'tarefas/reagendar', id: 't-padaria-sobre', para: '2026-11-20', hoje: HOJE })
    expect(t(e, 't-padaria-sobre')).toMatchObject({ prazo: '2026-11-20', etapa: 'andamento', paraHoje: false })
  })

  it('o agora do Hoje sai do Hoje, volta a pendente e a próxima assume o cartão', () => {
    const e = reduzir(estadoInicial('cheio'), { tipo: 'tarefas/reagendar', id: 't-lista3', para: '2026-11-18', hoje: HOJE })
    expect(t(e, 't-lista3')).toMatchObject({ prazo: '2026-11-18', etapa: 'pendente', paraHoje: false, bloco: undefined })
    expect(t(e, 't-fisica')).toMatchObject({ etapa: 'andamento', bloco: { restanteSeg: 45 * 60 } })
  })

  it('para hoje: entra no fim da lista do Hoje; sem prazo: sai do Hoje', () => {
    let e = reduzir(estadoInicial('cheio'), { tipo: 'tarefas/reagendar', id: 't-padaria-wireframe', para: HOJE, hoje: HOJE })
    expect(t(e, 't-padaria-wireframe')).toMatchObject({ prazo: HOJE, paraHoje: true, ordemHoje: 5 })
    e = reduzir(e, { tipo: 'tarefas/reagendar', id: 't-padaria-wireframe', hoje: HOJE })
    expect(t(e, 't-padaria-wireframe')).toMatchObject({ prazo: undefined, paraHoje: false, ordemHoje: undefined })
  })
})

describe('filtros', () => {
  const todas = visiveis(estadoInicial('cheio').tarefas.itens)

  it('Projeto: Site da padaria + Prazo: esta semana dá o Kanban do Figma (3, 2 e 2)', () => {
    const f: Filtros = { projeto: 'Site da padaria', prazo: 'semana' }
    const colunas = porEtapa(aplicarFiltros(todas, f, HOJE))
    expect(titulos(colunas.pendente)).toEqual(['Wireframe da página inicial', 'Levantar fotos dos produtos', 'Orçamento de hospedagem'])
    expect(titulos(colunas.andamento)).toEqual(['Paleta e tipografia', 'Texto da seção Sobre'])
    expect(titulos(colunas.concluida)).toEqual(['Briefing com a Ana Paula', 'Contrato assinado'])
    expect([rotuloDoChip('projeto', f.projeto), rotuloDoChip('prazo', f.prazo), rotuloDoChip('etapa', undefined)]).toEqual([
      'Projeto: Site da padaria',
      'Prazo: esta semana',
      'Status',
    ])
  })

  it('a contagem de cada opção mantém os outros filtros (facetada) e "Todos" ignora só o próprio', () => {
    const f: Filtros = { projeto: 'Site da padaria' }
    const prazo = Object.fromEntries(opcoesDe('prazo', todas, f, HOJE).map((o) => [o.valor, o.contagem]))
    expect(prazo).toEqual({ atrasadas: 0, hoje: 0, semana: 7, depois: 0, sem: 1 })
    const projeto = Object.fromEntries(opcoesDe('projeto', todas, { prazo: 'atrasadas' }, HOJE).map((o) => [o.valor, o.contagem]))
    expect(projeto).toEqual({ 'Site da padaria': 0, [SEM]: 1 })
    expect(contarSemFiltro(todas, f, HOJE, 'projeto')).toBe(todas.length)
    expect(contarSemFiltro(todas, f, HOJE, 'prazo')).toBe(8)
  })

  it('status, prioridade (com "sem"), área e prazo', () => {
    expect(titulos(aplicarFiltros(todas, { prazo: 'atrasadas' }, HOJE))).toEqual(['Entregar resumo de Física II'])
    expect(aplicarFiltros(todas, { prazo: 'hoje', etapa: 'pendente' }, HOJE)).toHaveLength(3)
    expect(titulos(aplicarFiltros(todas, { prioridade: 'alta' }, HOJE)).sort()).toEqual(['Entregar resumo de Física II', 'Texto da seção Sobre'])
    expect(aplicarFiltros(todas, { prioridade: SEM, area: 'Casa' }, HOJE)).toHaveLength(2)
    expect(aplicarFiltros(todas, { prazo: 'depois' }, HOJE)).toHaveLength(0)
  })

  it('vão e voltam do endereço, e valores inválidos são ignorados', () => {
    const f: Filtros = { projeto: 'Site da padaria', etapa: 'andamento', prazo: 'semana' }
    const q = filtrosParaUrl(f)
    expect(q).toBe('projeto=Site%20da%20padaria&etapa=andamento&prazo=semana')
    expect(filtrosDaUrl(q)).toEqual(f)
    expect(filtrosDaUrl('etapa=feita&prazo=ontem&prioridade=altissima&area=Casa')).toEqual({ area: 'Casa' })
  })
})

describe('previsão de entrega', () => {
  const itens = estadoInicial('cheio').tarefas.itens
  const sobre = itens.find((x) => x.id === 't-padaria-sobre')!

  it('Texto da seção Sobre: 3 parecidas (1, 2 e 10 dias) e metade dos passos → provável 18/11, até 22/11', () => {
    const p = previsaoDeEntrega(sobre, itens, HOJE)!
    expect(p).toEqual({ provavel: '2026-11-18', ate: '2026-11-22', base: 3, criterio: 'parecidas', passaDoPrazo: true })
    expect(textoDaPrevisao(p)).toEqual({
      linha: 'provável 18/11 · pode ir até 22/11',
      explicacao: 'Com base em 3 tarefas parecidas e no seu ritmo das últimas 2 semanas.',
    })
  })

  it('marcar um passo encurta a previsão', () => {
    const e = reduzir(estadoInicial('cheio'), { tipo: 'tarefas/alternarSubtarefa', id: 't-padaria-sobre', subId: 's3' })
    const p = previsaoDeEntrega(t(e, 't-padaria-sobre'), e.tarefas.itens, HOJE)!
    // Falta ¼: mediana 2 × ¼ → 1 dia; a mais demorada 10 × ¼ → 3 dias.
    expect([p.provavel, p.ate]).toEqual(['2026-11-18', '2026-11-20'])
  })

  it('sem parecidas bastantes, usa o ritmo geral dos 14 dias; sem nada concluído, não prevê', () => {
    const fisica = itens.find((x) => x.id === 't-fisica')!
    const p = previsaoDeEntrega(fisica, itens, HOJE)!
    // 5 concluídas na janela: 1, 2, 7, 7 e 10 dias → mediana 7, máximo 10; pendente sem passos = tudo.
    expect(p).toMatchObject({ provavel: '2026-11-24', ate: '2026-11-27', base: 5, criterio: 'ritmo' })
    expect(textoDaPrevisao(p).explicacao).toBe('Com base nas 5 tarefas que você concluiu nas últimas 2 semanas.')
    expect(previsaoDeEntrega(fisica, itens.filter((x) => x.etapa !== 'concluida'), HOJE)).toBeUndefined()
    expect(previsaoDeEntrega(itens.find((x) => x.id === 't-padaria-briefing')!, itens, HOJE)).toBeUndefined()
  })

  it('concluídas há mais de 14 dias ficam fora da conta', () => {
    const p = previsaoDeEntrega(sobre, itens, '2026-11-28')
    // Em 28/11 a janela começa em 14/11: as do projeto (10, 12 e 13/11) saem; sobram as de 17/11 (7 dias cada).
    expect(p).toMatchObject({ base: 2, criterio: 'ritmo', provavel: '2026-12-02', ate: '2026-12-02' })
  })
})

describe('Detalhe: textos do prazo', () => {
  it('atrasada: "venceu dom 15/11" e sem o risco de passar do prazo (já passou)', () => {
    const e = estadoInicial('cheio')
    expect(quandoDe(t(e, 't-fisica'), HOJE)).toEqual({ titulo: 'Sem horário marcado', descricao: 'venceu dom 15/11 · 45 min' })
    expect(previsaoDeEntrega(t(e, 't-fisica'), e.tarefas.itens, HOJE)?.passaDoPrazo).toBe(false)
  })

  it('no prazo: hoje, amanhã ou o dia em minúsculas', () => {
    const base = t(estadoInicial('cheio'), 't-padaria-wireframe')
    expect(quandoDe({ ...base, prazo: HOJE }, HOJE).descricao).toBe('vence hoje')
    expect(quandoDe(base, HOJE).descricao).toBe('vence amanhã')
    expect(quandoDe({ ...base, prazo: '2026-11-19' }, HOJE).descricao).toBe('vence qui 19/11')
  })
})

describe('fólio e estado vazio', () => {
  it('conta abertas, as que vencem hoje e as atrasadas (os números saem dos dados)', () => {
    expect(folioTarefas(visiveis(estadoInicial('cheio').tarefas.itens), HOJE)).toBe('11 abertas · 4 vencem hoje · 1 atrasada')
    expect(folioTarefas(visiveis(estadoInicial('concluido').tarefas.itens), HOJE)).toBe('1 aberta')
  })

  it('no ?estado=vazio a sessão de quarta fica fora das vistas: Sem tarefas, "0 abertas"', () => {
    const e = estadoInicial('vazio')
    expect(visiveis(e.tarefas.itens, 'vazio')).toEqual([])
    expect(folioTarefas(visiveis(e.tarefas.itens, 'vazio'), HOJE)).toBe('0 abertas')
    // Se o assistente mexer nela (versão 2), ela aparece.
    const mexida = reduzir(e, { tipo: 'tarefas/atualizar', id: 't-estudo-qua', patch: { hora: '17:00' } })
    expect(visiveis(mexida.tarefas.itens, 'vazio')).toHaveLength(1)
  })
})

describe('dados do "Site da padaria"', () => {
  it('nada novo para hoje, nada atrasado, nada com hora na terça ou na quarta', () => {
    const novas = estadoInicial('cheio').tarefas.itens.filter((x) => x.projeto === 'Site da padaria')
    expect(novas).toHaveLength(8)
    for (const x of novas) {
      expect(x.paraHoje, x.titulo).toBe(false)
      if (x.etapa !== 'concluida') expect(x.prazo! > HOJE, x.titulo).toBe(true)
      if (x.hora) expect([2, 3], x.titulo).not.toContain(diaDaSemana(x.prazo!))
      // O que vence na quarta não pesa no planejado do dia seguinte.
      if (x.prazo === '2026-11-18') expect(x.duracaoMin, x.titulo).toBeUndefined()
    }
    expect(estadoInicial('vazio').tarefas.itens.some((x) => x.projeto)).toBe(false)
  })
})
