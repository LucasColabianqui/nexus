// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Dispatch } from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NavLateral } from '../componentes/Navegacao'
import { Toasts } from '../componentes/Toasts'
import type { Acao } from '../dados/acoes'
import { agora, definirRelogio, instante } from '../dados/formato'
import { ProvedorLoja, useLoja, type Estado } from '../dados/loja'
import { CHAVE_DADOS, CHAVE_RELOGIO, pagina, prepararPersistencia } from '../dados/persistencia'
import { Configuracoes } from './Configuracoes'
import { textoDoBackup } from './configuracoesDados'

let loja: { estado: Estado; despachar: Dispatch<Acao> }
function Espiao() {
  loja = useLoja()
  return null
}

/** O jsdom não tem matchMedia: simula a largura da janela para o usePonto. */
function largura(px: number) {
  window.matchMedia = vi.fn((q: string) => ({
    matches: px >= Number(/min-width:\s*(\d+)px/.exec(q)?.[1] ?? Infinity),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
}

function montar(rota: string, opcoes: { px?: number; demo?: 'cheio' | 'carregando'; menu?: boolean } = {}) {
  largura(opcoes.px ?? 1440)
  window.location.hash = rota
  const user = userEvent.setup()
  render(
    <ProvedorLoja demo={opcoes.demo ?? 'cheio'}>
      <Espiao />
      {opcoes.menu && <NavLateral ativo="configuracoes" recolhido={false} aoNavegar={() => {}} aoAlternarModo={() => {}} />}
      <Configuracoes tema="light" densidade="comfortable" aoMudarTema={() => {}} aoMudarDensidade={() => {}} />
      <Toasts />
    </ProvedorLoja>,
  )
  return user
}

// O jsdom não tem showModal/close no <dialog>: o mock imita o navegador, que devolve o foco a quem abriu ao fechar.
const quemAbriu = new WeakMap<HTMLDialogElement, Element | null>()
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    quemAbriu.set(this, document.activeElement)
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open')
    ;(quemAbriu.get(this) as HTMLElement | null | undefined)?.focus()
    this.dispatchEvent(new Event('close'))
  }
})
beforeEach(() => definirRelogio(instante('2026-11-17', '14:32')))
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  window.location.hash = ''
})

