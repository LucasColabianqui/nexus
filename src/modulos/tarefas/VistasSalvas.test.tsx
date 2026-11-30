// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Toasts } from '../../componentes/Toasts'
import { definirRelogio } from '../../dados/formato'
import { estadoInicial, ProvedorLoja, reduzir, useLoja, type Estado } from '../../dados/loja'
import { doGuardado, paraGuardar } from '../../dados/persistencia'
import type { VistaSalva } from '../../dados/tarefas'
import { TelaTarefas } from './TelaTarefas'
import { descricaoDosFiltros } from './VistasSalvas'

const AGORA = Date.UTC(2026, 10, 17, 17, 32)
let atual: Estado
function Espiao() {
  atual = useLoja().estado
  return null
}
function abrir(hash: string, inicial?: Estado) {
  window.location.hash = hash
  return render(
    <ProvedorLoja demo="cheio" inicial={inicial}>
      <TelaTarefas ponto="desktop" />
      <Toasts />
      <Espiao />
    </ProvedorLoja>,
  )
}
const vista = (id: string, nome: string, filtros: string, v: VistaSalva['vista'] = 'kanban'): VistaSalva => ({ id, nome, vista: v, filtros })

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

describe('vistas salvas: os dados', () => {
  it('salvar, renomear, excluir e o Desfazer de excluir põe de volta no mesmo lugar', () => {
    let e = estadoInicial('cheio')
    e = reduzir(e, { tipo: 'tarefas/salvarVista', vista: vista('v1', 'Padaria', 'projeto=Site%20da%20padaria') })
    e = reduzir(e, { tipo: 'tarefas/salvarVista', vista: vista('v2', 'Urgentes', 'prioridade=alta', 'lista') })
    e = reduzir(e, { tipo: 'tarefas/renomearVista', id: 'v1', nome: '  Site da padaria  ' })
    expect(e.tarefas.vistas!.map((v) => v.nome)).toEqual(['Site da padaria', 'Urgentes'])
    const v1 = e.tarefas.vistas![0]
    e = reduzir(e, { tipo: 'tarefas/excluirVista', id: 'v1' })
    expect(e.tarefas.vistas!.map((v) => v.id)).toEqual(['v2'])
    e = reduzir(e, { tipo: 'tarefas/salvarVista', vista: v1, posicao: 0 })
    expect(e.tarefas.vistas!.map((v) => v.id)).toEqual(['v1', 'v2'])
  })

  it('as vistas passam por outras ações de Tarefas (criar, virar o dia) e vão no que é guardado', () => {
    let e = reduzir(estadoInicial('cheio'), { tipo: 'tarefas/salvarVista', vista: vista('v1', 'Padaria', 'projeto=Site%20da%20padaria') })
    e = reduzir(e, { tipo: 'tarefas/criar', tarefa: { ...e.tarefas.itens[0], id: 't-nova', titulo: 'Nova' } })
    e = reduzir(e, { tipo: 'tarefas/virarDia', hoje: '2026-11-18', em: new Date(AGORA + 86_400_000).toISOString() })
    expect(e.tarefas.vistas).toHaveLength(1)
    const lido = doGuardado(JSON.parse(JSON.stringify(paraGuardar(e, AGORA))))
    expect(lido?.tarefas.vistas).toEqual(e.tarefas.vistas)
  })

  it('a descrição dos filtros, na ordem dos chips', () => {
    expect(descricaoDosFiltros({ projeto: 'Site da padaria', prioridade: 'alta', prazo: 'semana' })).toMatch(/^Site da padaria · Alta · /)
  })
})

describe('vistas salvas: a tela', () => {
  it('sem filtro, "Salvar esta vista" fica desligado e explica', async () => {
    const u = userEvent.setup()
    abrir('#/tarefas/kanban')
    await u.click(screen.getByRole('button', { name: 'Vistas salvas' }))
    const salvar = screen.getByRole('menuitem', { name: /Salvar esta vista/ })
    expect(salvar.getAttribute('aria-disabled')).toBe('true')
    expect(salvar.getAttribute('aria-label')).toContain('Ligue um filtro para salvar')
  })

  it('com filtro: salvar com o nome sugerido, a vista aparece marcada no menu, e abrir outra aplica a aba e os filtros', async () => {
    const u = userEvent.setup()
    const comOutra = reduzir(estadoInicial('cheio'), { tipo: 'tarefas/salvarVista', vista: vista('v-lista', 'Só alta', 'prioridade=alta', 'lista') })
    abrir('#/tarefas/kanban?projeto=Site%20da%20padaria', comOutra)
    await u.click(screen.getByRole('button', { name: 'Vistas salvas' }))
    await u.click(screen.getByRole('menuitem', { name: /Salvar esta vista/ }))
    const dialogo = screen.getByRole('dialog', { name: 'Salvar vista' })
    expect((within(dialogo).getByRole('textbox', { name: 'Nome da vista' }) as HTMLInputElement).value).toBe('Site da padaria')
    await u.click(within(dialogo).getByRole('button', { name: 'Salvar vista' }))
    expect(atual.tarefas.vistas!.at(-1)).toMatchObject({ nome: 'Site da padaria', vista: 'kanban', filtros: 'projeto=Site%20da%20padaria' })
    expect(screen.getByText('Vista “Site da padaria” salva.')).toBeTruthy()

    await u.click(screen.getByRole('button', { name: 'Vistas salvas' }))
    expect(screen.getByRole('menuitemradio', { name: /^Site da padaria/ }).getAttribute('aria-checked')).toBe('true')
    await u.click(screen.getByRole('menuitemradio', { name: /^Só alta/ }))
    expect(window.location.hash).toBe('#/tarefas/lista?prioridade=alta')
    expect(screen.getByRole('button', { name: /Prioridade: alta/ })).toBeTruthy()
  })

  it('nome repetido não salva; "Renomear ou excluir" troca o nome e exclui com Desfazer', async () => {
    const u = userEvent.setup()
    const com = reduzir(estadoInicial('cheio'), { tipo: 'tarefas/salvarVista', vista: vista('v1', 'Padaria', 'projeto=Site%20da%20padaria') })
    abrir('#/tarefas/kanban?prioridade=alta', com)
    await u.click(screen.getByRole('button', { name: 'Vistas salvas' }))
    await u.click(screen.getByRole('menuitem', { name: /Salvar esta vista/ }))
    const campo = screen.getByRole('textbox', { name: 'Nome da vista' })
    await u.clear(campo)
    await u.type(campo, 'padaria')
    await u.click(screen.getByRole('button', { name: 'Salvar vista' }))
    expect(screen.getByText('Já existe uma vista com esse nome.')).toBeTruthy()
    await u.click(screen.getByRole('button', { name: 'Cancelar' }))

    await u.click(screen.getByRole('button', { name: 'Vistas salvas' }))
    await u.click(screen.getByRole('menuitem', { name: /Renomear ou excluir/ }))
    const nome = screen.getByRole('textbox', { name: 'Nome da vista Padaria' })
    await u.clear(nome)
    await u.type(nome, 'Freela da padaria{Enter}')
    expect(atual.tarefas.vistas![0].nome).toBe('Freela da padaria')
    await u.click(screen.getByRole('button', { name: /Excluir a vista/ }))
    expect(atual.tarefas.vistas).toBeUndefined()
    await u.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(atual.tarefas.vistas!.map((v) => v.nome)).toEqual(['Freela da padaria'])
  })
})
