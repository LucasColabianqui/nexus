import { describe, expect, it } from 'vitest'
import { reduzir, estadoInicial } from '../dados/loja'
import { instante } from '../dados/formato'
import { abaDaRota, lerMais, lerModulos, montarBackup, nomeDoBackup, tamanhoDoArquivo, textoDoBackup } from './configuracoesDados'

const AGORA = new Date(instante('2026-11-17', '14:32'))

describe('módulos', () => {
  it('lê os 5 módulos da v1 por grupo, todos ligados nos dados de exemplo', () => {
    const l = lerModulos(estadoInicial().config)
    expect(l.grupos.map((g) => [g.rotulo, g.modulos.map((m) => m.rotulo)])).toEqual([
      ['Profissional', ['Tarefas', 'Agenda']],
      ['Pessoal', ['Estudos', 'Finanças', 'Jogador']],
    ])
    expect(l.folio).toBe('5 de 5 ligados')
    // Hoje e Assistente não são módulos.
    expect(l.grupos.flatMap((g) => g.modulos.map((m) => m.id))).not.toContain('hoje')
  })

  it('config/modulo desliga e liga de novo; o fólio acompanha', () => {
    let e = reduzir(estadoInicial(), { tipo: 'config/modulo', id: 'jogador', ligado: false })
    e = reduzir(e, { tipo: 'config/modulo', id: 'agenda', ligado: false })
    const l = lerModulos(e.config)
    expect(l.folio).toBe('3 de 5 ligados')
    expect(l.grupos[0].ligados).toBe(1)
    e = reduzir(e, { tipo: 'config/modulo', id: 'agenda', ligado: true })
    expect(lerModulos(e.config).folio).toBe('4 de 5 ligados')
  })

  it('a aba vem da rota; sem aba ou com uma da v1.1, nenhuma', () => {
    expect(abaDaRota(['configuracoes', 'dados'])).toBe('dados')
    expect(abaDaRota(['configuracoes'])).toBeUndefined()
    expect(abaDaRota(['configuracoes', 'integracoes'])).toBeUndefined()
  })
})

describe('backup', () => {
  it('o nome do arquivo leva a data de hoje', () => {
    expect(nomeDoBackup(AGORA)).toBe('nexus-2026-11-17.json')
  })

  it('o JSON é válido, traz todas as fatias e deixa a ui de fora', () => {
    let e = estadoInicial()
    e = reduzir(e, { tipo: 'ui/abrirCaptura', modo: 'busca' })
    e = reduzir(e, { tipo: 'config/modulo', id: 'jogador', ligado: false })
    const lido = JSON.parse(textoDoBackup(e, AGORA))
    expect(lido.formato).toBe('nexus-backup')
    expect(lido.versao).toBe(1)
    expect(lido.exportadoEm).toBe(AGORA.toISOString())
    expect(lido.dados.ui).toBeUndefined()
    expect(Object.keys(lido.dados).sort()).toEqual(Object.keys(e).filter((k) => k !== 'ui').sort())
    expect(lido.dados.config.modulos).toEqual({ jogador: false })
    expect(lido.dados.tarefas.itens.length).toBe(e.tarefas.itens.length)
    // Sem perder nada no caminho: o que volta é igual ao que foi.
    expect(lido.dados).toEqual(JSON.parse(JSON.stringify(montarBackup(e, AGORA).dados)))
  })

  it('tamanho legível', () => {
    expect(tamanhoDoArquivo(200)).toBe('1 KB')
    expect(tamanhoDoArquivo(38_900)).toBe('38 KB')
    expect(tamanhoDoArquivo(1.5 * 1024 * 1024)).toBe('1,5 MB')
  })
})

describe('Mais', () => {
  it('lista os módulos ligados por grupo, a contagem de tarefas e, depois, Alertas e Configurações', () => {
    const l = lerMais(estadoInicial(), AGORA)
    expect(l.grupos.map((g) => g.destinos.map((d) => d.id))).toEqual([
      ['tarefas', 'agenda'],
      ['estudos', 'financas', 'jogador'],
    ])
    expect(l.grupos[0].destinos[0].contagem).toBeGreaterThan(0)
    expect(l.grupos[0].destinos[1].contagem).toBeUndefined()
    expect(l.geral.map((d) => d.id)).toEqual(['alertas', 'configuracoes'])
    expect(l.folio).toBe('5 módulos ligados')
  })

  it('só o que está ligado; um grupo sem nada ligado some', () => {
    let e = estadoInicial()
    for (const id of ['tarefas', 'agenda', 'jogador']) e = reduzir(e, { tipo: 'config/modulo', id, ligado: false })
    const l = lerMais(e, AGORA)
    expect(l.grupos.map((g) => [g.id, g.destinos.map((d) => d.id)])).toEqual([['pessoal', ['estudos', 'financas']]])
    expect(l.folio).toBe('2 módulos ligados')
  })

  it('tudo desligado: nenhum grupo, e Alertas e Configurações continuam', () => {
    let e = estadoInicial()
    for (const id of ['tarefas', 'agenda', 'estudos', 'financas', 'jogador']) e = reduzir(e, { tipo: 'config/modulo', id, ligado: false })
    const l = lerMais(e, AGORA)
    expect(l.grupos).toEqual([])
    expect(l.ligados).toBe(0)
    expect(l.folio).toBe('nenhum módulo ligado')
    expect(l.geral).toHaveLength(2)
  })
})
