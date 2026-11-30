// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Toasts } from '../../componentes/Toasts'
import { definirRelogio } from '../../dados/formato'
import { ProvedorLoja, useLoja, type Estado } from '../../dados/loja'
import { nomeDoMes, outroMes, semanasDoMes } from './Calendario'
import { TelaTarefas } from './TelaTarefas'

let atual: Estado
function Espiao() {
  atual = useLoja().estado
  return null
}
function abrir() {
  window.location.hash = '#/tarefas/calendario'
  return render(
    <ProvedorLoja demo="cheio">
      <TelaTarefas ponto="desktop" />
      <Toasts />
      <Espiao />
    </ProvedorLoja>,
  )
}

// Terça, 17/11/2026, 14:32 em Recife.
beforeEach(() => definirRelogio(Date.UTC(2026, 10, 17, 17, 32)))
afterEach(() => cleanup())

describe('Calendário: as contas do mês', () => {
  it('semanas de segunda a domingo que cobrem o mês (novembro de 2026 começa num domingo)', () => {
    const s = semanasDoMes('2026-11')
    expect(s[0]).toEqual(['2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31', '2026-11-01'])
    expect(s.at(-1)![0]).toBe('2026-11-30')
    expect(s).toHaveLength(6)
    expect(semanasDoMes('2027-02')).toHaveLength(4)
  })

  it('o nome e a troca de mês, virando o ano', () => {
    expect(nomeDoMes('2026-11')).toBe('novembro de 2026')
    expect(outroMes('2026-12', 1)).toBe('2027-01')
    expect(outroMes('2026-01', -1)).toBe('2025-12')
  })
})

describe('Calendário: a tela', () => {
  it('abre no mês de hoje, com hoje escolhido; trocar de mês muda o título', async () => {
    const u = userEvent.setup()
    abrir()
    expect(screen.getByRole('heading', { name: 'novembro de 2026' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: /Hoje, 17\/11/ })).toBeTruthy()
    await u.click(screen.getByRole('button', { name: 'Próximo mês' }))
    expect(screen.getByRole('heading', { name: 'dezembro de 2026' })).toBeTruthy()
    await u.click(screen.getByRole('button', { name: 'Este mês' }))
    expect(screen.getByRole('heading', { name: 'novembro de 2026' })).toBeTruthy()
  })

  it('clicar num dia mostra as tarefas dele; "Adicionar" cria com o prazo do dia', async () => {
    const u = userEvent.setup()
    abrir()
    const comPrazo = atual.tarefas.itens.find((t) => t.prazo === '2026-11-19' && !t.removidaEm)!
    await u.click(screen.getByRole('button', { name: /^Quinta, 19\/11:/ }))
    const painel = screen.getByRole('heading', { name: /Quinta, 19\/11/ }).closest('section')!
    expect(within(painel).getByText(comPrazo.titulo)).toBeTruthy()
    await u.type(within(painel).getByRole('textbox', { name: 'Nova tarefa para quinta, 19/11' }), 'Ligar para a gráfica')
    await u.click(within(painel).getByRole('button', { name: 'Adicionar' }))
    expect(atual.tarefas.itens.find((t) => t.titulo === 'Ligar para a gráfica')).toMatchObject({ prazo: '2026-11-19', etapa: 'pendente' })
  })

  it('arrastar uma tarefa para outro dia muda o prazo (a hora fica), com Desfazer', async () => {
    const u = userEvent.setup()
    abrir()
    const t = atual.tarefas.itens.find((x) => x.prazo === '2026-11-19' && x.etapa !== 'concluida' && !x.removidaEm)!
    const chip = [...document.querySelectorAll('.calendario__chip')].find((c) => c.getAttribute('title') === t.titulo)!
    const dados = new Map<string, string>()
    const dataTransfer = { setData: (k: string, v: string) => dados.set(k, v), getData: (k: string) => dados.get(k) ?? '', types: [] as string[], effectAllowed: '' }
    fireEvent.dragStart(chip, { dataTransfer })
    dataTransfer.types = [...dados.keys()]
    const destino = screen.getByRole('button', { name: /^Sexta, 20\/11:/ }).closest('[role="gridcell"]')!
    fireEvent.dragOver(destino, { dataTransfer })
    fireEvent.drop(destino, { dataTransfer })
    expect(atual.tarefas.itens.find((x) => x.id === t.id)).toMatchObject({ prazo: '2026-11-20', hora: t.hora })
    await u.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(atual.tarefas.itens.find((x) => x.id === t.id)!.prazo).toBe('2026-11-19')
  })
})
