import { useState, type ReactNode } from 'react'
import { BLOQUEIO_MIN, type EstadoAcesso } from '../dados/acesso'
import { agora } from '../dados/formato'
import { estadoInicial, ProvedorLoja, type Estado } from '../dados/loja'
import type { Ponto } from '../ponto'
import { Entrar } from './Entrar'
import { Onboarding } from './Onboarding'
import { sugestaoDoPerfil, type NumeroPasso } from './fluxo'
import './acesso.css'
import './vitrine-acesso.css'

/** Estado de exemplo com a fatia de acesso trocada (e, no autônomo, os módulos que ele sugere). */
function com(acesso: Partial<EstadoAcesso>, modulos?: Record<string, boolean>): Estado {
  const base = estadoInicial('cheio')
  return {
    ...base,
    acesso: { ...base.acesso, sessao: 'fora', ...acesso },
    config: modulos ? { ...base.config, modulos } : base.config,
  }
}

const nada = () => {}

function Caso({ legenda, celular, children }: { legenda: string; celular?: boolean; children: ReactNode }) {
  return (
    <figure className={`vitrine-acesso__caso${celular ? ' vitrine-acesso__caso--celular' : ''}`}>
      <figcaption className="t-legenda texto-3">{legenda}</figcaption>
      <div className={`vitrine-acesso__quadro${celular ? ' vitrine-acesso__quadro--celular' : ''}`}>{children}</div>
    </figure>
  )
}

function Moldura({ celular, children }: { celular?: boolean; children: ReactNode }) {
  return <div className={`acesso acesso--embutido acesso--${celular ? 'celular' : 'computador'}`}>{children}</div>
}

function CasoEntrar({ legenda, inicial, celular, valor }: { legenda: string; inicial: Estado; celular?: boolean; valor?: string }) {
  const ponto: Ponto = celular ? 'celular' : 'desktop'
  return (
    <Caso legenda={legenda} celular={celular}>
      <ProvedorLoja inicial={inicial}>
        <Moldura celular={celular}>
          <Entrar ponto={ponto} aoEntrar={nada} valorInicial={valor} focarTitulo={false} />
        </Moldura>
      </ProvedorLoja>
    </Caso>
  )
}

/** Passo navegável: Voltar e Continuar trocam o passo dentro do quadro. */
function CasoOnboarding({ legenda, inicial, passo, celular }: { legenda: string; inicial: Estado; passo: NumeroPasso; celular?: boolean }) {
  const [n, setN] = useState<NumeroPasso>(passo)
  const ponto: Ponto = celular ? 'celular' : 'desktop'
  return (
    <Caso legenda={legenda} celular={celular}>
      <ProvedorLoja inicial={inicial}>
        <Moldura celular={celular}>
          <Onboarding ponto={ponto} passo={n} aoIrPara={setN} aoConcluir={() => setN(passo)} focarTitulo={false} />
        </Moldura>
      </ProvedorLoja>
    </Caso>
  )
}

function Secao({ titulo, nota, children }: { titulo: string; nota: string; children: ReactNode }) {
  return (
    <section className="vitrine-acesso__secao">
      <div className="vitrine-acesso__nota">
        <h2 className="t-subtitulo">{titulo}</h2>
        <p className="t-corpo-pequeno texto-2">{nota}</p>
      </div>
      <div className="vitrine-acesso__grade">{children}</div>
    </section>
  )
}

/** Entrar (Padrão, Erro, Bloqueio e chave reenviada) e o Onboarding nos 4 passos, computador e celular (#/vitrine/acesso). */
export function VitrineAcesso(_props: { ponto: Ponto }) {
  const PADRAO = com({})
  const ERRO = com({ tentativas: 3 })
  const BLOQUEIO = com({ tentativas: 5, bloqueadoAte: agora().getTime() + BLOQUEIO_MIN * 60_000 })
  const REENVIADA = com({ chaveReenviadaEm: agora().getTime() })
  const NOVA = com({ sessao: 'onboarding', onboardingFeito: false, perfil: null, agenda: 'pendente' })
  const ESTUDANTE = com({ sessao: 'onboarding', onboardingFeito: false, perfil: 'estudante', agenda: 'pendente' })
  const AUTONOMO = com({ sessao: 'onboarding', onboardingFeito: false, perfil: 'autonomo', agenda: 'pendente' }, sugestaoDoPerfil('autonomo'))
  const CONECTADA = com({ sessao: 'onboarding', onboardingFeito: false, perfil: 'estudante', agenda: 'conectada' })

  return (
    <div className="vitrine-acesso">
      <header className="vitrine-acesso__nota">
        <h1 className="t-titulo">Entrar e Onboarding · vitrine</h1>
        <p className="t-corpo-pequeno texto-2">
          Figma, página 02. A chave de exemplo é 7KQ2-9FJD-P4LA (aceita minúsculas, espaços e hífens); a validação é local. No app: #/entrar, #/onboarding/1 ou ?acesso=fora|onboarding.
        </p>
      </header>

      <Secao titulo="Entrar" nota={`Erro: "restam N tentativas", ligado ao campo e anunciado. Bloqueio: depois de 5 erros, ${BLOQUEIO_MIN} min, com o horário escrito; o Primário vira "Pedir nova chave".`}>
        <CasoEntrar legenda="Padrão · computador" inicial={PADRAO} />
        <CasoEntrar legenda="Padrão · celular" inicial={PADRAO} celular />
        <CasoEntrar legenda="Erro · computador" inicial={ERRO} valor="7KQ2-9FJD-P4LB" />
        <CasoEntrar legenda="Erro · celular" inicial={ERRO} valor="7KQ2-9FJD-P4LB" celular />
        <CasoEntrar legenda="Bloqueio · computador" inicial={BLOQUEIO} />
        <CasoEntrar legenda="Bloqueio · celular" inicial={BLOQUEIO} celular />
        <CasoEntrar legenda="Chave reenviada · computador" inicial={REENVIADA} />
      </Secao>

      <Secao titulo="Onboarding" nota="Fio de nós no topo; Voltar e Continuar em cada passo. Os toggles mexem em config.modulos e as escolhas do assistente em config.assistente.">
        <CasoOnboarding legenda="1 Perfil · computador" inicial={NOVA} passo={1} />
        <CasoOnboarding legenda="1 Perfil · celular" inicial={NOVA} passo={1} celular />
        <CasoOnboarding legenda="1 Perfil · autônomo (Clientes e Projetos em breve)" inicial={AUTONOMO} passo={1} />
        <CasoOnboarding legenda="2 Módulos · computador" inicial={ESTUDANTE} passo={2} />
        <CasoOnboarding legenda="2 Módulos · autônomo, celular" inicial={AUTONOMO} passo={2} celular />
        <CasoOnboarding legenda="3 Agenda · computador" inicial={ESTUDANTE} passo={3} />
        <CasoOnboarding legenda="3 Agenda · conectada, celular" inicial={CONECTADA} passo={3} celular />
        <CasoOnboarding legenda="4 Assistente · computador" inicial={ESTUDANTE} passo={4} />
        <CasoOnboarding legenda="4 Assistente · celular" inicial={ESTUDANTE} passo={4} celular />
      </Secao>
    </div>
  )
}
