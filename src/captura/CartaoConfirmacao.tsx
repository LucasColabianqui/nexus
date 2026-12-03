import { useId, useState, type ReactNode } from 'react'
import { Botao } from '../componentes/Botao'
import { Chip, Radio } from '../componentes/Escolha'
import { Icone } from '../componentes/Icone'
import { SeletorHora } from '../componentes/SeletorHora'
import type { Envelope } from '../dados/financas'
import type { TipoCaptura } from './interpretar'
import { CATEGORIAS, chipDoTipo, CHIPS, ehDinheiro, faltando, PROPOSTO, resumoDe, ROTULO_TIPO, type CampoEditavel, type LinhaResumo, type Rascunho } from './rascunho'
import './captura.css'

type Patch = Partial<Pick<Rascunho, CampoEditavel>>

interface Props {
  rascunho: Rascunho
  /** Mostra os campos em vez do resumo. */
  editando: boolean
  celular: boolean
  envelopes: Envelope[]
  areas: string[]
  hoje: string
  aoMudar: (patch: Patch) => void
  aoTrocarTipo: (tipo: TipoCaptura) => void
  aoConfirmar: () => void
  aoEditar: () => void
}

/**
 * Cartão de confirmação da captura (fluxo B): o que a pessoa disse, o que vai ser criado e
 * "Nada é salvo antes de você confirmar." Confirmar é o único Primário; desabilitado, traz o motivo escrito.
 */
export function CartaoConfirmacao({ rascunho: r, editando, celular, envelopes, areas, hoje, aoMudar, aoTrocarTipo, aoConfirmar, aoEditar }: Props) {
  const id = useId()
  const falta = faltando(r)
  const idMotivo = `${id}-motivo`

  const confirmar = (
    <Botao key="confirmar" tipo="primario" icone="visto" disabled={!!falta} aria-describedby={falta ? idMotivo : undefined} onClick={aoConfirmar}>
      Confirmar
    </Botao>
  )
  const editar = !editando && (
    <Botao key="editar" tipo="secundario" onClick={aoEditar}>
      Editar
    </Botao>
  )

  return (
    <div className="confirmacao" tabIndex={-1} role="group" aria-label={PROPOSTO[r.tipo]}>
      <p className="t-corpo-pequeno texto-2">
        {r.origem === 'voz' ? 'Você disse' : 'Você escreveu'}: “{r.texto}”
      </p>

      {editando ? (
        <Edicao r={r} id={id} celular={celular} envelopes={envelopes} areas={areas} aoMudar={aoMudar} aoTrocarTipo={aoTrocarTipo} />
      ) : (
        <ul className="confirmacao__cartao">
          {resumoDe(r, envelopes, hoje).map((l, i) => (
            <Linha key={i} {...l} />
          ))}
        </ul>
      )}

      <p className="t-corpo-pequeno texto-2">Nada é salvo antes de você confirmar.</p>

      {falta && (
        <p id={idMotivo} className="confirmacao__motivo t-corpo-pequeno">
          <Icone nome="info" tamanho={16} />
          {falta.motivo}
        </p>
      )}

      {/* Celular: Confirmar e Editar lado a lado, como no Figma. Computador: à direita, o principal por último. */}
      <div className={`captura__acoes${celular ? ' captura__acoes--celular' : ''}`}>{celular ? [confirmar, editar] : [editar, confirmar]}</div>
    </div>
  )
}

/** Linha do resumo (Lista/Linha), com o valor em mono à direita. */
function Linha({ icone, titulo, descricao, valor, quebra }: LinhaResumo) {
  return (
    <li className={`linha-lista${quebra ? ' linha-lista--quebra' : ''}`}>
      <Icone nome={icone} className="texto-2" />
      <span className="linha-lista__texto">
        <span className="t-corpo-forte">{titulo}</span>
        {descricao && <span className="t-corpo-pequeno texto-2">{descricao}</span>}
      </span>
      {valor && <span className="t-numero-p texto-2">{valor}</span>}
    </li>
  )
}

function Campo({ id, rotulo, ajuda, largo, children }: { id: string; rotulo: string; ajuda?: string; largo?: boolean; children: ReactNode }) {
  return (
    <div className={`campo${largo ? ' campo--largo' : ''}`}>
      <label htmlFor={id} className="t-rotulo">
        {rotulo}
      </label>
      {children}
      {ajuda && (
        <p id={`${id}-ajuda`} className="campo__ajuda t-corpo-pequeno">
          <Icone nome="info" tamanho={16} />
          {ajuda}
        </p>
      )}
    </div>
  )
}

interface PropsEdicao {
  r: Rascunho
  id: string
  celular: boolean
  envelopes: Envelope[]
  areas: string[]
  aoMudar: (patch: Patch) => void
  aoTrocarTipo: (tipo: TipoCaptura) => void
}

