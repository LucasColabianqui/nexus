// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { App, Socorro } from '../App'
import { responder } from '../assistente/simulador'
import { Gravador } from './Gravador'
import { agora, definirRelogio, instante, partidaPara } from './formato'
import { estadoInicial, ProvedorLoja, reduzir, useLoja, type Estado } from './loja'
import type { Demo } from './tipos'
import {
  adiantarRelogioAte,
  apagarGuardado,
  CHAVE_DADOS,
  CHAVE_ILEGIVEL,
  CHAVE_RELOGIO,
  conferirGuardado,
  doGuardado,
  ehDemonstracao,
  gravar,
  instanteDoArquivo,
  pagina,
  paraGuardar,
  pedirExemploNaProximaCarga,
  persistenciaAtiva,
  porDeLado,
  prepararPersistencia,
  VERSAO,
} from './persistencia'

const REAL = Date.UTC(2026, 10, 20, 12, 0)
const DEMOS: Demo[] = ['cheio', 'vazio', 'concluido', 'carregando', 'erro']

beforeEach(() => {
  window.history.replaceState(null, '', '/#/hoje')
  // Cada teste é uma carga nova da página: a persistência vale e a gravação volta a valer (ver suspenderGravacao).
  prepararPersistencia(REAL)
  localStorage.clear()
  definirRelogio(instante('2026-11-17', '14:32'))
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const ida = (e: Estado) => JSON.parse(JSON.stringify(paraGuardar(e, REAL)))

describe('o que vai e o que volta', () => {
  it('ida e volta: tudo menos a ui, que é do momento', () => {
    let e = estadoInicial('cheio')
    e = reduzir(e, { tipo: 'tarefas/concluir', id: 't-lista3', em: '2026-11-17T17:40:00.000Z' })
    e = reduzir(e, { tipo: 'ui/abrirAssistente' })
    const g = ida(e)
    expect(g.dados.ui).toBeUndefined()
    expect(g.versao).toBe(VERSAO)
    const volta = doGuardado(g)!
    expect(volta.tarefas).toEqual(e.tarefas)
    expect(volta.financas).toEqual(e.financas)
    expect(volta.estudos).toEqual(e.estudos)
    expect(volta.config).toEqual(e.config)
    expect(volta.ui).toEqual(estadoInicial('cheio').ui)
    expect(volta.ui.assistenteAberto).toBe(false)
  })

  it('o que vem da demonstração vira uso normal ao voltar', () => {
    expect(doGuardado(ida(estadoInicial('vazio')))!.demo).toBe('cheio')
  })

  it('campo que falta ou veio com o tipo errado volta ao exemplo, sem quebrar', () => {
    const g = ida(estadoInicial('cheio'))
    delete g.dados.agenda
    g.dados.tarefas.itens = 'não é lista'
    g.dados.config.nome = 42
    delete g.dados.config.modulos
    const volta = doGuardado(g)!
    const base = estadoInicial('cheio')
    expect(volta.agenda).toEqual(base.agenda)
    expect(volta.tarefas.itens).toEqual(base.tarefas.itens)
    expect(volta.config.nome).toBe('Bia')
    expect(volta.config.modulos).toEqual({})
  })

  it('campos guardados que o exemplo não tem (opcionais) passam como vieram', () => {
    const g = ida(estadoInicial('cheio'))
    g.dados.config.modulos = { agenda: false }
    expect(doGuardado(g)!.config.modulos).toEqual({ agenda: false })
  })

  it('não é do Nexus, ou é de uma versão mais nova: null', () => {
    expect(doGuardado(null)).toBeNull()
    expect(doGuardado({ linhas: [] })).toBeNull()
    expect(doGuardado({ ...ida(estadoInicial('cheio')), versao: VERSAO + 1 })).toBeNull()
    expect(doGuardado({ ...ida(estadoInicial('cheio')), dados: [] })).toBeNull()
  })

  it('o arquivo do Exportar tudo também serve (formato nexus-backup)', () => {
    const { ui: _ui, ...dados } = estadoInicial('cheio')
    expect(doGuardado({ formato: 'nexus-backup', versao: 1, exportadoEm: '2026-11-17T17:32:00.000Z', dados })).not.toBeNull()
  })
})

describe('ao abrir a página', () => {
  it('?estado= e ?acesso= são demonstração: nada é lido nem gravado', () => {
    expect(ehDemonstracao('?estado=vazio')).toBe(true)
    expect(ehDemonstracao('?acesso=fora')).toBe(true)
    expect(ehDemonstracao('')).toBe(false)
    expect(ehDemonstracao('?r=3')).toBe(false)
    localStorage.setItem(CHAVE_DADOS, JSON.stringify(ida(estadoInicial('cheio'))))
    window.history.replaceState(null, '', '/?estado=vazio#/hoje')
    expect(prepararPersistencia(REAL)).toEqual({ ativa: false })
    expect(localStorage.getItem(CHAVE_RELOGIO)).toBeNull()
  })

  it('primeira visita: ativa, sem dados, e o relógio começa agora', () => {
    expect(prepararPersistencia(REAL)).toEqual({ ativa: true, partidaReal: REAL })
    expect(localStorage.getItem(CHAVE_RELOGIO)).toBe(String(REAL))
  })

  it('volta: lê os dados e mantém a partida do relógio (o tempo continua de onde estava)', () => {
    localStorage.setItem(CHAVE_RELOGIO, String(REAL - 3_600_000))
    let e = estadoInicial('cheio')
    e = reduzir(e, { tipo: 'config/modulo', id: 'jogador', ligado: false })
    localStorage.setItem(CHAVE_DADOS, JSON.stringify(ida(e)))
    const p = prepararPersistencia(REAL)
    expect(p.ativa).toBe(true)
    expect(p.partidaReal).toBe(REAL - 3_600_000)
    expect(p.inicial!.config.modulos).toEqual({ jogador: false })
  })

  it('relógio guardado no futuro ou estragado recomeça agora', () => {
    localStorage.setItem(CHAVE_RELOGIO, String(REAL + 1000))
    expect(prepararPersistencia(REAL).partidaReal).toBe(REAL)
    localStorage.setItem(CHAVE_RELOGIO, 'abc')
    expect(prepararPersistencia(REAL).partidaReal).toBe(REAL)
  })

  it('dados ilegíveis: ficam guardados à parte e o app começa do exemplo', () => {
    localStorage.setItem(CHAVE_DADOS, '{ quebrado')
    const p = prepararPersistencia(REAL)
    expect(p).toMatchObject({ ativa: true, ilegivel: true })
    expect(p.inicial).toBeUndefined()
    expect(localStorage.getItem(CHAVE_ILEGIVEL)).toBe('{ quebrado')
    expect(localStorage.getItem(CHAVE_DADOS)).toBeNull()
  })

  it('o navegador recusa ler: segue sem guardar', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    expect(prepararPersistencia(REAL)).toEqual({ ativa: false })
  })

  it('gravar devolve false se o navegador recusar (cota cheia)', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    expect(gravar(estadoInicial('cheio'))).toBe(false)
  })
})

