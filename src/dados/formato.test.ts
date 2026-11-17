import { describe, expect, it } from 'vitest'
import { adicionarDias, atraso, cronometro, dataLonga, dataMedia, diaAbrev, diasEntre, dinheiro, duracao, horaMin, instante, isoData } from './formato'

describe('formatos do Nexus', () => {
  it('dinheiro com centavos e menos tipográfico', () => {
    expect(dinheiro(124000)).toBe('R$ 1.240,00')
    expect(dinheiro(-4500)).toBe('− R$ 45,00')
    expect(dinheiro(160000, { sinal: true })).toBe('+ R$ 1.600,00')
    expect(dinheiro(0, { sinal: true })).toBe('R$ 0,00')
  })

  it('durações', () => {
    expect(duracao(45)).toBe('45 min')
    expect(duracao(60)).toBe('1h')
    expect(duracao(320)).toBe('5h20')
    expect(duracao(125)).toBe('2h05')
  })

  it('datas por extenso, sem "-feira" no fim de semana', () => {
    expect(dataLonga('2026-11-17')).toBe('Terça-feira, 17/11')
    expect(dataLonga('2026-11-21')).toBe('Sábado, 21/11')
    expect(dataMedia('2026-11-17')).toBe('Terça, 17/11')
    expect(diaAbrev('2026-11-18', true)).toBe('Qua')
  })

  it('contas de dias', () => {
    expect(adicionarDias('2026-11-30', 1)).toBe('2026-12-01')
    expect(diasEntre('2026-11-15', '2026-11-17')).toBe(2)
    expect(atraso(1)).toBe('há 1 dia')
    expect(atraso(2)).toBe('há 2 dias')
  })

  it('instante e volta, no fuso de Recife', () => {
    const t = new Date(instante('2026-11-17', '14:32'))
    expect(isoData(t)).toBe('2026-11-17')
    expect(horaMin(t)).toBe('14:32')
  })

  it('cronômetro', () => {
    expect(cronometro(24 * 60 + 10)).toBe('24:10')
    expect(cronometro(5)).toBe('00:05')
    expect(cronometro(3725)).toBe('1:02:05')
  })
})
