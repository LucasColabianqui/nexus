import { useState, type FormEvent } from 'react'
import { Botao } from '../../componentes/Botao'
import { CampoHora, CampoTexto } from '../../componentes/Campos'
import { Toggle } from '../../componentes/Escolha'
import { Icone } from '../../componentes/Icone'
import type { Plataforma } from '../../componentes/plataforma'
import { paraHhmm, paraMinutos } from '../../dados/formato'
import { dataValida } from './agendaDados'

export interface ValoresEvento {
  titulo: string
  data: string
  inicio: string
  fim: string
  /** Com hora do fim? Desligado (o padrão do evento novo): o evento fica só com a hora de início. */
  comFim: boolean
  local: string
}

type Erros = Partial<Record<keyof ValoresEvento, string>>

const HORA = /^\d{2}:\d{2}$/

/** Agora: o evento novo não pode ficar no passado. */
export interface Agora {
  data: string
  /** 'HH:MM' */
  hora: string
}

/** O que impede de salvar, campo a campo (vazio = pode salvar). Com `agora`, não aceita dia nem hora que já passou. */
export function validarEvento(v: ValoresEvento, agora?: Agora): Erros {
  const erros: Erros = {}
  if (!v.titulo.trim()) erros.titulo = 'Escreva o nome do evento.'
  if (!dataValida(v.data)) erros.data = 'Escolha o dia do evento.'
  else if (agora && v.data < agora.data) erros.data = 'Esse dia já passou. Escolha hoje ou um dia depois.'
  if (!HORA.test(v.inicio)) erros.inicio = 'Escolha a hora de início.'
  else if (agora && v.data === agora.data && v.inicio < agora.hora) erros.inicio = `Essa hora já passou (agora são ${agora.hora}).`
  if (v.comFim) {
    if (!HORA.test(v.fim)) erros.fim = 'Escolha a hora do fim.'
    else if (HORA.test(v.inicio) && paraMinutos(v.fim) <= paraMinutos(v.inicio)) erros.fim = 'O fim precisa ser depois do início.'
  }
  return erros
}

interface Props {
  inicial: ValoresEvento
  /** Criar (Novo evento) ou editar um evento do Nexus. */
  modo: 'criar' | 'editar'
  plataforma: Plataforma
  aoSalvar: (v: ValoresEvento) => void
  aoCancelar: () => void
  /** Mostra os erros desde o começo (vitrine). */
  validarAoAbrir?: boolean
  /** Foco no nome ao abrir (padrão); a vitrine desliga para não rolar a página. */
  focoInicial?: boolean
  /** O evento novo começa de agora em diante: o dia e a hora não aceitam o passado. */
  agora?: Agora
}

/**
 * Formulário de evento do Nexus. Na v1 o Google Calendar é só leitura: o evento fica só no Nexus (origem 'nexus').
 * Os erros aparecem ao tentar salvar, cada um no seu campo, e o foco vai para o primeiro.
 */
export function FormEvento({ inicial, modo, plataforma, aoSalvar, aoCancelar, validarAoAbrir = false, focoInicial = true, agora }: Props) {
  const [v, setV] = useState(inicial)
  const [tentou, setTentou] = useState(validarAoAbrir)
  const erros = tentou ? validarEvento(v, agora) : {}
  const minimoInicio = agora && v.data === agora.data ? agora.hora : undefined
  const mudar = (campo: 'titulo' | 'data' | 'inicio' | 'fim' | 'local') => (valor: string) => setV((x) => ({ ...x, [campo]: valor }))
  // Ligando o fim: se ele não estiver depois do início, sugere 1 h depois.
  const alternarFim = (comFim: boolean) =>
    setV((x) => {
      if (!comFim || !HORA.test(x.inicio) || (HORA.test(x.fim) && paraMinutos(x.fim) > paraMinutos(x.inicio))) return { ...x, comFim }
      return { ...x, comFim, fim: paraHhmm(Math.min(paraMinutos(x.inicio) + 60, 23 * 60 + 55)) }
    })
  const celular = plataforma === 'celular'

  const enviar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    const e = validarEvento(v, agora)
    if (Object.keys(e).length) {
      setTentou(true)
      const primeiro = (['titulo', 'data', 'inicio', 'fim'] as const).find((k) => e[k])
      ev.currentTarget.querySelector<HTMLInputElement>(`[name="${primeiro}"]`)?.focus()
      return
    }
    aoSalvar({ ...v, titulo: v.titulo.trim(), local: v.local.trim() })
  }

  return (
    <form className="form-evento" onSubmit={enviar} noValidate>
      <p className="form-evento__nota t-corpo-pequeno texto-2">
        <Icone nome="info" tamanho={16} />
        <span>Fica só no Nexus. Criar e mudar eventos no Google Calendar chega na v1.1.</span>
      </p>
      <CampoTexto name="titulo" rotulo="Nome do evento" exemplo="Ex.: Dentista" valor={v.titulo} aoMudar={mudar('titulo')} erro={erros.titulo} plataforma={plataforma} autoFocus={focoInicial} />
      <CampoTexto name="data" tipo="date" rotulo="Dia" valor={v.data} aoMudar={mudar('data')} erro={erros.data} plataforma={plataforma} min={agora?.data} />
      <div className={`form-evento__horas${v.comFim ? '' : ' form-evento__horas--so-inicio'}`}>
        <CampoHora name="inicio" rotulo="Início" valor={v.inicio} aoMudar={mudar('inicio')} erro={erros.inicio} plataforma={plataforma} minimo={minimoInicio} />
        {v.comFim && <CampoHora name="fim" rotulo="Fim" valor={v.fim} aoMudar={mudar('fim')} erro={erros.fim} plataforma={plataforma} padrao={v.inicio} />}
      </div>
      <Toggle rotulo="Definir hora do fim" ligado={v.comFim} aoAlternar={alternarFim} ajuda={v.comFim ? undefined : 'Desligado, o evento fica só com a hora de início.'} />
      <CampoTexto name="local" rotulo="Onde (opcional)" exemplo="Ex.: Sala B12" valor={v.local} aoMudar={mudar('local')} plataforma={plataforma} />
      <div className={`form-evento__acoes${celular ? ' form-evento__acoes--celular' : ''}`}>
        <Botao tipo="texto" onClick={aoCancelar}>
          Cancelar
        </Botao>
        <Botao tipo="primario" type="submit" icone={modo === 'criar' ? 'mais' : 'visto'}>
          {modo === 'criar' ? 'Criar evento' : 'Salvar'}
        </Botao>
      </div>
    </form>
  )
}
