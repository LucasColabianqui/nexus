// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { adiantarRelogio, agora, definirRelogio, emRelogioReal, usarRelogioReal } from './formato'
import { CHAVE_RELOGIO, prepararPersistencia, RELOGIO_REAL } from './persistencia'

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/#/hoje')
})
afterEach(() => definirRelogio(Date.UTC(2026, 10, 17, 17, 32)))

describe('relógio real (Google conectado ou app começado do zero)', () => {
  it('a marca `real` em nexus.relogio é respeitada na carga seguinte e não vira um número', () => {
    localStorage.setItem(CHAVE_RELOGIO, RELOGIO_REAL)
    const p = prepararPersistencia()
    expect(p).toMatchObject({ ativa: true, relogioReal: true })
    expect(p.partidaReal).toBeUndefined()
    expect(localStorage.getItem(CHAVE_RELOGIO)).toBe(RELOGIO_REAL)
  })

  it('no relógio real, o agora é o de verdade e importar um backup não o adianta', () => {
    usarRelogioReal()
    expect(emRelogioReal()).toBe(true)
    expect(Math.abs(agora().getTime() - Date.now())).toBeLessThan(50)
    expect(adiantarRelogio(Date.now() + 86_400_000)).toBe(0)
  })
})
