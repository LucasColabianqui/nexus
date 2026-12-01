// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { resumoDoMes } from '../../dados/financas'
import { estadoInicial } from '../../dados/loja'
import { diasDoFio, FioDoMes } from './FioDoMes'

const e = estadoInicial('cheio')
const HOJE = '2026-11-17'
const resumo = resumoDoMes(e.financas, HOJE)

describe('o fio do mês', () => {
  it('um dia por dia do mês: hoje bate com o Saldo, o último com a Previsão, e o dia 1º com o que veio de antes mais o dia', () => {
    const dias = diasDoFio(resumo, HOJE)
    expect(dias).toHaveLength(30)
    expect(dias.find((d) => d.data === HOJE)!.saldoCentavos).toBe(resumo.saldoCentavos)
    expect(dias.at(-1)!.saldoCentavos).toBe(resumo.previsaoCentavos)
    const doDia1 = resumo.lancamentos.filter((l) => l.data.endsWith('-01') && l.meio !== 'cartao').reduce((t, l) => t + l.valorCentavos, 0)
    expect(dias[0].saldoCentavos).toBe(resumo.anteriorCentavos + doDia1)
    expect(dias.filter((d) => d.futuro).every((d) => d.data > HOJE)).toBe(true)
  })

  it('passar o mouse num nó mostra o dia: o saldo e o que entrou e saiu', () => {
    render(<FioDoMes resumo={resumo} hoje={HOJE} />)
    expect(screen.getByRole('img', { name: /Saldo ao longo do mês/ })).toBeTruthy()
    const l = resumo.lancamentos[0]
    const alvo = screen.getAllByRole('button').find((b) => b.getAttribute('aria-label')!.includes(`${l.data.slice(8, 10)}/${l.data.slice(5, 7)}`))!
    fireEvent.focus(alvo)
    expect(screen.getByRole('tooltip').textContent).toContain(l.descricao)
  })
})
