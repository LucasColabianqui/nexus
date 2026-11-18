// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Toasts } from '../../componentes/Toasts'
import { definirRelogio } from '../../dados/formato'
import { estadoInicial, ProvedorLoja, useLoja, type Estado } from '../../dados/loja'
import type { Demo } from '../../dados/tipos'
import type { Ponto } from '../../ponto'
import { TelaAlertas } from './TelaAlertas'
import { VitrineAlertas } from './VitrineAlertas'

let atual: Estado
function Espiao() {
  atual = useLoja().estado
  return null
}

function montar(demo: Demo = 'cheio', ponto: Ponto = 'desktop') {
  const r = render(
    <ProvedorLoja demo={demo}>
      <TelaAlertas ponto={ponto} />
      <Toasts />
      <Espiao />
    </ProvedorLoja>,
  )
  return { ...r, user: userEvent.setup() }
}

const grupo = (nome: string) => screen.getByRole('region', { name: new RegExp(`^${nome}`) })

// Terça, 17/11/2026, 14:32 em Recife.
beforeEach(() => {
  definirRelogio(Date.UTC(2026, 10, 17, 17, 32))
  window.location.hash = '#/alertas'
})
afterEach(cleanup)

describe('Alertas · tela', () => {
  it('computador: título, fólio, filtro e a lista em Hoje e Esta semana, como no Figma', () => {
    montar()
    expect(screen.getByRole('heading', { level: 1, name: 'Alertas' })).toBeTruthy()
    expect(screen.getByText('3 não lidos · 5 nesta semana')).toBeTruthy()
    expect(screen.getByRole('radiogroup', { name: 'Mostrar alertas' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Todos' }).getAttribute('aria-checked')).toBe('true')
    const hoje = within(grupo('Hoje')).getAllByRole('button')
    expect(hoje.map((b) => b.textContent?.trim())).toEqual([
      'Não lido: Fatura do cartão vence em 25/11R$ 860,00 · Finanças09:00',
      'Não lido: Prova de Física II na sexta, 20/11Em 3 dias, às 08:00, Sala C3 · Estudos09:00',
      'Não lido: Entregar resumo de Física IIAtrasada há 2 dias · Tarefas09:00',
    ])
    const semana = within(grupo('Esta semana')).getAllByRole('button')
    expect(semana.map((b) => b.textContent?.trim())).toEqual(['Lazer acima do limiteR$ 230,00 de R$ 200,00 · Finançasseg', 'Transporte perto do limiteR$ 180,00 de R$ 200,00 · Finançasdom'])
    // O não lido se distingue por peso e pelo nó no ícone, não só por cor.
    expect(hoje[0].querySelector('.t-corpo-forte')).toBeTruthy()
    expect(hoje[0].querySelector('.alerta__marca')).toBeTruthy()
    expect(semana[0].querySelector('.alerta__marca')).toBeNull()
    expect(semana[0].querySelector('.t-corpo-forte')).toBeNull()
  })

  it('abrir a tela não marca nada como lido', () => {
    montar()
    expect(atual.alertas.lidos).toHaveLength(2)
  })

  it('Marcar todos como lidos, com Desfazer', async () => {
    const { user } = montar()
    await user.click(screen.getByRole('button', { name: 'Marcar todos como lidos' }))
    expect(screen.getByText('tudo lido · 5 nesta semana')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Marcar todos como lidos' })).toBeNull()
    expect(screen.queryAllByText('Não lido:', { exact: false })).toHaveLength(0)
    expect(screen.getByText('3 alertas marcados como lidos.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(screen.getByText('3 não lidos · 5 nesta semana')).toBeTruthy()
    expect(atual.alertas.lidos).toHaveLength(2)
  })

  it('foco: depois de Marcar todos (pelo teclado), vai ao título; depois de Ver todos, ao filtro Todos', async () => {
    const { user } = montar()
    screen.getByRole('button', { name: 'Marcar todos como lidos' }).focus()
    await user.keyboard('{Enter}')
    expect(screen.queryByRole('button', { name: 'Marcar todos como lidos' })).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Alertas' }))

    await user.click(screen.getByRole('radio', { name: 'Não lidos' }))
    screen.getByRole('button', { name: 'Ver todos' }).focus()
    await user.keyboard('{Enter}')
    expect(screen.queryByRole('button', { name: 'Ver todos' })).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Todos' }))
  })

  it('tocar num alerta marca só ele e leva à tarefa', async () => {
    const { user } = montar()
    await user.click(screen.getByRole('button', { name: /Entregar resumo de Física II/ }))
    expect(atual.alertas.lidos).toContain('atraso:t-fisica')
    expect(atual.alertas.lidos).toHaveLength(3)
    expect(window.location.hash).toBe('#/tarefas/t-fisica')
  })

  it('a prova leva ao dia na Agenda', async () => {
    const { user } = montar()
    await user.click(screen.getByRole('button', { name: /Prova de Física II/ }))
    expect(window.location.hash).toBe('#/agenda/dia/2026-11-20')
  })

  it('filtros: Não lidos e Lembretes; sem resultado, Tudo lido com Ver todos', async () => {
    const { user } = montar()
    await user.click(screen.getByRole('radio', { name: 'Não lidos' }))
    expect(screen.getAllByText('Não lido:', { exact: false })).toHaveLength(3)
    expect(screen.queryByText('Lazer acima do limite')).toBeNull()
    await user.click(screen.getByRole('radio', { name: 'Lembretes' }))
    expect(within(grupo('Hoje')).getAllByRole('button')).toHaveLength(3)
    expect(screen.queryByRole('region', { name: /^Esta semana/ })).toBeNull()

    await user.click(screen.getByRole('radio', { name: 'Não lidos' }))
    await user.click(screen.getByRole('button', { name: 'Marcar todos como lidos' }))
    expect(screen.getByRole('heading', { name: 'Tudo lido' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Ver todos' }))
    expect(screen.getByRole('radio', { name: 'Todos' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByText('Lazer acima do limite')).toBeTruthy()
  })

  it('vazio: Nada novo, com a volta ao Hoje', async () => {
    const { user } = montar('vazio')
    expect(screen.getByText('nada novo')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Nada novo' })).toBeTruthy()
    expect(screen.queryByRole('radiogroup')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Voltar para o Hoje' }))
    expect(window.location.hash).toBe('#/hoje')
  })

  it('erro de integração: aviso da Agenda no topo, com a hora do que estava salvo', () => {
    montar('erro')
    const aviso = screen.getByText('Google Calendar sem resposta').closest('.aviso') as HTMLElement
    expect(within(aviso).getByText(/salvo às 13:10/)).toBeTruthy()
    // A lista continua, com o que estava salvo.
    expect(screen.getByText('Prova de Física II na sexta, 20/11')).toBeTruthy()
  })

  it('carregando: o título na hora, esqueleto depois de 300 ms e erro com Tentar de novo depois de 10 s', () => {
    vi.useFakeTimers()
    try {
      montar('carregando')
      expect(screen.getByRole('heading', { level: 1, name: 'Alertas' })).toBeTruthy()
      expect(document.querySelector('.esqueleto')).toBeNull()
      act(() => vi.advanceTimersByTime(300))
      expect(document.querySelector('.esqueleto')).toBeTruthy()
      act(() => vi.advanceTimersByTime(10_000))
      expect(screen.getByRole('heading', { name: 'Alertas não carregou' })).toBeTruthy()
      act(() => screen.getByRole('button', { name: 'Tentar de novo' }).click())
      expect(screen.queryByRole('heading', { name: 'Alertas não carregou' })).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('vitrine: mostra também o Demorou (Alertas não carregou, com Tentar de novo)', () => {
    render(<VitrineAlertas ponto="desktop" />)
    expect(screen.getByRole('heading', { name: 'Alertas não carregou' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy()
  })

  it('celular: fólio curto e o marcar todos num botão de ícone', async () => {
    const { user } = montar('cheio', 'celular')
    expect(screen.getByText('3 não lidos')).toBeTruthy()
    const botao = screen.getByRole('button', { name: 'Marcar todos como lidos' })
    expect(botao.classList.contains('botao-icone')).toBe(true)
    await user.click(botao)
    expect(screen.getByText('tudo lido')).toBeTruthy()
  })

  it('módulo desligado: os alertas dele somem', () => {
    const base = estadoInicial('cheio')
    render(
      <ProvedorLoja inicial={{ ...base, config: { ...base.config, modulos: { financas: false } } }}>
        <TelaAlertas ponto="desktop" />
      </ProvedorLoja>,
    )
    expect(screen.queryByText('Fatura do cartão vence em 25/11')).toBeNull()
    expect(screen.getByText('2 não lidos · 2 nesta semana')).toBeTruthy()
  })
})
