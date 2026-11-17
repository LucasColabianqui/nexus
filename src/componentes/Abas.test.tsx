// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Abas, type Aba } from './Abas'

type Id = 'hoje' | 'kanban' | 'calendario' | 'lista'
const ABAS: Aba<Id>[] = [
  { id: 'hoje', rotulo: 'Hoje', contagem: 4 },
  { id: 'kanban', rotulo: 'Kanban' },
  { id: 'calendario', rotulo: 'Calendário', desabilitada: true },
  { id: 'lista', rotulo: 'Lista' },
]

function Teste({ inicial = 'hoje', ativacao, aoTrocar }: { inicial?: Id; ativacao?: 'automatica' | 'manual'; aoTrocar?: (id: Id) => void }) {
  const [ativa, setAtiva] = useState<Id>(inicial)
  return (
    <Abas
      rotulo="Vistas de Tarefas"
      abas={ABAS}
      ativa={ativa}
      ativacao={ativacao}
      aoTrocar={(id) => {
        aoTrocar?.(id)
        setAtiva(id)
      }}
    >
      <p>Painel {ativa}</p>
    </Abas>
  )
}

const aba = (nome: string | RegExp) => screen.getByRole('tab', { name: nome })

afterEach(cleanup)

describe('Abas', () => {
  it('tem tablist com nome, abas e um painel ligado à aba ativa', () => {
    render(<Teste />)
    expect(screen.getByRole('tablist', { name: 'Vistas de Tarefas' })).toBeTruthy()
    expect(screen.getAllByRole('tab')).toHaveLength(4)
    const hoje = aba(/Hoje/)
    expect(hoje.getAttribute('aria-selected')).toBe('true')
    expect(aba('Kanban').getAttribute('aria-selected')).toBe('false')
    const painel = screen.getByRole('tabpanel', { name: /Hoje/ })
    expect(hoje.getAttribute('aria-controls')).toBe(painel.id)
    expect(painel.getAttribute('aria-labelledby')).toBe(hoje.id)
    expect(painel.textContent).toBe('Painel hoje')
    // A contagem aparece em mono ao lado do rótulo.
    expect(hoje.querySelector('.t-numero-p')?.textContent).toBe('4')
  })

  it('só a aba ativa entra no Tab (foco itinerante)', () => {
    render(<Teste inicial="kanban" />)
    expect(aba('Kanban').tabIndex).toBe(0)
    expect(aba(/Hoje/).tabIndex).toBe(-1)
    expect(aba('Lista').tabIndex).toBe(-1)
  })

  it('setas trocam a aba e o foco, pulam a desabilitada e dão a volta nas pontas', async () => {
    const u = userEvent.setup()
    render(<Teste />)
    await u.click(aba(/Hoje/))
    await u.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(aba('Kanban'))
    expect(aba('Kanban').getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tabpanel').textContent).toBe('Painel kanban')
    // Calendário está desabilitada: a seta vai direto para Lista.
    await u.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(aba('Lista'))
    // Da última, volta para a primeira.
    await u.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(aba(/Hoje/))
    // Da primeira, a esquerda vai para a última.
    await u.keyboard('{ArrowLeft}')
    expect(document.activeElement).toBe(aba('Lista'))
    expect(aba('Lista').getAttribute('aria-selected')).toBe('true')
  })

  it('Home e End vão à primeira e à última; cima e baixo não fazem nada', async () => {
    const u = userEvent.setup()
    const aoTrocar = vi.fn()
    render(<Teste inicial="kanban" aoTrocar={aoTrocar} />)
    await u.click(aba('Kanban'))
    await u.keyboard('{End}')
    expect(document.activeElement).toBe(aba('Lista'))
    await u.keyboard('{Home}')
    expect(document.activeElement).toBe(aba(/Hoje/))
    expect(aoTrocar.mock.calls.map((c) => c[0])).toEqual(['lista', 'hoje'])
    await u.keyboard('{ArrowDown}{ArrowUp}')
    expect(document.activeElement).toBe(aba(/Hoje/))
    expect(aoTrocar).toHaveBeenCalledTimes(2)
  })

  it('clique troca a aba; a desabilitada não troca', async () => {
    const u = userEvent.setup()
    const aoTrocar = vi.fn()
    render(<Teste aoTrocar={aoTrocar} />)
    await u.click(aba('Calendário'))
    expect(aoTrocar).not.toHaveBeenCalled()
    await u.click(aba('Lista'))
    expect(aoTrocar).toHaveBeenCalledWith('lista')
    expect(aba('Lista').getAttribute('aria-selected')).toBe('true')
  })

  it('ativação manual: setas só movem o foco; Enter troca', async () => {
    const u = userEvent.setup()
    const aoTrocar = vi.fn()
    render(<Teste ativacao="manual" aoTrocar={aoTrocar} />)
    await u.click(aba(/Hoje/))
    await u.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(aba('Kanban'))
    expect(aba(/Hoje/).getAttribute('aria-selected')).toBe('true')
    expect(aoTrocar).not.toHaveBeenCalled()
    await u.keyboard('{Enter}')
    expect(aoTrocar).toHaveBeenCalledWith('kanban')
    expect(aba('Kanban').getAttribute('aria-selected')).toBe('true')
  })

  it('sem children, desenha só a barra (sem painel nem aria-controls)', () => {
    render(<Abas rotulo="Barra" abas={ABAS} ativa="hoje" aoTrocar={() => {}} />)
    expect(screen.queryByRole('tabpanel')).toBeNull()
    expect(aba(/Hoje/).hasAttribute('aria-controls')).toBe(false)
  })
})
