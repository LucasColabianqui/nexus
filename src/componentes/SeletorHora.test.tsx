// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { SeletorHora } from './SeletorHora'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
  Element.prototype.scrollTo ??= () => {}
})
afterEach(cleanup)

describe('SeletorHora com mínimo', () => {
  it('começa no mínimo (arredondado no passo) e apaga as horas que já passaram', () => {
    const aoEscolher = vi.fn()
    render(<SeletorHora rotulo="Início" valor="20:00" minimo="23:16" aoEscolher={aoEscolher} aoFechar={() => {}} />)
    expect(screen.getByText('23:20', { selector: 'p' })).toBeTruthy()
    const horas = screen.getByRole('listbox', { name: 'Hora' })
    expect(horas.querySelector('[aria-disabled="true"]')?.textContent).toBe('00')
    expect(screen.getAllByRole('option', { name: '22' })[0].getAttribute('aria-disabled')).toBe('true')
    expect(screen.getAllByRole('option', { name: '23' })[0].getAttribute('aria-disabled')).toBeNull()
    screen.getByRole('button', { name: 'Pronto' }).click()
    expect(aoEscolher).toHaveBeenCalledWith('23:20')
  })

  it('sem mínimo, nada fica apagado', () => {
    render(<SeletorHora rotulo="Início" valor="08:00" aoEscolher={() => {}} aoFechar={() => {}} />)
    expect(document.querySelector('[aria-disabled="true"]')).toBeNull()
  })
})