// ---------------------------------------------------------------- o Gravador na loja

let loja: ReturnType<typeof useLoja>
function Espiao() {
  loja = useLoja()
  return null
}
const montar = (inicial?: Estado) =>
  render(
    <ProvedorLoja inicial={inicial}>
      <Gravador />
      <Espiao />
    </ProvedorLoja>,
  )
const guardado = () => JSON.parse(localStorage.getItem(CHAVE_DADOS)!)

describe('Gravador', () => {
  it('grava depois de uma espera curta, uma vez por rajada de mudanças', () => {
    vi.useFakeTimers()
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    montar()
    act(() => vi.advanceTimersByTime(500))
    const depoisDaPrimeira = setItem.mock.calls.length
    act(() => {
      loja.despachar({ tipo: 'config/modulo', id: 'agenda', ligado: false })
      loja.despachar({ tipo: 'config/modulo', id: 'jogador', ligado: false })
    })
    expect(setItem.mock.calls.length).toBe(depoisDaPrimeira)
    act(() => vi.advanceTimersByTime(500))
    expect(setItem.mock.calls.length).toBe(depoisDaPrimeira + 1)
    expect(guardado().dados.config.modulos).toEqual({ agenda: false, jogador: false })
  })

  it('mudança só da ui (toast, gaveta) não grava de novo', () => {
    vi.useFakeTimers()
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    montar()
    act(() => vi.advanceTimersByTime(500))
    const n = setItem.mock.calls.length
    act(() => loja.despachar({ tipo: 'ui/abrirAssistente' }))
    act(() => vi.advanceTimersByTime(500))
    expect(setItem.mock.calls.length).toBe(n)
  })

  it('sair da página grava na hora o que estava na espera', () => {
    vi.useFakeTimers()
    montar()
    act(() => vi.advanceTimersByTime(500))
    act(() => loja.despachar({ tipo: 'config/modulo', id: 'estudos', ligado: false }))
    act(() => {
      window.dispatchEvent(new Event('pagehide'))
    })
    expect(guardado().dados.config.modulos).toEqual({ estudos: false })
  })

  it('outra aba gravou: esta carrega, sem gravar de volta (sem pingue-pongue)', () => {
    vi.useFakeTimers()
    montar()
    act(() => vi.advanceTimersByTime(500))
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const daOutra = reduzir(estadoInicial('cheio'), { tipo: 'config/modulo', id: 'financas', ligado: false })
    const texto = JSON.stringify(paraGuardar(daOutra, REAL))
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: CHAVE_DADOS, newValue: texto }))
    })
    expect(loja.estado.config.modulos).toEqual({ financas: false })
    act(() => vi.advanceTimersByTime(500))
    expect(setItem).not.toHaveBeenCalled()
  })

  it('a ui do momento fica quando outra aba grava', () => {
    vi.useFakeTimers()
    montar()
    act(() => loja.despachar({ tipo: 'ui/abrirAssistente' }))
    const daOutra = reduzir(estadoInicial('cheio'), { tipo: 'config/modulo', id: 'financas', ligado: false })
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: CHAVE_DADOS, newValue: JSON.stringify(paraGuardar(daOutra, REAL)) }))
    })
    expect(loja.estado.ui.assistenteAberto).toBe(true)
  })

  it('o navegador recusou gravar: avisa uma vez, com o caminho do backup', () => {
    vi.useFakeTimers()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    montar()
    act(() => vi.advanceTimersByTime(500))
    act(() => loja.despachar({ tipo: 'config/modulo', id: 'agenda', ligado: false }))
    act(() => vi.advanceTimersByTime(500))
    const avisos = loja.estado.ui.toasts.filter((t) => t.mensagem.startsWith('Não deu para salvar'))
    expect(avisos).toHaveLength(1)
    expect(avisos[0].mensagem).toMatch(/Exporte um backup/)
  })
})

