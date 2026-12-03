// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Toasts } from '../../componentes/Toasts'
import { estadoInicial, ProvedorLoja } from '../../dados/loja'
import type { Demo } from '../../dados/tipos'
import type { Ponto } from '../../ponto'
import { TelaTarefas } from './TelaTarefas'
import { SEM_DESFAZER } from './usarAcoes'

function abrir(hash: string, { demo = 'cheio', ponto = 'desktop' }: { demo?: Demo; ponto?: Ponto } = {}) {
  window.location.hash = hash
  return render(
    <ProvedorLoja demo={demo}>
      <TelaTarefas ponto={ponto} />
      <Toasts />
    </ProvedorLoja>,
  )
}

const coluna = (nome: string) => screen.getByRole('region', { name: nome })
const cartoes = (nome: string) =>
  within(coluna(nome))
    .queryAllByRole('link')
    .map((l) => l.querySelector('.kanban-cartao__titulo')?.textContent)
const anuncio = () => document.querySelector('.kanban [role="status"]')!.textContent
const toasts = () => document.querySelector('.toasts')!.textContent ?? ''

beforeEach(() => {
  window.location.hash = ''
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('Kanban: mover pelo menu (teclado)', () => {
  it('"Mover para" leva o cartão, o toast diz o resultado (uma vez só), foca o cartão na coluna nova e desfaz', async () => {
    const u = userEvent.setup()
    abrir('#/tarefas/kanban?projeto=Site%20da%20padaria&prazo=semana')
    expect(cartoes('Pendente')).toEqual(['Wireframe da página inicial', 'Levantar fotos dos produtos', 'Orçamento de hospedagem'])

    const botao = screen.getByRole('button', { name: 'Ações de “Wireframe da página inicial”' })
    botao.focus()
    await u.keyboard('{ArrowDown}')
    const menu = screen.getByRole('menu', { name: 'Ações de “Wireframe da página inicial”' })
    // A etapa atual vem desabilitada; o foco começa na primeira que dá para escolher.
    expect(within(menu).getByRole('menuitem', { name: 'Mover para Pendente, atual' }).getAttribute('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(within(menu).getByRole('menuitem', { name: 'Mover para Em andamento' }))
    await u.keyboard('{Enter}')

    expect(screen.queryByRole('menu')).toBeNull()
    expect(cartoes('Em andamento')).toContain('Wireframe da página inicial')
    expect(cartoes('Pendente')).not.toContain('Wireframe da página inicial')
    // O resultado fica com o toast (região viva); o quadro não repete a frase.
    expect(toasts()).toContain('“Wireframe da página inicial” movida para Em andamento.')
    expect(anuncio()).toBe('')
    expect(document.activeElement?.textContent).toContain('Wireframe da página inicial')

    await u.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(cartoes('Pendente')).toContain('Wireframe da página inicial')
  })

  it('Esc fecha o menu e devolve o foco; mover para Concluída conclui', async () => {
    const u = userEvent.setup()
    abrir('#/tarefas/kanban?projeto=Site%20da%20padaria')
    const botao = screen.getByRole('button', { name: 'Ações de “Paleta e tipografia”' })
    await u.click(botao)
    expect(screen.getByRole('menu')).toBeTruthy()
    await u.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(botao)

    await u.click(botao)
    await u.click(screen.getByRole('menuitem', { name: 'Mover para Concluída' }))
    expect(cartoes('Concluída')).toContain('Paleta e tipografia')
    expect(screen.getByText('“Paleta e tipografia” concluída.', { selector: '.toast__mensagem' })).toBeTruthy()
  })
})

describe('Kanban: foco e menu com filtros', () => {
  it('se o filtro esconde o cartão movido, o foco vai para o título da coluna de origem e o quadro avisa', async () => {
    const u = userEvent.setup()
    abrir('#/tarefas/kanban?etapa=pendente')
    screen.getByRole('button', { name: 'Ações de “Wireframe da página inicial”' }).focus()
    await u.keyboard('{ArrowDown}{Enter}')

    expect(within(coluna('Pendente')).queryByText('Wireframe da página inicial')).toBeNull()
    expect(document.activeElement).toBe(within(coluna('Pendente')).getByRole('heading', { name: 'Pendente' }))
    expect(anuncio()).toBe('“Wireframe da página inicial” não aparece com os filtros ligados.')
    expect(toasts()).toContain('“Wireframe da página inicial” movida para Em andamento.')
  })

  it('Tab no menu fecha e segue a ordem a partir do botão (o menu está num portal no fim da página)', async () => {
    const u = userEvent.setup()
    abrir('#/tarefas/kanban?projeto=Site%20da%20padaria')
    screen.getByRole('button', { name: 'Ações de “Paleta e tipografia”' }).focus()
    await u.keyboard('{ArrowDown}')
    expect(screen.getByRole('menu')).toBeTruthy()
    await u.tab()
    expect(screen.queryByRole('menu')).toBeNull()
    // O próximo depois do ⋯ de "Paleta e tipografia" é o cartão seguinte da mesma coluna.
    expect(document.activeElement).toBe(screen.getByRole('link', { name: /Texto da seção Sobre/ }))

    screen.getByRole('button', { name: 'Ações de “Paleta e tipografia”' }).focus()
    await u.keyboard('{ArrowDown}')
    await u.tab({ shift: true })
    expect(document.activeElement).toBe(screen.getByRole('link', { name: /Paleta e tipografia/ }))
  })
})

describe('Kanban: arrastar com o ponteiro', () => {
  it('soltar sobre outra coluna move; Esc cancela', () => {
    abrir('#/tarefas/kanban?projeto=Site%20da%20padaria')
    const destino = coluna('Concluída')
    // O jsdom não calcula layout: a coluna sob o ponteiro vem do elementsFromPoint simulado.
    document.elementsFromPoint = vi.fn(() => [destino])

    const li = screen.getByRole('link', { name: /Levantar fotos dos produtos/ }).closest('li')!
    fireEvent.pointerDown(li, { pointerId: 1, button: 0, clientX: 100, clientY: 100, pointerType: 'mouse' })
    fireEvent.pointerMove(li, { pointerId: 1, clientX: 140, clientY: 110, pointerType: 'mouse' })
    expect(li.className).toContain('kanban-cartao--arrastando')
    expect(destino.className).toContain('kanban-coluna--alvo')
    expect(anuncio()).toBe('Sobre Concluída.')
    fireEvent.pointerUp(li, { pointerId: 1, clientX: 140, clientY: 110, pointerType: 'mouse' })
    expect(cartoes('Concluída')).toContain('Levantar fotos dos produtos')
    expect(toasts()).toContain('“Levantar fotos dos produtos” concluída.')
    expect(anuncio()).toBe('')

    const outro = screen.getByRole('link', { name: /Orçamento de hospedagem/ }).closest('li')!
    fireEvent.pointerDown(outro, { pointerId: 2, button: 0, clientX: 100, clientY: 100, pointerType: 'mouse' })
    fireEvent.pointerMove(outro, { pointerId: 2, clientX: 160, clientY: 100, pointerType: 'mouse' })
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(anuncio()).toBe('Arraste cancelado. “Orçamento de hospedagem” continua em Pendente.')
    expect(cartoes('Pendente')).toContain('Orçamento de hospedagem')
  })

  it('um clique sem arrastar não move nada', () => {
    abrir('#/tarefas/kanban?projeto=Site%20da%20padaria')
    document.elementsFromPoint = vi.fn(() => [coluna('Concluída')])
    const li = screen.getByRole('link', { name: /Orçamento de hospedagem/ }).closest('li')!
    fireEvent.pointerDown(li, { pointerId: 3, button: 0, clientX: 100, clientY: 100, pointerType: 'mouse' })
    fireEvent.pointerMove(li, { pointerId: 3, clientX: 102, clientY: 101, pointerType: 'mouse' })
    fireEvent.pointerUp(li, { pointerId: 3, clientX: 102, clientY: 101, pointerType: 'mouse' })
    expect(cartoes('Pendente')).toContain('Orçamento de hospedagem')
  })
})

describe('Filtros em chips', () => {
  it('cada opção mostra a contagem; escolher filtra o quadro e "Limpar filtros" desliga', async () => {
    const u = userEvent.setup()
    abrir('#/tarefas/kanban')
    expect(cartoes('Pendente')).toHaveLength(8)
    await u.click(screen.getByRole('button', { name: 'Projeto' }))
    const opcao = screen.getByRole('menuitemradio', { name: /Site da padaria/ })
    expect(opcao.textContent).toContain('8')
    expect(screen.getByRole('menuitemradio', { name: /Todos/ }).getAttribute('aria-checked')).toBe('true')
    await u.click(opcao)

    const chip = screen.getByRole('button', { name: /Projeto: Site da padaria/ })
    expect(chip.getAttribute('aria-haspopup')).toBe('menu')
    expect(chip.textContent).toContain('8')
    expect(cartoes('Pendente')).toHaveLength(3)
    expect(window.location.hash).toBe('#/tarefas/kanban?projeto=Site%20da%20padaria')

    await u.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(cartoes('Pendente')).toHaveLength(8)
  })
})

describe('celular e estados', () => {
  it('no celular, uma etapa por vez com o Segmentado (começa em Em andamento)', async () => {
    const u = userEvent.setup()
    abrir('#/tarefas', { ponto: 'celular' })
    expect(screen.getByRole('tab', { name: 'Em andamento' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getAllByRole('region').map((r) => r.getAttribute('data-etapa'))).toEqual(['andamento'])
    await u.click(screen.getByRole('tab', { name: 'Pendente' }))
    expect(coluna('Pendente')).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Em andamento' })).toBeNull()
  })

  it('no celular, deslizar para o lado troca a etapa; a rolagem vertical não', () => {
    abrir('#/tarefas', { ponto: 'celular' })
    const deslizar = (dx: number, dy = 0) => {
      // Vale em qualquer lugar da tela (aqui, no título da página), não só na lista.
      const painel = document.body
      fireEvent.touchStart(painel, { touches: [{ clientX: 200, clientY: 300 }] })
      fireEvent.touchEnd(painel, { changedTouches: [{ clientX: 200 + dx, clientY: 300 + dy }] })
    }
    const etapa = () => screen.getAllByRole('region').map((r) => r.getAttribute('data-etapa'))
    deslizar(-120)
    expect(etapa()).toEqual(['concluida'])
    deslizar(-120) // já na última: fica
    expect(etapa()).toEqual(['concluida'])
    deslizar(120)
    deslizar(120)
    expect(etapa()).toEqual(['pendente'])
    deslizar(-80, 200) // rolando a lista: não troca
    expect(etapa()).toEqual(['pendente'])
  })

  it('?estado=vazio mostra Sem tarefas, com Capturar tarefa', () => {
    abrir('#/tarefas', { demo: 'vazio' })
    expect(screen.getByRole('heading', { name: 'Nenhuma tarefa aberta' })).toBeTruthy()
    expect(screen.getByText('0 abertas')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Capturar tarefa' })).toBeTruthy()
  })

  it('Calendário: o mês com as tarefas por prazo; "Nova tarefa" do cabeçalho é o Primário', () => {
    abrir('#/tarefas/calendario')
    expect(screen.getByRole('heading', { name: 'novembro de 2026' })).toBeTruthy()
    expect(screen.getByRole('grid', { name: 'novembro de 2026' })).toBeTruthy()
    expect([...document.querySelectorAll('.botao--primario')].map((b) => b.textContent?.trim())).toEqual(['Nova tarefa'])
  })

  it('Kanban: "Nova tarefa" é o Primário; Hoje sem nada: o Primário é o "Abrir o Hoje" do estado vazio', () => {
    abrir('#/tarefas/kanban')
    expect([...document.querySelectorAll('.botao--primario')].map((b) => b.textContent?.trim())).toEqual(['Nova tarefa'])
    cleanup()

    const e = estadoInicial('cheio')
    const semHoje = { ...e, tarefas: { itens: e.tarefas.itens.map((t) => ({ ...t, paraHoje: false })) } }
    window.location.hash = '#/tarefas/hoje'
    render(
      <ProvedorLoja inicial={semHoje}>
        <TelaTarefas ponto="desktop" />
      </ProvedorLoja>,
    )
    expect(screen.getByRole('heading', { name: 'Nada para hoje ainda' })).toBeTruthy()
    expect([...document.querySelectorAll('.botao--primario')].map((b) => b.textContent?.trim())).toEqual(['Abrir o Hoje'])
  })

  it('carregando: o título na hora, o esqueleto depois de 300 ms e o erro com Tentar de novo depois de 10 s', () => {
    vi.useFakeTimers()
    try {
      abrir('#/tarefas', { demo: 'carregando' })
      expect(screen.getByRole('heading', { name: 'Tarefas' })).toBeTruthy()
      expect(document.querySelector('.tarefas-esqueleto')).toBeNull()
      act(() => vi.advanceTimersByTime(300))
      expect(document.querySelector('.tarefas-esqueleto')).not.toBeNull()
      act(() => vi.advanceTimersByTime(10_000))
      expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('Detalhe', () => {
  it('mostra a previsão, os passos marcáveis e o "Quando e onde"', async () => {
    const u = userEvent.setup()
    abrir('#/tarefas/t-padaria-sobre')
    expect(screen.getByText('provável 18/11 · pode ir até 22/11')).toBeTruthy()
    expect(screen.getByText('Com base em 3 tarefas parecidas e no seu ritmo das últimas 2 semanas.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: /Passos/ }).textContent).toContain('2 de 4')
    await u.click(screen.getByRole('checkbox', { name: 'Revisar o tom com a Ana' }))
    expect(screen.getByRole('checkbox', { name: 'Revisar o tom com a Ana' })).toHaveProperty('checked', true)
    expect(screen.getByRole('heading', { name: /Passos/ }).textContent).toContain('3 de 4')
    expect(screen.getByText('Qui 19/11 · 11:30–13:00')).toBeTruthy()
    expect(screen.getByText('Café da biblioteca central')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Iniciar foco' })).toHaveProperty('disabled', false)
    expect(screen.getByRole('link', { name: /Texto da seção Sobre/ }).getAttribute('aria-current')).toBe('page')
  })

  it('o Desfazer do toast deixa de valer quando a tarefa muda de novo (um passo marcado)', async () => {
    const u = userEvent.setup()
    abrir('#/tarefas/t-padaria-sobre')
    await u.click(screen.getByRole('button', { name: 'Concluir' }))
    expect(screen.getByRole('button', { name: 'Desfazer' })).toBeTruthy()
    await u.click(screen.getByRole('checkbox', { name: 'Revisar o tom com a Ana' }))
    expect(screen.queryByRole('button', { name: 'Desfazer' })).toBeNull()
    expect(toasts()).toContain(`“Texto da seção Sobre” concluída. ${SEM_DESFAZER}`)
    // O passo marcado continua lá, e a tarefa continua concluída.
    expect(screen.getByRole('checkbox', { name: 'Revisar o tom com a Ana' })).toHaveProperty('checked', true)
    expect(screen.getByRole('button', { name: 'Reabrir' })).toBeTruthy()
  })

  it('tarefa atrasada: sem "pode passar do prazo" e com "venceu dom 15/11" em minúsculas', () => {
    abrir('#/tarefas/t-fisica')
    expect(screen.queryByText(/Pode passar do prazo/)).toBeNull()
    expect(screen.getByText('venceu dom 15/11 · 45 min')).toBeTruthy()
  })

  it('Concluir sai com toast e Desfazer', async () => {
    const u = userEvent.setup()
    abrir('#/tarefas/t-padaria-sobre')
    await u.click(screen.getByRole('button', { name: 'Concluir' }))
    expect(screen.getByRole('button', { name: 'Reabrir' })).toBeTruthy()
    await u.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(screen.getByRole('button', { name: 'Concluir' })).toBeTruthy()
  })
})
