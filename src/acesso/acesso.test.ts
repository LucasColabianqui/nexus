import { describe, expect, it } from 'vitest'
import type { Acao } from '../dados/acoes'
import {
  acessoDeExemplo,
  BLOQUEIO_MIN,
  bloqueado,
  chaveConfere,
  doGuardado,
  MAX_TENTATIVAS,
  normalizarChave,
  paraGuardar,
  precisaDeAcesso,
  reduzirAcesso,
  situacaoDoEntrar,
  type EstadoAcesso,
} from '../dados/acesso'
import { estadoInicial, reduzir } from '../dados/loja'
import { moduloLigado } from '../dados/pequenas'
import { acoesDoPerfil, descricaoDosModulos, emBreve, mensagemDeErro, passoDaRota, rotaDoAcesso, sugestaoDoPerfil, textoBloqueio } from './fluxo'

const T0 = Date.UTC(2026, 10, 17, 17, 32) // terça, 14:32 em Recife
const MIN = 60_000
const fora = (): EstadoAcesso => ({ ...acessoDeExemplo('cheio'), sessao: 'fora' })
const errar = (s: EstadoAcesso, em = T0) => reduzirAcesso(s, { tipo: 'acesso/entrar', chave: 'AAAA-BBBB-CCCC', em })

describe('chave de acesso', () => {
  it('normaliza maiúsculas, minúsculas, hífens e espaços', () => {
    expect(normalizarChave(' 7kq2 9fjd-p4la ')).toBe('7KQ29FJDP4LA')
    expect(chaveConfere('7KQ2-9FJD-P4LA')).toBe(true)
    expect(chaveConfere('7kq29fjdp4la')).toBe(true)
    expect(chaveConfere('7KQ2 9FJD P4LA')).toBe(true)
    expect(chaveConfere('7KQ2-9FJD-P4LB')).toBe(false)
    expect(chaveConfere('')).toBe(false)
    expect(chaveConfere(' - ')).toBe(false)
  })

  it('chave certa: primeira vez vai para o onboarding; depois, direto para dentro', () => {
    const nova = { ...fora(), onboardingFeito: false }
    expect(reduzirAcesso(nova, { tipo: 'acesso/entrar', chave: '7kq2 9fjd p4la', em: T0 }).sessao).toBe('onboarding')
    expect(reduzirAcesso(fora(), { tipo: 'acesso/entrar', chave: '7KQ2-9FJD-P4LA', em: T0 }).sessao).toBe('dentro')
  })

  it('conta as tentativas e diz quantas restam', () => {
    let s = fora()
    s = errar(s)
    expect(situacaoDoEntrar(s, T0)).toEqual({ tipo: 'erro', restam: 4 })
    s = errar(errar(s))
    expect(situacaoDoEntrar(s, T0)).toEqual({ tipo: 'erro', restam: 2 })
    expect(mensagemDeErro(2)).toBe('Chave não encontrada. Confira letras e números: restam 2 tentativas.')
    expect(mensagemDeErro(1)).toBe('Chave não encontrada. Confira letras e números: resta 1 tentativa.')
    // Acertar zera a contagem.
    const certo = reduzirAcesso(s, { tipo: 'acesso/entrar', chave: '7KQ2-9FJD-P4LA', em: T0 })
    expect(certo.tentativas).toBe(0)
    expect(situacaoDoEntrar(certo, T0)).toEqual({ tipo: 'padrao' })
  })

  it(`bloqueia por ${BLOQUEIO_MIN} min na ${MAX_TENTATIVAS}ª tentativa errada e ignora tentativas durante o bloqueio`, () => {
    let s = fora()
    for (let i = 0; i < MAX_TENTATIVAS; i++) s = errar(s)
    expect(s.bloqueadoAte).toBe(T0 + BLOQUEIO_MIN * MIN)
    expect(situacaoDoEntrar(s, T0)).toEqual({ tipo: 'bloqueio', ate: T0 + 15 * MIN })
    expect(textoBloqueio(s.bloqueadoAte!)).toContain('Tente de novo às 14:47')
    // Nem a chave certa entra durante o bloqueio.
    const durante = reduzirAcesso(s, { tipo: 'acesso/entrar', chave: '7KQ2-9FJD-P4LA', em: T0 + 5 * MIN })
    expect(durante).toBe(s)
  })

  it('desbloqueia pelo relógio, e a contagem recomeça do zero', () => {
    let s = fora()
    for (let i = 0; i < MAX_TENTATIVAS; i++) s = errar(s)
    expect(situacaoDoEntrar(s, T0 + 15 * MIN - 1).tipo).toBe('bloqueio')
    expect(situacaoDoEntrar(s, T0 + 15 * MIN)).toEqual({ tipo: 'padrao' })
    const depois = errar(s, T0 + 16 * MIN)
    expect(depois.bloqueadoAte).toBeNull()
    expect(situacaoDoEntrar(depois, T0 + 16 * MIN)).toEqual({ tipo: 'erro', restam: 4 })
    expect(reduzirAcesso(s, { tipo: 'acesso/entrar', chave: '7KQ2-9FJD-P4LA', em: T0 + 15 * MIN }).sessao).toBe('dentro')
  })

  it('pedir nova chave registra o envio e libera a entrada', () => {
    let s = fora()
    for (let i = 0; i < MAX_TENTATIVAS; i++) s = errar(s)
    const pedido = reduzirAcesso(s, { tipo: 'acesso/pedirChave', em: T0 + MIN })
    expect(pedido.chaveReenviadaEm).toBe(T0 + MIN)
    expect(situacaoDoEntrar(pedido, T0 + MIN)).toEqual({ tipo: 'padrao' })
  })

  it('o fim do bloqueio vai para o próximo minuto cheio: o horário escrito e o relógio batem', () => {
    // 5ª errada às 14:32:40: 14:47:40 vira 14:48:00.
    const em = T0 + 40_000
    let s = fora()
    for (let i = 0; i < MAX_TENTATIVAS; i++) s = errar(s, em)
    expect(s.bloqueadoAte).toBe(T0 + 16 * MIN)
    expect(textoBloqueio(s.bloqueadoAte!)).toContain('Tente de novo às 14:48')
    expect(situacaoDoEntrar(s, T0 + 15 * MIN + 10_000).tipo).toBe('bloqueio') // 14:47:10: o texto não prometeu 14:47
    expect(situacaoDoEntrar(s, T0 + 16 * MIN - 1).tipo).toBe('bloqueio')
    expect(situacaoDoEntrar(s, T0 + 16 * MIN)).toEqual({ tipo: 'padrao' }) // às 14:48 abre
  })

  it('fora do bloqueio, "Não recebi a chave" só registra o envio e não devolve tentativas', () => {
    let s = fora()
    for (let i = 0; i < MAX_TENTATIVAS - 1; i++) s = errar(s)
    const pedido = reduzirAcesso(s, { tipo: 'acesso/pedirChave', em: T0 })
    expect(pedido.chaveReenviadaEm).toBe(T0)
    expect(pedido.tentativas).toBe(MAX_TENTATIVAS - 1)
    expect(situacaoDoEntrar(pedido, T0)).toEqual({ tipo: 'erro', restam: 1 })
    // Errar 4 vezes e pedir a chave, em ciclos, não escapa do bloqueio.
    let c = fora()
    for (let ciclo = 0; ciclo < 10; ciclo++) {
      for (let i = 0; i < 4 && !bloqueado(c, T0); i++) c = errar(c)
      if (bloqueado(c, T0)) break
      c = reduzirAcesso(c, { tipo: 'acesso/pedirChave', em: T0 })
    }
    expect(situacaoDoEntrar(c, T0).tipo).toBe('bloqueio')
  })

  it('uma tentativa errada tira o aviso "Chave reenviada"', () => {
    const pedido = reduzirAcesso(fora(), { tipo: 'acesso/pedirChave', em: T0 })
    expect(pedido.chaveReenviadaEm).toBe(T0)
    expect(errar(pedido).chaveReenviadaEm).toBeNull()
  })

  it('sair volta para fora, zera tentativas e mantém o onboarding feito', () => {
    const s = reduzirAcesso({ ...acessoDeExemplo('cheio'), tentativas: 2 }, { tipo: 'acesso/sair' })
    expect(s).toMatchObject({ sessao: 'fora', tentativas: 0, onboardingFeito: true })
  })
})