// ---------------------------------------------------------------- conferência item a item

describe('o app montado de novo na mesma carga (o Vite, ao editar o código)', () => {
  it('a loja começa do guardado mais novo, e não do que foi lido ao abrir a página: nada se perde', () => {
    vi.useFakeTimers()
    const p = prepararPersistencia(REAL)
    // Depois de abrir a página, o uso gravou uma mudança (um módulo desligado).
    gravar(reduzir(estadoInicial('cheio'), { tipo: 'config/modulo', id: 'agenda', ligado: false }), REAL)
    // O app é montado de novo com a mesma `persistencia` da abertura (sem a mudança).
    render(<App persistencia={p} />)
    act(() => vi.advanceTimersByTime(500))
    expect(guardado().dados.config.modulos).toEqual({ agenda: false })
  })
})

describe('conferência item a item', () => {
  it('os dados de exemplo de todas as demonstrações passam inteiros, sem nada de fora', () => {
    for (const d of DEMOS) {
      const e = estadoInicial(d)
      const c = conferirGuardado(ida(e))!
      expect(c.descartados, d).toBe(0)
      for (const fatia of ['tarefas', 'agenda', 'financas', 'notas', 'habitos', 'config', 'estudos', 'jogador', 'alertas', 'assistente'] as const)
        expect(c.estado[fatia], `${d} ${fatia}`).toEqual(e[fatia])
    }
  })

  it('um estado de uso (conversa, propostas aplicadas e decididas, gasto, Pomodoro rodando) passa inteiro', () => {
    const em = new Date(instante('2026-11-17', '14:32'))
    let e = estadoInicial('cheio')
    for (const [i, texto] of ['Monte meu dia. A reunião com a Ana passou para quarta às 10h.', 'gastei 45 no mercado'].entries()) {
      e = reduzir(e, { tipo: 'assistente/enviar', mensagem: { id: `m${i}`, autor: 'voce', tipo: 'texto', texto, em: em.toISOString() } })
      e = reduzir(e, { tipo: 'assistente/responder', ...responder(e, texto, em, `r${i}`) })
      const p = e.assistente.propostas.at(-1)!
      for (const d of p.decisoes) e = reduzir(e, { tipo: 'assistente/decidir', propostaId: p.id, decisaoId: d.id, opcaoId: d.opcoes[0].id })
      e = reduzir(e, { tipo: 'assistente/confirmar', propostaId: p.id, em: em.toISOString() })
    }
    e = reduzir(e, { tipo: 'estudos/iniciarPomodoro', sessaoId: 's-1', materiaId: 'm-calculo', assunto: 'lista 3', em: em.toISOString() })
    expect(e.assistente.propostas.map((p) => p.estado)).toEqual(['aplicada', 'aplicada'])
    expect(e.assistente.propostas[0].decisoes.length).toBeGreaterThan(0)
    expect(e.estudos.pomodoro).not.toBeNull()
    const c = conferirGuardado(ida(e))!
    expect(c.descartados).toBe(0)
    for (const fatia of ['tarefas', 'agenda', 'financas', 'estudos', 'jogador', 'assistente'] as const) expect(c.estado[fatia], fatia).toEqual(e[fatia])
  })

  it('opcional ou anulável guardado vazio continua vazio: não vira dado da Bia (ida e volta exata do ?estado=vazio)', () => {
    const e = estadoInicial('vazio')
    expect(e.estudos.foco).toBeNull()
    expect(e.jogador.semana).toBeUndefined()
    for (const g of [ida(e), JSON.parse(JSON.stringify({ formato: 'nexus-backup', versao: 1, exportadoEm: '2026-11-17T17:32:00.000Z', dados: e }))]) {
      const volta = doGuardado(g)!
      expect(volta.estudos.foco).toBeNull()
      expect(volta.estudos.pomodoro).toBeNull()
      expect(volta.jogador.semana).toBeUndefined()
      expect(volta.estudos).toEqual(e.estudos)
      expect(volta.jogador).toEqual(e.jogador)
    }
  })

  it('item nulo ou incompleto numa lista fica de fora, o resto fica, e conta quantos saíram', () => {
    const g = ida(estadoInicial('cheio'))
    const n = g.dados.tarefas.itens.length
    g.dados.tarefas.itens.push(null, { id: 't-x', etapa: 'andamento', paraHoje: true, versao: 1 })
    g.dados.financas.lancamentos.push({ id: 'x' })
    g.dados.agenda.eventos.unshift({ id: 'x' })
    const c = conferirGuardado(g)!
    expect(c.descartados).toBe(4)
    expect(c.estado.tarefas.itens).toHaveLength(n)
    expect(c.estado.tarefas.itens.every((t) => typeof t.titulo === 'string' && Array.isArray(t.subtarefas))).toBe(true)
    expect(c.estado.financas.lancamentos.some((l) => l.id === 'x')).toBe(false)
    expect(c.estado.agenda.eventos.some((ev) => ev.id === 'x')).toBe(false)
  })

  it('dentro do item: subtarefa ruim sai e a tarefa fica; opcional nulo some; opcional com o tipo errado tira o item', () => {
    const g = ida(estadoInicial('cheio'))
    const [a, b] = g.dados.tarefas.itens
    a.subtarefas = [{ id: 's1', titulo: 'ok', feita: false }, { id: 's2' }]
    a.prazo = null
    b.prazo = 42
    const c = conferirGuardado(g)!
    const ta = c.estado.tarefas.itens.find((t) => t.id === a.id)!
    expect(ta.subtarefas).toEqual([{ id: 's1', titulo: 'ok', feita: false }])
    expect('prazo' in ta).toBe(false)
    expect(c.estado.tarefas.itens.some((t) => t.id === b.id)).toBe(false)
    expect(c.descartados).toBe(2)
  })

  it('ao abrir: itens incompletos ficam de fora, o original fica à parte e o app avisa', () => {
    const g = ida(estadoInicial('cheio'))
    g.dados.tarefas.itens.push(null)
    const texto = JSON.stringify(g)
    localStorage.setItem(CHAVE_DADOS, texto)
    const p = prepararPersistencia(REAL)
    expect(p).toMatchObject({ ativa: true, incompletos: 1 })
    expect(p.inicial!.tarefas.itens).not.toContain(null)
    expect(localStorage.getItem(CHAVE_ILEGIVEL)).toBe(texto)
    // O guardado continua lá até a próxima gravação (que já vem limpa).
    expect(localStorage.getItem(CHAVE_DADOS)).toBe(texto)
  })
})

