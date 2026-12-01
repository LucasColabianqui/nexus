// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { Toasts } from '../../componentes/Toasts'
import { definirRelogio, instante } from '../../dados/formato'
import { ProvedorLoja, useLoja, type Estado } from '../../dados/loja'
import type { Demo } from '../../dados/tipos'
import { VigiaPomodoro } from './pomodoro'
import { TelaEstudos } from './TelaEstudos'

const T0 = instante('2026-11-17', '14:32')

let atual: Estado
function Espia() {
  atual = useLoja().estado
  return null
}

function montar(ponto: 'notebook' | 'celular', demo: Demo = 'cheio') {
  return render(
    <StrictMode>
      <ProvedorLoja demo={demo}>
        {/* No app, a vigia fica no App (uma só, em qualquer tela); a TelaEstudos não monta a sua. */}
        <VigiaPomodoro />
        <TelaEstudos ponto={ponto} />
        <Toasts />
        <Espia />
      </ProvedorLoja>
    </StrictMode>,
  )
}

async function passar(ms: number) {
  for (let t = 0; t < ms; t += 250) {
    await act(async () => {
      vi.advanceTimersByTime(250)
    })
  }
}

const botao = (nome: string) => screen.getByRole('button', { name: nome })
/** A fração da barra da matéria ("4h de 6h"), como o leitor de tela ouve. */
const fracao = (materia: string) => screen.getByRole('progressbar', { name: materia }).getAttribute('aria-valuetext')

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false
  }
})
beforeEach(() => {
  vi.useFakeTimers()
  const base = Date.now()
  definirRelogio(() => T0 + (Date.now() - base))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  window.history.replaceState(null, '', '/')
})

