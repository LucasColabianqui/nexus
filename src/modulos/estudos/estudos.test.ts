import { describe, expect, it } from 'vitest'
import {
  estudosDeExemplo,
  focoSuficiente,
  minutosDaSessao,
  minutosNaSemana,
  provasMarcadas,
  reduzirEstudos,
  restanteDaFase,
  revisoesDeHoje,
  type EstadoEstudos,
} from '../../dados/estudos'
import { instante } from '../../dados/formato'
import { estadoInicial, reduzir, type Estado } from '../../dados/loja'
import { filaDepois, lerEstudos, mensagemDaSessao, vistaDoPomodoro } from './leitura'
import { pomodoroDeDemonstracao } from './pomodoro'

/** Relógio fixo: terça, 17/11/2026, 14:32 em Recife. Os instantes dos testes andam a partir dele. */
const T0 = instante('2026-11-17', '14:32')
const em = (seg: number) => new Date(T0 + seg * 1000).toISOString()
const MIN = 60

function iniciar(e: Estado = estadoInicial('cheio'), rapido = false): Estado {
  return reduzir(e, { tipo: 'estudos/iniciarPomodoro', sessaoId: 'sessao-1', materiaId: 'm-calculo', assunto: 'lista 3', em: em(0), ...(rapido ? { rapido } : {}) })
}
const p = (e: Estado) => e.estudos.pomodoro!
const concluir = (e: Estado, seg: number) => reduzir(e, { tipo: 'estudos/concluirBloco', sessaoId: 'sessao-1', bloco: p(e).bloco, materiaId: 'm-calculo', em: em(seg) })

describe('dados de exemplo (Figma)', () => {
  it('as horas da semana somam 12h30 de 20h; a sessão da semana passada não conta', () => {
    const e = estadoInicial('cheio')
    const l = lerEstudos(e, T0)
    expect(l.materias.map((m) => [m.nome, m.feitoMin, m.metaMin])).toEqual([
      ['Cálculo II', 240, 360],
      ['Física II', 330, 360],
      ['Algoritmos', 120, 300],
      ['Inglês instrumental', 60, 180],
    ])
    expect(l.folio).toBe('12h30 de 20h na semana · prova em 3 dias')
    expect(l.folioCurto).toBe('12h30 de 20h')
  })

  it('as revisões de hoje são as 3 do Figma, na ordem', () => {
    const e = estadoInicial('cheio')
    expect(revisoesDeHoje(e.estudos, '2026-11-17').map((r) => `${r.tema} (${r.intervalo})`)).toEqual(['Leis de Newton (7)', 'Integrais por partes (1)', 'Notação Big O (30)'])
  })

  it('a próxima prova vem da agenda: Física II, sexta 20/11, 08:00, sala C3, em 3 dias', () => {
    const e = estadoInicial('cheio')
    const [prova] = provasMarcadas(e.estudos, e.agenda.eventos, T0)
    expect(prova.evento.id).toBe('e-prova-sex')
    expect(prova.materia.id).toBe('m-fisica')
    expect(prova.dias).toBe(3)
    // Sem a matéria cadastrada (ou depois de acabar), a prova não entra em Estudos.
    expect(provasMarcadas(estudosDeExemplo('vazio'), e.agenda.eventos, T0)).toEqual([])
    expect(provasMarcadas(e.estudos, e.agenda.eventos, instante('2026-11-20', '10:00'))).toEqual([])
  })

  it('a prova casa com a matéria pelo nome inteiro: "Física III" não é "Física II"', () => {
    const e = estadoInicial('cheio')
    const base = e.agenda.eventos.find((x) => x.id === 'e-prova-sex')!
    const evento = (id: string, titulo: string) => ({ ...base, id, titulo, data: '2026-11-19' })
    const nomes = (titulo: string) => provasMarcadas(e.estudos, [evento('x', titulo)], T0).map((x) => x.materia.nome)
    expect(nomes('Prova de Física III')).toEqual([])
    expect(nomes('Prova de Fisica II')).toEqual(['Física II'])
    expect(nomes('Prova de Física II, parte 2')).toEqual(['Física II'])
    expect(nomes('Prova: Física II - P1')).toEqual(['Física II'])
    expect(nomes('Prova de Cálculo IIa')).toEqual([])
  })

  it('sem matérias (?estado=vazio): nada, e o fólio diz "0h na semana · nenhuma prova marcada"', () => {
    const e = estadoInicial('vazio')
    expect(e.estudos.materias).toEqual([])
    expect(lerEstudos(e, T0).folio).toBe('0h na semana · nenhuma prova marcada')
    expect(vistaDoPomodoro(e.estudos, T0)).toBeNull()
  })
})

