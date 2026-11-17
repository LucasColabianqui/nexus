import { useMemo, type ReactNode } from 'react'
import type { Acao } from '../dados/acoes'
import { momento } from '../dados/formato'
import { estadoInicial, ProvedorLoja, reduzir, type Estado } from '../dados/loja'
import type { Ponto } from '../ponto'
import { CartaoProposta } from './CartaoProposta'
import { Conversa } from './Conversa'
import { responder } from './simulador'
import './vitrine.css'

/** O "agora" do Figma: terça, 17/11/2026, 14:32 em Recife. */
export const AGORA_VITRINE = new Date(Date.UTC(2026, 10, 17, 17, 32))
export const PEDIDO_VITRINE = 'Monte meu dia. A reunião com a Ana passou para quarta às 10h.'
const EM = momento(AGORA_VITRINE)
const DEPOIS = momento(new Date(AGORA_VITRINE.getTime() + 60_000))

/** Estado com a conversa: cada texto é enviado e respondido pelo simulador (dados de exemplo "cheio"). */
export function estadoComConversa(textos: string[], base: string, inicial: Estado = estadoInicial('cheio')): Estado {
  let e = inicial
  textos.forEach((texto, i) => {
    e = reduzir(e, { tipo: 'assistente/enviar', mensagem: { id: `${base}-voce-${i}`, autor: 'voce', tipo: 'texto', texto, em: EM } })
    e = reduzir(e, { tipo: 'assistente/responder', ...responder(e, texto, AGORA_VITRINE, `${base}-${i}`) })
  })
  return e
}

const ultima = (e: Estado) => e.assistente.propostas[e.assistente.propostas.length - 1]
const aplicar = (e: Estado, ...acoes: ((e: Estado) => Acao)[]) => acoes.reduce((s, f) => reduzir(s, f(s)), e)
const decidir = (e: Estado): Acao => {
  const p = ultima(e)
  return { tipo: 'sistema/lote', acoes: p.decisoes.map((d) => ({ tipo: 'assistente/decidir', propostaId: p.id, decisaoId: d.id, opcaoId: d.opcoes[0].id })) }
}
const confirmar = (e: Estado): Acao => ({ tipo: 'assistente/confirmar', propostaId: ultima(e).id, em: EM })

/** Todos os estados do cartão e da conversa, com dados fixos. */
function estadosDaVitrine() {
  const pendente = estadoComConversa([PEDIDO_VITRINE], 'vit-pendente')
  const decidida = aplicar(estadoComConversa([PEDIDO_VITRINE], 'vit-decidida'), decidir)
  const aplicada = aplicar(estadoComConversa([PEDIDO_VITRINE], 'vit-aplicada'), decidir, confirmar)
  const parcial = aplicar(estadoComConversa([PEDIDO_VITRINE], 'vit-parcial'), decidir, confirmar, (e) => ({
    tipo: 'assistente/desfazer',
    propostaId: ultima(e).id,
    alteracaoId: ultima(e).alteracoes[0].id,
    em: DEPOIS,
  }))
  const erro = aplicar(
    estadoComConversa([PEDIDO_VITRINE], 'vit-erro'),
    decidir,
    () => ({ tipo: 'tarefas/atualizar', id: 't-ana', patch: { titulo: 'Reunião de alinhamento com a Ana (Google mudou)' } }),
    confirmar,
  )
  const cancelada = aplicar(estadoComConversa([PEDIDO_VITRINE], 'vit-cancelada'), (e) => ({ tipo: 'assistente/cancelar', propostaId: ultima(e).id, em: EM }))
  const desfeita = aplicar(estadoComConversa([PEDIDO_VITRINE], 'vit-desfeita'), decidir, confirmar, (e) => ({ tipo: 'assistente/desfazer', propostaId: ultima(e).id, em: DEPOIS }))
  const gasto = estadoComConversa(['gastei 45 no mercado'], 'vit-gasto')
  const google = estadoComConversa(['Marca uma reunião com o João na sexta às 15h no Google.'], 'vit-google')
  const permissao = estadoComConversa(['Quanto gastei no mercado este mês?'], 'vit-permissao')
  const pensando = reduzir(estadoInicial('cheio'), {
    tipo: 'assistente/enviar',
    mensagem: { id: 'vit-pensando', autor: 'voce', tipo: 'texto', texto: 'Monte meu dia.', em: EM },
  })
  return { pendente, decidida, aplicada, parcial, erro, cancelada, desfeita, gasto, google, permissao, pensando }
}