describe('abas', () => {
  it('as abas da v1, sem Integrações nem Avisos no celular; sem aba na rota, Módulos', () => {
    montar('#/configuracoes')
    expect(screen.getByRole('heading', { level: 1, name: 'Configurações' })).toBeTruthy()
    expect(screen.getByText('conta de Bia · dados só neste navegador')).toBeTruthy()
    const abas = screen.getAllByRole('tab').map((a) => a.textContent)
    expect(abas).toEqual(['Módulos', 'Assistente', 'Tema', 'Dados e backup'])
    expect(screen.getByRole('tab', { name: 'Módulos' }).getAttribute('aria-selected')).toBe('true')
  })

  it('a aba Assistente continua como era', () => {
    montar('#/configuracoes/assistente')
    expect(screen.getByRole('tab', { name: 'Assistente' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('switch', { name: 'Valores de Finanças' })).toBeTruthy()
  })
})

describe('Módulos', () => {
  it('agrupa em Profissional e Pessoal, com o fólio de cada grupo e a explicação', () => {
    montar('#/configuracoes/modulos')
    expect(screen.getByText('O menu mostra só os módulos ligados. Desligar não apaga nada.')).toBeTruthy()
    const profissional = screen.getByRole('group', { name: 'Profissional' })
    expect(within(profissional).getByText('2 de 2')).toBeTruthy()
    expect(within(profissional).getAllByRole('switch').map((s) => s.closest('label')!.textContent)).toEqual(['Tarefas', 'Agenda'])
    const pessoal = screen.getByRole('group', { name: 'Pessoal' })
    expect(within(pessoal).getAllByRole('switch')).toHaveLength(3)
    // Hoje e Assistente não desligam.
    expect(screen.queryByRole('switch', { name: 'Hoje' })).toBeNull()
    expect(screen.queryByRole('switch', { name: 'Assistente' })).toBeNull()
  })

  it('o toggle muda config.modulos, o menu lateral reflete e o Desfazer do toast devolve', async () => {
    const user = montar('#/configuracoes/modulos', { menu: true })
    const menu = screen.getByRole('navigation', { name: 'Navegação principal' })
    expect(within(menu).getByRole('button', { name: /Jogador/ })).toBeTruthy()

    await user.click(screen.getByRole('switch', { name: 'Jogador' }))
    expect(loja.estado.config.modulos).toEqual({ jogador: false })
    expect((screen.getByRole('switch', { name: 'Jogador' }) as HTMLInputElement).checked).toBe(false)
    expect(within(menu).queryByRole('button', { name: /Jogador/ })).toBeNull()
    expect(within(screen.getByRole('group', { name: 'Pessoal' })).getByText('2 de 3')).toBeTruthy()
    expect(screen.getByText('Jogador desligado: saiu do menu, nada foi apagado.')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(loja.estado.config.modulos).toEqual({ jogador: true })
    expect(within(menu).getByRole('button', { name: /Jogador/ })).toBeTruthy()
  })

  it('alternar o mesmo módulo de novo põe um toast novo, que fica os 10 s inteiros (sem empilhar)', () => {
    vi.useFakeTimers()
    try {
      montar('#/configuracoes/modulos')
      const jogador = () => screen.getByRole('switch', { name: 'Jogador' })
      act(() => jogador().click())
      expect(screen.getByText('Jogador desligado: saiu do menu, nada foi apagado.')).toBeTruthy()
      act(() => vi.advanceTimersByTime(9_000))
      act(() => jogador().click())
      // Troca o anterior em vez de empilhar.
      expect(screen.queryByText('Jogador desligado: saiu do menu, nada foi apagado.')).toBeNull()
      expect(loja.estado.ui.toasts).toHaveLength(1)
      act(() => vi.advanceTimersByTime(9_000))
      expect(screen.getByRole('button', { name: 'Desfazer' })).toBeTruthy()
      // Os 10 s e mais os 0,2 s da saída (o toast desce e some antes de sair do estado).
      act(() => vi.advanceTimersByTime(1_300))
      expect(screen.queryByRole('button', { name: 'Desfazer' })).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('no computador, a aba mostra o fólio "N de 5 ligados"', async () => {
    const user = montar('#/configuracoes/modulos')
    expect(screen.getByText('5 de 5 ligados')).toBeTruthy()
    await user.click(screen.getByRole('switch', { name: 'Agenda' }))
    expect(screen.getByText('4 de 5 ligados')).toBeTruthy()
  })

  it('um grupo sem nenhum ligado some do menu; com tudo desligado, o aviso diz o que sobra', async () => {
    const user = montar('#/configuracoes/modulos', { menu: true })
    const menu = screen.getByRole('navigation', { name: 'Navegação principal' })
    await user.click(screen.getByRole('switch', { name: 'Tarefas' }))
    await user.click(screen.getByRole('switch', { name: 'Agenda' }))
    expect(within(menu).queryByRole('button', { name: /Profissional/ })).toBeNull()
    expect(within(menu).getByRole('button', { name: /Pessoal/ })).toBeTruthy()
    for (const nome of ['Estudos', 'Finanças', 'Jogador']) await user.click(screen.getByRole('switch', { name: nome }))
    expect(within(menu).queryByRole('button', { name: /Pessoal/ })).toBeNull()
    expect(screen.getByText('Nenhum módulo ligado')).toBeTruthy()
    // Hoje e Assistente continuam no menu.
    expect(within(menu).getByRole('button', { name: 'Hoje' })).toBeTruthy()
  })
})

describe('Dados e backup', () => {
  function espiarDownload() {
    const blobs: Blob[] = []
    URL.createObjectURL = vi.fn((b: Blob) => {
      blobs.push(b)
      return 'blob:nexus'
    }) as typeof URL.createObjectURL
    URL.revokeObjectURL = vi.fn()
    const nomes: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      nomes.push(this.download)
    })
    return { blobs, nomes }
  }

  it('o texto é honesto: sem a persistência ativa (testes, demonstração), diz que nada fica guardado', () => {
    montar('#/configuracoes/dados')
    expect(screen.getByText(/Nesta visita nada fica guardado/)).toBeTruthy()
    expect(screen.queryByText(/continuam aqui quando você volta/)).toBeNull()
  })

  /** Escolhe um arquivo no seletor escondido de "Importar backup". */
  const escolher = async (user: ReturnType<typeof userEvent.setup>, nome: string, conteudo: string) => {
    const seletor = document.querySelector<HTMLInputElement>('input[type=file]')!
    await user.upload(seletor, new File([conteudo], nome, { type: 'application/json' }))
  }

  it('Importar backup: o arquivo do Exportar tudo troca os dados depois do Confirmar, e o Desfazer volta', async () => {
    const user = montar('#/configuracoes/dados')
    const antes = loja.estado
    const backup = JSON.parse(textoDoBackup(antes, new Date(instante('2026-11-16', '10:00'))))
    backup.dados.tarefas.itens = backup.dados.tarefas.itens.slice(0, 2)
    backup.dados.config.nome = 'Bia (backup)'
    await user.click(screen.getByRole('button', { name: 'Importar backup' }))
    await escolher(user, 'nexus-2026-11-16.json', JSON.stringify(backup))
    // Nada muda antes do Confirmar.
    expect(loja.estado.tarefas.itens.length).toBe(antes.tarefas.itens.length)
    const dialogo = screen.getByRole('dialog', { name: 'Trocar os dados desta visita?' })
    expect(within(dialogo).getByText(/O backup de 16\/11 \(nexus-2026-11-16\.json\)/)).toBeTruthy()
    // Diz tudo o que troca, não só os módulos.
    expect(within(dialogo).getByText(/hábitos, notas, Jogador, alertas lidos, a conversa e as propostas do assistente/)).toBeTruthy()
    await user.click(within(dialogo).getByRole('button', { name: 'Trocar os dados' }))
    expect(loja.estado.tarefas.itens.length).toBe(2)
    expect(loja.estado.config.nome).toBe('Bia (backup)')
    // A sessão desta visita fica.
    expect(loja.estado.acesso).toBe(antes.acesso)
    await user.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(loja.estado.tarefas.itens.length).toBe(antes.tarefas.itens.length)
    expect(loja.estado.config.nome).toBe('Bia')
  })

  it('Importar backup: um arquivo que não é do Nexus mostra o aviso e não muda nada', async () => {
    const user = montar('#/configuracoes/dados')
    const antes = loja.estado
    await escolher(user, 'planilha.json', JSON.stringify({ linhas: [1, 2, 3] }))
    expect(screen.getByText('Esse arquivo não é um backup do Nexus')).toBeTruthy()
    expect(screen.queryByRole('dialog', { name: /Trocar os dados/ })).toBeNull()
    await escolher(user, 'quebrado.json', '{ isso não é json')
    expect(screen.getByText(/Não deu para ler quebrado\.json/)).toBeTruthy()
    expect(loja.estado).toBe(antes)
  })

  it('Voltar aos dados de exemplo pede confirmação e avisa que não tem Desfazer', async () => {
    const user = montar('#/configuracoes/dados')
    await user.click(screen.getByRole('button', { name: 'Voltar aos dados de exemplo' }))
    const dialogo = screen.getByRole('dialog', { name: 'Voltar aos dados de exemplo?' })
    expect(within(dialogo).getByText(/não tem Desfazer/)).toBeTruthy()
    await user.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog', { name: 'Voltar aos dados de exemplo?' })).toBeNull()
  })

  describe('com e sem os dados guardados', () => {
    /** Uma carga normal da página: a persistência vale. */
    const comDadosGuardados = () => {
      window.history.replaceState(null, '', '/')
      prepararPersistencia()
    }
    /** Uma carga de demonstração (?estado=): nada é lido, gravado nem apagado. */
    const naDemonstracao = () => {
      window.history.replaceState(null, '', '/?estado=cheio')
      prepararPersistencia()
    }
    afterEach(() => {
      naDemonstracao()
      window.history.replaceState(null, '', '/')
      localStorage.clear()
    })

    it('na demonstração, Voltar aos dados de exemplo não apaga o que está guardado: só esta visita recomeça', async () => {
      localStorage.setItem(CHAVE_DADOS, 'os dados de verdade')
      localStorage.setItem(CHAVE_RELOGIO, '123')
      naDemonstracao()
      const recarregar = vi.spyOn(pagina, 'recarregar').mockImplementation(() => {})
      const user = montar('#/configuracoes/dados')
      expect(screen.getByText(/Nesta visita nada fica guardado/)).toBeTruthy()
      act(() => loja.despachar({ tipo: 'config/modulo', id: 'agenda', ligado: false }))
      await user.click(screen.getByRole('button', { name: 'Voltar aos dados de exemplo' }))
      const dialogo = screen.getByRole('dialog', { name: 'Voltar aos dados de exemplo?' })
      expect(within(dialogo).getByText(/Nada guardado neste navegador é apagado/)).toBeTruthy()
      await user.click(within(dialogo).getByRole('button', { name: 'Recomeçar' }))
      expect(localStorage.getItem(CHAVE_DADOS)).toBe('os dados de verdade')
      expect(localStorage.getItem(CHAVE_RELOGIO)).toBe('123')
      expect(recarregar).not.toHaveBeenCalled()
      expect(loja.estado.config.modulos).toEqual({})
      expect(loja.estado.acesso.sessao).toBe('dentro')
      expect(screen.getByText('Esta visita voltou aos dados de exemplo.')).toBeTruthy()
    })

    it('com os dados guardados, Voltar aos dados de exemplo apaga o guardado e o relógio e recarrega', async () => {
      comDadosGuardados()
      localStorage.setItem(CHAVE_DADOS, 'os dados de verdade')
      const recarregar = vi.spyOn(pagina, 'recarregar').mockImplementation(() => {})
      const user = montar('#/configuracoes/dados')
      expect(screen.getByText(/continuam aqui quando você volta/)).toBeTruthy()
      await user.click(screen.getByRole('button', { name: 'Voltar aos dados de exemplo' }))
      const dialogo = screen.getByRole('dialog', { name: 'Voltar aos dados de exemplo?' })
      expect(within(dialogo).getByText(/Tudo o que você fez neste navegador será apagado/)).toBeTruthy()
      await user.click(within(dialogo).getByRole('button', { name: 'Apagar e recomeçar' }))
      expect(localStorage.getItem(CHAVE_DADOS)).toBeNull()
      expect(localStorage.getItem(CHAVE_RELOGIO)).toBeNull()
      expect(recarregar).toHaveBeenCalledTimes(1)
    })

    it('Importar um backup de dias depois adianta o relógio do app até ele: nada do backup fica no futuro', async () => {
      comDadosGuardados()
      const marca = Number(localStorage.getItem(CHAVE_RELOGIO))
      const user = montar('#/configuracoes/dados')
      const quando = instante('2026-11-20', '10:00')
      const backup = textoDoBackup(loja.estado, new Date(quando))
      await user.click(screen.getByRole('button', { name: 'Importar backup' }))
      await escolher(user, 'nexus-2026-11-20.json', backup)
      const dialogo = screen.getByRole('dialog', { name: 'Trocar os dados deste navegador?' })
      expect(within(dialogo).getByText(/O backup de 20\/11/)).toBeTruthy()
      await user.click(within(dialogo).getByRole('button', { name: 'Trocar os dados' }))
      expect(agora().getTime()).toBe(quando)
      // A marca guardada anda junto: a próxima carga (e as outras abas) seguem o mesmo relógio.
      expect(Number(localStorage.getItem(CHAVE_RELOGIO))).toBe(marca - (quando - instante('2026-11-17', '14:32')))
    })

    it('Importar um backup mais antigo não volta o relógio', async () => {
      const user = montar('#/configuracoes/dados')
      await escolher(user, 'nexus-2026-11-16.json', textoDoBackup(loja.estado, new Date(instante('2026-11-16', '10:00'))))
      await user.click(within(screen.getByRole('dialog', { name: /Trocar os dados/ })).getByRole('button', { name: 'Trocar os dados' }))
      expect(agora().getTime()).toBe(instante('2026-11-17', '14:32'))
    })
  })

  it('Importar backup: itens incompletos do arquivo ficam de fora, e o diálogo avisa antes', async () => {
    const user = montar('#/configuracoes/dados')
    const antes = loja.estado
    const backup = JSON.parse(textoDoBackup(antes, new Date(instante('2026-11-16', '10:00'))))
    backup.dados.tarefas.itens.push({ id: 't-x', etapa: 'andamento', paraHoje: true, versao: 1 }, null)
    await escolher(user, 'editado.json', JSON.stringify(backup))
    const dialogo = screen.getByRole('dialog', { name: /Trocar os dados/ })
    expect(within(dialogo).getByText('2 itens do arquivo estão incompletos e ficam de fora.')).toBeTruthy()
    await user.click(within(dialogo).getByRole('button', { name: 'Trocar os dados' }))
    expect(loja.estado.tarefas.itens.length).toBe(antes.tarefas.itens.length)
    expect(loja.estado.tarefas.itens.some((t) => t === null || t.id === 't-x')).toBe(false)
  })

  it('Desfazer a importação depois de outra mudança não apaga calado: avisa, e só o "Desfazer mesmo assim" volta', async () => {
    const user = montar('#/configuracoes/dados')
    const antes = loja.estado
    const backup = JSON.parse(textoDoBackup(antes, new Date(instante('2026-11-16', '10:00'))))
    backup.dados.tarefas.itens = backup.dados.tarefas.itens.slice(0, 2)
    await escolher(user, 'nexus-2026-11-16.json', JSON.stringify(backup))
    await user.click(within(screen.getByRole('dialog', { name: /Trocar os dados/ })).getByRole('button', { name: 'Trocar os dados' }))
    // Depois da importação, outra mudança (aqui, ou vinda de outra aba).
    act(() => loja.despachar({ tipo: 'config/modulo', id: 'tarefas', ligado: false }))
    await user.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(loja.estado.tarefas.itens.length).toBe(2)
    expect(loja.estado.config.modulos).toEqual({ tarefas: false })
    expect(screen.getByText('Os dados mudaram depois da importação. Desfazer agora também desfaz essas mudanças.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Desfazer mesmo assim' }))
    expect(loja.estado.tarefas.itens.length).toBe(antes.tarefas.itens.length)
    expect(loja.estado.config.modulos).toEqual({})
  })

  it('Exportar tudo baixa nexus-AAAA-MM-DD.json com um JSON válido, sem a ui', async () => {
    const { blobs, nomes } = espiarDownload()
    const user = montar('#/configuracoes/dados')
    await user.click(screen.getByRole('button', { name: 'Exportar tudo' }))
    expect(nomes).toEqual(['nexus-2026-11-17.json'])
    expect(blobs[0].type).toBe('application/json')
    const json = JSON.parse(await blobs[0].text())
    expect(json.dados.ui).toBeUndefined()
    expect(json.dados.tarefas.itens.length).toBe(loja.estado.tarefas.itens.length)
    expect(screen.getByText('Backup baixado: nexus-2026-11-17.json.')).toBeTruthy()
    expect(screen.getByText(/Baixado às/).textContent).toMatch(/14:32 · nexus-2026-11-17\.json · \d+ KB/)
  })

  it('se o navegador não deixar baixar, o Aviso de erro tem Tentar de novo', async () => {
    URL.createObjectURL = vi.fn(() => {
      throw new Error('bloqueado')
    }) as typeof URL.createObjectURL
    const user = montar('#/configuracoes/dados')
    await user.click(screen.getByRole('button', { name: 'Exportar tudo' }))
    const alerta = screen.getByRole('alert')
    expect(within(alerta).getByText('O backup não foi baixado')).toBeTruthy()
    const { nomes } = espiarDownload()
    await user.click(within(alerta).getByRole('button', { name: 'Tentar de novo' }))
    expect(nomes).toEqual(['nexus-2026-11-17.json'])
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('carregando: Exportar fica desabilitado, com o motivo escrito', () => {
    montar('#/configuracoes/dados', { demo: 'carregando' })
    const botao = screen.getByRole('button', { name: 'Exportar tudo' }) as HTMLButtonElement
    expect(botao.disabled).toBe(true)
    const motivo = document.getElementById(botao.getAttribute('aria-describedby')!)!
    expect(motivo.textContent!.trim()).toBe('Espere os módulos terminarem de carregar para exportar tudo.')
  })

  it('Sair pede confirmação: Cancelar não sai; Sair da conta vai para Entrar', async () => {
    const user = montar('#/configuracoes/dados')
    await user.click(screen.getByRole('button', { name: 'Sair' }))
    let dialogo = screen.getByRole('dialog', { name: 'Sair da conta?' })
    expect(within(dialogo).getByText(/fecha o que estiver aberto/)).toBeTruthy()
    await user.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(loja.estado.acesso.sessao).toBe('dentro')

    loja.despachar({ tipo: 'ui/abrirAssistente' })
    await user.click(screen.getByRole('button', { name: 'Sair' }))
    dialogo = screen.getByRole('dialog', { name: 'Sair da conta?' })
    await user.click(within(dialogo).getByRole('button', { name: 'Sair da conta' }))
    expect(loja.estado.acesso.sessao).toBe('fora')
    expect(loja.estado.ui.assistenteAberto).toBe(false)
    expect(window.location.hash).toBe('#/entrar')
  })

  it('fechar a confirmação de Sair (Cancelar, x ou Esc) devolve o foco ao botão Sair', async () => {
    const user = montar('#/configuracoes/dados')
    const botaoSair = screen.getByRole('button', { name: 'Sair' })
    for (const fechar of ['Cancelar', 'Fechar', 'Esc']) {
      await user.click(botaoSair)
      const dialogo = screen.getByRole('dialog', { name: 'Sair da conta?' })
      if (fechar === 'Esc') act(() => void dialogo.dispatchEvent(new Event('cancel', { cancelable: true })))
      else await user.click(within(dialogo).getByRole('button', { name: fechar }))
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(document.activeElement).toBe(botaoSair)
    }
    expect(loja.estado.acesso.sessao).toBe('dentro')
  })
})

describe('celular', () => {
  it('a raiz é uma lista das seções, com Voltar para o Mais', async () => {
    const user = montar('#/configuracoes', { px: 390 })
    expect(screen.queryByRole('tablist')).toBeNull()
    const secoes = within(screen.getByRole('navigation', { name: 'Seções de Configurações' })).getAllByRole('button')
    expect(secoes.map((b) => b.querySelector('.t-corpo-forte')!.textContent)).toEqual(['Módulos', 'Assistente', 'Tema', 'Dados e backup'])
    expect(secoes[0].textContent).toContain('5 de 5 ligados')
    expect(secoes[3].textContent).toContain('exportar, importar, recomeçar e sair')
    await user.click(screen.getByRole('button', { name: 'Voltar para Mais' }))
    expect(window.location.hash).toBe('#/mais')
  })

  it('cada seção abre numa tela própria, como "Módulos" no Figma', async () => {
    const user = montar('#/configuracoes/modulos', { px: 390 })
    expect(screen.getByRole('heading', { level: 1, name: 'Módulos' })).toBeTruthy()
    expect(screen.getByText('5 de 5 ligados')).toBeTruthy()
    await user.click(screen.getByRole('switch', { name: 'Estudos' }))
    expect(screen.getByText('4 de 5 ligados')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Voltar para Configurações' }))
    expect(window.location.hash).toBe('#/configuracoes')
  })

  it('a confirmação de Sair vira folha', async () => {
    const user = montar('#/configuracoes/dados', { px: 390 })
    await user.click(screen.getByRole('button', { name: 'Sair' }))
    expect(screen.getByRole('dialog', { name: 'Sair da conta?' }).className).toContain('sobreposicao--folha')
  })

  it('o fólio "N de 5 ligados" fica só no cabeçalho, sem repetir no topo da aba', () => {
    montar('#/configuracoes/modulos', { px: 390 })
    expect(screen.getAllByText('5 de 5 ligados')).toHaveLength(1)
  })
})
