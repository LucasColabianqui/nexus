import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Icone } from '../componentes/Icone'
import { agora, horaMin, isoData } from '../dados/formato'
import { useLoja } from '../dados/loja'
import { montarPaleta, type ItemPaleta } from './busca'
import './captura.css'

interface PropsPainel {
  consultaInicial?: string
  celular?: boolean
  aoExecutar: (item: ItemPaleta) => void
  aoFechar: () => void
}

/**
 * Paleta "Buscar ou capturar" (Comando/Paleta): combobox com listbox e aria-activedescendant.
 * O foco fica no campo; ↑ e ↓ movem o item ativo, Enter executa, Esc fecha. O ponteiro também ativa.
 */
export function PaletaPainel({ consultaInicial = '', celular, aoExecutar, aoFechar }: PropsPainel) {
  const { estado } = useLoja()
  const [consulta, setConsulta] = useState(consultaInicial)
  const [ativo, setAtivo] = useState(0)
  const base = useId()
  const conteudo = useMemo(() => {
    const a = agora()
    return montarPaleta(estado, consulta, { data: isoData(a), hora: horaMin(a) })
  }, [estado, consulta])
  const itens = conteudo.itens
  const idx = Math.max(0, Math.min(ativo, itens.length - 1))
  const atual = itens[idx]
  const idItem = (it: ItemPaleta) => `${base}-${it.id}`
  const idLista = `${base}-lista`

  // O item ativo fica sempre visível na lista.
  useEffect(() => {
    if (atual) document.getElementById(`${base}-${atual.id}`)?.scrollIntoView?.({ block: 'nearest' })
  }, [atual, base])

  const aoTeclar = (ev: KeyboardEvent<HTMLInputElement>) => {
    if (ev.nativeEvent.isComposing) return
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault()
      if (itens.length) setAtivo((idx + (ev.key === 'ArrowDown' ? 1 : -1) + itens.length) % itens.length)
    } else if (ev.key === 'Enter') {
      ev.preventDefault()
      if (atual) aoExecutar(atual)
    } else if (ev.key === 'Escape') {
      // Esc é tratado aqui (e não no "cancel" do <dialog>) para fechar sempre do mesmo jeito.
      ev.preventDefault()
      ev.stopPropagation()
      aoFechar()
    }
  }

  const anuncio = !conteudo.consulta
    ? ''
    : conteudo.semResultados
      ? `Nada encontrado para “${conteudo.consulta}”.`
      : `${conteudo.resultados} ${conteudo.resultados === 1 ? 'resultado' : 'resultados'}.`

  return (
    <div className="paleta__painel">
      <div className="paleta__busca">
        <Icone nome="busca" className="texto-2" />
        <input
          className="paleta__campo t-corpo"
          role="combobox"
          aria-expanded="true"
          aria-controls={idLista}
          aria-autocomplete="list"
          aria-activedescendant={atual ? idItem(atual) : undefined}
          aria-label="Buscar ou capturar"
          aria-keyshortcuts="Control+K Meta+K"
          placeholder="Buscar ou capturar"
          autoComplete="off"
          spellCheck={false}
          value={consulta}
          onChange={(ev) => {
            setConsulta(ev.target.value)
            setAtivo(0)
          }}
          onKeyDown={aoTeclar}
        />
        <button type="button" className="paleta__fechar" aria-label="Fechar" title="Fechar (Esc)" onClick={aoFechar}>
          <kbd className="tecla t-numero-p">Esc</kbd>
        </button>
      </div>

      {conteudo.semResultados && <p className="paleta__vazio t-corpo">Nada encontrado para “{conteudo.consulta}”.</p>}

      <div className="paleta__lista" id={idLista} role="listbox" aria-label={conteudo.consulta ? 'Resultados e ações' : 'Ações rápidas e recentes'}>
        {conteudo.grupos.map((g) => (
          <div key={g.id} role="group" aria-label={g.contagem !== undefined ? `${g.rotulo}, ${g.contagem}` : g.rotulo}>
            <div className="paleta__grupo" aria-hidden="true">
              <span className="t-legenda">{g.rotulo}</span>
              {g.contagem !== undefined && <span className="t-numero-p">{g.contagem}</span>}
            </div>
            {g.itens.map((it) => {
              const i = itens.indexOf(it)
              const eAtivo = i === idx
              return (
                <div
                  key={it.id}
                  id={idItem(it)}
                  role="option"
                  aria-selected={eAtivo}
                  className={`comando-item${eAtivo ? ' comando-item--ativo' : ''}`}
                  onMouseMove={() => {
                    if (!eAtivo) setAtivo(i)
                  }}
                  // Mantém o foco no campo ao clicar.
                  onMouseDown={(ev) => ev.preventDefault()}
                  onClick={() => aoExecutar(it)}
                >
                  <Icone nome={it.icone} className="comando-item__icone" />
                  <span className="comando-item__textos">
                    <span className={`comando-item__titulo ${eAtivo ? 't-rotulo' : 't-corpo'}`}>{it.titulo}</span>
                    {it.contexto && <span className="comando-item__contexto t-corpo-pequeno">{it.contexto}</span>}
                  </span>
                  {eAtivo && !celular && (
                    <kbd className="tecla t-numero-p" aria-hidden="true">
                      Enter
                    </kbd>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>

      {!celular && (
        <div className="paleta__rodape" aria-hidden="true">
          <span className="dica">
            <kbd className="tecla t-numero-p">↑</kbd>
            <kbd className="tecla t-numero-p">↓</kbd>
            <span className="t-legenda">navegar</span>
          </span>
          <span className="dica">
            <kbd className="tecla t-numero-p">Enter</kbd>
            <span className="t-legenda">abrir</span>
          </span>
          <span className="dica">
            <kbd className="tecla t-numero-p">Esc</kbd>
            <span className="t-legenda">fechar</span>
          </span>
        </div>
      )}

      <p className="visualmente-oculto" role="status">
        {anuncio}
      </p>
    </div>
  )
}

/** Abre o <dialog> como modal (o foco fica preso nele). Sem showModal (jsdom), só marca como aberto. */
export function abrirModal(d: HTMLDialogElement) {
  if (d.open) return
  if (typeof d.showModal === 'function') d.showModal()
  else d.setAttribute('open', '')
}

interface PropsDialogo extends PropsPainel {
  celular: boolean
}

/** A paleta sobre o véu. Montada só enquanto aberta; ao fechar, a CapturaGlobal devolve o foco a quem abriu. */
export function DialogoPaleta({ celular, ...resto }: PropsDialogo) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    abrirModal(d)
    d.querySelector<HTMLInputElement>('input')?.focus()
  }, [])

  return (
    <dialog
      ref={ref}
      className={`paleta${celular ? ' paleta--celular' : ''}`}
      aria-label="Buscar ou capturar"
      onCancel={(ev) => {
        ev.preventDefault()
        resto.aoFechar()
      }}
      // Se o navegador fechar sozinho (ex.: Esc repetido), a loja acompanha.
      onClose={resto.aoFechar}
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) resto.aoFechar()
      }}
    >
      <PaletaPainel celular={celular} {...resto} />
    </dialog>
  )
}