// ---------------------------------------------------------------- demonstração

describe('demonstração não lê, não grava e não apaga', () => {
  it('os ganchos de demonstração dos fluxos também são demonstração (só em desenvolvimento)', () => {
    for (const p of ['pedido', 'passo', 'pomodoro', 'capturar', 'digitar', 'buscar']) {
      expect(ehDemonstracao(`?${p}=x`), p).toBe(true)
      expect(ehDemonstracao(`?${p}=x`, false), p).toBe(false)
    }
    expect(ehDemonstracao('?estado=cheio', false)).toBe(true)
    expect(ehDemonstracao('?acesso=fora', false)).toBe(true)
  })

  it('?pomodoro=rodando e ?pedido=…&passo=aplicar não leem nem gravam o que está guardado', () => {
    const texto = JSON.stringify(ida(estadoInicial('cheio')))
    localStorage.setItem(CHAVE_DADOS, texto)
    for (const url of ['/?pomodoro=rodando#/estudos', '/?pedido=Monte%20meu%20dia&passo=aplicar#/hoje']) {
      window.history.replaceState(null, '', url)
      expect(prepararPersistencia(REAL), url).toEqual({ ativa: false })
      expect(persistenciaAtiva()).toBe(false)
    }
    expect(localStorage.getItem(CHAVE_DADOS)).toBe(texto)
  })

  it('na demonstração, apagar e pôr de lado não fazem nada com os dados de verdade', () => {
    const texto = JSON.stringify(ida(estadoInicial('cheio')))
    localStorage.setItem(CHAVE_DADOS, texto)
    localStorage.setItem(CHAVE_RELOGIO, String(REAL - 1000))
    window.history.replaceState(null, '', '/?estado=vazio#/configuracoes/dados')
    prepararPersistencia(REAL)
    expect(apagarGuardado()).toBe(false)
    expect(porDeLado()).toBe(false)
    expect(localStorage.getItem(CHAVE_DADOS)).toBe(texto)
    expect(localStorage.getItem(CHAVE_RELOGIO)).toBe(String(REAL - 1000))
  })

  it('com a persistência ativa, apagar tira os dados e o relógio', () => {
    localStorage.setItem(CHAVE_DADOS, JSON.stringify(ida(estadoInicial('cheio'))))
    prepararPersistencia(REAL)
    expect(apagarGuardado()).toBe(true)
    expect(localStorage.getItem(CHAVE_DADOS)).toBeNull()
    expect(localStorage.getItem(CHAVE_RELOGIO)).toBeNull()
  })
})