describe('fluxo C: Estudos → Pomodoro → fim do bloco → pausa → sessão registrada', () => {
  it('no computador, com blocos de 10 s (?pomodoro=rapido): o tempo acaba sozinho, a pausa sugere e encerrar registra', async () => {
    window.history.replaceState(null, '', '/?pomodoro=rapido#/estudos')
    montar('notebook')
    expect(fracao('Cálculo II')).toBe('4h de 6h')
    fireEvent.click(botao('Iniciar Pomodoro'))
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('00:10, foco · bloco 1 de 4')
    expect(botao('Concluir bloco')).toBeTruthy()

    // Pausar segura o tempo; retomar continua de onde parou.
    await passar(4000)
    fireEvent.click(botao('Pausar'))
    await passar(5000)
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('00:06, pausado')
    fireEvent.click(botao('Retomar'))
    await passar(6250)

    // Fim do bloco: a vigia conclui no instante exato e abre a pausa com a sugestão.
    expect(screen.getByRole('heading', { name: 'Bloco 1 de 4 concluído' })).toBeTruthy()
    expect(screen.getByText('Sugestão para a pausa')).toBeTruthy()
    expect(screen.getByText('Levante, beba água e olhe para longe por 5 min. Na volta: revisar leis de Newton.')).toBeTruthy()
    expect(atual.estudos.pomodoro!.blocosEm).toHaveLength(1)

    fireEvent.click(botao('Encerrar sessão'))
    expect(screen.getByText('Sessão registrada: 25 min de Cálculo II.')).toBeTruthy()
    expect(fracao('Cálculo II')).toBe('4h25 de 6h')

    // Desfazer: as horas voltam e a sessão reabre na pausa.
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(fracao('Cálculo II')).toBe('4h de 6h')
    expect(botao('Próximo bloco')).toBeTruthy()
  })

  it('no celular, "Iniciar Pomodoro" é o Primário do cabeçalho e abre a tela do Pomodoro', async () => {
    window.history.replaceState(null, '', '/#/estudos')
    montar('celular')
    const iniciar = botao('Iniciar Pomodoro')
    expect(iniciar.className).toContain('botao--primario')
    // Um Primário na tela (o "Adicionar" do diálogo fechado não conta).
    expect([...document.querySelectorAll('.botao--primario')].filter((b) => !b.closest('dialog:not([open])'))).toHaveLength(1)
    fireEvent.click(iniciar)
    await act(async () => {
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(window.location.hash).toBe('#/estudos/pomodoro')
    expect(screen.getByRole('heading', { name: 'Pomodoro' })).toBeTruthy()
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('25:00, foco · bloco 1 de 4')

    // Pular para a pausa: o bloco não conta, o tempo focado sim.
    await passar(2 * 60_000)
    fireEvent.click(botao('Pular para a pausa'))
    expect(screen.getByRole('heading', { name: 'Bloco 1 de 4 interrompido' })).toBeTruthy()
    expect(atual.estudos.pomodoro!.blocosEm).toEqual([])
    fireEvent.click(botao('Encerrar sessão'))
    await act(async () => {
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(window.location.hash).toBe('#/estudos')
    expect(screen.getByText('Sessão registrada: 2 min de Cálculo II.')).toBeTruthy()
  })

  it('revisão feita: some de hoje, mostra a próxima data e o Desfazer devolve', () => {
    window.history.replaceState(null, '', '/#/estudos')
    montar('notebook')
    fireEvent.click(botao('Marcar feita: revisão de Leis de Newton'))
    expect(screen.getByText('Revisão feita: Leis de Newton. A próxima é em 30 dias, 17/12.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Marcar feita: revisão de Leis de Newton' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(botao('Marcar feita: revisão de Leis de Newton')).toBeTruthy()
  })

  it('sem matérias (?estado=vazio): o estado vazio com "Adicionar matéria", que cria e desfaz', () => {
    window.history.replaceState(null, '', '/#/estudos')
    montar('notebook', 'vazio')
    expect(screen.getByRole('heading', { name: 'Nenhuma matéria ainda' })).toBeTruthy()
    expect(screen.getByText('0h na semana · nenhuma prova marcada')).toBeTruthy()
    fireEvent.click(botao('Adicionar matéria'))
    fireEvent.change(screen.getByRole('textbox', { name: 'Nome' }), { target: { value: 'Química' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Meta na semana (horas)' }), { target: { value: '2,5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(screen.getByText('Matéria adicionada: Química.')).toBeTruthy()
    expect(fracao('Química')).toBe('0h de 2h30')
  })
})

describe('estados do tópico 2', () => {
  it('erro de integração (?estado=erro): Aviso no topo com o fato, a consequência e a ação; no cartão, só o indicador', async () => {
    window.history.replaceState(null, '', '/#/estudos')
    montar('notebook', 'erro')
    const aviso = screen.getByText('Google Calendar sem resposta desde 13:10').closest('.aviso')!
    expect(aviso.textContent).toContain('A data da prova pode ter mudado')
    // No topo: antes das abas.
    expect(aviso.compareDocumentPosition(screen.getByRole('tablist')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText('Data salva às 13:10: pode ter mudado')).toBeTruthy()
    fireEvent.click(botao('Abrir a Agenda'))
    expect(window.location.hash).toBe('#/agenda')
  })

  it('sem erro, não há Aviso da agenda', () => {
    window.history.replaceState(null, '', '/#/estudos')
    montar('notebook')
    expect(screen.queryByText(/Google Calendar/)).toBeNull()
  })

  for (const rota of ['#/estudos', '#/estudos/pomodoro']) {
    it(`carregando (${rota}): título na hora, esqueleto depois de 300 ms, erro com "Tentar de novo" depois de 10 s`, async () => {
      window.history.replaceState(null, '', `/${rota}`)
      const { container } = montar('notebook', 'carregando')
      expect(screen.getByRole('status', { name: /^Carregando/ })).toBeTruthy()
      expect(container.querySelector('.esqueleto')).toBeNull()
      await passar(250)
      expect(container.querySelector('.esqueleto')).toBeNull()
      await passar(250)
      expect(container.querySelector('.esqueleto')).not.toBeNull()
      await passar(9500)
      expect(screen.getByRole('heading', { name: 'Estudos não carregou' })).toBeTruthy()
      expect(container.querySelector('.esqueleto')).toBeNull()
      // Tentar de novo: volta a esperar (título na hora, esqueleto depois).
      fireEvent.click(botao('Tentar de novo'))
      expect(screen.queryByRole('heading', { name: 'Estudos não carregou' })).toBeNull()
      expect(screen.getByRole('status', { name: /^Carregando/ })).toBeTruthy()
    })
  }
})

describe('foco do teclado nas trocas de fase', () => {
  const ativo = () => ((document.activeElement as HTMLElement | null)?.textContent ?? '').trim()
  const apertar = (nome: string) => {
    const b = botao(nome)
    b.focus()
    fireEvent.click(b)
  }

  it('Iniciar → Pausar; Concluir bloco → Próximo bloco; Próximo bloco → Pausar; fim do foco sozinho → Próximo bloco', async () => {
    window.history.replaceState(null, '', '/?pomodoro=rapido#/estudos')
    montar('notebook')
    apertar('Iniciar Pomodoro')
    expect(ativo()).toBe('Pausar')
    apertar('Pausar')
    expect(ativo()).toBe('Retomar')
    apertar('Retomar')
    expect(ativo()).toBe('Pausar')
    await passar(8000)
    apertar('Concluir bloco')
    expect(screen.getByRole('heading', { name: 'Bloco 1 de 4 concluído' })).toBeTruthy()
    expect(ativo()).toBe('Próximo bloco')
    apertar('Próximo bloco')
    expect(ativo()).toBe('Pausar')
    // O foco acaba sozinho com o foco do teclado em "Pausar" (que vira "Encerrar sessão"): vai para "Próximo bloco".
    await passar(10_250)
    expect(screen.getByRole('heading', { name: 'Bloco 2 de 4 concluído' })).toBeTruthy()
    expect(ativo()).toBe('Próximo bloco')
  })

  it('"Pular para a pausa" leva o foco a "Próximo bloco"', async () => {
    window.history.replaceState(null, '', '/?pomodoro=rapido#/estudos/pomodoro')
    montar('notebook')
    apertar('Iniciar Pomodoro')
    apertar('Pular para a pausa')
    expect(ativo()).toBe('Próximo bloco')
  })

  it('"Feita" leva o foco ao "Feita" da linha seguinte e, sem nenhuma, ao título da seção', () => {
    window.history.replaceState(null, '', '/#/estudos')
    montar('notebook')
    apertar('Marcar feita: revisão de Leis de Newton')
    expect(document.activeElement).toBe(botao('Marcar feita: revisão de Integrais por partes'))
    apertar('Marcar feita: revisão de Notação Big O')
    expect(document.activeElement).toBe(botao('Marcar feita: revisão de Integrais por partes'))
    apertar('Marcar feita: revisão de Integrais por partes')
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: /^Revisões de hoje/ }))
  })
})

describe('regras do bloco e da tela do Pomodoro', () => {
  it('"Concluir bloco" sem o foco mínimo interrompe o bloco (sem contar) e explica', async () => {
    window.history.replaceState(null, '', '/?pomodoro=rapido#/estudos')
    montar('notebook')
    fireEvent.click(botao('Iniciar Pomodoro'))
    await passar(3000)
    fireEvent.click(botao('Concluir bloco'))
    expect(screen.getByRole('heading', { name: 'Bloco 1 de 4 interrompido' })).toBeTruthy()
    expect(screen.getByText('Bloco interrompido: ele conta a partir de 20 min de foco. O tempo focado entra na sessão.')).toBeTruthy()
    expect(atual.estudos.pomodoro!.blocosEm).toEqual([])
  })

  it('sem matérias, o "Adicionar matéria" da tela do Pomodoro abre o formulário ali mesmo', () => {
    window.history.replaceState(null, '', '/#/estudos/pomodoro')
    montar('notebook', 'vazio')
    fireEvent.click(botao('Adicionar matéria'))
    expect(window.location.hash).toBe('#/estudos/pomodoro')
    fireEvent.change(screen.getByRole('textbox', { name: 'Nome' }), { target: { value: 'Química' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(screen.getByRole('heading', { name: 'Química' })).toBeTruthy()
    expect(botao('Iniciar Pomodoro')).toBeTruthy()
  })
})
