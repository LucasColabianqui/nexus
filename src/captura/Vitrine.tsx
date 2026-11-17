import { useMemo, useState, type ReactNode } from 'react'
import { BotaoIcone } from '../componentes/Botao'
import { agora, horaMin, isoData, novoId } from '../dados/formato'
import { useLoja } from '../dados/loja'
import type { Ponto } from '../ponto'
import { CartaoConfirmacao } from './CartaoConfirmacao'
import { interpretar, type TipoCaptura } from './interpretar'
import { CorpoEntrada, PerguntaDescartar, tituloDescarte } from './JanelaCaptura'
import { PaletaPainel } from './Paleta'
import { areasDe, editar, novoRascunho, TITULO_CONFIRMACAO, trocarTipo, type OrigemCaptura, type Rascunho } from './rascunho'
import './captura.css'

/** Moldura parada com o mesmo topo do modal e da folha (o <dialog> real só abre um por vez). */
function Quadro({ titulo, folha, children }: { titulo: string; folha?: boolean; children: ReactNode }) {
  return (
    <div className={`quadro-captura quadro-captura--${folha ? 'folha' : 'modal'}`}>
      <div className="sobreposicao__corpo">
        {folha && <div className="sobreposicao__alca" aria-hidden="true" />}
        <div className="sobreposicao__topo">
          <h3 className="t-titulo">{titulo}</h3>
          <BotaoIcone icone="fechar" rotulo="Fechar (vitrine)" />
        </div>
        <div className="captura__conteudo">{children}</div>
      </div>
    </div>
  )
}

function Bloco({ titulo, nota, children, largo }: { titulo: string; nota?: string; children: ReactNode; largo?: boolean }) {
  return (
    <section className="vitrine-captura__bloco" style={largo ? { gridColumn: '1 / -1' } : undefined}>
      <h2 className="t-subtitulo">{titulo}</h2>
      {nota && <p className="t-corpo-pequeno texto-2">{nota}</p>}
      {children}
    </section>
  )
}

function useAvisoVitrine() {
  const { despachar } = useLoja()
  return (mensagem = 'Na vitrine nada é salvo.') => despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), mensagem, tom: 'neutro' } })
}

/** Entrada com estado local (digitar e trocar o tipo funcionam; enviar só avisa). */
function EntradaDemo({ inicial = '', forcado }: { inicial?: string; forcado?: TipoCaptura }) {
  const { estado } = useLoja()
  const avisar = useAvisoVitrine()
  const [texto, setTexto] = useState(inicial)
  const [tipo, setTipo] = useState<TipoCaptura | undefined>(forcado)
  const a = agora()
  const detectado = texto.trim() ? interpretar(texto, { data: isoData(a), hora: horaMin(a) }, { areas: areasDe(estado) }).tipo : undefined
  const mostrado = tipo ?? detectado
  return (
    <CorpoEntrada
      texto={texto}
      aoMudar={setTexto}
      aoEnviar={() => avisar()}
      tipo={mostrado}
      aoEscolherTipo={(t) => {
        const alvo = t === 'gasto' && mostrado === 'receita' ? 'receita' : t
        setTipo((x) => (x === alvo ? undefined : alvo))
      }}
    />
  )
}

/** Cartão com estado local: editar e trocar o tipo funcionam; Confirmar só avisa. */
function CartaoDemo({ texto, origem = 'voz', editando = false, celular }: { texto: string; origem?: OrigemCaptura; editando?: boolean; celular: boolean }) {
  const { estado } = useLoja()
  const avisar = useAvisoVitrine()
  const a = agora()
  const hoje = isoData(a)
  const ag = { data: hoje, hora: horaMin(a) }
  const [r, setR] = useState<Rascunho>(() => novoRascunho(texto, origem, ag, estado))
  const [emEdicao, setEmEdicao] = useState(editando)
  const areas = useMemo(() => areasDe(estado), [estado])
  return (
    <Quadro titulo={TITULO_CONFIRMACAO[r.tipo]} folha={celular}>
      <CartaoConfirmacao
        rascunho={r}
        editando={emEdicao}
        celular={celular}
        envelopes={estado.financas.envelopes}
        areas={areas}
        hoje={hoje}
        aoMudar={(p) => setR((x) => editar(x, p))}
        aoTrocarTipo={(t) => setR((x) => trocarTipo(x, t, ag, estado))}
        aoConfirmar={() => avisar('Na vitrine nada é salvo: no app, Confirmar cria o item e mostra o toast com Desfazer.')}
        aoEditar={() => setEmEdicao(true)}
      />
    </Quadro>
  )
}

/**
 * Vitrine da captura (#/vitrine/captura): paleta em Sugestões, Resultados e Sem resultados; a janela "Capturar"
 * no modal e na folha; o cartão de confirmação do gasto (fluxo B), o valor ambíguo, a edição e os outros tipos.
 * Os componentes são os de verdade, com estado local: nada aqui muda os dados.
 */