/** Campos por tipo. `data-campo` marca o campo que recebe o foco quando falta algo. */
function Edicao({ r, id, celular, envelopes, areas, aoMudar, aoTrocarTipo }: PropsEdicao) {
  const c = (nome: string) => `${id}-${nome}`
  const [roleta, setRoleta] = useState<'hora' | 'horaFim' | null>(null)
  const texto = (nome: 'titulo' | 'area', rotulo: string, extra: { largo?: boolean; lista?: string } = {}) => (
    <Campo id={c(nome)} rotulo={rotulo} largo={extra.largo}>
      <input
        id={c(nome)}
        data-campo={nome}
        className="campo__entrada t-corpo"
        value={r[nome]}
        list={extra.lista}
        autoComplete="off"
        onChange={(ev) => aoMudar({ [nome]: ev.target.value })}
      />
    </Campo>
  )
  const data = (rotulo: string, largo = false) => (
    <Campo id={c('data')} rotulo={rotulo} largo={largo}>
      <input id={c('data')} data-campo="data" type="date" className="campo__entrada t-corpo" value={r.data} onChange={(ev) => aoMudar({ data: ev.target.value })} />
    </Campo>
  )
  // No celular, a hora abre as roletas do Nexus no lugar do relógio do sistema (como em CampoHora).
  const hora = (nome: 'hora' | 'horaFim', rotulo: string) => (
    <Campo id={c(nome)} rotulo={rotulo}>
      {celular ? (
        <>
          <button id={c(nome)} data-campo={nome} type="button" aria-haspopup="dialog" className="campo__entrada campo__entrada--hora t-corpo" onClick={() => setRoleta(nome)}>
            {r[nome] || <span className="texto-3">--:--</span>}
          </button>
          {roleta === nome && (
            <SeletorHora
              rotulo={rotulo}
              valor={r[nome] || (nome === 'horaFim' && r.hora) || '09:00'}
              aoEscolher={(v) => {
                aoMudar({ [nome]: v })
                setRoleta(null)
              }}
              aoFechar={() => setRoleta(null)}
            />
          )}
        </>
      ) : (
        <input id={c(nome)} data-campo={nome} type="time" className="campo__entrada t-corpo" value={r[nome]} onChange={(ev) => aoMudar({ [nome]: ev.target.value })} />
      )}
    </Campo>
  )

  let campos: ReactNode
  if (ehDinheiro(r.tipo)) {
    const ajudaValor = r.valorAmbiguo && !r.valor ? 'Não deu para saber o valor exato. Escreva quanto foi.' : undefined
    campos = (
      <>
        {/* Gasto ou receita: troca o sinal sem perder o que foi editado. */}
        <fieldset className="campo campo--largo campo__grupo">
          <legend className="t-rotulo">Lançamento</legend>
          <div className="campo__radios">
            <Radio nome={c('sinal')} valor="gasto" atual={r.tipo} rotulo="Gasto" aoEscolher={(t) => aoTrocarTipo(t)} />
            <Radio nome={c('sinal')} valor="receita" atual={r.tipo} rotulo="Receita" aoEscolher={(t) => aoTrocarTipo(t)} />
          </div>
        </fieldset>
        <Campo id={c('valor')} rotulo="Valor" ajuda={ajudaValor}>
          <div className="campo__dinheiro">
            <span className="t-numero-p texto-2" aria-hidden="true">
              R$
            </span>
            <input
              id={c('valor')}
              data-campo="valor"
              className="campo__entrada t-numero-m"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              value={r.valor}
              aria-describedby={ajudaValor ? `${c('valor')}-ajuda` : undefined}
              onChange={(ev) => aoMudar({ valor: ev.target.value })}
            />
          </div>
        </Campo>
        {texto('titulo', 'Descrição')}
        <Campo id={c('categoria')} rotulo="Categoria">
          <select id={c('categoria')} className="campo__entrada t-corpo" value={r.categoria} onChange={(ev) => aoMudar({ categoria: ev.target.value })}>
            {(CATEGORIAS.includes(r.categoria) ? CATEGORIAS : [r.categoria, ...CATEGORIAS]).map((cat) => (
              <option key={cat}>{cat}</option>
            ))}
          </select>
        </Campo>
        {r.tipo === 'gasto' && (
          <Campo id={c('envelope')} rotulo="Envelope">
            <select id={c('envelope')} className="campo__entrada t-corpo" value={r.envelopeId} onChange={(ev) => aoMudar({ envelopeId: ev.target.value })}>
              <option value="">Sem envelope</option>
              {envelopes.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
            </select>
          </Campo>
        )}
        {data('Data')}
        {hora('hora', 'Hora')}
      </>
    )
  } else if (r.tipo === 'tarefa') {
    campos = (
      <>
        {texto('titulo', 'Título', { largo: true })}
        {data('Prazo')}
        {hora('hora', 'Hora')}
        {texto('area', 'Área', { largo: true, lista: c('areas') })}
        <datalist id={c('areas')}>
          {areas.map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>
      </>
    )
  } else if (r.tipo === 'evento') {
    campos = (
      <>
        {texto('titulo', 'Título', { largo: true })}
        {data('Data', true)}
        {hora('hora', 'Início')}
        {hora('horaFim', 'Fim (opcional)')}
      </>
    )
  } else if (r.tipo === 'nota') {
    campos = (
      <Campo id={c('titulo')} rotulo="Texto" largo>
        <textarea id={c('titulo')} data-campo="titulo" className="campo__entrada t-corpo" value={r.titulo} onChange={(ev) => aoMudar({ titulo: ev.target.value })} />
      </Campo>
    )
  } else {
    campos = texto('titulo', 'Nome', { largo: true })
  }

  return (
    <>
      <div className="captura__tipos" role="group" aria-label="Tipo">
        {CHIPS.map((t) => (
          <Chip key={t} selecionado={chipDoTipo(r.tipo) === t} aoAlternar={() => chipDoTipo(r.tipo) !== t && aoTrocarTipo(t)}>
            {ROTULO_TIPO[t]}
          </Chip>
        ))}
      </div>
      <div className="campos">{campos}</div>
    </>
  )
}