describe('Pomodoro (relógio fixo)', () => {
  it('iniciar: foco de 25 min, bloco 1, terminaEm calculado do instante', () => {
    const e = iniciar()
    expect(p(e)).toMatchObject({ fase: 'foco', bloco: 1, blocosEm: [], terminaEm: em(25 * MIN), duracaoFocoSeg: 1500, duracaoPausaSeg: 300 })
    expect(restanteDaFase(p(e), em(6 * MIN + 15))).toBe(18 * MIN + 45)
    // Com uma sessão em andamento, iniciar de novo não faz nada.
    expect(reduzir(e, { tipo: 'estudos/iniciarPomodoro', sessaoId: 'outra', materiaId: 'm-fisica', em: em(10) })).toBe(e)
  })

  it('pausar guarda o que falta; retomar volta a contar de onde parou', () => {
    let e = iniciar()
    e = reduzir(e, { tipo: 'estudos/pausarPomodoro', em: em(6 * MIN + 15) })
    expect(p(e)).toMatchObject({ terminaEm: undefined, restanteSeg: 18 * MIN + 45 })
    // Parado 10 min: o tempo não anda.
    expect(restanteDaFase(p(e), em(16 * MIN + 15))).toBe(18 * MIN + 45)
    e = reduzir(e, { tipo: 'estudos/retomarPomodoro', em: em(16 * MIN + 15) })
    expect(p(e).terminaEm).toBe(em(35 * MIN))
    expect(vistaDoPomodoro(e.estudos, T0 + 20 * MIN * 1000)!.legenda).toBe('foco · bloco 1 de 4')
  })

  it('fim do bloco (em = terminaEm): conta o bloco e abre a pausa de 5 min com a sugestão', () => {
    const e = concluir(iniciar(), 25 * MIN)
    expect(p(e)).toMatchObject({ fase: 'pausa', blocosEm: [em(25 * MIN)], focoAcumuladoSeg: 1500, terminaEm: em(30 * MIN), ultimoFoco: 'concluido' })
    const v = vistaDoPomodoro(e.estudos, T0 + (25 * MIN + 110) * 1000)!
    expect(v).toMatchObject({ modo: 'pausa', estadoTimer: 'pausa', rotulo: 'Pausa curta', titulo: 'Bloco 1 de 4 concluído', legenda: 'pausa · depois, bloco 2 de 4' })
    expect(v.sugestao).toBe('Levante, beba água e olhe para longe por 5 min. Na volta: revisar leis de Newton.')
    expect(Math.ceil(v.restanteSeg)).toBe(3 * MIN + 10)
    // Passou da pausa: o timer para em 00:00 e espera o próximo bloco.
    expect(vistaDoPomodoro(e.estudos, T0 + 31 * MIN * 1000)).toMatchObject({ modo: 'pausaAcabou', restanteSeg: 0, legenda: 'hora do bloco 2 de 4' })
  })

  it('um aviso atrasado ou de outro bloco é ignorado (cada bloco conclui uma vez)', () => {
    const e = concluir(iniciar(), 25 * MIN)
    expect(concluir(e, 26 * MIN)).toBe(e)
    const outro = reduzir(iniciar(), { tipo: 'estudos/concluirBloco', sessaoId: 'sessao-velha', bloco: 1, materiaId: 'm-calculo', em: em(60) })
    expect(outro.estudos.pomodoro!.fase).toBe('foco')
  })

  it('concluir antes da hora, com o foco mínimo (20 de 25 min), conta o bloco e só o tempo focado', () => {
    const e = concluir(iniciar(), 22 * MIN)
    expect(p(e).blocosEm).toEqual([em(22 * MIN)])
    expect(minutosDaSessao(p(e), em(23 * MIN))).toBe(22)
    expect(focoSuficiente(p(iniciar()), em(20 * MIN))).toBe(true)
    expect(focoSuficiente(p(iniciar()), em(20 * MIN - 1))).toBe(false)
  })

  it('concluir sem o foco mínimo é ignorado: sem bloco, sem XP (o bloco não pode ser "fabricado")', () => {
    const e0 = iniciar()
    expect(concluir(e0, 6 * MIN + 15)).toBe(e0)
    // Iniciar → Concluir → Próximo em sequência rápida, e encerrar: nenhum bloco no Estudos nem no Jogador.
    let e = e0
    for (const t of [3, 6, 9, 12, 16]) {
      e = concluir(e, t)
      e = reduzir(e, { tipo: 'estudos/proximoBloco', em: em(t) })
    }
    expect(p(e)).toMatchObject({ fase: 'foco', bloco: 1, blocosEm: [] })
    e = reduzir(e, { tipo: 'estudos/encerrarSessao', em: em(17) })
    expect(e.estudos.pomodoro).toBeNull()
    expect(e.estudos.sessoes.flatMap((x) => x.blocosEm)).toEqual(e0.estudos.sessoes.flatMap((x) => x.blocosEm))
    // No modo rápido, o mínimo é 8 de 10 s.
    const r = iniciar(estadoInicial('cheio'), true)
    expect(concluir(r, 7)).toBe(r)
    expect(p(concluir(r, 8)).blocosEm).toEqual([em(8)])
  })

  it('pausar não arredonda: pausas repetidas não ganham nem perdem tempo', () => {
    let e = iniciar()
    let t = 0
    for (let i = 0; i < 10; i++) {
      t += 0.4
      e = reduzir(e, { tipo: 'estudos/pausarPomodoro', em: em(t) })
      e = reduzir(e, { tipo: 'estudos/retomarPomodoro', em: em(t) })
    }
    expect(restanteDaFase(p(e), em(t))).toBeCloseTo(25 * MIN - 4, 2)
  })

  it('pausar a menos de 1 s do fim guarda a fração; depois do fim, não pausa (a vigia conclui)', () => {
    const e = reduzir(iniciar(), { tipo: 'estudos/pausarPomodoro', em: em(25 * MIN - 0.4) })
    expect(p(e).restanteSeg).toBeCloseTo(0.4, 6)
    expect(vistaDoPomodoro(e.estudos, T0)!.modo).toBe('pausado')
    const depois = iniciar()
    expect(reduzir(depois, { tipo: 'estudos/pausarPomodoro', em: em(25 * MIN) })).toBe(depois)
    expect(reduzir(depois, { tipo: 'estudos/pausarPomodoro', em: em(26 * MIN) })).toBe(depois)
  })

  it('pular para a pausa: o tempo focado entra, o bloco não conta', () => {
    const e = reduzir(iniciar(), { tipo: 'estudos/pularParaPausa', sessaoId: 'sessao-1', bloco: 1, em: em(10 * MIN) })
    expect(p(e)).toMatchObject({ fase: 'pausa', blocosEm: [], ultimoFoco: 'interrompido', focoAcumuladoSeg: 10 * MIN })
    expect(vistaDoPomodoro(e.estudos, T0 + 10 * MIN * 1000)!.titulo).toBe('Bloco 1 de 4 interrompido')
  })

  it('próximo bloco; depois do 4º do ciclo, a pausa é longa (15 min) e o 5º é o "1 de 4"', () => {
    let e = iniciar()
    let t = 0
    for (let i = 1; i <= 4; i++) {
      t += 25 * MIN
      e = concluir(e, t)
      if (i < 4) {
        t += 5 * MIN
        e = reduzir(e, { tipo: 'estudos/proximoBloco', em: em(t) })
        expect(p(e)).toMatchObject({ fase: 'foco', bloco: i + 1, terminaEm: em(t + 25 * MIN) })
      }
    }
    expect(p(e).terminaEm).toBe(em(t + 15 * MIN))
    expect(vistaDoPomodoro(e.estudos, T0 + t * 1000)!.rotulo).toBe('Pausa longa')
    e = reduzir(e, { tipo: 'estudos/proximoBloco', em: em(t + 15 * MIN) })
    expect(vistaDoPomodoro(e.estudos, T0 + (t + 15 * MIN) * 1000)!.legenda).toBe('foco · bloco 1 de 4')
    expect(p(e).blocosEm).toHaveLength(4)
  })

  it('modo rápido: blocos de 10 s, mas a sessão registra a escala de 25 min', () => {
    let e = iniciar(estadoInicial('cheio'), true)
    expect(p(e)).toMatchObject({ duracaoFocoSeg: 10, duracaoPausaSeg: 10, rapido: true, terminaEm: em(10) })
    e = concluir(e, 10)
    expect(p(e).terminaEm).toBe(em(20))
    expect(minutosDaSessao(p(e), em(12))).toBe(25)
  })
})

