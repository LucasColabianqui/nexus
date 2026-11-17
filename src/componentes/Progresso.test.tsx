// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { estadoDoLimite, ProgressoAnel, ProgressoBarra } from './Progresso'

afterEach(cleanup)

const barra = (nome: string) => screen.getByRole('progressbar', { name: nome })
const cheio = (el: HTMLElement) => (el.querySelector('.progresso-barra__cheio') as HTMLElement).style.width

describe('ProgressoBarra', () => {
  it('é um progressbar com o rótulo como nome e a fração como valuetext', () => {
    render(<ProgressoBarra rotulo="Mercado" valor={375} maximo={500} fracao="R$ 375,00 de R$ 500,00" />)
    const b = barra('Mercado')
    expect(b.getAttribute('aria-valuemin')).toBe('0')
    expect(b.getAttribute('aria-valuemax')).toBe('500')
    expect(b.getAttribute('aria-valuenow')).toBe('375')
    expect(b.getAttribute('aria-valuetext')).toBe('R$ 375,00 de R$ 500,00')
    expect(cheio(b)).toBe('75%')
  })

  it('a fração aparece escrita acima do trilho, em mono', () => {
    const { container } = render(<ProgressoBarra rotulo="XP até o nível 8" valor={1240} maximo={1500} fracao="1.240 de 1.500 XP" />)
    const fracao = container.querySelector('.progresso-barra__fracao')
    expect(fracao?.textContent).toBe('1.240 de 1.500 XP')
    expect(fracao?.classList.contains('t-numero-p')).toBe(true)
  })

  it('Normal: sem ícone nem mensagem', () => {
    const { container } = render(<ProgressoBarra rotulo="Mercado" valor={0} maximo={500} fracao="R$ 0,00 de R$ 500,00" />)
    expect(container.querySelector('.progresso-barra--normal')).toBeTruthy()
    expect(container.querySelector('.progresso-barra__estado')).toBeNull()
    expect(cheio(barra('Mercado'))).toBe('0%')
  })

  it('Perto do limite: ícone de alerta + mensagem (padrão ou a que veio)', () => {
    const { container, rerender } = render(<ProgressoBarra rotulo="Transporte" valor={180} maximo={200} fracao="R$ 180,00 de R$ 200,00" estado="perto" />)
    const estado = container.querySelector('.progresso-barra__estado')!
    expect(estado.textContent?.trim()).toBe('Perto do limite')
    expect(estado.querySelector('.icone')).toBeTruthy()
    expect(container.querySelector('.progresso-barra--perto')).toBeTruthy()
    rerender(<ProgressoBarra rotulo="Transporte" valor={180} maximo={200} fracao="R$ 180,00 de R$ 200,00" estado="perto" mensagem="Perto do limite: faltam R$ 20,00" />)
    expect(container.querySelector('.progresso-barra__estado')!.textContent?.trim()).toBe('Perto do limite: faltam R$ 20,00')
  })

  it('Acima do limite: valuenow fica no máximo, o trilho cheio e a mensagem diz quanto passou', () => {
    const { container } = render(<ProgressoBarra rotulo="Lazer" valor={230} maximo={200} fracao="R$ 230,00 de R$ 200,00" estado="acima" mensagem="Acima do limite em R$ 30,00" />)
    const b = barra('Lazer')
    expect(b.getAttribute('aria-valuenow')).toBe('200')
    expect(b.getAttribute('aria-valuetext')).toBe('R$ 230,00 de R$ 200,00')
    expect(cheio(b)).toBe('100%')
    expect(container.querySelector('.progresso-barra--acima')).toBeTruthy()
    expect(screen.getByText('Acima do limite em R$ 30,00')).toBeTruthy()
  })

  it('estadoDoLimite: normal, perto a partir de 90% e acima quando passa', () => {
    expect(estadoDoLimite(375, 500)).toBe('normal')
    expect(estadoDoLimite(450, 500)).toBe('perto')
    expect(estadoDoLimite(500, 500)).toBe('perto')
    expect(estadoDoLimite(530, 500)).toBe('acima')
    expect(estadoDoLimite(70, 100, 0.7)).toBe('perto')
    expect(estadoDoLimite(0, 0)).toBe('normal')
  })
})

describe('ProgressoAnel', () => {
  it('é um progressbar com nome, valores e a fração escrita', () => {
    render(<ProgressoAnel rotulo="Subtarefas" valor={3} total={4} />)
    const a = screen.getByRole('progressbar', { name: 'Subtarefas' })
    expect(a.getAttribute('aria-valuenow')).toBe('3')
    expect(a.getAttribute('aria-valuemax')).toBe('4')
    expect(a.getAttribute('aria-valuetext')).toBe('3 de 4')
    expect(a.textContent).toBe('3 de 4')
  })

  it('sem fração visível, a fração continua no valuetext', () => {
    render(<ProgressoAnel rotulo="Etapas" valor={1} total={3} mostrarFracao={false} tamanho={24} />)
    const a = screen.getByRole('progressbar', { name: 'Etapas' })
    expect(a.textContent).toBe('')
    expect(a.getAttribute('aria-valuetext')).toBe('1 de 3')
  })
})
