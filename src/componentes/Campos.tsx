import { useId, useState, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes } from 'react'
import { Icone } from './Icone'
import { classePlataforma, type Plataforma } from './plataforma'
import { SeletorHora } from './SeletorHora'
import './campos.css'

/** Tipos do CampoTexto; data e hora usam o seletor nativo do sistema. */
export type TipoCampo = 'text' | 'email' | 'search' | 'tel' | 'url' | 'password' | 'number' | 'date' | 'time'

/** Números sempre em mono (Número/M). */
const NUMERICOS: readonly TipoCampo[] = ['number', 'date', 'time']

interface PropsComuns {
  /** Rótulo sempre visível acima da caixa (nunca só o exemplo). */
  rotulo: string
  /** Texto de apoio embaixo. Desabilitado: escreva aqui o motivo. */
  ajuda?: ReactNode
  /** Mensagem que diz como corrigir. Liga aria-invalid, borda de 2 px e o ícone; ocupa o lugar da ajuda. */
  erro?: string
  desabilitado?: boolean
  /** 44 px no computador, 48 no celular. Sem a prop, segue a moldura. */
  plataforma?: Plataforma
  className?: string
}

/** Liga o campo à mensagem visível embaixo (erro ou ajuda) e a qualquer descrição que já venha de fora. */
function descricoes(id: string, erro: string | undefined, ajuda: ReactNode, deFora: string | undefined) {
  const propria = erro ? `${id}-erro` : ajuda ? `${id}-ajuda` : undefined
  return [deFora, propria].filter(Boolean).join(' ') || undefined
}

function Moldura({ id, rotulo, ajuda, erro, desabilitado, plataforma, className = '', children }: PropsComuns & { id: string; children: ReactNode }) {
  return (
    <div className={`campo-form${classePlataforma('campo-form', plataforma)}${erro ? ' campo-form--erro' : ''}${desabilitado ? ' campo-form--desabilitado' : ''} ${className}`}>
      <label htmlFor={id} className="campo-form__rotulo t-rotulo-medio">
        {rotulo}
      </label>
      <div className="campo-form__caixa">{children}</div>
      {erro ? (
        <p id={`${id}-erro`} className="campo-form__erro t-corpo-pequeno">
          <Icone nome="erro" tamanho={16} />
          <span>{erro}</span>
        </p>
      ) : (
        ajuda && (
          <p id={`${id}-ajuda`} className="campo-form__ajuda t-corpo-pequeno">
            {ajuda}
          </p>
        )
      )}
    </div>
  )
}

type NativosTexto = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange' | 'placeholder' | 'disabled' | 'className' | 'size' | 'children'>

interface PropsCampoTexto extends PropsComuns, NativosTexto {
  /** Controlado com valor + aoMudar; sem valor, o campo fica não controlado (use defaultValue). */
  valor?: string
  aoMudar?: (v: string) => void
  tipo?: TipoCampo
  /** Exemplo (placeholder) em texto 3. Nunca substitui o rótulo. */
  exemplo?: string
  /** Ícone de 20 à esquerda (ex.: 'busca'). */
  icone?: string
  /** Valor em mono (Número/M), para dinheiro digitado como texto. Número, data e hora já vêm em mono. */
  mono?: boolean
  ref?: Ref<HTMLInputElement>
}

/**
 * Campo de texto: rótulo visível acima, caixa de 44 (48 no celular) com borda forte de 1 px e ajuda embaixo.
 * Erro: borda de 2 px + ícone + mensagem ligada por aria-describedby, com aria-invalid. Data e hora: input nativo.
 * Os outros atributos do <input> (name, required, autoComplete, min, max, inputMode…) passam direto.
 */
export function CampoTexto({ rotulo, ajuda, erro, desabilitado, plataforma, className, valor, aoMudar, tipo = 'text', exemplo, icone, mono, id, ref, ...resto }: PropsCampoTexto) {
  const gerado = useId()
  const idCampo = id ?? gerado
  return (
    <Moldura id={idCampo} rotulo={rotulo} ajuda={ajuda} erro={erro} desabilitado={desabilitado} plataforma={plataforma} className={className}>
      {icone && <Icone nome={icone} className="campo-form__icone" />}
      <input
        {...resto}
        ref={ref}
        id={idCampo}
        type={tipo}
        className={`campo-form__entrada${icone ? ' campo-form__entrada--com-icone' : ''} ${mono || NUMERICOS.includes(tipo) ? 't-numero-m' : 't-corpo'}`}
        value={valor}
        onChange={aoMudar ? (ev) => aoMudar(ev.target.value) : undefined}
        placeholder={exemplo}
        disabled={desabilitado}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricoes(idCampo, erro, ajuda, resto['aria-describedby'])}
      />
    </Moldura>
  )
}