describe('registro da sessão', () => {
  it('encerrar registra a sessão e as horas da matéria sobem (fluxo C: 50 min de Cálculo II)', () => {
    let e = iniciar()
    e = concluir(e, 25 * MIN)
    e = reduzir(e, { tipo: 'estudos/proximoBloco', em: em(30 * MIN) })
    e = concluir(e, 55 * MIN)
    const antes = p(e)
    expect(mensagemDaSessao(e.estudos, antes, minutosDaSessao(antes, em(57 * MIN)))).toBe('Sessão registrada: 50 min de Cálculo II.')
    e = reduzir(e, { tipo: 'estudos/encerrarSessao', em: em(57 * MIN) })
    expect(e.estudos.pomodoro).toBeNull()
    expect(e.estudos.sessoes.at(-1)).toEqual({
      id: 'sessao-1',
      materiaId: 'm-calculo',
      assunto: 'lista 3',
      inicio: em(0),
      fim: em(57 * MIN),
      minutos: 50,
      blocosEm: [em(25 * MIN), em(55 * MIN)],
    })
    const l = lerEstudos(e, T0 + 57 * MIN * 1000)
    expect(l.materias[0].feitoMin).toBe(290)
    expect(l.folioCurto).toBe('13h20 de 20h')
  })

  it('desfazer tira o registro e reabre a sessão como estava', () => {
    let e = concluir(iniciar(), 25 * MIN)
    const aberta = p(e)
    const registrada = reduzir(e, { tipo: 'estudos/encerrarSessao', em: em(27 * MIN) })
    e = reduzir(registrada, { tipo: 'estudos/desfazerSessao', sessaoId: 'sessao-1', pomodoro: aberta })
    expect(e.estudos.sessoes.some((x) => x.id === 'sessao-1')).toBe(false)
    expect(e.estudos.pomodoro).toBe(aberta)
    expect(minutosNaSemana(e.estudos, '2026-11-17').get('m-calculo')).toBe(240)
  })

  it('desfazer depois de começar outra sessão não faz nada: a sessão nova fica e a registrada continua valendo', () => {
    let e = concluir(iniciar(), 25 * MIN)
    const aberta = p(e)
    e = reduzir(e, { tipo: 'estudos/encerrarSessao', em: em(27 * MIN) })
    e = reduzir(e, { tipo: 'estudos/iniciarPomodoro', sessaoId: 'sessao-2', materiaId: 'm-fisica', em: em(28 * MIN) })
    e = reduzir(e, { tipo: 'estudos/desfazerSessao', sessaoId: 'sessao-1', pomodoro: aberta })
    expect(p(e).sessaoId).toBe('sessao-2')
    expect(e.estudos.sessoes.some((x) => x.id === 'sessao-1')).toBe(true)
    expect(minutosNaSemana(e.estudos, '2026-11-17').get('m-calculo')).toBe(265)
  })

  it('menos de 1 min de foco: encerra sem registrar', () => {
    let e = iniciar()
    const n = e.estudos.sessoes.length
    e = reduzir(e, { tipo: 'estudos/encerrarSessao', em: em(20) })
    expect(e.estudos.pomodoro).toBeNull()
    expect(e.estudos.sessoes).toHaveLength(n)
  })

  it('a demonstração da pausa (?pomodoro=pausa) encerra com os números do Figma', () => {
    const e0 = estadoInicial('cheio')
    let e = reduzir(e0, { tipo: 'estudos/definirPomodoro', pomodoro: pomodoroDeDemonstracao('pausa', e0.estudos.foco!, T0) })
    expect(Math.ceil(restanteDaFase(p(e), T0))).toBe(3 * MIN + 10)
    expect(p(e).blocosEm).toHaveLength(2)
    e = reduzir(e, { tipo: 'estudos/encerrarSessao', em: em(0) })
    expect(lerEstudos(e, T0).materias[0].feitoMin).toBe(290)
    const r = reduzir(e0, { tipo: 'estudos/definirPomodoro', pomodoro: pomodoroDeDemonstracao('rodando', e0.estudos.foco!, T0) })
    expect(vistaDoPomodoro(r.estudos, T0)).toMatchObject({ restanteSeg: 18 * MIN + 45, legenda: 'foco · bloco 2 de 4' })
  })
})

