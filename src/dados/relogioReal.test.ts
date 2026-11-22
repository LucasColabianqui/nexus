// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { adiantarRelogio, agora, definirRelogio, emRelogioReal, usarRelogioReal } from './formato'
import { CHAVE_RELOGIO, prepararPersistencia, RELOGIO_REAL } from './persistencia'
import { marcarRelogioRealSeConectou } from '../google/cliente'

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/#/hoje')
})
afterEach(() => definirRelogio(Date.UTC(2026, 10, 17, 17, 32)))

describe('relógio real depois de conectar o Google', () => {
  it('a volta do login (?google=conectado) marca o relógio real, e a carga seguinte o respeita', () => {
    window.history.replaceState(null, '', '/?google=conectado#/agenda')
    marcarRelogioRealSeConectou()
    expect(localStorage.getItem(CHAVE_RELOGIO)).toBe(RELOGIO_REAL)
    const p = prepararPersistencia()
    expect(p).toMatchObject({ ativa: true, relogioReal: true })
    expect(p.partidaReal).toBeUndefined()
    // A marca fica: não vira um número.
    expect(localStorage.getItem(CHAVE_RELOGIO)).toBe(RELOGIO_REAL)
  })

  it('na demonstração (?estado=) a volta do login não mexe no relógio', () => {
    window.history.replaceState(null, '', '/?estado=vazio&google=conectado#/agenda')
    marcarRelogioRealSeConectou()
    expect(localStorage.getItem(CHAVE_RELOGIO)).toBeNull()
  })

  it('outro retorno (negado, erro) não muda nada', () => {
    window.history.replaceState(null, '', '/?google=negado#/agenda')
    marcarRelogioRealSeConectou()
    expect(localStorage.getItem(CHAVE_RELOGIO)).toBeNull()
  })

  it('no relógio real, o agora é o de verdade e importar um backup não o adianta', () => {
    usarRelogioReal()
    expect(emRelogioReal()).toBe(true)
    expect(Math.abs(agora().getTime() - Date.now())).toBeLessThan(50)
    expect(adiantarRelogio(Date.now() + 86_400_000)).toBe(0)
  })
})
