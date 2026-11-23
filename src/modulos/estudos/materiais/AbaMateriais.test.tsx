// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Toasts } from '../../../componentes/Toasts'
import { definirRelogio, instante } from '../../../dados/formato'
import { ProvedorLoja, useLoja, type Estado } from '../../../dados/loja'
import type { Demo } from '../../../dados/tipos'
import { TelaEstudos } from '../TelaEstudos'
import { cofre, cofreNaMemoria, definirCofre } from './cofre'

let atual: Estado
function Espia() {
  atual = useLoja().estado
  return null
}

function montar(demo: Demo = 'cheio') {
  window.location.hash = '#/estudos/materiais'
  return render(
    <ProvedorLoja demo={demo}>
      <TelaEstudos ponto="notebook" />
      <Toasts />
      <Espia />
    </ProvedorLoja>,
  )
}

beforeAll(() => {
  // jsdom não tem <dialog> modal.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false
  }
})
beforeEach(() => {
  definirRelogio(instante('2026-11-17', '14:32'))
  definirCofre(cofreNaMemoria())
})
afterEach(() => {
  cleanup()
  definirCofre(null)
  window.location.hash = ''
})

const entradaDeArquivo = () => document.querySelector<HTMLInputElement>('input[type="file"]')!

async function enviar(...arquivos: File[]) {
  await act(async () => {
    fireEvent.change(entradaDeArquivo(), { target: { files: arquivos } })
  })
}

describe('aba Materiais', () => {
  it('mostra a fila com a sugestão pelo horário da aula e a lista por matéria', () => {
    montar()
    const fila = screen.getByRole('region', { name: /para organizar/i })
    expect(within(fila).getByText('IMG_20261116_101512.jpg')).toBeTruthy()
    expect(within(fila).getByText('Foto de Seg, 16/11, 10:15, durante “Aula de Cálculo II”')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 3, name: /Física II/ })).toBeTruthy()
  })

  it('enviar guarda o arquivo, põe na fila com a sugestão do nome e organizar tira da fila (com Desfazer)', async () => {
    montar()
    await enviar(new File(['conteudo'], 'fisica2 - lista 4.pdf', { type: 'application/pdf', lastModified: instante('2026-11-17', '20:00') }))
    const novo = atual.estudos.materiais!.find((m) => m.nome === 'fisica2 - lista 4.pdf')!
    expect(novo.tipo).toBe('lista')
    expect(novo.materiaId).toBeUndefined()
    expect(await (await cofre().ler(novo.id))!.text()).toBe('conteudo')

    const item = screen.getByText('fisica2 - lista 4.pdf').closest('li')!
    expect(within(item).getByText('O nome do arquivo cita “Física II”')).toBeTruthy()
    fireEvent.click(within(item).getByRole('button', { name: 'Organizar' }))
    expect(atual.estudos.materiais!.find((m) => m.id === novo.id)!.materiaId).toBe('m-fisica')

    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(atual.estudos.materiais!.find((m) => m.id === novo.id)!.materiaId).toBeUndefined()
  })

  it('recusa formato e tamanho fora do limite, com o motivo', async () => {
    montar()
    const grande = new File(['x'], 'video.pdf', { type: 'application/pdf' })
    Object.defineProperty(grande, 'size', { value: 30 * 1024 * 1024 })
    await enviar(new File(['x'], 'programa.exe', { type: 'application/x-msdownload' }), grande)
    expect(screen.getByText('2 arquivos não foram enviados')).toBeTruthy()
    expect(screen.getByText(/“programa.exe”: formato não aceito/)).toBeTruthy()
    expect(screen.getByText(/o limite é 25 MB por arquivo/)).toBeTruthy()
  })

  it('aceitar as sugestões organiza todos de uma vez', () => {
    montar()
    fireEvent.click(screen.getByRole('button', { name: /Aceitar as 2 sugestões/ }))
    expect(atual.estudos.materiais!.every((m) => m.materiaId)).toBe(true)
    expect(atual.estudos.materiais!.find((m) => m.id === 'mat-ex-quadro')).toMatchObject({ materiaId: 'm-calculo', dataAula: '2026-11-16' })
    expect(atual.estudos.materiais!.find((m) => m.id === 'mat-ex-reading')!.materiaId).toBe('m-ingles')
  })

  it('busca e filtro de favoritos', () => {
    montar()
    const lista = screen.getByRole('region', { name: /^materiais/i })
    fireEvent.change(within(lista).getByLabelText('Buscar'), { target: { value: 'integrais' } })
    expect(within(lista).getByText('Integrais por partes')).toBeTruthy()
    expect(within(lista).queryByText('Leis de Newton')).toBeNull()
    fireEvent.change(within(lista).getByLabelText('Buscar'), { target: { value: '' } })
    fireEvent.click(within(lista).getByRole('button', { name: /Favoritos/ }))
    expect(within(lista).getByText('Leis de Newton')).toBeTruthy()
    expect(within(lista).queryByText('Integrais por partes')).toBeNull()
  })

  it('abrir um material de exemplo avisa que não há arquivo; apagar tem Desfazer', async () => {
    montar()
    fireEvent.click(screen.getByText('Leis de Newton'))
    await waitFor(() => expect(screen.getByText('Material de exemplo')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    expect(atual.estudos.materiais!.some((m) => m.id === 'mat-ex-newton')).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(atual.estudos.materiais![0].id).toBe('mat-ex-newton')
  })

  it('vazio: convida a enviar', () => {
    montar('vazio')
    // Sem matérias, Estudos mostra o convite de criar a primeira (a aba fica para depois).
    expect(screen.getByText('Nenhuma matéria ainda')).toBeTruthy()
  })
})