describe('revisões espaçadas', () => {
  const fazer = (e: Estado, id: string, quando: string) => reduzir(e, { tipo: 'estudos/concluirRevisao', id, em: quando, noDia: true })

  it('feita reagenda: 1 → 7 → 30 dias a partir do dia em que foi feita; a de 30 fecha o ciclo', () => {
    let e = fazer(estadoInicial('cheio'), 'r-integrais', em(0))
    let r = e.estudos.revisoes.find((x) => x.id === 'r-integrais')!
    expect(r).toMatchObject({ intervalo: 7, data: '2026-11-24' })
    expect(r.feitas).toEqual([{ intervalo: 1, data: '2026-11-17', feitaEm: em(0) }])
    e = fazer(e, 'r-integrais', new Date(instante('2026-11-25', '09:00')).toISOString())
    r = e.estudos.revisoes.find((x) => x.id === 'r-integrais')!
    expect(r).toMatchObject({ intervalo: 30, data: '2026-12-25' })
    e = fazer(e, 'r-bigo', em(0))
    expect(e.estudos.revisoes.find((x) => x.id === 'r-bigo')!.concluidaEm).toBe(em(0))
    expect(revisoesDeHoje(e.estudos, '2026-11-17').map((x) => x.id)).toEqual(['r-newton'])
    // Ciclo fechado: fazer de novo não muda nada.
    expect(fazer(e, 'r-bigo', em(60))).toBe(e)
  })

  it('desfazer volta a revisão ao retrato (e o "feita" some, então o XP derivado volta)', () => {
    const e0 = estadoInicial('cheio')
    const retrato = e0.estudos.revisoes.find((x) => x.id === 'r-newton')!
    const e1 = fazer(e0, 'r-newton', em(0))
    const e2 = reduzir(e1, { tipo: 'estudos/desfazerRevisao', id: 'r-newton', retrato, feitaEm: em(0), noDia: true })
    expect(e2.estudos.revisoes.find((x) => x.id === 'r-newton')).toEqual(retrato)
  })

  it('estado concluído: as 3 de hoje já feitas de manhã', () => {
    const e = estadoInicial('concluido')
    expect(revisoesDeHoje(e.estudos, '2026-11-17')).toEqual([])
    expect(lerEstudos(e, T0).feitasHoje).toBe(3)
  })
})