function Caso({ titulo, estado, largura, children }: { titulo: string; estado: Estado; largura: 'gaveta' | 'larga' | 'conversa'; children: ReactNode }) {
  return (
    <figure className={`vitrine-assistente__caso vitrine-assistente__caso--${largura}`}>
      <figcaption className="t-legenda texto-3">{titulo}</figcaption>
      <ProvedorLoja inicial={estado}>{children}</ProvedorLoja>
    </figure>
  )
}

const cartao = (e: Estado) => <CartaoProposta propostaId={ultima(e).id} />

/**
 * Vitrine (#/vitrine/assistente): o cartão de proposta em todos os estados e a conversa, com dados fixos
 * (terça, 17/11, 14:32). Cada caso tem a sua própria loja: dá para clicar sem mexer no resto do app.
 */
export function VitrineAssistente({ ponto }: { ponto: Ponto }) {
  const s = useMemo(estadosDaVitrine, [])
  const larga = ponto !== 'celular'
  return (
    <div className="vitrine-assistente">
      <header className="vitrine-assistente__cabecalho">
        <h1 className={larga ? 't-display' : 't-titulo'}>Vitrine · Assistente</h1>
        <p className="t-corpo texto-2">Pedido: “{PEDIDO_VITRINE}” Dados de exemplo da terça, 17/11, às 14:32. Cada caso tem a sua própria loja.</p>
      </header>

      <section className="vitrine-assistente__secao" aria-labelledby="vit-cartao">
        <h2 id="vit-cartao" className="t-subtitulo">
          Cartão na gaveta (368 px)
        </h2>
        <div className="vitrine-assistente__grade">
          <Caso titulo="Pendente, com decisão" estado={s.pendente} largura="gaveta">
            {cartao(s.pendente)}
          </Caso>
          <Caso titulo="Decisão respondida" estado={s.decidida} largura="gaveta">
            {cartao(s.decidida)}
          </Caso>
          <Caso titulo="Aplicada" estado={s.aplicada} largura="gaveta">
            {cartao(s.aplicada)}
          </Caso>
          <Caso titulo="Desfeita em parte" estado={s.parcial} largura="gaveta">
            {cartao(s.parcial)}
          </Caso>
          <Caso titulo="Erro ao aplicar" estado={s.erro} largura="gaveta">
            {cartao(s.erro)}
          </Caso>
          <Caso titulo="Cancelada" estado={s.cancelada} largura="gaveta">
            {cartao(s.cancelada)}
          </Caso>
          <Caso titulo="Desfeita" estado={s.desfeita} largura="gaveta">
            {cartao(s.desfeita)}
          </Caso>
          <Caso titulo="Gasto falado (Finanças)" estado={s.gasto} largura="gaveta">
            {cartao(s.gasto)}
          </Caso>
        </div>
      </section>

      {larga && (
        <section className="vitrine-assistente__secao" aria-labelledby="vit-largo">
          <h2 id="vit-largo" className="t-subtitulo">
            Cartão largo (640 px, tela cheia)
          </h2>
          <div className="vitrine-assistente__grade">
            <Caso titulo="Pendente, com decisão" estado={s.pendente} largura="larga">
              {cartao(s.pendente)}
            </Caso>
            <Caso titulo="Aplicada" estado={s.aplicada} largura="larga">
              {cartao(s.aplicada)}
            </Caso>
          </div>
        </section>
      )}

      <section className="vitrine-assistente__secao" aria-labelledby="vit-conversa">
        <h2 id="vit-conversa" className="t-subtitulo">
          Conversa
        </h2>
        <div className="vitrine-assistente__grade">
          <Caso titulo="Pensando" estado={s.pensando} largura="conversa">
            <Conversa />
          </Caso>
          <Caso titulo="Valores fechados: pede para ver" estado={s.permissao} largura="conversa">
            <Conversa />
          </Caso>
          <Caso titulo="Evento no Google: oferece tarefa" estado={s.google} largura="conversa">
            <Conversa />
          </Caso>
          <Caso titulo="Monte meu dia (gaveta)" estado={s.pendente} largura="conversa">
            <Conversa />
          </Caso>
        </div>
      </section>
    </div>
  )
}
