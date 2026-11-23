// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { definirRelogio } from '../dados/formato'
import { ProvedorLoja, reduzir, useLoja, type Estado } from '../dados/loja'
import { CartaoProposta } from './CartaoProposta'
import { AGORA_VITRINE, estadoComConversa, PEDIDO_VITRINE } from './Vitrine'

let atual: Estado
function Espia() {
  atual = useLoja().estado
  return null
}

const tarefa = (id: string) => atual.tarefas.itens.find((t) => t.id === id)
const proposta = () => atual.assistente.propostas[0]

function montar() {
  const inicial = estadoComConversa([PEDIDO_VITRINE], 'teste')
  render(
    <ProvedorLoja inicial={inicial}>
      <CartaoProposta propostaId={inicial.assistente.propostas[0].id} />
      <Espia />
    </ProvedorLoja>,
  )
}

const confirmar = () => screen.getByRole('button', { name: 'Confirmar' })

beforeEach(() => definirRelogio(AGORA_VITRINE.getTime()))
afterEach(cleanup)

describe('Cartão de proposta', () => {
  it('Confirmar fica desabilitado enquanto há decisão aberta, com o motivo escrito', () => {
    montar()
    expect(screen.getByRole('heading', { name: 'Proposta do assistente · nº 14' })).toBeTruthy()
    expect(screen.getByText('3 alterações · 1 decisão · nada aplicado ainda')).toBeTruthy()
    expect(confirmar()).toHaveProperty('disabled', true)
    const motivo = screen.getByText('Falta 1 decisão para confirmar.')
    expect(confirmar().getAttribute('aria-describedby')).toBe(motivo.id)
    expect(screen.getByText('Nada muda nos seus dados antes de você confirmar.')).toBeTruthy()
    // Clicar no desabilitado não aplica nada.
    fireEvent.click(confirmar())
    expect(proposta().estado).toBe('aberta')
    expect(tarefa('t-ana')?.versao).toBe(1)
  })

  it('escolher uma opção libera o Confirmar e mostra a alteração da opção no diff', () => {
    montar()
    fireEvent.click(screen.getByRole('radio', { name: 'Mover o estudo para 11:00' }))
    expect(proposta().decisoes[0].escolhida).toBeDefined()
    expect(confirmar()).toHaveProperty('disabled', false)
    expect(screen.queryByText('Falta 1 decisão para confirmar.')).toBeNull()
    expect(screen.getByText('4 alterações · nada aplicado ainda')).toBeTruthy()
    expect(screen.getByText('Estudar Algoritmos')).toBeTruthy()
  })

  it('Confirmar aplica tudo, avisa com Desfazer tudo e diz como o dia ficou', () => {
    montar()
    fireEvent.click(screen.getByRole('radio', { name: 'Mover o estudo para 11:00' }))
    fireEvent.click(confirmar())
    expect(proposta().estado).toBe('aplicada')
    expect(tarefa('t-ana')).toMatchObject({ prazo: '2026-11-18', hora: '10:00' })
    expect(tarefa('t-estudo-qua')?.hora).toBe('11:00')
    expect(tarefa('t-fisica')?.duracaoMin).toBe(30)
    expect(screen.getByRole('heading', { name: 'Proposta nº 14 · aplicada às 14:32' })).toBeTruthy()
    expect(screen.getByText('4 alterações aplicadas')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Confirmar' })).toBeNull()
    const toast = atual.ui.toasts.at(-1)!
    expect(toast.mensagem).toBe('Seu dia foi atualizado: 4 mudanças.')
    expect(toast.acao?.rotulo).toBe('Desfazer tudo')
    expect(atual.assistente.conversa.at(-1)?.texto).toMatch(/^Pronto: apliquei as 4 mudanças às 14:32\. Sua terça ficou com 4h50 planejadas \([^)]+ feitas, faltam [^)]+\)\./)
    // O foco vai para o título, que diz o novo estado.
    expect(document.activeElement?.textContent).toBe('Proposta nº 14 · aplicada às 14:32')
  })

  it('Desfazer uma linha e depois Desfazer tudo', () => {
    montar()
    fireEvent.click(screen.getByRole('radio', { name: 'Encurtar o estudo para 30 min, às 09:30' }))
    fireEvent.click(confirmar())
    expect(tarefa('t-estudo-qua')).toMatchObject({ hora: '09:30', duracaoMin: 30 })

    fireEvent.click(screen.getByRole('button', { name: 'Desfazer “Reunião de alinhamento com a Ana”' }))
    expect(tarefa('t-ana')).toMatchObject({ prazo: '2026-11-17', hora: '14:30', paraHoje: true })
    expect(tarefa('t-estudo-qua')?.hora).toBe('09:30')
    expect(screen.getByText('Desfeita')).toBeTruthy()
    expect(screen.getByText('4 alterações aplicadas · 1 desfeita')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Desfazer tudo' }))
    expect(proposta().estado).toBe('desfeita')
    expect(tarefa('t-estudo-qua')).toMatchObject({ hora: '10:00', duracaoMin: 60 })
    expect(tarefa('t-fisica')).toMatchObject({ duracaoMin: 45, hora: undefined })
    expect(atual.tarefas.itens.some((t) => t.titulo === 'Estudar para a prova de Física II')).toBe(false)
    expect(screen.getByRole('heading', { name: 'Proposta nº 14 · desfeita' })).toBeTruthy()
  })

  it('Editar tira uma alteração da proposta (e ela não é aplicada)', () => {
    montar()
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tirar “Entregar resumo de Física II” da proposta' }))
    expect(screen.getByText('Fora da proposta')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar “Entregar resumo de Física II” para a proposta' }))
    expect(screen.queryByText('Fora da proposta')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Tirar “Entregar resumo de Física II” da proposta' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Mover o estudo para 11:00' }))
    fireEvent.click(confirmar())
    expect(proposta().estado).toBe('aplicada')
    expect(tarefa('t-fisica')).toMatchObject({ duracaoMin: 45, versao: 1 })
  })

  it('Cancelar descarta sem mudar nada', () => {
    montar()
    const antes = atual.tarefas
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(proposta().estado).toBe('cancelada')
    expect(atual.tarefas).toBe(antes)
    expect(screen.getByText('Você cancelou esta proposta. Nada foi aplicado.')).toBeTruthy()
  })

  it('Desfazer tudo fica desabilitado, com o motivo, se uma linha mudou depois de aplicada', () => {
    let e = estadoComConversa([PEDIDO_VITRINE], 'trava')
    const p = e.assistente.propostas[0]
    e = reduzir(e, { tipo: 'assistente/decidir', propostaId: p.id, decisaoId: p.decisoes[0].id, opcaoId: p.decisoes[0].opcoes[0].id })
    e = reduzir(e, { tipo: 'assistente/confirmar', propostaId: p.id, em: AGORA_VITRINE.toISOString() })
    e = reduzir(e, { tipo: 'tarefas/atualizar', id: 't-fisica', patch: { titulo: 'Entregar resumo de Física II (editado)' } })
    render(
      <ProvedorLoja inicial={e}>
        <CartaoProposta propostaId={p.id} />
        <Espia />
      </ProvedorLoja>,
    )
    const tudo = screen.getByRole('button', { name: 'Desfazer tudo' })
    expect(tudo).toHaveProperty('disabled', true)
    const motivo = screen.getByText('“Entregar resumo de Física II” mudou depois de aplicada; desfaça as outras linhas uma a uma.')
    expect(tudo.getAttribute('aria-describedby')).toBe(motivo.id)
    expect(screen.getByText('Não dá mais para desfazer')).toBeTruthy()
    // As outras linhas continuam com o próprio Desfazer.
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer “Reunião de alinhamento com a Ana”' }))
    expect(tarefa('t-ana')?.prazo).toBe('2026-11-17')
  })

  it('só a proposta pendente mais recente leva o Confirmar primário', () => {
    const e = estadoComConversa([PEDIDO_VITRINE, 'gastei 45 no mercado'], 'duas')
    const [antiga, nova] = e.assistente.propostas
    render(
      <ProvedorLoja inicial={e}>
        <CartaoProposta propostaId={antiga.id} />
        <CartaoProposta propostaId={nova.id} />
        <Espia />
      </ProvedorLoja>,
    )
    const [c1, c2] = screen.getAllByRole('button', { name: 'Confirmar' })
    expect(c1.className).toMatch(/botao--secundario/)
    expect(c2.className).toMatch(/botao--primario/)
    // Cancelada a mais nova, a anterior volta a ser a principal.
    fireEvent.click(screen.getAllByRole('button', { name: 'Cancelar' })[1])
    expect(screen.getByRole('button', { name: 'Confirmar' }).className).toMatch(/botao--primario/)
  })

  it('sem rede, Confirmar fica desabilitado com o motivo e volta quando a rede volta', () => {
    const linha = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine')
    let online = false
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
    try {
      montar()
      fireEvent.click(screen.getByRole('radio', { name: 'Mover o estudo para 11:00' }))
      expect(confirmar()).toHaveProperty('disabled', true)
      expect(screen.getByText('Sem conexão: dá para confirmar quando a rede voltar.')).toBeTruthy()
      online = true
      act(() => {
        window.dispatchEvent(new Event('online'))
      })
      expect(confirmar()).toHaveProperty('disabled', false)
    } finally {
      delete (navigator as { onLine?: boolean }).onLine
      if (linha) Object.defineProperty(Navigator.prototype, 'onLine', linha)
    }
  })

  it('erro ao aplicar: nada muda e "Refazer a proposta" manda o pedido de novo', () => {
    // A reunião muda (outra aba, Google…) depois da proposta e antes do Confirmar.
    const inicial = estadoComConversa([PEDIDO_VITRINE], 'erro')
    const mudado: Estado = { ...inicial, tarefas: { itens: inicial.tarefas.itens.map((x) => (x.id === 't-ana' ? { ...x, versao: 2 } : x)) } }
    render(
      <ProvedorLoja inicial={mudado}>
        <CartaoProposta propostaId={inicial.assistente.propostas[0].id} />
        <Espia />
      </ProvedorLoja>,
    )
    fireEvent.click(screen.getByRole('radio', { name: 'Mover o estudo para 11:00' }))
    const tarefasAntes = atual.tarefas
    fireEvent.click(confirmar())
    expect(proposta().estado).toBe('erro')
    expect(atual.tarefas).toBe(tarefasAntes)
    expect(screen.getByRole('alert').textContent).toMatch(/mudou enquanto você revisava\. Nada foi aplicado\./)
    fireEvent.click(screen.getByRole('button', { name: 'Refazer a proposta' }))
    expect(atual.assistente.conversa.at(-1)).toMatchObject({ autor: 'voce', texto: PEDIDO_VITRINE })
    expect(atual.assistente.pensando).toBe(true)
  })
})