// ---------------------------------------------------------------- relógio

describe('relógio', () => {
  it('o guardado leva o instante do relógio do app; o backup usa o exportadoEm', () => {
    const g = ida(estadoInicial('cheio'))
    expect(g.relogio).toBe(new Date(instante('2026-11-17', '14:32')).toISOString())
    expect(instanteDoArquivo(g)).toBe(instante('2026-11-17', '14:32'))
    expect(instanteDoArquivo({ formato: 'nexus-backup', exportadoEm: '2026-11-20T13:00:00.000Z' })).toBe(Date.parse('2026-11-20T13:00:00.000Z'))
    // O salvoEm é o relógio de verdade: não serve.
    expect(instanteDoArquivo({ formato: 'nexus-dados', salvoEm: '2026-11-20T13:00:00.000Z' })).toBeUndefined()
  })

  it('ao abrir, o relógio nunca fica antes do último instante gravado (a marca sumiu ou ficou para trás)', () => {
    const ultimo = instante('2026-11-20', '10:00')
    localStorage.setItem(CHAVE_DADOS, JSON.stringify(paraGuardar(estadoInicial('cheio'), REAL, ultimo)))
    expect(prepararPersistencia(REAL).partidaReal).toBe(partidaPara(ultimo, REAL))
    localStorage.setItem(CHAVE_RELOGIO, String(REAL - 3_600_000))
    expect(prepararPersistencia(REAL).partidaReal).toBe(partidaPara(ultimo, REAL))
    // Uma marca que já está depois do último instante fica como está.
    localStorage.setItem(CHAVE_RELOGIO, String(partidaPara(ultimo, REAL) - 1000))
    expect(prepararPersistencia(REAL).partidaReal).toBe(partidaPara(ultimo, REAL) - 1000)
  })

  it('adiantar até um instante: o relógio e a marca guardada andam juntos; nunca volta', () => {
    prepararPersistencia(REAL)
    const alvo = instante('2026-11-20', '10:00')
    expect(adiantarRelogioAte(alvo)).toBe(true)
    expect(agora().getTime()).toBe(alvo)
    expect(Number(localStorage.getItem(CHAVE_RELOGIO))).toBe(REAL - (alvo - instante('2026-11-17', '14:32')))
    expect(adiantarRelogioAte(instante('2026-11-18', '09:00'))).toBe(false)
    expect(agora().getTime()).toBe(alvo)
  })
})

