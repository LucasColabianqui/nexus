// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { EstadoAcesso } from '../dados/acesso'
import { definirRelogio } from '../dados/formato'
import { estadoInicial, ProvedorLoja, useLoja, type Estado } from '../dados/loja'
import { moduloLigado } from '../dados/pequenas'
import type { Ponto } from '../ponto'
import { TelaAcesso } from './TelaAcesso'

const T0 = Date.UTC(2026, 10, 17, 17, 32) // terça, 14:32 em Recife

let atual: Estado
function Espiao() {
  atual = useLoja().estado
  return null
}

function montar(acesso: Partial<EstadoAcesso>, rota: string, ponto: Ponto = 'desktop') {
  window.location.hash = `#/${rota}`
  const base = estadoInicial('cheio')
  const inicial: Estado = { ...base, acesso: { ...base.acesso, ...acesso } }
  render(
    <ProvedorLoja inicial={inicial}>
      <TelaAcesso ponto={ponto} />
      <Espiao />
    </ProvedorLoja>,
  )
  return userEvent.setup()
}

const campo = () => screen.getByLabelText('Chave de acesso') as HTMLInputElement

/** No pedido de nova chave: digita o e-mail da conta e reenvia. */
async function pedirPara(user: ReturnType<typeof userEvent.setup>, email: string) {
  await user.type(screen.getByLabelText('E-mail da sua conta'), email)
  await user.click(screen.getByRole('button', { name: 'Reenviar a chave' }))
}
const hash = () => window.location.hash

beforeEach(() => {
  definirRelogio(T0)
  // A tela de Acesso guarda a fatia na aba: cada teste começa do exemplo.
  sessionStorage.clear()
})
afterEach(() => {
  cleanup()
  window.location.hash = ''
  sessionStorage.clear()
})