describe('sessão e rotas', () => {
  it('os dados de exemplo abrem dentro', () => {
    const e = estadoInicial('cheio')
    expect(e.acesso.sessao).toBe('dentro')
    expect(precisaDeAcesso(e)).toBe(false)
    expect(precisaDeAcesso({ ...e, acesso: { ...e.acesso, sessao: 'fora' } })).toBe(true)
    expect(precisaDeAcesso({ ...e, acesso: { ...e.acesso, sessao: 'onboarding' } })).toBe(true)
  })

  it('fora sempre cai no Entrar; no onboarding, a rota guarda o passo', () => {
    expect(rotaDoAcesso('fora', ['onboarding', '3'])).toBe('entrar')
    expect(rotaDoAcesso('fora', ['hoje'])).toBe('entrar')
    expect(rotaDoAcesso('onboarding', ['onboarding', '3'])).toBe('onboarding/3')
    expect(rotaDoAcesso('onboarding', ['onboarding', '9'])).toBe('onboarding/1')
    expect(rotaDoAcesso('onboarding', ['entrar'])).toBe('onboarding/1')
    expect(rotaDoAcesso('onboarding', ['hoje'])).toBe('onboarding/1')
    expect(rotaDoAcesso('dentro', ['entrar'])).toBe('entrar')
    expect(rotaDoAcesso('dentro', ['onboarding', '4'])).toBe('onboarding/4')
    // Acabou de entrar ou de concluir: não puxa de volta para o Acesso.
    expect(rotaDoAcesso('dentro', ['hoje'])).toBeNull()
    expect(passoDaRota('2')).toBe(2)
    expect(passoDaRota(undefined)).toBe(1)
    expect(passoDaRota('x')).toBe(1)
  })
})