// ---------------------------------------------------------------- outra aba

describe('Gravador e as outras abas', () => {
  it('o que vai para o navegador não leva a sessão: Sair em outra aba não tira esta nem fecha o que está aberto', () => {
    vi.useFakeTimers()
    montar()
    act(() => loja.despachar({ tipo: 'ui/abrirCaptura' }))
    const daOutra = reduzir(reduzir(estadoInicial('cheio'), { tipo: 'acesso/sair' }), { tipo: 'config/modulo', id: 'agenda', ligado: false })
    const g = paraGuardar(daOutra, REAL)
    expect('acesso' in g.dados).toBe(false)
    // Um guardado que ainda leve a sessão (gravado antes desta regra) também não tira esta aba.
    const antigo = { ...g, dados: { ...g.dados, acesso: daOutra.acesso } }
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: CHAVE_DADOS, newValue: JSON.stringify(antigo) }))
    })
    expect(loja.estado.config.modulos).toEqual({ agenda: false })
    expect(loja.estado.acesso.sessao).toBe('dentro')
    expect(loja.estado.ui.captura.aberta).toBe(true)
  })

  it('outra aba voltou aos dados de exemplo (o relógio sumiu): esta recarrega, sem gravar por cima o que tinha', () => {
    vi.useFakeTimers()
    const recarregar = vi.spyOn(pagina, 'recarregar').mockImplementation(() => {})
    montar()
    act(() => vi.advanceTimersByTime(500))
    act(() => loja.despachar({ tipo: 'config/modulo', id: 'agenda', ligado: false }))
    // O que a outra aba fez: tirou o relógio e os dados.
    localStorage.removeItem(CHAVE_RELOGIO)
    localStorage.removeItem(CHAVE_DADOS)
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: CHAVE_RELOGIO, newValue: null }))
    })
    expect(recarregar).toHaveBeenCalledTimes(1)
    act(() => vi.advanceTimersByTime(500))
    act(() => {
      window.dispatchEvent(new Event('pagehide'))
    })
    expect(localStorage.getItem(CHAVE_DADOS)).toBeNull()
  })

  it('outra aba adiantou o relógio (importou um backup): este segue o mesmo relógio', () => {
    montar()
    const alvo = instante('2026-11-20', '10:00')
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: CHAVE_RELOGIO, newValue: String(partidaPara(alvo)) }))
    })
    expect(Math.abs(agora().getTime() - alvo)).toBeLessThan(1000)
  })

  it('itens guardados incompletos: avisa que ficaram de fora', () => {
    render(
      <ProvedorLoja>
        <Gravador incompletos={2} />
        <Espiao />
      </ProvedorLoja>,
    )
    expect(loja.estado.ui.toasts.map((t) => t.mensagem)).toContain(
      '2 itens guardados estavam incompletos e ficaram de fora. O conteúdo original ficou guardado à parte neste navegador.',
    )
  })
})

