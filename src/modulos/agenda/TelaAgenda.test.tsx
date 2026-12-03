// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { responder } from '../../assistente/simulador'
import { Toasts } from '../../componentes/Toasts'
import { definirRelogio } from '../../dados/formato'
import { estadoInicial, ProvedorLoja, reduzir, useLoja, type Estado } from '../../dados/loja'
import type { Demo } from '../../dados/tipos'
import type { Ponto } from '../../ponto'
import { DEMOROU_MS, ESQUELETO_MS, TelaAgenda } from './TelaAgenda'

/** Terça, 17/11/2026, 14:32 em Recife. */
const AGORA = Date.UTC(2026, 10, 17, 17, 32)

/** As tarefas que já existiam antes dos módulos (ids fixos): os fólios do teste não dependem das que o Tarefas acrescenta. */
const ORIGINAIS = ['t-lista3', 't-fisica', 't-ana', 't-jantar', 't-algo', 't-relatorio', 't-boleto', 't-estudo-qua']
const fixo = (e: Estado): Estado => ({ ...e, tarefas: { itens: e.tarefas.itens.filter((t) => ORIGINAIS.includes(t.id)) } })

let atual: Estado
function Espiao() {
  atual = useLoja().estado
  return null
}

function montar({ demo = 'cheio', inicial, ponto = 'desktop', hash = '#/agenda' }: { demo?: Demo; inicial?: Estado; ponto?: Ponto; hash?: string } = {}) {
  window.location.hash = hash
  const user = userEvent.setup()
  render(
    <ProvedorLoja inicial={inicial ?? fixo(estadoInicial(demo))}>
      <TelaAgenda ponto={ponto} />
      <Toasts />
      <Espiao />
    </ProvedorLoja>,
  )
  return user
}

const folio = (texto: string) => screen.findByText(texto, { selector: '.cabecalho-pagina__folio' })
const dialogo = () => screen.getByRole('dialog')

