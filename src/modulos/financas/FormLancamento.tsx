import { useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { Botao } from '../../componentes/Botao'
import { CampoSelect, CampoTexto } from '../../componentes/Campos'
import type { Plataforma } from '../../componentes/plataforma'
import { Segmentado } from '../../componentes/Segmentado'
import { lerCategoria } from '../../assistente/entender'
import { formatarValor, lerValor } from '../../captura/interpretar'
import { CATEGORIAS } from '../../captura/rascunho'
import type { Envelope, Lancamento } from '../../dados/financas'

export type TipoLancamento = 'gasto' | 'receita'

/** O que o formulário devolve: o lançamento sem id, versão e origem. */
export interface DadosLancamento {
  descricao: string
  categoria: string
  envelopeId?: string
  /** Negativo = gasto. */
  valorCentavos: number
  data: string
}

const SEM_ENVELOPE = 'nenhum'

const ORIGEM: Record<Lancamento['origem'], string> = {
  manual: 'Registrado por você.',
  voz: 'Registrado pela voz.',
  importacao: 'Veio do extrato do banco.',
  assistente: 'Registrado pelo assistente.',
}

interface Props {
  /** Editar um lançamento que existe; sem ele, é um lançamento novo. */
  inicial?: Lancamento
  tipoInicial?: TipoLancamento
  envelopes: Envelope[]
  /** Categorias que já aparecem nos lançamentos (somadas às da captura). */
  categorias?: string[]
  hoje: string
  plataforma: Plataforma
  aoSalvar: (d: DadosLancamento) => void
  aoCancelar: () => void
  /** Só na edição: tira o lançamento (o toast traz o Desfazer). */
  aoExcluir?: () => void
}

const envelopeDoNome = (envelopes: Envelope[], nome?: string) => (nome ? envelopes.find((e) => e.nome.toLowerCase() === nome.toLowerCase()) : undefined)

/**
 * Novo lançamento e edição: tipo (Gasto ou Receita), valor, descrição, categoria, envelope (só gasto) e data.
 * Categoria e envelope se sugerem pela descrição ("mercado" → Alimentação, envelope Mercado) até a pessoa escolher.
 */
export function FormLancamento({ inicial, tipoInicial = 'gasto', envelopes, categorias = [], hoje, plataforma, aoSalvar, aoCancelar, aoExcluir }: Props) {
  const id = useId()
  const [tipo, setTipo] = useState<TipoLancamento>(inicial ? (inicial.valorCentavos > 0 ? 'receita' : 'gasto') : tipoInicial)
  const [valor, setValor] = useState(inicial ? formatarValor(inicial.valorCentavos) : '')
  const [descricao, setDescricao] = useState(inicial?.descricao ?? '')
  const [categoria, setCategoria] = useState(inicial?.categoria ?? (tipoInicial === 'receita' ? 'Renda' : 'Outros'))
  const [envelope, setEnvelope] = useState(inicial ? (inicial.envelopeId ?? SEM_ENVELOPE) : SEM_ENVELOPE)
  const [data, setData] = useState(inicial?.data ?? hoje)
  // Na edição, nada se sugere sozinho: a pessoa já escolheu.
  const [escolhidos, setEscolhidos] = useState<{ categoria: boolean; envelope: boolean }>({ categoria: !!inicial, envelope: !!inicial })
  const [tentou, setTentou] = useState(false)
  const refValor = useRef<HTMLInputElement>(null)
  const refDescricao = useRef<HTMLInputElement>(null)
  const refData = useRef<HTMLInputElement>(null)

  // Lançamento novo: o foco começa no valor. O atributo (e não o autoFocus do React) vale para o showModal do <dialog>,
  // que roda depois deste efeito e leva o foco ao primeiro elemento com autofocus.
  useLayoutEffect(() => {
    if (!inicial) refValor.current?.setAttribute('autofocus', '')
  }, [inicial])

  const centavos = lerValor(valor)
  const erroValor = centavos === undefined ? (valor.trim() ? 'Escreva o valor só com números, como 45,90.' : 'Falta o valor.') : undefined
  const erroDescricao = descricao.trim() ? undefined : 'Falta a descrição.'
  const erroData = /^\d{4}-\d{2}-\d{2}$/.test(data) ? undefined : 'Falta a data.'

  /** Sugere categoria e envelope pelo texto e pelo tipo, sem passar por cima do que a pessoa escolheu. */
  function sugerir(texto: string, t: TipoLancamento) {
    const cat = lerCategoria(texto, t === 'receita')
    const novaCategoria = escolhidos.categoria ? categoria : texto.trim() ? cat.categoria : t === 'receita' ? 'Renda' : 'Outros'
    if (!escolhidos.categoria) setCategoria(novaCategoria)
    if (!escolhidos.envelope) {
      const env = t === 'receita' ? undefined : (envelopeDoNome(envelopes, cat.envelope) ?? envelopeDoNome(envelopes, novaCategoria))
      setEnvelope(env?.id ?? SEM_ENVELOPE)
    }
  }

  function salvar(ev: FormEvent) {
    ev.preventDefault()
    setTentou(true)
    if (erroValor) return refValor.current?.focus()
    if (erroDescricao) return refDescricao.current?.focus()
    if (erroData) return refData.current?.focus()
    const c = centavos!
    aoSalvar({
      descricao: descricao.trim(),
      categoria,
      envelopeId: tipo === 'gasto' && envelope !== SEM_ENVELOPE ? envelope : undefined,
      valorCentavos: tipo === 'gasto' ? -c : c,
      data,
    })
  }

  const opcoesCategoria = [...new Set([...CATEGORIAS, ...categorias, categoria])].map((c) => ({ valor: c, rotulo: c }))
  const celular = plataforma === 'celular'
  const rotuloSalvar = inicial ? 'Salvar alterações' : tipo === 'gasto' ? 'Registrar gasto' : 'Registrar receita'
  const salvarBotao = (
    <Botao key="salvar" tipo="primario" icone="visto" type="submit">
      {rotuloSalvar}
    </Botao>
  )
  const cancelarBotao = (
    <Botao key="cancelar" tipo="secundario" onClick={aoCancelar}>
      Cancelar
    </Botao>
  )
  // Lançado errado: dá para tirar daqui mesmo, sem confirmação (o toast tem Desfazer).
  const excluirBotao =
    inicial && aoExcluir ? (
      <Botao key="excluir" tipo="texto" icone="lixeira" className="fin-acoes__excluir" onClick={aoExcluir}>
        Excluir lançamento
      </Botao>
    ) : null

  return (
    <form className={`fin-form${celular ? ' fin-form--celular' : ''}`} onSubmit={salvar} noValidate aria-describedby={inicial ? `${id}-origem` : undefined}>
      <Segmentado
        rotulo="Tipo de lançamento"
        opcoes={[
          { valor: 'gasto', rotulo: 'Gasto' },
          { valor: 'receita', rotulo: 'Receita' },
        ]}
        valor={tipo}
        aoMudar={(t) => {
          setTipo(t)
          sugerir(descricao, t)
        }}
        largo
        plataforma={plataforma}
      />
      <div className="fin-form__linha">
        <CampoTexto
          ref={refValor}
          rotulo="Valor"
          valor={valor}
          aoMudar={setValor}
          exemplo="45,00"
          mono
          inputMode="decimal"
          autoComplete="off"
          ajuda="Em reais, como 45,90."
          erro={tentou ? erroValor : undefined}
          plataforma={plataforma}
        />
        <CampoTexto ref={refData} rotulo="Data" tipo="date" valor={data} aoMudar={setData} erro={tentou ? erroData : undefined} plataforma={plataforma} />
      </div>
      <CampoTexto
        ref={refDescricao}
        rotulo="Descrição"
        valor={descricao}
        aoMudar={(v) => {
          setDescricao(v)
          sugerir(v, tipo)
        }}
        exemplo={tipo === 'gasto' ? 'Mercado' : 'Estágio · bolsa'}
        autoComplete="off"
        erro={tentou ? erroDescricao : undefined}
        plataforma={plataforma}
      />
      <div className="fin-form__linha">
        <CampoSelect
          rotulo="Categoria"
          valor={categoria}
          opcoes={opcoesCategoria}
          aoMudar={(c) => {
            setCategoria(c)
            setEscolhidos((e) => ({ ...e, categoria: true }))
            if (!escolhidos.envelope && tipo === 'gasto') setEnvelope(envelopeDoNome(envelopes, c)?.id ?? SEM_ENVELOPE)
          }}
          plataforma={plataforma}
        />
        {tipo === 'gasto' && (
          <CampoSelect
            rotulo="Envelope"
            valor={envelope}
            opcoes={[{ valor: SEM_ENVELOPE, rotulo: 'Sem envelope' }, ...envelopes.map((e) => ({ valor: e.id, rotulo: e.nome }))]}
            aoMudar={(v) => {
              setEnvelope(v)
              setEscolhidos((e) => ({ ...e, envelope: true }))
            }}
            plataforma={plataforma}
          />
        )}
      </div>
      {inicial && (
        <p id={`${id}-origem`} className="t-corpo-pequeno texto-2">
          {ORIGEM[inicial.origem]}
        </p>
      )}
      <div className={`fin-acoes${celular ? ' fin-acoes--celular' : ''}`}>{celular ? [salvarBotao, cancelarBotao, excluirBotao] : [excluirBotao, cancelarBotao, salvarBotao]}</div>
    </form>
  )
}