export interface OpcaoSelect<T extends string = string> {
  valor: T
  rotulo: string
  desabilitada?: boolean
}

type NativosSelect = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'onChange' | 'disabled' | 'className' | 'children' | 'multiple' | 'size'>

interface PropsCampoSelect<T extends string> extends PropsComuns, NativosSelect {
  valor: T | ''
  aoMudar: (v: T) => void
  opcoes: readonly OpcaoSelect<T>[]
  /** Texto quando nada foi escolhido (valor ''); vira uma opção que não se escolhe de volta. */
  exemplo?: string
  ref?: Ref<HTMLSelectElement>
}

/**
 * Select: o mesmo desenho do campo de texto, com a seta à direita. Usa o <select> nativo: no computador a lista
 * do sistema abre logo abaixo; no celular, o seletor do sistema faz o papel da folha inferior.
 * Para mais de 10 opções, prefira uma lista com busca.
 */
export function CampoSelect<T extends string>({ rotulo, ajuda, erro, desabilitado, plataforma, className, valor, aoMudar, opcoes, exemplo, id, ref, ...resto }: PropsCampoSelect<T>) {
  const gerado = useId()
  const idCampo = id ?? gerado
  // Uma opção com valor '' ("Todas") é escolha de verdade: aí não entra o aviso de nada escolhido.
  const temVazia = opcoes.some((o) => o.valor === '')
  return (
    <Moldura id={idCampo} rotulo={rotulo} ajuda={ajuda} erro={erro} desabilitado={desabilitado} plataforma={plataforma} className={className}>
      <select
        {...resto}
        ref={ref}
        id={idCampo}
        className={`campo-form__entrada campo-form__entrada--select t-corpo${valor === '' && !temVazia ? ' campo-form__entrada--vazio' : ''}`}
        value={valor}
        onChange={(ev) => aoMudar(ev.target.value as T)}
        disabled={desabilitado}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricoes(idCampo, erro, ajuda, resto['aria-describedby'])}
      >
        {!temVazia && (valor === '' || exemplo) && (
          <option value="" disabled hidden>
            {exemplo ?? 'Escolha uma opção'}
          </option>
        )}
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor} disabled={o.desabilitada}>
            {o.rotulo}
          </option>
        ))}
      </select>
      <Icone nome="chevron-baixo" className="campo-form__seta" />
    </Moldura>
  )
}

interface PropsCampoHora extends PropsComuns {
  valor: string
  aoMudar: (v: string) => void
  name?: string
  id?: string
  /** De quantos em quantos minutos (5 = 00, 05, 10…). */
  passoMin?: number
  /** De onde a roleta começa quando o campo está vazio. */
  padrao?: string
  /** 'HH:MM' mais cedo que se pode escolher (ex.: agora, num evento de hoje). */
  minimo?: string
}

/**
 * Hora ('HH:MM'). No celular, um botão com a hora que abre o seletor do Nexus (duas roletas, hora e minuto), no lugar
 * do relógio do sistema; no computador, o campo nativo, que aceita digitar.
 */
export function CampoHora({ rotulo, ajuda, erro, desabilitado, plataforma, className, valor, aoMudar, name, id, passoMin = 5, padrao = '09:00', minimo }: PropsCampoHora) {
  const gerado = useId()
  const idCampo = id ?? gerado
  const [aberto, setAberto] = useState(false)
  if (plataforma !== 'celular')
    return (
      <CampoTexto
        id={idCampo}
        name={name}
        tipo="time"
        rotulo={rotulo}
        ajuda={ajuda}
        erro={erro}
        desabilitado={desabilitado}
        plataforma={plataforma}
        className={className}
        valor={valor}
        aoMudar={aoMudar}
        step={passoMin * 60}
        min={minimo}
      />
    )
  return (
    <Moldura id={idCampo} rotulo={rotulo} ajuda={ajuda} erro={erro} desabilitado={desabilitado} plataforma={plataforma} className={className}>
      <button
        type="button"
        id={idCampo}
        name={name}
        className="campo-form__entrada campo-form__entrada--hora t-numero-m"
        aria-haspopup="dialog"
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricoes(idCampo, erro, ajuda, undefined)}
        disabled={desabilitado}
        onClick={() => setAberto(true)}
      >
        {valor || <span className="campo-form__vazio">--:--</span>}
      </button>
      <Icone nome="relogio" className="campo-form__seta" />
      {aberto && (
        <SeletorHora
          rotulo={rotulo}
          valor={valor || padrao}
          passoMin={passoMin}
          minimo={minimo}
          aoEscolher={(v) => {
            aoMudar(v)
            setAberto(false)
          }}
          aoFechar={() => setAberto(false)}
        />
      )}
    </Moldura>
  )
}
