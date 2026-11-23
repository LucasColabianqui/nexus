// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Dispatch } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Acao } from '../../dados/acoes'
import { definirRelogio, instante } from '../../dados/formato'
import { ProvedorLoja, useLoja, type Estado } from '../../dados/loja'
import { Hoje } from '../../telas/Hoje'
import { TelaJogador } from './TelaJogador'

let loja: { estado: Estado; despachar: Dispatch<Acao> }
function Espiao() {
  loja = useLoja()
  return null
}

beforeEach(() => definirRelogio(instante('2026-11-17', '14:32')))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const fracao = (nivel = 8) => screen.getByRole('progressbar', { name: `XP até o nível ${nivel}` }).getAttribute('aria-valuetext')

describe('tela do Jogador', () => {
  it('mostra a ficha, a trilha, as missões e a penalidade do Figma', () => {
    render(
      <ProvedorLoja demo="cheio">
        <TelaJogador ponto="desktop" />
      </ProvedorLoja>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Jogador' })).toBeTruthy()
    expect(screen.getByText('Semana 47: o Nó segura a terça.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Nível 7 · o Nó está firme' })).toBeTruthy()
    // O número do XP fica num <span> à parte (a entrada do Jogador conta ele do zero): a frase é o texto do parágrafo.
    expect(screen.getByText((_, el) => el?.tagName === 'P' && el.textContent === '1.240 XP · faltam 260 · sequência de 6 dias')).toBeTruthy()
    expect(fracao()).toBe('1.240 de 1.500 XP')

    const trilha = screen.getByRole('region', { name: 'Trilha de nível' })
    expect(within(trilha).getAllByRole('listitem')).toHaveLength(5)
    expect(trilha.querySelector('[aria-current="step"]')!.textContent).toBe('nível 7agora')

    const missoes = within(screen.getByRole('region', { name: /Missões da semana/ })).getAllByRole('listitem')
    expect(missoes.map((m) => m.textContent!.replace(/\s+/g, ' ').trim())).toEqual([
      '01Missão 01: sobreviver à segunda-feira, feita+50 XP',
      '02Lavar a louça antes que ela crie consciência, feita+10 XP',
      '03Entregar o resumo de Física antes que vire lenda, a fazer+30 XP',
      '04Ler 20 min por 5 dias seguidos, a fazer+40 XP',
    ])

    const penalidades = screen.getByRole('region', { name: /Penalidades/ })
    expect(within(penalidades).getByText('Resumo de Física atrasado')).toBeTruthy()
    expect(within(penalidades).getByText('há 2 dias · some quando você entregar')).toBeTruthy()
    expect(within(penalidades).getByText('− 15 XP')).toBeTruthy()

    const atributos = screen.getByRole('region', { name: 'Atributos' })
    expect(within(atributos).getByText('igual à semana passada')).toBeTruthy()
  })

  it('concluir a tarefa no Hoje muda o XP do Jogador, e o Desfazer do toast devolve', async () => {
    render(
      <ProvedorLoja demo="cheio">
        <Espiao />
        <Hoje ponto="desktop" />
        <TelaJogador ponto="desktop" />
      </ProvedorLoja>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Concluir “Entregar resumo de Física II”' }))
    // +5 (entregue com atraso), +15 (a penalidade some) e +30 (a missão 03 fecha).
    expect(fracao()).toBe('1.290 de 1.500 XP')
    expect(screen.queryByText('Resumo de Física atrasado')).toBeNull()
    expect(screen.getByText(/^Nenhuma agora\./)).toBeTruthy()

    const desfazer = loja.estado.ui.toasts.at(-1)!.acao!.despachar
    act(() => loja.despachar(desfazer))
    expect(fracao()).toBe('1.240 de 1.500 XP')
    expect(screen.getByText('Resumo de Física atrasado')).toBeTruthy()
  })

  it('depois do domingo, a tela grava a semana nova (gerada das tarefas) sem perder o XP da que acabou', () => {
    definirRelogio(instante('2026-11-24', '10:00'))
    render(
      <ProvedorLoja demo="cheio">
        <Espiao />
        <TelaJogador ponto="desktop" />
      </ProvedorLoja>,
    )
    expect(loja.estado.jogador.semana!.inicio).toBe('2026-11-23')
    expect(loja.estado.jogador.missoesAnteriores.map((m) => m.ref)).toEqual(['2026-11-16/m-segunda', '2026-11-16/m-louca'])
    expect(screen.getByText(/^Semana 48: /)).toBeTruthy()
    expect(screen.queryByText('Semana 47: o Nó segura a terça.')).toBeNull()
    const missoes = within(screen.getByRole('region', { name: /Missões da semana/ })).getAllByRole('listitem')
    expect(missoes).toHaveLength(4)
    expect(screen.queryByText('Entregar o resumo de Física antes que vire lenda')).toBeNull()
  })

  it('vazio: o Nó acabou de chegar e as missões chegam na segunda', () => {
    render(
      <ProvedorLoja demo="vazio">
        <TelaJogador ponto="celular" />
      </ProvedorLoja>,
    )
    expect(screen.getByRole('heading', { name: 'Nível 1 · o Nó acabou de chegar' })).toBeTruthy()
    expect(fracao(2)).toBe('0 de 900 XP')
    expect(screen.getByRole('heading', { name: 'Nenhuma missão nesta semana' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Ver tarefas' })).toBeTruthy()
  })

  it('carregando: o título na hora; passou de 10 s, o erro com Tentar de novo', () => {
    vi.useFakeTimers()
    render(
      <ProvedorLoja demo="carregando">
        <TelaJogador ponto="desktop" />
      </ProvedorLoja>,
    )
    expect(screen.getByRole('status', { name: 'Carregando o Jogador' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Jogador' })).toBeTruthy()
    act(() => vi.advanceTimersByTime(10_000))
    expect(screen.getByRole('alert').textContent).toContain('O Jogador não carregou')
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(screen.getByRole('status', { name: 'Carregando o Jogador' })).toBeTruthy()
  })
})