describe('matérias e a fila "Depois"', () => {
  it('adicionar e desfazer (remover só o que acabou de ser criado)', () => {
    const s0: EstadoEstudos = estudosDeExemplo('vazio')
    const s1 = reduzirEstudos(s0, { tipo: 'estudos/adicionarMateria', materia: { id: 'm-quimica', nome: 'Química', metaSemanaMin: 120 } })
    expect(s1.materias).toHaveLength(1)
    expect(s1.foco).toEqual({ materiaId: 'm-quimica' })
    expect(reduzirEstudos(s1, { tipo: 'estudos/adicionarMateria', materia: { id: 'outra', nome: ' química ', metaSemanaMin: 60 } })).toBe(s1)
    const s2 = reduzirEstudos(s1, { tipo: 'estudos/removerMateria', id: 'm-quimica' })
    expect(s2.materias).toEqual([])
    expect(s2.foco).toBeNull()
    // Com sessões registradas, a matéria não some.
    const cheio = estudosDeExemplo('cheio')
    expect(reduzirEstudos(cheio, { tipo: 'estudos/removerMateria', id: 'm-calculo' })).toBe(cheio)
  })

  it('a fila mostra a pausa e, na volta, a primeira revisão de hoje', () => {
    const e = iniciar()
    expect(filaDepois(e.estudos, T0).map((i) => i.titulo)).toEqual(['Pausa curta', 'Revisar leis de Newton'])
    const pausa = concluir(e, 25 * MIN)
    expect(filaDepois(pausa.estudos, T0).map((i) => i.titulo)).toEqual(['Revisar leis de Newton'])
  })

  it('as outras fatias ignoram as ações de Estudos', () => {
    const e0 = estadoInicial('cheio')
    const e1 = iniciar(e0)
    expect(e1.tarefas).toBe(e0.tarefas)
    expect(e1.agenda).toBe(e0.agenda)
    expect(e1.financas).toBe(e0.financas)
  })
})