describe('Entrar', () => {
  it('padrão: título com foco, campo com ícone e ajuda ligada, Entrar como Primário', () => {
    montar({ sessao: 'fora' }, 'entrar')
    const h1 = screen.getByRole('heading', { level: 1, name: 'Entrar no Nexus' })
    expect(document.activeElement).toBe(h1)
    expect(campo().getAttribute('aria-describedby')).toBeTruthy()
    expect(document.getElementById(campo().getAttribute('aria-describedby')!)?.textContent).toBe('A chave do seu convite para o Nexus.')
    expect(screen.getByRole('button', { name: 'Entrar' }).className).toContain('botao--primario')
    expect(screen.getByRole('button', { name: 'Não recebi a chave' })).toBeTruthy()
  })

  it('fora, qualquer rota cai no Entrar (não dá para pular pela URL)', async () => {
    montar({ sessao: 'fora' }, 'onboarding/3')
    await waitFor(() => expect(hash()).toBe('#/entrar'))
    expect(screen.getByRole('heading', { level: 1, name: 'Entrar no Nexus' })).toBeTruthy()
  })

  it('vazio não gasta tentativa; errada mostra o erro ligado ao campo e anunciado; Enter envia', async () => {
    const user = montar({ sessao: 'fora' }, 'entrar')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(campo().getAttribute('aria-invalid')).toBe('true')
    expect(atual.acesso.tentativas).toBe(0)

    await user.type(campo(), '7KQ2-9FJD-P4LB{Enter}')
    const msg = 'Chave não encontrada. Confira letras e números: restam 4 tentativas.'
    expect(atual.acesso.tentativas).toBe(1)
    expect(campo().getAttribute('aria-invalid')).toBe('true')
    const ids = campo().getAttribute('aria-describedby')!.split(' ')
    expect(ids.map((id) => document.getElementById(id)?.textContent?.trim()).join(' ')).toContain(msg)
    const vivo = document.querySelector('[aria-live="assertive"]')!
    expect(vivo.textContent).toBe(msg)
    // Mexer no campo tira a mensagem até o próximo envio.
    await user.type(campo(), 'x')
    expect(campo().getAttribute('aria-invalid')).toBeNull()
  })

  it('aceita minúsculas, espaços e sem hífens; na primeira vez vai para o onboarding', async () => {
    const user = montar({ sessao: 'fora', onboardingFeito: false }, 'entrar')
    await user.type(campo(), ' 7kq2 9fjd p4la {Enter}')
    expect(atual.acesso.sessao).toBe('onboarding')
    await waitFor(() => expect(hash()).toBe('#/onboarding/1'))
    expect(screen.getByRole('heading', { level: 1, name: 'Como você vai usar o Nexus?' })).toBeTruthy()
  })

  it('quem já fez o onboarding vai direto para o Hoje', async () => {
    const user = montar({ sessao: 'fora' }, 'entrar')
    await user.type(campo(), '7KQ29FJDP4LA{Enter}')
    expect(atual.acesso.sessao).toBe('dentro')
    expect(hash()).toBe('#/hoje')
  })

  it('bloqueio: na 5ª errada, aviso com o horário em texto, Entrar desabilitado e "Pedir nova chave" como Primário', async () => {
    const user = montar({ sessao: 'fora', tentativas: 4 }, 'entrar')
    await user.type(campo(), 'errada{Enter}')
    const aviso = screen.getByRole('alert')
    expect(aviso.textContent).toContain('Entrada bloqueada por 15 min')
    expect(aviso.textContent).toContain('Tente de novo às 14:47')
    const entrar = screen.getByRole('button', { name: 'Entrar' }) as HTMLButtonElement
    expect(entrar.disabled).toBe(true)
    expect(entrar.className).toContain('botao--secundario')
    expect(campo().disabled).toBe(true)
    expect(campo().value).toBe('')
    expect(screen.getByRole('button', { name: 'Pedir nova chave' }).className).toContain('botao--primario')
    expect(screen.queryByRole('button', { name: 'Não recebi a chave' })).toBeNull()

    // Pedir nova chave: o e-mail da conta, envio simulado, aviso de reenvio e entrada liberada.
    await user.click(screen.getByRole('button', { name: 'Pedir nova chave' }))
    await pedirPara(user, 'bia@exemplo.com')
    expect(await screen.findByText('O Nexus ainda não envia e-mails', {}, { timeout: 2000 })).toBeTruthy()
    expect(campo().disabled).toBe(false)
    expect(atual.acesso.bloqueadoAte).toBeNull()
  })

  it('o bloqueio acaba sozinho pelo relógio', async () => {
    montar({ sessao: 'fora', tentativas: 5, bloqueadoAte: T0 + 15 * 60_000 }, 'entrar')
    expect(campo().disabled).toBe(true)
    act(() => definirRelogio(T0 + 15 * 60_000))
    await waitFor(() => expect(campo().disabled).toBe(false), { timeout: 2500 })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('button', { name: 'Não recebi a chave' })).toBeTruthy()
  })

  it('"Não recebi a chave" pede o e-mail da conta, confere o formato e simula o reenvio para ele', async () => {
    const user = montar({ sessao: 'fora' }, 'entrar')
    await user.click(screen.getByRole('button', { name: 'Não recebi a chave' }))
    await user.click(screen.getByRole('button', { name: 'Reenviar a chave' }))
    expect(screen.getByText('Digite o e-mail em que você recebe o Nexus.')).toBeTruthy()
    await pedirPara(user, 'bia-sem-arroba')
    expect(screen.getByText(/Confira o e-mail: falta o @/)).toBeTruthy()
    expect(atual.acesso.chaveReenviadaEm).toBeNull()
    await user.clear(screen.getByLabelText('E-mail da sua conta'))
    await pedirPara(user, 'bia@exemplo.com')
    expect(await screen.findByText('O Nexus ainda não envia e-mails', {}, { timeout: 2000 })).toBeTruthy()
    expect(screen.getByText(/nada vai chegar em bia@exemplo\.com\. Use a chave de acesso do seu convite/)).toBeTruthy()
    expect(atual.acesso.chaveReenviadaEm).toBe(T0)
    // O e-mail não é guardado: fica só na tela.
    expect(JSON.stringify(atual)).not.toContain('bia@exemplo.com')
  })

  it('o reenvio fora do bloqueio não devolve tentativas, e o erro seguinte tira o aviso de reenvio', async () => {
    const user = montar({ sessao: 'fora', tentativas: 3 }, 'entrar')
    await user.click(screen.getByRole('button', { name: 'Não recebi a chave' }))
    await pedirPara(user, 'bia@exemplo.com')
    expect(await screen.findByText('O Nexus ainda não envia e-mails', {}, { timeout: 2000 })).toBeTruthy()
    expect(atual.acesso.tentativas).toBe(3)
    // O erro da tentativa anterior sai da tela depois do reenvio (volta na próxima tentativa errada).
    expect(screen.queryByText(/Chave não encontrada/)).toBeNull()
    await user.type(campo(), 'errada{Enter}')
    expect(atual.acesso.tentativas).toBe(4)
    expect(screen.queryByText('O Nexus ainda não envia e-mails')).toBeNull()
    expect(document.querySelector('[aria-live="assertive"]')!.textContent).toContain('resta 1 tentativa')
    await user.type(campo(), 'errada{Enter}')
    expect(screen.getByRole('alert').textContent).toContain('Entrada bloqueada')
  })

  it('bloqueio com segundos quebrados: o horário escrito é o minuto em que a entrada abre', async () => {
    definirRelogio(T0 + 40_000) // 14:32:40
    const user = montar({ sessao: 'fora', tentativas: 4 }, 'entrar')
    await user.type(campo(), 'errada{Enter}')
    expect(screen.getByRole('alert').textContent).toContain('Tente de novo às 14:48')
    act(() => definirRelogio(T0 + 15 * 60_000 + 10_000)) // 14:47:10: ainda bloqueado, como o texto diz
    await new Promise((r) => setTimeout(r, 1100))
    expect(campo().disabled).toBe(true)
    act(() => definirRelogio(T0 + 16 * 60_000)) // 14:48
    await waitFor(() => expect(campo().disabled).toBe(false), { timeout: 2500 })
  })

  it('foco: no bloqueio vai para "Pedir nova chave"; quando o relógio desbloqueia, volta ao campo', async () => {
    const user = montar({ sessao: 'fora', tentativas: 4 }, 'entrar')
    await user.type(campo(), 'errada{Enter}')
    const pedir = screen.getByRole('button', { name: 'Pedir nova chave' })
    await waitFor(() => expect(document.activeElement).toBe(pedir))
    act(() => definirRelogio(T0 + 15 * 60_000))
    await waitFor(() => expect(campo().disabled).toBe(false), { timeout: 2500 })
    expect(document.activeElement).toBe(campo())
  })

  it('entrar não deixa o Entrar no histórico: o Voltar do navegador a partir do Hoje não volta para ele', async () => {
    window.location.hash = '#/agenda'
    const user = montar({ sessao: 'fora' }, 'entrar')
    const tamanho = window.history.length
    await user.type(campo(), '7KQ2-9FJD-P4LA{Enter}')
    expect(hash()).toBe('#/hoje')
    expect(window.history.length).toBe(tamanho)
    window.history.back()
    await waitFor(() => expect(hash()).toBe('#/agenda'))
  })

  it('o acesso fica guardado na aba: recarregar no bloqueio continua bloqueado', async () => {
    const user = montar({ sessao: 'fora', tentativas: 4 }, 'entrar')
    await user.type(campo(), 'errada{Enter}')
    expect(screen.getByRole('alert')).toBeTruthy()
    cleanup()
    // "Recarregar": a loja nasce de novo do exemplo, que lê o que a aba guardou.
    const e = estadoInicial('cheio')
    expect(e.acesso).toMatchObject({ sessao: 'fora', tentativas: 5, bloqueadoAte: T0 + 15 * 60_000 })
  })
})