beforeAll(() => {
  // O jsdom não tem showModal/close no <dialog>.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})
beforeEach(() => definirRelogio(AGORA))
afterEach(() => {
  cleanup()
  window.location.hash = ''
})

describe('semana e dia', () => {
  it('semana no computador: fólio dos dados, Segmentado, blocos com nome acessível e o agora', async () => {
    montar()
    expect(screen.getByRole('heading', { level: 1, name: 'Agenda' })).toBeTruthy()
    await folio('16 a 22/11 · 9 compromissos · 3 tarefas com hora')
    expect(screen.getByRole('radio', { name: 'Semana' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.queryByRole('radio', { name: 'Mês' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Reunião com a Ana, 14:30 a 15:30, Google Calendar, só leitura' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Revisar lista 3 de Cálculo II, 08:00 a 09:30, tarefa de Cálculo II' })).toBeTruthy()
    // A tarefa ligada ao evento não se repete: só o evento aparece.
    expect(screen.queryByRole('button', { name: /^Reunião de alinhamento/ })).toBeNull()
    const terca = screen.getByRole('group', { name: 'Terça-feira, 17/11, hoje' })
    expect(within(terca).getByText('Agora, 14:32')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'ter 17: ver terça-feira, 17/11, hoje' }).getAttribute('aria-current')).toBe('date')
  })

  it('o celular abre no Dia, com a semana a um toque', async () => {
    const user = montar({ ponto: 'celular' })
    await folio('terça, 17/11 · 2 compromissos · 2 tarefas')
    expect(screen.getByRole('radio', { name: 'Dia' }).getAttribute('aria-checked')).toBe('true')
    await user.click(screen.getByRole('radio', { name: 'Semana' }))
    expect(window.location.hash).toBe('#/agenda/semana/2026-11-17')
    await folio('16 a 22/11 · 9 compromissos · 3 tarefas com hora')
  })

  it('navega entre semanas e dias; o cabeçalho de cada dia abre o Dia', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Próxima semana' }))
    expect(window.location.hash).toBe('#/agenda/semana/2026-11-24')
    await folio('23 a 29/11 · nada marcado')
    await user.click(screen.getByRole('button', { name: 'Semana anterior' }))
    await user.click(screen.getByRole('button', { name: 'Semana anterior' }))
    await folio('09 a 15/11 · nada marcado')
    await user.click(screen.getByRole('button', { name: 'Semana passada. Voltar para a semana de hoje' }))
    await folio('16 a 22/11 · 9 compromissos · 3 tarefas com hora')

    await user.click(screen.getByRole('button', { name: 'qua 18: ver quarta-feira, 18/11' }))
    expect(window.location.hash).toBe('#/agenda/dia/2026-11-18')
    await folio('quarta, 18/11 · 2 compromissos · 1 tarefa')
    await user.click(screen.getByRole('button', { name: 'Próximo dia' }))
    await folio('quinta, 19/11 · 1 compromisso · 0 tarefas')
    await user.click(screen.getByRole('radio', { name: 'Semana' }))
    expect(window.location.hash).toBe('#/agenda/semana/2026-11-19')
  })

  it('aceita #/agenda/dia/2026-11-18 (o "Ver amanhã" do Hoje) e #/agenda/2026-11-18', async () => {
    montar({ hash: '#/agenda/dia/2026-11-18' })
    await folio('quarta, 18/11 · 2 compromissos · 1 tarefa')
    // Quarta: a reunião e o estudo às 10:00 ficam lado a lado.
    const qua = screen.getByRole('group', { name: 'Quarta-feira, 18/11' })
    const as10 = ['Reunião com a Ana, 10:00 a 11:00, Google Calendar, só leitura', 'Estudar Algoritmos, 10:00 a 11:00, tarefa de Algoritmos'].map(
      (nome) => within(qua).getByRole('button', { name: nome }).closest('li')!.style,
    )
    expect(as10.map((s) => s.width)).toEqual(['calc(50% - 8px)', 'calc(50% - 8px)'])
    expect(as10.map((s) => s.left).sort()).toEqual(['calc(0% + 4px)', 'calc(50% + 4px)'])
    cleanup()
    montar({ hash: '#/agenda/2026-11-18' })
    await folio('quarta, 18/11 · 2 compromissos · 1 tarefa')
  })

  it('o dia com blocos lado a lado fica largo o bastante para cada um ter 44 px de largura (a semana rola)', async () => {
    montar()
    await folio('16 a 22/11 · 9 compromissos · 3 tarefas com hora')
    const grade = document.querySelector('section.grade') as HTMLElement
    // Só a quarta tem dois blocos lado a lado: 2 × (44 + 8) = 104 px; os outros dias, 80.
    expect(grade.style.getPropertyValue('--colunas-dias')).toBe(
      ['80', '80', '104', '80', '80', '80', '80'].map((m) => `minmax(${m}px, 1fr)`).join(' '),
    )
    expect(grade.style.getPropertyValue('--minimo-dias')).toBe('584px')
  })

  it('no celular, o alvo mínimo do bloco é de 48 px', async () => {
    const e = fixo(estadoInicial('cheio'))
    const curto = { id: 'ev-curto', versao: 1, titulo: 'Ligar para o banco', data: '2026-11-17', inicio: '10:00', fim: '10:15', origem: 'nexus' as const }
    montar({ inicial: { ...e, agenda: { ...e.agenda, eventos: [...e.agenda.eventos, curto] } }, ponto: 'celular' })
    await folio('terça, 17/11 · 3 compromissos · 2 tarefas')
    const bloco = screen.getByRole('button', { name: 'Ligar para o banco, 10:00 a 10:15, evento do Nexus' })
    expect(bloco.closest('li')!.style.height).toBe('48px')
  })
})

describe('detalhe', () => {
  it('evento do Google: só leitura, sem Editar nem Excluir, e leva à tarefa ligada', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Reunião com a Ana, 14:30 a 15:30, Google Calendar, só leitura' }))
    const d = dialogo()
    expect(within(d).getByRole('heading', { name: 'Reunião com a Ana' })).toBeTruthy()
    expect(within(d).getByText('do Google Calendar · só leitura')).toBeTruthy()
    expect(within(d).getByText('Terça-feira, 17/11 · 14:30–15:30 · 1h')).toBeTruthy()
    expect(within(d).queryByRole('button', { name: 'Editar' })).toBeNull()
    expect(within(d).queryByRole('button', { name: 'Excluir' })).toBeNull()
    expect(within(d).getByText('Reunião de alinhamento com a Ana')).toBeTruthy()
    // Fechar devolve o foco ao bloco que abriu.
    await user.click(within(d).getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    const bloco = screen.getByRole('button', { name: 'Reunião com a Ana, 14:30 a 15:30, Google Calendar, só leitura' })
    expect(document.activeElement).toBe(bloco)
    await user.click(bloco)
    await user.click(within(dialogo()).getByRole('button', { name: 'Abrir a tarefa' }))
    expect(window.location.hash).toBe('#/tarefas/t-ana')
  })

  it('proposta do assistente ainda não confirmada: tracejada, com o número, e abre o assistente', async () => {
    let e = fixo(estadoInicial('cheio'))
    const em = new Date(AGORA).toISOString()
    e = reduzir(e, { tipo: 'assistente/enviar', mensagem: { id: 'm', autor: 'voce', tipo: 'texto', texto: 'Monte meu dia.', em } })
    e = reduzir(e, { tipo: 'assistente/responder', ...responder(e, 'Monte meu dia.', new Date(AGORA), 'tela-agenda') })
    const p = e.assistente.propostas.at(-1)!
    const user = montar({ inicial: e })
    const propostas = screen.getAllByRole('button', { name: new RegExp(`proposta nº ${p.numero} do assistente, ainda não confirmada$`) })
    expect(propostas.length).toBeGreaterThan(0)
    expect(propostas.every((b) => b.classList.contains('bloco--proposta'))).toBe(true)
    await user.click(propostas[0])
    expect(within(dialogo()).getByText(`Proposta nº ${p.numero} do assistente · ainda não confirmada`)).toBeTruthy()
    await user.click(within(dialogo()).getByRole('button', { name: 'Ver no assistente' }))
    expect(atual.ui.assistenteAberto).toBe(true)
    // Nada mudou nos dados: a proposta continua aberta.
    expect(atual.assistente.propostas.at(-1)!.estado).toBe('aberta')
  })
})

describe('Novo evento', () => {
  it('cria só no Nexus (origem nexus), valida o horário e tem Desfazer', async () => {
    const user = montar()
    const antes = atual.agenda.eventos.length
    await user.click(screen.getByRole('button', { name: 'Novo evento' }))
    const d = dialogo()
    expect(within(d).getByRole('heading', { name: 'Novo evento' })).toBeTruthy()
    expect(within(d).getByText('Fica só no Nexus. Criar e mudar eventos no Google Calendar chega na v1.1.')).toBeTruthy()
    // Hoje, na próxima hora cheia, só com o início: o fim vem desligado e, ligando, sugere 1 h depois.
    expect((within(d).getByLabelText('Dia') as HTMLInputElement).value).toBe('2026-11-17')
    expect((within(d).getByLabelText('Início') as HTMLInputElement).value).toBe('15:00')
    expect(within(d).queryByLabelText('Fim')).toBeNull()
    await user.click(within(d).getByRole('switch', { name: 'Definir hora do fim' }))
    expect((within(d).getByLabelText('Fim') as HTMLInputElement).value).toBe('16:00')

    await user.click(within(d).getByRole('button', { name: 'Criar evento' }))
    expect(within(d).getByText('Escreva o nome do evento.')).toBeTruthy()
    expect(document.activeElement).toBe(within(d).getByLabelText('Nome do evento'))

    await user.type(within(d).getByLabelText('Nome do evento'), 'Dentista')
    fireEvent.change(within(d).getByLabelText('Fim'), { target: { value: '14:00' } })
    await user.click(within(d).getByRole('button', { name: 'Criar evento' }))
    expect(within(d).getByText('O fim precisa ser depois do início.')).toBeTruthy()
    expect(atual.agenda.eventos).toHaveLength(antes)

    // Não dá para criar no passado: nem um dia antes, nem uma hora de hoje que já passou.
    expect((within(d).getByLabelText('Dia') as HTMLInputElement).min).toBe('2026-11-17')
    fireEvent.change(within(d).getByLabelText('Dia'), { target: { value: '2026-11-16' } })
    fireEvent.change(within(d).getByLabelText('Início'), { target: { value: '10:00' } })
    fireEvent.change(within(d).getByLabelText('Fim'), { target: { value: '10:15' } })
    await user.click(within(d).getByRole('button', { name: 'Criar evento' }))
    expect(within(d).getByText('Esse dia já passou. Escolha hoje ou um dia depois.')).toBeTruthy()
    fireEvent.change(within(d).getByLabelText('Dia'), { target: { value: '2026-11-17' } })
    expect(within(d).getByText(/^Essa hora já passou \(agora são \d{2}:\d{2}\)\.$/)).toBeTruthy()
    expect(atual.agenda.eventos).toHaveLength(antes)

    fireEvent.change(within(d).getByLabelText('Início'), { target: { value: '16:00' } })
    fireEvent.change(within(d).getByLabelText('Fim'), { target: { value: '16:15' } })
    fireEvent.change(within(d).getByLabelText('Onde (opcional)'), { target: { value: 'Clínica Boa Vista' } })
    await user.click(within(d).getByRole('button', { name: 'Criar evento' }))

    const criado = atual.agenda.eventos.at(-1)!
    expect(criado).toMatchObject({ titulo: 'Dentista', data: '2026-11-17', inicio: '16:00', fim: '16:15', origem: 'nexus', local: 'Clínica Boa Vista', versao: 1 })
    expect(screen.queryByRole('dialog')).toBeNull()
    // 15 min: o desenho tem 22 px (o título cabe dentro), o alvo tem 44.
    const bloco = screen.getByRole('button', { name: 'Dentista, 16:00 a 16:15, Clínica Boa Vista, evento do Nexus' })
    expect(bloco.closest('li')!.style.height).toBe('44px')
    expect((bloco.querySelector('.bloco__desenho') as HTMLElement).style.height).toBe('22px')

    expect(screen.getByText('“Dentista” entrou na agenda: Terça, 17/11, 16:00.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(atual.agenda.eventos.some((e) => e.id === criado.id)).toBe(false)
  })

  it('evento só com a hora de início: guarda a reserva de 30 min, mostra só o início e reabre com o fim desligado', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Novo evento' }))
    await user.type(within(dialogo()).getByLabelText('Nome do evento'), 'Lembrete do treinamento')
    await user.click(within(dialogo()).getByRole('button', { name: 'Criar evento' }))
    const criado = atual.agenda.eventos.at(-1)!
    expect(criado).toMatchObject({ titulo: 'Lembrete do treinamento', inicio: '15:00', fim: '15:30', semFim: true })
    await user.click(screen.getByRole('button', { name: 'Lembrete do treinamento, às 15:00, evento do Nexus' }))
    await user.click(within(dialogo()).getByRole('button', { name: 'Editar' }))
    expect(within(dialogo()).getByRole('switch', { name: 'Definir hora do fim' })).toHaveProperty('checked', false)
    // Ligando o fim e salvando, deixa de ser só início.
    await user.click(within(dialogo()).getByRole('switch', { name: 'Definir hora do fim' }))
    await user.click(within(dialogo()).getByRole('button', { name: 'Salvar' }))
    expect(atual.agenda.eventos.find((e) => e.id === criado.id)).toMatchObject({ inicio: '15:00', fim: '16:00', semFim: undefined })
  })

  it('evento do Nexus: editar e excluir (com Desfazer)', async () => {
    const user = montar()
    await user.click(screen.getByRole('button', { name: 'Novo evento' }))
    await user.type(within(dialogo()).getByLabelText('Nome do evento'), 'Dentista')
    await user.click(within(dialogo()).getByRole('switch', { name: 'Definir hora do fim' }))
    await user.click(within(dialogo()).getByRole('button', { name: 'Criar evento' }))
    const id = atual.agenda.eventos.at(-1)!.id

    await user.click(screen.getByRole('button', { name: 'Dentista, 15:00 a 16:00, evento do Nexus' }))
    expect(within(dialogo()).getByText('criado no Nexus')).toBeTruthy()
    await user.click(within(dialogo()).getByRole('button', { name: 'Editar' }))
    expect(within(dialogo()).getByRole('heading', { name: 'Editar evento' })).toBeTruthy()
    const nome = within(dialogo()).getByLabelText('Nome do evento')
    await user.clear(nome)
    await user.type(nome, 'Dentista (retorno)')
    await user.click(within(dialogo()).getByRole('button', { name: 'Salvar' }))
    expect(atual.agenda.eventos.find((e) => e.id === id)).toMatchObject({ titulo: 'Dentista (retorno)', versao: 2 })

    await user.click(screen.getByRole('button', { name: 'Dentista (retorno), 15:00 a 16:00, evento do Nexus' }))
    await user.click(within(dialogo()).getByRole('button', { name: 'Excluir' }))
    expect(atual.agenda.eventos.some((e) => e.id === id)).toBe(false)
    // O bloco que abriu o detalhe saiu da grade: o foco vai para a coluna do dia dele, não para o body.
    expect(document.activeElement).toBe(screen.getByRole('group', { name: 'Terça-feira, 17/11, hoje' }))
    expect(screen.getByText('“Dentista (retorno)” saiu da agenda.')).toBeTruthy()
    const toast = screen.getByText('“Dentista (retorno)” saiu da agenda.').closest('.toast') as HTMLElement
    await user.click(within(toast).getByRole('button', { name: 'Desfazer' }))
    expect(atual.agenda.eventos.find((e) => e.id === id)?.titulo).toBe('Dentista (retorno)')
  })
})

describe('estados', () => {
  it('sem conexão (?estado=erro): aviso, o que estava salvo às 13:10 e Tentar de novo volta para a grade', async () => {
    const user = montar({ demo: 'erro' })
    expect(screen.getByText('Google Calendar sem resposta desde 13:10')).toBeTruthy()
    expect(screen.getByText('Mostrando o que estava salvo até lá. Eventos criados ou mudados depois disso podem não aparecer.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reconectar' })).toBeTruthy()
    expect(screen.getByText('Terça, 17/11 · salvo às 13:10')).toBeTruthy()
    expect(screen.getByText('terça, 17/11 · 2 compromissos · 2 tarefas')).toBeTruthy()
    const lista = screen.getByText('Terça, 17/11 · salvo às 13:10').closest('section')!
    expect(within(lista).getAllByText(/^(Revisar lista 3|Reunião com a Ana|Plantão de dúvidas|Ler capítulo 4)/).map((n) => n.textContent)).toEqual([
      'Revisar lista 3 de Cálculo II',
      'Reunião com a Ana',
      'Plantão de dúvidas de Cálculo',
      'Ler capítulo 4 de Algoritmos',
    ])
    expect(within(lista).getByText('agora')).toBeTruthy()
    // Um Primário só: Tentar de novo. Novo evento fica secundário.
    expect(screen.getByRole('button', { name: 'Tentar de novo' }).className).toContain('botao--primario')
    expect(screen.getByRole('button', { name: 'Novo evento' }).className).toContain('botao--secundario')

    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(screen.getByRole('button', { name: 'Tentar de novo' }).getAttribute('aria-busy')).toBe('true')
    await folio('16 a 22/11 · 9 compromissos · 3 tarefas com hora')
    expect(atual.agenda.sincronizacao).toEqual({ estado: 'ok', salvoAs: '14:32' })
    expect(screen.getByText('O Google Calendar respondeu. Agenda atualizada às 14:32.')).toBeTruthy()
  })

  it('carregando: o título e a semana na hora, a grade sem blocos', async () => {
    montar({ demo: 'carregando' })
    expect(screen.getByRole('status', { name: 'Carregando a agenda' })).toBeTruthy()
    await folio('16 a 22/11 · carregando…')
    expect(screen.queryAllByRole('button', { name: /Google Calendar/ })).toHaveLength(0)
  })

  it('carregando: as horas na hora, o esqueleto depois de 300 ms e o erro com Tentar de novo depois de 10 s', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
    try {
      window.location.hash = '#/agenda'
      render(
        <ProvedorLoja inicial={fixo(estadoInicial('carregando'))}>
          <TelaAgenda ponto="desktop" />
        </ProvedorLoja>,
      )
      expect(screen.getByRole('heading', { level: 1, name: 'Agenda' })).toBeTruthy()
      expect(screen.getByText('16 a 22/11 · carregando…')).toBeTruthy()
      // O que já se sabe: os dias e as horas da grade. Os esqueletos ainda não.
      expect(screen.getByRole('group', { name: 'Terça-feira, 17/11, hoje' })).toBeTruthy()
      expect(document.querySelectorAll('.grade__hora').length).toBeGreaterThan(0)
      expect(document.querySelectorAll('.grade__esqueleto')).toHaveLength(0)
      act(() => vi.advanceTimersByTime(ESQUELETO_MS - 1))
      expect(document.querySelectorAll('.grade__esqueleto')).toHaveLength(0)
      act(() => vi.advanceTimersByTime(1))
      expect(document.querySelectorAll('.grade__esqueleto')).toHaveLength(5)

      act(() => vi.advanceTimersByTime(DEMOROU_MS - ESQUELETO_MS))
      expect(screen.getByRole('alert').textContent).toContain('A agenda não carregou')
      expect(document.querySelector('.grade')).toBeNull()
      // Tentar de novo recomeça a espera: a grade volta, sem esqueleto nos primeiros 300 ms.
      act(() => screen.getByRole('button', { name: 'Tentar de novo' }).click())
      expect(screen.queryByRole('alert')).toBeNull()
      expect(document.querySelector('.grade')).not.toBeNull()
      expect(document.querySelectorAll('.grade__esqueleto')).toHaveLength(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('sem conexão: o Reconectar mostra o retorno nele mesmo, não no Tentar de novo', async () => {
    const user = montar({ demo: 'erro' })
    await user.click(screen.getByRole('button', { name: 'Reconectar' }))
    expect(screen.getByRole('button', { name: 'Conectando…' })).toBeTruthy()
    const tentar = screen.getByRole('button', { name: 'Tentar de novo' })
    expect(tentar.getAttribute('aria-busy')).toBeNull()
    expect(tentar.hasAttribute('disabled')).toBe(true)
    await folio('16 a 22/11 · 9 compromissos · 3 tarefas com hora')
    expect(screen.getByText('Google Calendar conectado de novo. Agenda atualizada às 14:32.')).toBeTruthy()
  })

  it('desconectado: o aviso não promete esconder o que a grade mostra', async () => {
    const e = fixo(estadoInicial('cheio'))
    const user = montar({ inicial: { ...e, agenda: { ...e.agenda, sincronizacao: { estado: 'desconectado', salvoAs: '13:10' } } } })
    expect(screen.getByText('Google Calendar desconectado')).toBeTruthy()
    expect(screen.getByText('Os eventos do Google são o que estava salvo às 13:10. Eventos novos não aparecem na Agenda até você reconectar.')).toBeTruthy()
    // Os eventos salvos continuam na grade, como o aviso diz.
    expect(screen.getAllByRole('button', { name: /Google Calendar, só leitura$/ })).toHaveLength(9)
    await user.click(screen.getByRole('button', { name: 'Reconectar' }))
    expect(screen.getByRole('button', { name: 'Conectando…' })).toBeTruthy()
    await screen.findByText('Google Calendar conectado de novo. Agenda atualizada às 14:32.')
    expect(screen.queryByText('Google Calendar desconectado')).toBeNull()
  })
})
