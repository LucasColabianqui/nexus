// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Dispatch } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Acao } from '../dados/acoes'
import { contarNaoLidos } from '../dados/alertas'
import { definirRelogio, instante } from '../dados/formato'
import { ProvedorLoja, useLoja, type Estado } from '../dados/loja'
import { Mais } from './Mais'

let loja: { estado: Estado; despachar: Dispatch<Acao> }
function Espiao() {
  loja = useLoja()
  return null
}

const AGORA = instante('2026-11-17', '14:32')

function montar(ponto: 'celular' | 'desktop' = 'celular') {
  window.location.hash = '#/mais'
  const user = userEvent.setup()
  render(
    <ProvedorLoja demo="cheio">
      <Espiao />
      <Mais ponto={ponto} />
    </ProvedorLoja>,
  )
  return user
}

const grupo = (nome: string) => screen.getByRole('region', { name: new RegExp(`^${nome}`) })
const titulos = (el: HTMLElement) => within(el).getAllByRole('button').map((b) => b.querySelector('.t-corpo-forte')!.textContent)

beforeEach(() => definirRelogio(AGORA))
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  window.location.hash = ''
})

describe('Mais', () => {
  it('lista os módulos ligados por grupo e depois Alertas e Configurações', () => {
    montar()
    expect(screen.getByRole('heading', { level: 1, name: 'Mais' })).toBeTruthy()
    expect(screen.getByText('5 módulos ligados')).toBeTruthy()
    expect(titulos(grupo('Profissional'))).toEqual(['Tarefas', 'Agenda'])
    expect(titulos(grupo('Pessoal'))).toEqual(['Estudos', 'Finanças', 'Jogador'])
    expect(titulos(grupo('Geral'))).toEqual(['Alertas', 'Configurações'])
  })

  it('a contagem de tarefas abertas e a de alertas não lidos, com o que contam para o leitor de tela', () => {
    montar()
    const tarefas = within(grupo('Profissional')).getAllByRole('button')[0]
    expect(tarefas.textContent).toMatch(/, \d+ abertas/)
    const alertas = within(grupo('Geral')).getAllByRole('button')[0]
    const n = contarNaoLidos(loja.estado, new Date(AGORA))
    if (n > 0) expect(alertas.textContent).toContain(`, ${n} ${n === 1 ? 'não lido' : 'não lidos'}`)
    else expect(alertas.querySelector('.t-numero-p')).toBeNull()
  })

  it('só o que está ligado: desligar tira a linha, e um grupo vazio some', async () => {
    montar()
    loja.despachar({ tipo: 'config/modulo', id: 'tarefas', ligado: false })
    loja.despachar({ tipo: 'config/modulo', id: 'agenda', ligado: false })
    loja.despachar({ tipo: 'config/modulo', id: 'jogador', ligado: false })
    expect(await screen.findByText('2 módulos ligados')).toBeTruthy()
    expect(screen.queryByRole('region', { name: /^Profissional/ })).toBeNull()
    expect(titulos(grupo('Pessoal'))).toEqual(['Estudos', 'Finanças'])
  })

  it('tudo desligado: o estado vazio leva para Configurações > Módulos', async () => {
    const user = montar()
    for (const id of ['tarefas', 'agenda', 'estudos', 'financas', 'jogador']) loja.despachar({ tipo: 'config/modulo', id, ligado: false })
    expect(await screen.findByText('Nenhum módulo ligado')).toBeTruthy()
    expect(titulos(grupo('Geral'))).toEqual(['Alertas', 'Configurações'])
    await user.click(screen.getByRole('button', { name: 'Ligar módulos' }))
    expect(window.location.hash).toBe('#/configuracoes/modulos')
  })

  it('tocar numa linha leva ao destino; a lupa abre a busca', async () => {
    const user = montar()
    await user.click(within(grupo('Pessoal')).getAllByRole('button')[1])
    expect(window.location.hash).toBe('#/financas')
    await user.click(within(grupo('Geral')).getAllByRole('button')[0])
    expect(window.location.hash).toBe('#/alertas')
    await user.click(screen.getByRole('button', { name: 'Buscar ou capturar' }))
    expect(loja.estado.ui.captura).toEqual({ aberta: true, modo: 'busca' })
  })

  it('no computador, a rota mostra a mesma lista sem quebrar', () => {
    montar('desktop')
    expect(screen.getByRole('heading', { level: 1, name: 'Mais' }).className).toContain('t-display')
    expect(titulos(grupo('Pessoal'))).toEqual(['Estudos', 'Finanças', 'Jogador'])
  })
})