describe('Onboarding', () => {
  const nova: Partial<EstadoAcesso> = { sessao: 'onboarding', onboardingFeito: false, perfil: null, agenda: 'pendente' }

  it('fluxo inteiro: perfil, módulos, agenda (agora não), assistente e Começar', async () => {
    const user = montar(nova, 'onboarding/1')
    expect(screen.getByText('Passo 1 de 4 · Perfil')).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Como você vai usar o Nexus?' }))

    // Perfil autônomo: Clientes e Projetos em breve.
    await user.click(screen.getByRole('radio', { name: /Profissional autônomo/ }))
    expect(screen.getByText(/Clientes e Projetos chegam em breve/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => expect(hash()).toBe('#/onboarding/2'))
    expect(atual.acesso.perfil).toBe('autonomo')
    expect(moduloLigado(atual.config, 'estudos')).toBe(false)

    // Módulos: os toggles mexem em config.modulos; o que chega depois não tem toggle.
    const h2 = screen.getByRole('heading', { level: 1, name: 'Ligue o que faz sentido agora' })
    expect(document.activeElement).toBe(h2)
    expect(screen.getByText('Passo 2 de 4 · Módulos')).toBeTruthy()
    expect(screen.getAllByRole('switch')).toHaveLength(5)
    expect(screen.getByText('Clientes')).toBeTruthy()
    expect(screen.getAllByText('em breve')).toHaveLength(2)
    expect(screen.getByText('4 de 5 ligados')).toBeTruthy()
    await user.click(screen.getByRole('switch', { name: 'Jogador' }))
    expect(moduloLigado(atual.config, 'jogador')).toBe(false)
    expect(screen.getByText('3 de 5 ligados')).toBeTruthy()

    // Voltar e Continuar com o mesmo perfil não desfaz o ajuste.
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    await waitFor(() => expect(hash()).toBe('#/onboarding/1'))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => expect(hash()).toBe('#/onboarding/2'))
    expect(moduloLigado(atual.config, 'jogador')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    // Agenda: dá para pular.
    await waitFor(() => expect(hash()).toBe('#/onboarding/3'))
    expect(screen.getByRole('button', { name: 'Conectar Google Calendar' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Agora não' }))
    expect(atual.acesso.agenda).toBe('agora-nao')

    // Assistente: as escolhas vão para config.assistente.
    await waitFor(() => expect(hash()).toBe('#/onboarding/4'))
    expect(screen.getByText('Passo 4 de 4 · Assistente')).toBeTruthy()
    await user.click(screen.getByRole('switch', { name: 'Valores de Finanças' }))
    await user.click(screen.getByRole('radio', { name: 'Transcrever na nuvem (mais preciso)' }))
    expect(atual.config.assistente.lerValoresFinancas).toBe(true)
    expect(atual.config.assistente.transcricao).toBe('nuvem')

    await user.click(screen.getByRole('button', { name: 'Começar' }))
    expect(atual.acesso).toMatchObject({ sessao: 'dentro', onboardingFeito: true })
    expect(hash()).toBe('#/hoje')
  })

  it('concluir não deixa o onboarding no histórico: o Voltar a partir do Hoje não reabre os passos', async () => {
    window.location.hash = '#/agenda'
    const user = montar(nova, 'onboarding/1')
    const tamanho = window.history.length
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => expect(hash()).toBe('#/onboarding/2'))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => expect(hash()).toBe('#/onboarding/3'))
    await user.click(screen.getByRole('button', { name: 'Agora não' }))
    await waitFor(() => expect(hash()).toBe('#/onboarding/4'))
    await user.click(screen.getByRole('button', { name: 'Começar' }))
    expect(hash()).toBe('#/hoje')
    expect(window.history.length).toBe(tamanho)
    window.history.back()
    await waitFor(() => expect(hash()).toBe('#/agenda'))
    // E o fim ficou guardado na aba: recarregar não volta para o onboarding.
    expect(estadoInicial('cheio').acesso).toMatchObject({ sessao: 'dentro', onboardingFeito: true, perfil: 'estudante', agenda: 'agora-nao' })
  })

  it('o passo 3 não promete um caminho que não existe', () => {
    montar(nova, 'onboarding/3')
    expect(screen.getByText('Opcional. Dá para conectar depois.')).toBeTruthy()
  })

  it('durante "Conectando…", Voltar fica desabilitado; se o passo muda, a conexão é cancelada', async () => {
    const user = montar(nova, 'onboarding/3')
    await user.click(screen.getByRole('button', { name: 'Conectar Google Calendar' }))
    expect((screen.getByRole('button', { name: 'Voltar' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Agora não' }) as HTMLButtonElement).disabled).toBe(true)
    // O passo muda por fora (Voltar do navegador, link): a conexão não termina por trás.
    act(() => {
      window.location.hash = '#/onboarding/2'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    const h2 = await screen.findByRole('heading', { level: 1, name: 'Ligue o que faz sentido agora' })
    await new Promise((r) => setTimeout(r, 900))
    expect(atual.acesso.agenda).toBe('pendente')
    expect(document.activeElement).toBe(h2)
    // De volta ao passo 3, o botão de conectar está pronto de novo.
    act(() => {
      window.location.hash = '#/onboarding/3'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(await screen.findByRole('button', { name: 'Conectar Google Calendar' })).toBeTruthy()
  })

  it('o meio do onboarding fica guardado na aba: recarregar mantém a sessão, o passo e o perfil', async () => {
    const user = montar(nova, 'onboarding/1')
    await user.click(screen.getByRole('radio', { name: /Os dois/ }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => expect(hash()).toBe('#/onboarding/2'))
    cleanup()
    expect(estadoInicial('cheio').acesso).toMatchObject({ sessao: 'onboarding', onboardingFeito: false, perfil: 'os-dois' })
  })

  it('conectar o Google Calendar é simulado (só leitura) e libera o Continuar', async () => {
    const user = montar(nova, 'onboarding/3')
    await user.click(screen.getByRole('button', { name: 'Conectar Google Calendar' }))
    expect(await screen.findByText('Google Calendar conectado', {}, { timeout: 2000 })).toBeTruthy()
    expect(atual.acesso.agenda).toBe('conectada')
    expect(atual.agenda.sincronizacao.estado).toBe('ok')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await waitFor(() => expect(hash()).toBe('#/onboarding/4'))
  })

  it('a rota guarda o passo (recarregar mantém) e Pular no passo 1 leva ao Hoje', async () => {
    montar(nova, 'onboarding/2')
    expect(screen.getByText('Passo 2 de 4 · Módulos')).toBeTruthy()
    cleanup()
    const user = montar(nova, 'onboarding/1')
    await user.click(screen.getByRole('button', { name: 'Pular' }))
    expect(atual.acesso.sessao).toBe('dentro')
    expect(hash()).toBe('#/hoje')
  })

  it('celular: mesma sequência, com título em Título', () => {
    montar(nova, 'onboarding/1', 'celular')
    expect(screen.getByRole('heading', { level: 1, name: 'Como você vai usar o Nexus?' }).className).toContain('t-titulo')
    expect(document.querySelector('.acesso--celular')).toBeTruthy()
  })
})
