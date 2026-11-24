// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { definirRelogio, instante } from '../../dados/formato'
import { estadoInicial, ProvedorLoja, reduzir, useLoja, type Estado } from '../../dados/loja'
import type { Tarefa } from '../../dados/tarefas'
import { avisoDoHorario, DialogoReagendar } from './Detalhe'
import { useAcoesTarefas } from './usarAcoes'

const HOJE = '2026-11-17'
const AGORA = instante(HOJE, '14:32')
const tarefa = (e: Estado, titulo: string) => e.tarefas.itens.find((t) => t.titulo === titulo)!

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

describe('reagendar com hora e duração', () => {
  it('a ação muda o dia, a hora e a duração; sem os campos, a hora fica como estava', () => {
    const e = estadoInicial('cheio')
    const t = tarefa(e, 'Wireframe da página inicial')
    const depois = reduzir(e, { tipo: 'tarefas/reagendar', id: t.id, para: '2026-11-19', hoje: HOJE, hora: '15:00', duracaoMin: 90 })
    expect(tarefa(depois, 'Wireframe da página inicial')).toMatchObject({ prazo: '2026-11-19', hora: '15:00', duracaoMin: 90 })
    const soDia = reduzir(depois, { tipo: 'tarefas/reagendar', id: t.id, para: '2026-11-20', hoje: HOJE })
    expect(tarefa(soDia, 'Wireframe da página inicial')).toMatchObject({ prazo: '2026-11-20', hora: '15:00' })
    // hora '' tira a hora; sem prazo também não há hora.
    expect(tarefa(reduzir(soDia, { tipo: 'tarefas/reagendar', id: t.id, para: '2026-11-20', hoje: HOJE, hora: '' }), 'Wireframe da página inicial').hora).toBeUndefined()
    expect(tarefa(reduzir(soDia, { tipo: 'tarefas/reagendar', id: t.id, hoje: HOJE }), 'Wireframe da página inicial').hora).toBeUndefined()
  })

  it('mudar a hora solta a tarefa do evento a que estava presa', () => {
    const e = estadoInicial('cheio')
    const presa = e.tarefas.itens.find((t) => t.eventoId)!
    const depois = reduzir(e, { tipo: 'tarefas/reagendar', id: presa.id, para: presa.prazo ?? HOJE, hoje: HOJE, hora: '20:00' })
    expect(depois.tarefas.itens.find((t) => t.id === presa.id)!.eventoId).toBeUndefined()
  })

  it('o aviso: bate com um compromisso, já passou hoje, ou nada', () => {
    const e = estadoInicial('cheio')
    const t = tarefa(e, 'Wireframe da página inicial')
    // Quinta, 19/11, tem a "Aula de Física II" das 09:00 às 11:00.
    expect(avisoDoHorario(e, t, '2026-11-19', '10:00', 30, HOJE)).toBe('Bate com “Aula de Física II” (09:00–11:00). Dá para marcar assim mesmo.')
    expect(avisoDoHorario(e, t, HOJE, '09:00', 30, HOJE)).toBe('Esse horário já passou hoje (agora são 14:32).')
    expect(avisoDoHorario(e, t, '2026-11-19', '13:00', 30, HOJE)).toBeUndefined()
  })
})

function Tela({ id }: { id: string }) {
  const { estado } = useLoja()
  const acoes = useAcoesTarefas()
  ultimo = estado
  return <DialogoReagendar tarefa={estado.tarefas.itens.find((t) => t.id === id)!} hoje={HOJE} aoFechar={() => {}} aoReagendar={acoes.reagendar} />
}
let ultimo: Estado

describe('o diálogo Reagendar', () => {
  it('só mudar a hora mantém o dia; o conflito aparece como aviso, sem impedir', () => {
    const e = estadoInicial('cheio')
    const t: Tarefa = tarefa(e, 'Ler capítulo 4 de Algoritmos')
    render(
      <ProvedorLoja demo="cheio">
        <Tela id={t.id} />
      </ProvedorLoja>,
    )
    // A Reunião com a Ana é às 14:30 (1h) hoje: 15:00 bate.
    fireEvent.change(screen.getByLabelText('Hora (opcional)'), { target: { value: '15:00' } })
    expect(screen.getByRole('status').textContent).toMatch(/Bate com “Reunião com a Ana”/)
    fireEvent.change(screen.getByLabelText('Hora (opcional)'), { target: { value: '20:30' } })
    expect(screen.queryByRole('status')).toBeNull()
    fireEvent.change(screen.getByLabelText('Duração (min)'), { target: { value: '60' } })
    fireEvent.click(screen.getByRole('button', { name: 'Reagendar' }))
    expect(ultimo.tarefas.itens.find((x) => x.id === t.id)).toMatchObject({ prazo: t.prazo, hora: '20:30', duracaoMin: 60 })
  })

  it('sem mudar nada, pede o dia ou a hora', () => {
    const e = estadoInicial('cheio')
    const t = tarefa(e, 'Wireframe da página inicial')
    render(
      <ProvedorLoja demo="cheio">
        <Tela id={t.id} />
      </ProvedorLoja>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Reagendar' }))
    expect(screen.getByRole('alert').textContent).toContain('Escolha o novo prazo ou mude a hora.')
  })
})
