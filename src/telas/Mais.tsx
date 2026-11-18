import { useId } from 'react'
import { BotaoIcone } from '../componentes/Botao'
import { CabecalhoPagina } from '../componentes/CabecalhoPagina'
import { EstadoVazio } from '../componentes/Estados'
import { Icone } from '../componentes/Icone'
import { Secao } from '../componentes/Lista'
import { plataformaDe } from '../componentes/plataforma'
import { useLoja } from '../dados/loja'
import { useAgora } from '../dados/relogio'
import type { Ponto } from '../ponto'
import { useRota } from '../rotas'
import { lerMais, type DestinoMais } from './configuracoesDados'
import './mais.css'

/**
 * "Mais" do celular (#/mais): os módulos ligados por grupo, com a contagem quando houver, e depois Alertas e
 * Configurações. No computador a rota não aparece no menu; se alguém abrir, a mesma lista aparece, sem quebrar.
 */
export function Mais({ ponto }: { ponto: Ponto }) {
  const { estado, despachar } = useLoja()
  const { ir } = useRota()
  const agora = useAgora(60_000)
  const plataforma = plataformaDe(ponto)
  const leitura = lerMais(estado, agora)
  return (
    <div className={`mais mais--${plataforma}`}>
      <CabecalhoPagina
        titulo="Mais"
        folio={leitura.folio}
        plataforma={plataforma}
        acoes={<BotaoIcone icone="busca" rotulo="Buscar ou capturar" onClick={() => despachar({ tipo: 'ui/abrirCaptura', modo: 'busca' })} />}
      />
      {leitura.grupos.map((g) => (
        <GrupoDestinos key={g.id} titulo={g.rotulo} contagem={String(g.destinos.length)} destinos={g.destinos} aoAbrir={ir} />
      ))}
      {leitura.ligados === 0 && (
        <EstadoVazio
          tipo="vazio"
          titulo="Nenhum módulo ligado"
          descricao="O menu fica só com Hoje e Assistente. Ligue os módulos que quiser em Configurações: nada foi apagado."
          acao="Ligar módulos"
          aoAgir={() => ir('configuracoes/modulos')}
        />
      )}
      <GrupoDestinos titulo="Geral" destinos={leitura.geral} aoAbrir={ir} />
    </div>
  )
}

function GrupoDestinos({ titulo, contagem, destinos, aoAbrir }: { titulo: string; contagem?: string; destinos: DestinoMais[]; aoAbrir: (id: string) => void }) {
  const id = useId()
  return (
    <section className="mais__grupo" aria-labelledby={id}>
      <Secao id={id} titulo={titulo} contagem={contagem} />
      <ul className="mais__lista">
        {destinos.map((d) => (
          <LinhaDestino key={d.id} {...d} aoAbrir={() => aoAbrir(d.id)} />
        ))}
      </ul>
    </section>
  )
}

interface PropsLinhaDestino {
  icone?: string
  rotulo: string
  descricao?: string
  contagem?: number
  rotuloContagem?: string
  aoAbrir: () => void
}

/**
 * Linha de lista que leva a outro lugar (Mais e a raiz de Configurações no celular): a mesma Lista/Linha do Figma
 * (ícone, título, descrição, número em mono e a seta), só que dentro de um botão, com alvo de 56 px.
 */
export function LinhaDestino({ icone, rotulo, descricao, contagem, rotuloContagem, aoAbrir }: PropsLinhaDestino) {
  return (
    <li>
      <button type="button" className="linha-lista linha-destino" onClick={aoAbrir}>
        {icone && <Icone nome={icone} className="texto-2" />}
        <span className="linha-lista__texto">
          <span className="t-corpo-forte">{rotulo}</span>
          {descricao && <span className="t-corpo-pequeno texto-2">{descricao}</span>}
        </span>
        {contagem !== undefined && (
          <span className="t-numero-p texto-2">
            <span className="visualmente-oculto">, </span>
            {contagem}
            {rotuloContagem && <span className="visualmente-oculto"> {rotuloContagem}</span>}
          </span>
        )}
        <Icone nome="chevron-direita" className="texto-2" />
      </button>
    </li>
  )
}
