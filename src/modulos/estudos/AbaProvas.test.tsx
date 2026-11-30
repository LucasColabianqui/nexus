// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Toasts } from '../../componentes/Toasts'
import { definirRelogio, instante } from '../../dados/formato'
import { estadoInicial, ProvedorLoja, useLoja, type Estado } from '../../dados/loja'
import { caminhoPercorrido } from './AbaProvas'
import { planoAteProva, todasAsProvas } from './provas'
import { TelaEstudos } from './TelaEstudos'

/** Terça, 17/11/2026, 14:32 em Recife. */
const AGORA = Date.UTC(2026, 10, 17, 17, 32)
const HOJE = '2026-11-17'
let atual: Estado
function Espiao() {
  atual = useLoja().estado
  return null
}

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false
  }
})
beforeEach(() => definirRelogio(AGORA))
afterEach(() => cleanup())

describe('provas: as contas', () => {
  it('todas as provas da agenda, com as que já passaram marcadas', () => {
    const e = estadoInicial('cheio')
    const passada = { id: 'ev-passada', versao: 1, origem: 'nexus' as const, titulo: 'Prova de Cálculo II', data: '2026-11-03', inicio: '08:00', fim: '10:00' }
    const provas = todasAsProvas(e.estudos, [...e.agenda.eventos, passada], AGORA, HOJE)
    expect(provas[0]).toMatchObject({ evento: { id: 'ev-passada' }, passou: true, dias: -14 })
    const fisica = provas.find((p) => p.materia.id === 'm-fisica' && !p.passou)!
    expect(fisica.dias).toBe(3)
  })

  it('o plano: flashcards de hoje, revisões até a prova, simulado e blocos por dia', () => {
    const e = estadoInicial('cheio')
    const fisica = todasAsProvas(e.estudos, e.agenda.eventos, AGORA, HOJE).find((p) => p.materia.id === 'm-fisica' && !p.passou)!
    const plano = planoAteProva(e.estudos, fisica, HOJE)
    expect(plano.map((p) => p.acao)).toEqual(['revisar-cartoes', 'revisoes', 'simulado', 'pomodoro'])
    expect(plano.at(-1)!.texto).toBe('2 blocos de Pomodoro por dia até lá')
  })

  it('o caminho percorrido: as provas feitas sobre o total', () => {
    const e = estadoInicial('cheio')
    const passada = { id: 'ev-passada', versao: 1, origem: 'nexus' as const, titulo: 'Prova de Cálculo II', data: '2026-11-03', inicio: '08:00', fim: '10:00' }
    const provas = todasAsProvas(e.estudos, [...e.agenda.eventos, passada], AGORA, HOJE)
    expect(caminhoPercorrido(provas)).toBe(1 / provas.length)
    expect(caminhoPercorrido([])).toBe(0)
  })

  it('a prova que já passou não tem plano', () => {
    const e = estadoInicial('cheio')
    const p = { evento: { id: 'x', versao: 1, origem: 'nexus' as const, titulo: 'Prova de Física II', data: '2026-11-03', inicio: '08:00', fim: '10:00' }, materia: e.estudos.materias[1], dias: -14, passou: instante('2026-11-03', '10:00') <= AGORA }
    expect(planoAteProva(e.estudos, p, HOJE)).toEqual([])
  })
})

describe('provas: a aba', () => {
  function abrir() {
    window.location.hash = '#/estudos/provas'
    render(
      <ProvedorLoja demo="cheio">
        <TelaEstudos ponto="desktop" />
        <Toasts />
        <Espiao />
      </ProvedorLoja>,
    )
  }

  it('as provas no fio, com o caminho percorrido; a próxima abre com a jornada, dia a dia, até a prova', async () => {
    const u = userEvent.setup()
    abrir()
    const barra = screen.getByRole('progressbar', { name: 'O fio das provas' })
    // Só provas feitas: nenhuma das próximas aconteceu ainda.
    expect(barra.getAttribute('aria-valuenow')).toBe('0')
    expect(screen.getByText('0 de 1 prova feita · 0%')).toBeTruthy()
    const lista = screen.getByRole('list', { name: 'Provas, em ordem de data' })
    const fisica = within(lista).getByRole('button', { name: /Prova de Física II/, expanded: true })
    expect(fisica).toBeTruthy()
    const jornada = screen.getByRole('list', { name: 'A jornada até Prova de Física II' })
    // De hoje (17) até a prova (20): 4 nós; o último é a prova.
    const dias = within(jornada).getAllByRole('button')
    expect(dias).toHaveLength(4)
    expect(dias.at(-1)!.getAttribute('aria-label')).toMatch(/^Sexta, 20\/11, dia da prova: Prova de Física II/)
    // O simulado fica na véspera.
    await u.click(within(jornada).getByRole('button', { name: /^Quinta, 19\/11/ }))
    await u.click(screen.getByRole('button', { name: /Fazer: Fazer um simulado/ }))
    expect(window.location.hash).toBe('#/estudos/simulado/m-fisica')
  })

  it('tocar na prova aberta fecha a jornada', async () => {
    const u = userEvent.setup()
    abrir()
    const fisica = screen.getByRole('button', { name: /Prova de Física II/, expanded: true })
    await u.click(fisica)
    expect(fisica.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('list', { name: 'A jornada até Prova de Física II' })).toBeNull()
  })

  it('"Marcar prova" cria o evento na Agenda, com Desfazer', async () => {
    const u = userEvent.setup()
    abrir()
    await u.click(screen.getByRole('button', { name: 'Marcar prova' }))
    const d = screen.getByRole('dialog', { name: 'Marcar prova' })
    await u.selectOptions(within(d).getByRole('combobox', { name: 'Matéria' }), 'm-algoritmos')
    const dia = within(d).getByLabelText('Dia') as HTMLInputElement
    await u.clear(dia)
    await u.type(dia, '2026-12-04')
    await u.click(within(d).getByRole('button', { name: 'Marcar prova' }))
    expect(atual.agenda.eventos.find((ev) => ev.titulo === 'Prova de Algoritmos')).toMatchObject({ data: '2026-12-04', inicio: '08:00', fim: '10:00', origem: 'nexus' })
    // A prova nova entra no fio.
    expect(screen.getByRole('button', { name: /Prova de Algoritmos/, expanded: false })).toBeTruthy()
    await u.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(atual.agenda.eventos.some((ev) => ev.titulo === 'Prova de Algoritmos')).toBe(false)
  })
})
