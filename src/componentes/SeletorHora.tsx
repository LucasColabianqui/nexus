import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Botao } from './Botao'
import { Sobreposicao } from './Sobreposicao'
import './seletor-hora.css'

/** Altura de cada linha da roleta (o encaixe da rolagem usa a mesma medida do CSS). */
const LINHA = 44

interface PropsRoleta {
  rotulo: string
  valores: readonly string[]
  atual: number
  aoMudar: (i: number) => void
}

/**
 * Uma coluna que rola e encaixa (hora ou minuto). A linha do meio é a escolhida. Tocar numa linha leva ela ao meio;
 * no teclado, as setas andam uma linha.
 */
function Roleta({ rotulo, valores, atual, aoMudar }: PropsRoleta) {
  const lista = useRef<HTMLDivElement>(null)
  const parada = useRef<number | undefined>(undefined)
  const atualRef = useRef(atual)
  atualRef.current = atual

  // Abre já na linha escolhida, sem animar.
  useLayoutEffect(() => {
    if (lista.current) lista.current.scrollTop = atual * LINHA
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => () => window.clearTimeout(parada.current), [])

  const irPara = (i: number) => {
    const j = Math.max(0, Math.min(valores.length - 1, i))
    lista.current?.scrollTo({ top: j * LINHA, behavior: 'smooth' })
    if (j !== atualRef.current) aoMudar(j)
  }

  // Quando a rolagem para, a linha do meio vira a escolhida.
  const aoRolar = () => {
    window.clearTimeout(parada.current)
    parada.current = window.setTimeout(() => {
      const el = lista.current
      if (!el) return
      const i = Math.max(0, Math.min(valores.length - 1, Math.round(el.scrollTop / LINHA)))
      if (i !== atualRef.current) aoMudar(i)
    }, 90)
  }

  const teclar = (ev: KeyboardEvent) => {
    const passo = ev.key === 'ArrowDown' ? 1 : ev.key === 'ArrowUp' ? -1 : ev.key === 'PageDown' ? 4 : ev.key === 'PageUp' ? -4 : 0
    if (!passo) return
    ev.preventDefault()
    irPara(atual + passo)
  }

  return (
    <div className="roleta">
      <div
        ref={lista}
        className="roleta__lista"
        role="listbox"
        aria-label={rotulo}
        aria-activedescendant={`${rotulo}-${atual}`}
        tabIndex={0}
        onScroll={aoRolar}
        onKeyDown={teclar}
      >
        {valores.map((v, i) => (
          <div
            key={v}
            id={`${rotulo}-${i}`}
            role="option"
            aria-selected={i === atual}
            className={`roleta__item t-numero-m${i === atual ? ' roleta__item--atual' : ''}`}
            onClick={() => irPara(i)}
          >
            {v}
          </div>
        ))}
      </div>
    </div>
  )
}

const dois = (n: number) => String(n).padStart(2, '0')
const HORAS = Array.from({ length: 24 }, (_, i) => dois(i))

interface Props {
  rotulo: string
  /** 'HH:MM' de onde a roleta começa. */
  valor: string
  /** De quantos em quantos minutos (5 = 00, 05, 10…). */
  passoMin?: number
  aoEscolher: (v: string) => void
  aoFechar: () => void
}

/**
 * O seletor de hora do celular (no lugar do relógio do sistema): hora e minuto em duas roletas que rolam e encaixam,
 * com a hora escolhida grande em cima. "Pronto" confirma; fechar ou "Cancelar" deixa como estava.
 */
export function SeletorHora({ rotulo, valor, passoMin = 5, aoEscolher, aoFechar }: Props) {
  const minutos = Array.from({ length: Math.ceil(60 / passoMin) }, (_, i) => dois(i * passoMin))
  const [h0, m0] = /^\d{2}:\d{2}$/.test(valor) ? valor.split(':').map(Number) : [9, 0]
  const [hora, setHora] = useState(Math.min(23, h0))
  // Um minuto fora do passo (20:07, vindo da captura) começa no mais perto.
  const [minuto, setMinuto] = useState(Math.min(minutos.length - 1, Math.round(m0 / passoMin)))
  const escolhida = `${HORAS[hora]}:${minutos[minuto]}`

  return (
    <Sobreposicao aberto aoFechar={aoFechar} titulo={rotulo} variante="folha" className="seletor-hora">
      <p className="seletor-hora__valor t-numero-g" aria-live="polite">
        {escolhida}
      </p>
      <div className="seletor-hora__roletas">
        <Roleta rotulo="Hora" valores={HORAS} atual={hora} aoMudar={setHora} />
        <span className="seletor-hora__dois-pontos t-numero-g" aria-hidden="true">
          :
        </span>
        <Roleta rotulo="Minuto" valores={minutos} atual={minuto} aoMudar={setMinuto} />
      </div>
      <div className="seletor-hora__acoes">
        <Botao tipo="texto" onClick={aoFechar}>
          Cancelar
        </Botao>
        <Botao tipo="primario" onClick={() => aoEscolher(escolhida)}>
          Pronto
        </Botao>
      </div>
    </Sobreposicao>
  )
}
