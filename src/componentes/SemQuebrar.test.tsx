// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SemQuebrar } from './SemQuebrar'

afterEach(cleanup)

function Quebra(): never {
  throw new Error('Failed to fetch dynamically imported module')
}

describe('SemQuebrar', () => {
  it('mostra a reserva no lugar da parte que quebrou, e o resto da tela segue', () => {
    const silencio = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <div>
        <p>Resto da tela</p>
        <SemQuebrar reserva={<span>Nó desenhado</span>}>
          <Quebra />
        </SemQuebrar>
      </div>,
    )
    expect(screen.getByText('Nó desenhado')).toBeTruthy()
    expect(screen.getByText('Resto da tela')).toBeTruthy()
    silencio.mockRestore()
  })
})
