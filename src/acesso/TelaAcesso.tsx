import { useEffect } from 'react'
import { guardarAcesso, reduzirAcesso } from '../dados/acesso'
import { comecarDoZero } from '../dados/comeco'
import { useLoja } from '../dados/loja'
import type { Ponto } from '../ponto'
import { useRota } from '../rotas'
import { Entrar } from './Entrar'
import { Onboarding } from './Onboarding'
import { passoDaRota, rotaDoAcesso } from './fluxo'
import './acesso.css'

/**
 * Troca a rota sem criar um passo no histórico. Todo o Acesso usa só ela: o Voltar do navegador não volta para uma
 * rota que redireciona, e, depois de entrar ou de concluir, nem o Entrar nem os passos do onboarding ficam para trás
 * (o Voltar a partir do Hoje não reabre o que já passou). Dentro do onboarding, quem volta é o botão Voltar.
 */
function trocarRota(destino: string) {
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}#/${destino}`)
  window.dispatchEvent(new Event('hashchange'))
}

/**
 * Entrar (#/entrar) e Onboarding (#/onboarding/<passo>), em tela cheia, fora da moldura.
 * O App mostra esta tela quando precisaDeAcesso(estado) ou quando a rota é entrar/onboarding. A rota segue a sessão:
 * fora sempre cai no Entrar; no onboarding, recarregar a página mantém o passo. A fatia de acesso fica guardada na
 * aba (guardarAcesso), para recarregar não desfazer o Sair, o bloqueio nem o meio do onboarding.
 */
export function TelaAcesso({ ponto }: { ponto: Ponto }) {
  const { estado, despachar } = useLoja()
  const { caminho } = useRota()
  const alvo = rotaDoAcesso(estado.acesso.sessao, caminho)
  const atual = caminho.join('/')

  useEffect(() => {
    if (alvo !== null && alvo !== atual) trocarRota(alvo)
  }, [alvo, atual])

  // Cada mudança enquanto o Acesso está na tela (tentativas, bloqueio, passo, Sair que caiu aqui).
  useEffect(() => guardarAcesso(estado.acesso), [estado.acesso])

  if (alvo === null) return null
  const [vista, segmento] = alvo.split('/')
  const celular = ponto === 'celular'

  return (
    <main className={`acesso acesso--${celular ? 'celular' : 'computador'}${vista === 'entrar' ? ' acesso--entrar' : ' acesso--onboarding'}`}>
      {vista === 'entrar' ? (
        <Entrar
          ponto={ponto}
          aoEntrar={(depois) => {
            // Guarda já: indo para o Hoje, esta tela sai antes do efeito de guardar rodar.
            guardarAcesso(depois)
            trocarRota(depois.sessao === 'dentro' ? 'hoje' : 'onboarding/1')
          }}
        />
      ) : (
        <Onboarding
          ponto={ponto}
          passo={passoDaRota(segmento)}
          aoIrPara={(n) => trocarRota(`onboarding/${n}`)}
          aoConcluir={(escolha) => {
            const acao = { tipo: 'acesso/concluirOnboarding' } as const
            guardarAcesso(reduzirAcesso(estado.acesso, acao))
            despachar(acao)
            // A escolha do passo 1: o app vazio com o nome da pessoa, ou os dados de exemplo (só o nome muda).
            // Sem nome digitado, a conta nova fica sem nome (nunca com o "Bia" dos dados de exemplo).
            if (escolha?.comeco === 'vazio') comecarDoZero(estado, escolha.nome.trim() || (estado.config.nome === 'Bia' ? '' : estado.config.nome), despachar)
            else if (escolha?.nome.trim()) despachar({ tipo: 'config/nome', nome: escolha.nome })
            trocarRota('hoje')
          }}
        />
      )}
    </main>
  )
}