export function VitrineCaptura({ ponto }: { ponto: Ponto }) {
  const avisar = useAvisoVitrine()
  const celular = ponto === 'celular'
  const nada = () => avisar()
  return (
    <div className="vitrine-captura">
      <header>
        <h1 className={celular ? 't-titulo' : 't-display'}>Vitrine · Captura</h1>
        <p className="t-corpo texto-2">Estados da paleta (Ctrl K), da captura pelo + e do cartão de confirmação, com os dados de exemplo. Nada aqui salva.</p>
      </header>

      <div className="vitrine-captura__grade">
        <Bloco titulo="Paleta · Sugestões" nota="Sem texto: ações rápidas e recentes.">
          <div className="paleta paleta--estatica">
            <PaletaPainel celular={celular} aoExecutar={nada} aoFechar={nada} />
          </div>
        </Bloco>
        <Bloco titulo="Paleta · Resultados" nota="Agrupados por módulo, com a contagem; capturar o texto e, por último, perguntar ao assistente.">
          <div className="paleta paleta--estatica">
            <PaletaPainel celular={celular} consultaInicial="física" aoExecutar={nada} aoFechar={nada} />
          </div>
        </Bloco>
        <Bloco titulo="Paleta · Sem resultados" nota="Oferece criar com o próprio texto.">
          <div className="paleta paleta--estatica">
            <PaletaPainel celular={celular} consultaInicial="fisica quantica" aoExecutar={nada} aoFechar={nada} />
          </div>
        </Bloco>

        <Bloco titulo="Capturar · modal (computador)" nota="Digitando: o tipo é detectado pelo texto e dá para trocar no chip.">
          <Quadro titulo="Capturar">
            <EntradaDemo inicial="gastei 45 no mercado" />
          </Quadro>
        </Bloco>
        <Bloco titulo="Capturar · folha (celular)" nota="Campo em foco, microfone sempre visível. Toque longo no + já chega gravando.">
          <Quadro titulo="Capturar" folha>
            <EntradaDemo />
          </Quadro>
        </Bloco>

        <Bloco titulo="Confirmar gasto (fluxo B)" nota="“gastei 45 no mercado”, falado no celular.">
          <CartaoDemo texto="gastei 45 no mercado" celular />
        </Bloco>
        <Bloco titulo="Valor ambíguo" nota="“quarenta e poucos”: o valor vem vazio e em foco; Confirmar espera, com o motivo escrito.">
          <CartaoDemo texto="gastei quarenta e poucos no mercado" editando celular={celular} />
        </Bloco>
        <Bloco titulo="Editar gasto" nota="Valor, descrição, categoria, envelope, data e hora.">
          <CartaoDemo texto="gastei 45 no mercado" origem="texto" editando celular={celular} />
        </Bloco>

        <Bloco titulo="Tarefa">
          <CartaoDemo texto="preciso comprar pão amanhã" origem="texto" celular={celular} />
        </Bloco>
        <Bloco titulo="Evento" nota="Criado na agenda do Nexus (o Google Calendar é só leitura na v1).">
          <CartaoDemo texto="reunião com a Ana amanhã às 10" celular={celular} />
        </Bloco>
        <Bloco titulo="Nota">
          <CartaoDemo texto="nota: a prova de Física II é dia 20, sala C3" origem="texto" celular={celular} />
        </Bloco>
        <Bloco titulo="Hábito">
          <CartaoDemo texto="beber 2 litros de água todo dia" celular={celular} />
        </Bloco>
        <Bloco titulo="Receita">
          <CartaoDemo texto="recebi 1600 da bolsa" origem="texto" celular={celular} />
        </Bloco>
        <Bloco titulo="Editar evento">
          <CartaoDemo texto="aula de cálculo das 10 às 12 na quinta" origem="texto" editando celular={celular} />
        </Bloco>
        <Bloco titulo="Fechar com texto" nota="O x, o Esc, o véu e arrastar a folha perguntam antes de descartar.">
          <Quadro titulo={tituloDescarte(false)}>
            <PerguntaDescartar texto="preciso comprar pão amanhã" falou={false} celular={celular} aoContinuar={nada} aoDescartar={nada} />
          </Quadro>
        </Bloco>
        <Bloco titulo="Fechar gravando" nota="Gravação em andamento ou cartão que veio da fala: “Continuar” volta à gravação, sem abrir o microfone de novo.">
          <Quadro titulo={tituloDescarte(true)} folha>
            <PerguntaDescartar texto="gastei quarenta e cinco no mer" falou celular aoContinuar={nada} aoDescartar={nada} />
          </Quadro>
        </Bloco>
      </div>
    </div>
  )
}