describe('acesso guardado na aba (recarregar a página)', () => {
  const REAL = 1_700_000_000_000

  it('guarda o bloqueio como tempo restante e o retoma no relógio que recomeçou', () => {
    let s = fora()
    for (let i = 0; i < MAX_TENTATIVAS; i++) s = errar(s)
    // Guardou às 14:37 (faltam 10 min). Recarregou 1 min depois, com o relógio de demonstração de volta às 14:32.
    const g = paraGuardar(s, T0 + 5 * MIN, REAL)
    expect(g).toMatchObject({ sessao: 'fora', tentativas: MAX_TENTATIVAS, bloqueioRestanteMs: 10 * MIN })
    const volta = doGuardado(JSON.parse(JSON.stringify(g)), T0, REAL + MIN)!
    expect(volta.bloqueadoAte).toBe(T0 + 9 * MIN)
    expect(situacaoDoEntrar(volta, T0).tipo).toBe('bloqueio')
    // Se o bloqueio já passou enquanto a página estava fechada, volta sem bloqueio e com a contagem zerada.
    const depois = doGuardado(g, T0, REAL + 11 * MIN)!
    expect(depois).toMatchObject({ bloqueadoAte: null, tentativas: 0 })
    expect(situacaoDoEntrar(depois, T0)).toEqual({ tipo: 'padrao' })
  })

  it('guarda a sessão (Sair, meio do onboarding), as tentativas, o perfil e a agenda', () => {
    const meio: EstadoAcesso = { ...fora(), sessao: 'onboarding', onboardingFeito: false, perfil: 'autonomo', agenda: 'agora-nao' }
    expect(doGuardado(paraGuardar(meio, T0, REAL), T0, REAL)).toEqual({ ...meio, chaveReenviadaEm: null })
    const errou = errar(errar(fora()))
    expect(doGuardado(paraGuardar(errou, T0, REAL), T0, REAL)).toMatchObject({ sessao: 'fora', tentativas: 2, bloqueadoAte: null })
  })

  it('ignora o que não serve', () => {
    expect(doGuardado(null, T0, REAL)).toBeNull()
    expect(doGuardado('fora', T0, REAL)).toBeNull()
    expect(doGuardado({ sessao: 'outra', onboardingFeito: true, tentativas: 0, salvoEm: REAL, perfil: null, agenda: 'pendente' }, T0, REAL)).toBeNull()
    expect(doGuardado({ sessao: 'fora', onboardingFeito: true, tentativas: 0, salvoEm: REAL, perfil: 'x', agenda: 'pendente' }, T0, REAL)).toBeNull()
  })
})

describe('onboarding e config', () => {
  it('cada perfil sugere seus módulos (o autônomo sem Estudos) e mostra o que chega depois', () => {
    expect(sugestaoDoPerfil('estudante')).toEqual({ tarefas: true, agenda: true, estudos: true, financas: true, jogador: true })
    expect(sugestaoDoPerfil('autonomo')).toEqual({ tarefas: true, agenda: true, estudos: false, financas: true, jogador: true })
    expect(descricaoDosModulos('estudante')).toBe('Para estudante, sugerimos 4 módulos e o Jogador. O menu mostra só o que estiver ligado.')
    expect(descricaoDosModulos('autonomo')).toContain('sugerimos 3 módulos e o Jogador')
    expect(emBreve('autonomo')).toEqual(['Clientes', 'Projetos', 'Hábitos'])
    expect(emBreve('estudante')).toEqual(['Hábitos'])
  })

  it('o perfil aplica a sugestão em config.modulos só quando muda', () => {
    let e = estadoInicial('cheio')
    e = { ...e, acesso: { ...e.acesso, perfil: null } }
    e = reduzir(e, { tipo: 'sistema/lote', acoes: acoesDoPerfil(e.acesso, 'autonomo') })
    expect(e.acesso.perfil).toBe('autonomo')
    expect(moduloLigado(e.config, 'estudos')).toBe(false)
    expect(moduloLigado(e.config, 'financas')).toBe(true)
    // Ajustou no passo 2 e voltou: continuar com o mesmo perfil não desfaz o ajuste.
    e = reduzir(e, { tipo: 'config/modulo', id: 'estudos', ligado: true })
    expect(acoesDoPerfil(e.acesso, 'autonomo')).toEqual([])
  })

  it('concluir o onboarding põe a sessão dentro', () => {
    const acoes: Acao[] = [{ tipo: 'acesso/agenda', escolha: 'agora-nao' }, { tipo: 'acesso/concluirOnboarding' }]
    const s = acoes.reduce(reduzirAcesso, { ...acessoDeExemplo('cheio'), sessao: 'onboarding' as const, onboardingFeito: false })
    expect(s).toMatchObject({ sessao: 'dentro', onboardingFeito: true, agenda: 'agora-nao' })
  })
})