// ---------------------------------------------------------------- Desfazer da importação

describe('Desfazer da importação', () => {
  const importar = (e: Estado, importado: Estado) => reduzir(e, { tipo: 'sistema/carregar', estado: importado })

  it('sem nada no meio, volta ao que era; a ui e a sessão desta aba ficam', () => {
    const anterior = reduzir(estadoInicial('cheio'), { tipo: 'ui/abrirAssistente' })
    const importado = doGuardado(ida(estadoInicial('vazio')))!
    let e = importar(anterior, importado)
    expect(e.tarefas).toBe(importado.tarefas)
    expect(e.acesso).toBe(anterior.acesso)
    e = reduzir(e, { tipo: 'sistema/desfazerImportacao', anterior, importado })
    expect(e.tarefas).toBe(anterior.tarefas)
    expect(e.ui.assistenteAberto).toBe(true)
  })

  it('com uma mudança depois, não apaga calado: avisa, e só o "Desfazer mesmo assim" volta', () => {
    const anterior = estadoInicial('cheio')
    const importado = doGuardado(ida(estadoInicial('vazio')))!
    let e = importar(anterior, importado)
    e = reduzir(e, { tipo: 'config/modulo', id: 'tarefas', ligado: false })
    e = reduzir(e, { tipo: 'sistema/desfazerImportacao', anterior, importado })
    expect(e.config.modulos).toEqual({ tarefas: false })
    expect(e.tarefas).toBe(importado.tarefas)
    const aviso = e.ui.toasts.find((t) => t.id === 'toast-desfazer-importacao')!
    expect(aviso.mensagem).toMatch(/mudaram depois da importação/)
    expect(aviso.acao!.rotulo).toBe('Desfazer mesmo assim')
    e = reduzir(e, aviso.acao!.despachar)
    expect(e.tarefas).toBe(anterior.tarefas)
    expect(e.config.modulos).toEqual({})
  })
})

// ---------------------------------------------------------------- no app inteiro

describe('no app inteiro', () => {
  beforeAll(() => {
    window.matchMedia = vi.fn((q: string) => ({ matches: true, media: q, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open')
    }
  })

  it('itens quebrados guardados (o que derrubava o Hoje e o menu) ficam de fora e a tela abre', () => {
    const g = ida(estadoInicial('cheio'))
    g.dados.tarefas.itens.push(null, { id: 't-x', etapa: 'andamento', paraHoje: true, versao: 1 })
    g.dados.agenda.eventos.push({ id: 'x' })
    g.dados.financas.lancamentos.push({ id: 'x' })
    localStorage.setItem(CHAVE_DADOS, JSON.stringify(g))
    const p = prepararPersistencia(REAL)
    expect(p.incompletos).toBe(4)
    render(<App persistencia={p} />)
    expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeTruthy()
    expect(screen.getByText(/4 itens guardados estavam incompletos/)).toBeTruthy()
  })

  function Quebra(): never {
    throw new Error('quebrou')
  }

  it('se a tela quebrar mesmo assim, o socorro baixa os dados como estão e volta ao exemplo, com o guardado à parte', async () => {
    const texto = JSON.stringify(ida(estadoInicial('cheio')))
    localStorage.setItem(CHAVE_DADOS, texto)
    prepararPersistencia(REAL)
    const recarregar = vi.spyOn(pagina, 'recarregar').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const blobs: Blob[] = []
    URL.createObjectURL = vi.fn((b: Blob) => {
      blobs.push(b)
      return 'blob:nexus'
    }) as typeof URL.createObjectURL
    URL.revokeObjectURL = vi.fn()
    const nomes: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      nomes.push(this.download)
    })
    const user = userEvent.setup()
    render(
      <Socorro ativa>
        <Quebra />
      </Socorro>,
    )
    expect(screen.getByText('Esta tela não abriu')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Baixar os dados como estão' }))
    expect(nomes).toEqual(['nexus-guardado-2026-11-17.json'])
    expect(await blobs[0].text()).toBe(texto)
    await user.click(screen.getByRole('button', { name: 'Voltar aos dados de exemplo' }))
    expect(localStorage.getItem(CHAVE_ILEGIVEL)).toBe(texto)
    expect(localStorage.getItem(CHAVE_DADOS)).toBeNull()
    expect(localStorage.getItem(CHAVE_RELOGIO)).toBeNull()
    expect(recarregar).toHaveBeenCalledTimes(1)
  })

  it('na demonstração, o socorro só recarrega: não mexe no que está guardado', async () => {
    const texto = JSON.stringify(ida(estadoInicial('cheio')))
    localStorage.setItem(CHAVE_DADOS, texto)
    window.history.replaceState(null, '', '/?estado=vazio#/hoje')
    prepararPersistencia(REAL)
    const recarregar = vi.spyOn(pagina, 'recarregar').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const user = userEvent.setup()
    render(
      <Socorro ativa={false}>
        <Quebra />
      </Socorro>,
    )
    expect(screen.queryByRole('button', { name: 'Voltar aos dados de exemplo' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Baixar os dados como estão' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Recarregar' }))
    expect(recarregar).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem(CHAVE_DADOS)).toBe(texto)
  })
})

