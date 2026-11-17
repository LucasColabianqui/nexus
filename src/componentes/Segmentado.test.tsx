// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Segmentado, type OpcaoSegmentado } from './Segmentado'

type Vista = 'dia' | 'semana' | 'mes' | 'ano'
const OPCOES: OpcaoSegmentado<Vista>[] = [
  { valor: 'dia', rotulo: 'Dia' },
  { valor: 'semana', rotulo: 'Semana' },
  { valor: 'mes', rotulo: 'Mês' },
  { valor: 'ano', rotulo: 'Ano', desabilitada: true },
]

function Teste({ papel, aoMudar }: { papel?: 'radiogroup' | 'tablist'; aoMudar?: (v: Vista) => void }) {
  const [valor, setValor] = useState<Vista>('semana')
  return (
    <Segmentado
      rotulo="Vista da agenda"
      papel={papel}
      controla={papel === 'tablist' ? 'painel-agenda' : undefined}
      opcoes={OPCOES}
      valor={valor}
      aoMudar={(v) => {
        aoMudar?.(v)
        setValor(v)
      }}
    />
  )
}

afterEach(cleanup)

describe('Segmentado como radiogroup (padrão)', () => {
  const radio = (nome: string) => screen.getByRole('radio', { name: nome })

  it('tem radiogroup com nome e aria-checked na opção escolhida', () => {
    render(<Teste />)
    expect(screen.getByRole('radiogroup', { name: 'Vista da agenda' })).toBeTruthy()
    expect(screen.getAllByRole('radio')).toHaveLength(4)
    expect(radio('Semana').getAttribute('aria-checked')).toBe('true')
    expect(radio('Dia').getAttribute('aria-checked')).toBe('false')
    expect(radio('Semana').tabIndex).toBe(0)
    expect(radio('Dia').tabIndex).toBe(-1)
    expect(radio('Ano').hasAttribute('disabled')).toBe(true)
  })

  it('as quatro setas mudam a escolha e levam o foco, pulando a desabilitada', async () => {
    const u = userEvent.setup()
    const aoMudar = vi.fn()
    render(<Teste aoMudar={aoMudar} />)
    await u.click(radio('Semana'))
    expect(aoMudar).not.toHaveBeenCalled()
    await u.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(radio('Mês'))
    expect(radio('Mês').getAttribute('aria-checked')).toBe('true')
    // Ano está desabilitado: da última habilitada, volta para a primeira.
    await u.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(radio('Dia'))
    await u.keyboard('{ArrowUp}')
    expect(document.activeElement).toBe(radio('Mês'))
    await u.keyboard('{ArrowLeft}')
    expect(document.activeElement).toBe(radio('Semana'))
    expect(aoMudar.mock.calls.map((c) => c[0])).toEqual(['mes', 'dia', 'mes', 'semana'])
  })

  it('Home e End vão à primeira e à última habilitada', async () => {
    const u = userEvent.setup()
    render(<Teste />)
    await u.click(radio('Semana'))
    await u.keyboard('{End}')
    expect(radio('Mês').getAttribute('aria-checked')).toBe('true')
    await u.keyboard('{Home}')
    expect(radio('Dia').getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(radio('Dia'))
  })

  it('clique escolhe a opção', async () => {
    const u = userEvent.setup()
    render(<Teste />)
    await u.click(radio('Dia'))
    expect(radio('Dia').getAttribute('aria-checked')).toBe('true')
    expect(radio('Semana').getAttribute('aria-checked')).toBe('false')
  })
})

describe('Segmentado como tablist', () => {
  const tab = (nome: string) => screen.getByRole('tab', { name: nome })

  it('usa tab, aria-selected e aria-controls; só esquerda e direita', async () => {
    const u = userEvent.setup()
    render(<Teste papel="tablist" />)
    expect(screen.getByRole('tablist', { name: 'Vista da agenda' })).toBeTruthy()
    expect(screen.queryByRole('radio')).toBeNull()
    expect(tab('Semana').getAttribute('aria-selected')).toBe('true')
    expect(tab('Semana').hasAttribute('aria-checked')).toBe(false)
    expect(tab('Semana').getAttribute('aria-controls')).toBe('painel-agenda')
    expect(tab('Dia').hasAttribute('aria-controls')).toBe(false)
    await u.click(tab('Semana'))
    await u.keyboard('{ArrowDown}')
    expect(tab('Semana').getAttribute('aria-selected')).toBe('true')
    await u.keyboard('{ArrowLeft}')
    expect(document.activeElement).toBe(tab('Dia'))
    expect(tab('Dia').getAttribute('aria-selected')).toBe('true')
    expect(tab('Dia').getAttribute('aria-controls')).toBe('painel-agenda')
  })
})