describe('aparelho novo (nada guardado)', () => {
  it('começa em Entrar, não grava os dados de exemplo e, escolhendo começar vazio, grava a conta vazia', async () => {
    sessionStorage.clear()
    const p = prepararPersistencia(REAL)
    expect(p.inicial).toBeUndefined()
    const user = userEvent.setup()
    render(<App persistencia={p} />)
    expect(screen.getByRole('heading', { name: 'Entrar no Nexus' })).toBeTruthy()
    // Fora do app nada é gravado: a Bia não vira "os seus dados".
    await act(() => new Promise((r) => setTimeout(r, 600)))
    expect(localStorage.getItem(CHAVE_DADOS)).toBeNull()

    await user.type(screen.getByLabelText('Chave de acesso'), '7KQ2-9FJD-P4LA{Enter}')
    expect(await screen.findByText('Passo 1 de 4 · Perfil')).toBeTruthy()
    expect(screen.getByRole('radio', { name: /Começar vazio/ })).toHaveProperty('checked', true)
    await act(() => new Promise((r) => setTimeout(r, 600)))
    expect(localStorage.getItem(CHAVE_DADOS)).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Pular' }))
    // Dentro: a conta vazia é gravada, sem as tarefas da Bia.
    await act(() => new Promise((r) => setTimeout(r, 600)))
    const salvo = guardado()
    expect(salvo.dados.tarefas.itens).toEqual([])
    expect(JSON.stringify(salvo.dados)).not.toContain('Revisar lista 3 de Cálculo II')
    // Sem nome digitado: a conta fica sem nome, e o Hoje cumprimenta sem o "Bia" do exemplo.
    expect(salvo.dados.config.nome).toBe('')
    expect(screen.getByText(/^(Bom dia|Boa tarde|Boa noite)( ·|$)/)).toBeTruthy()
    expect(document.body.textContent).not.toContain('Bia')
  })

  it('depois de "Voltar aos dados de exemplo", a carga sem nada guardado abre no exemplo, dentro; o pedido sai ao gravar', async () => {
    sessionStorage.clear()
    pedirExemploNaProximaCarga()
    render(<App persistencia={prepararPersistencia(REAL)} />)
    expect(screen.queryByRole('heading', { name: 'Entrar no Nexus' })).toBeNull()
    expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeTruthy()
    await act(() => new Promise((r) => setTimeout(r, 600)))
    expect(guardado().dados.tarefas.itens.length).toBeGreaterThan(0)
    expect(localStorage.getItem('nexus.comeco')).toBeNull()
  })

  it('quem já tem dados guardados abre dentro, como sempre', () => {
    sessionStorage.clear()
    localStorage.setItem(CHAVE_DADOS, JSON.stringify(ida(estadoInicial('cheio'))))
    render(<App persistencia={prepararPersistencia(REAL)} />)
    expect(screen.queryByRole('heading', { name: 'Entrar no Nexus' })).toBeNull()
    expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeTruthy()
  })
})
