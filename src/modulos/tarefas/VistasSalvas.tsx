import { useState, type FormEvent } from 'react'
import { Botao, BotaoIcone } from '../../componentes/Botao'
import { CampoTexto } from '../../componentes/Campos'
import { Icone } from '../../componentes/Icone'
import { Sobreposicao } from '../../componentes/Sobreposicao'
import { novoId } from '../../dados/formato'
import { useLoja } from '../../dados/loja'
import type { VistaSalva } from '../../dados/tarefas'
import { CHAVES, filtrosDaUrl, filtrosParaUrl, rotuloDoChip, temFiltro, type Filtros } from './dados'
import { Menu, type GrupoMenu, type ItemMenu } from './Menu'

type Vista = VistaSalva['vista']
const NOME_VISTA: Record<Vista, string> = { hoje: 'Hoje', kanban: 'Kanban', calendario: 'Calendário', lista: 'Lista' }
/** Quantas vistas cabem (o menu continua curto). */
export const MAXIMO_VISTAS = 20

const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** "Site da padaria · Alta · Esta semana": os valores dos filtros ligados, na ordem dos chips. */
export function descricaoDosFiltros(f: Filtros): string {
  return CHAVES.filter((c) => f[c] !== undefined)
    .map((c) => maiuscula(rotuloDoChip(c, f[c]).split(': ').slice(1).join(': ')))
    .join(' · ')
}

interface Props {
  /** A aba de agora e os filtros ligados: o que "Salvar esta vista" guarda. */
  vista: Vista
  filtros: Filtros
  /** Abrir uma vista salva: a aba e os filtros dela. */
  aoAbrir: (v: VistaSalva) => void
}

/**
 * Vistas salvas de Tarefas: o botão do cabeçalho abre um menu com as vistas (a de agora marcada), "Salvar esta vista…"
 * (com algum filtro ligado) e "Renomear ou excluir…". Salvar pede um nome (sugere os filtros) e tem Desfazer; excluir
 * também. As vistas ficam nos dados (vão no backup).
 */
export function VistasSalvas({ vista, filtros, aoAbrir }: Props) {
  const { estado, despachar } = useLoja()
  const vistas = estado.tarefas.vistas ?? []
  const [salvando, setSalvando] = useState(false)
  const [gerenciando, setGerenciando] = useState(false)
  const atual = filtrosParaUrl(filtros)
  const podeSalvar = vista !== 'hoje' && temFiltro(filtros)

  const toast = (mensagem: string, desfazer?: Parameters<typeof despachar>[0]) =>
    despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), tom: 'sucesso', mensagem, acao: desfazer ? { rotulo: 'Desfazer', despachar: desfazer } : undefined } })

  const grupos: GrupoMenu[] = []
  if (vistas.length) {
    grupos.push({
      titulo: 'Suas vistas',
      itens: vistas.map((v) => {
        const descricao = descricaoDosFiltros(filtrosDaUrl(v.filtros))
        return { id: v.id, rotulo: v.nome, nota: descricao ? `${NOME_VISTA[v.vista]} · ${descricao}` : NOME_VISTA[v.vista], marcado: v.vista === vista && v.filtros === atual, aoEscolher: () => aoAbrir(v) }
      }),
    })
  }
  const acoes: ItemMenu[] = [
    {
      id: 'salvar',
      rotulo: 'Salvar esta vista…',
      icone: 'mais',
      desabilitado: !podeSalvar,
      nota: podeSalvar ? undefined : vista === 'hoje' ? 'A aba Hoje não usa filtros' : 'Ligue um filtro para salvar',
      aoEscolher: () => setSalvando(true),
    },
  ]
  if (vistas.length) acoes.push({ id: 'gerenciar', rotulo: 'Renomear ou excluir…', icone: 'lapis', aoEscolher: () => setGerenciando(true) })
  grupos.push({ itens: acoes })

  const salvar = (nome: string) => {
    const v: VistaSalva = { id: novoId('vista'), nome, vista, filtros: atual }
    despachar({ tipo: 'tarefas/salvarVista', vista: v })
    toast(`Vista “${nome}” salva.`, { tipo: 'tarefas/excluirVista', id: v.id })
    setSalvando(false)
  }
  const excluir = (v: VistaSalva) => {
    const posicao = vistas.findIndex((x) => x.id === v.id)
    despachar({ tipo: 'tarefas/excluirVista', id: v.id })
    toast(`Vista “${v.nome}” excluída.`, { tipo: 'tarefas/salvarVista', vista: v, posicao })
    if (vistas.length === 1) setGerenciando(false)
  }

  return (
    <>
      <Menu
        rotulo="Vistas salvas"
        alinhar="fim"
        grupos={grupos}
        gatilho={(p) => (
          <button type="button" className="botao botao--secundario t-rotulo" {...p}>
            <Icone nome="chevron-baixo" />
            Vistas salvas
          </button>
        )}
      />
      {salvando && (
        <DialogoSalvar
          sugestao={descricaoDosFiltros(filtros)}
          detalhe={`${NOME_VISTA[vista]} · ${descricaoDosFiltros(filtros)}`}
          nomes={vistas.map((v) => v.nome)}
          cheio={vistas.length >= MAXIMO_VISTAS}
          aoSalvar={salvar}
          aoFechar={() => setSalvando(false)}
        />
      )}
      {gerenciando && (
        <DialogoGerenciar
          vistas={vistas}
          aoRenomear={(id, nome) => despachar({ tipo: 'tarefas/renomearVista', id, nome })}
          aoExcluir={excluir}
          aoFechar={() => setGerenciando(false)}
        />
      )}
    </>
  )
}

function DialogoSalvar({
  sugestao,
  detalhe,
  nomes,
  cheio,
  aoSalvar,
  aoFechar,
}: {
  sugestao: string
  detalhe: string
  nomes: string[]
  cheio: boolean
  aoSalvar: (nome: string) => void
  aoFechar: () => void
}) {
  const [nome, setNome] = useState(sugestao)
  const [erro, setErro] = useState<string>()
  const enviar = (ev: FormEvent) => {
    ev.preventDefault()
    const n = nome.trim()
    if (cheio) return setErro(`Você já tem ${MAXIMO_VISTAS} vistas. Exclua uma para salvar outra.`)
    if (!n) return setErro('Dê um nome à vista.')
    if (nomes.some((x) => x.toLowerCase() === n.toLowerCase())) return setErro('Já existe uma vista com esse nome.')
    aoSalvar(n)
  }
  return (
    <Sobreposicao aberto aoFechar={aoFechar} titulo="Salvar vista" variante="modal" largura={440}>
      <form className="vistas-salvas__form" onSubmit={enviar}>
        <CampoTexto
          rotulo="Nome da vista"
          ajuda={detalhe}
          erro={erro}
          valor={nome}
          aoMudar={(v) => {
            setNome(v)
            setErro(undefined)
          }}
          maxLength={40}
          autoFocus
        />
        <div className="vistas-salvas__acoes">
          <Botao tipo="secundario" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao tipo="primario" icone="visto" type="submit">
            Salvar vista
          </Botao>
        </div>
      </form>
    </Sobreposicao>
  )
}

function DialogoGerenciar({
  vistas,
  aoRenomear,
  aoExcluir,
  aoFechar,
}: {
  vistas: VistaSalva[]
  aoRenomear: (id: string, nome: string) => void
  aoExcluir: (v: VistaSalva) => void
  aoFechar: () => void
}) {
  return (
    <Sobreposicao aberto aoFechar={aoFechar} titulo="Vistas salvas" variante="modal" largura={480}>
      <ul className="vistas-salvas__lista">
        {vistas.map((v) => (
          <LinhaVista key={v.id} vista={v} outros={vistas.filter((x) => x.id !== v.id).map((x) => x.nome)} aoRenomear={aoRenomear} aoExcluir={aoExcluir} />
        ))}
      </ul>
      <div className="vistas-salvas__acoes">
        <Botao tipo="primario" onClick={aoFechar}>
          Pronto
        </Botao>
      </div>
    </Sobreposicao>
  )
}

/** Uma vista no "Renomear ou excluir": o nome editável (vale ao sair do campo ou com Enter) e a lixeira. */
function LinhaVista({ vista: v, outros, aoRenomear, aoExcluir }: { vista: VistaSalva; outros: string[]; aoRenomear: (id: string, nome: string) => void; aoExcluir: (v: VistaSalva) => void }) {
  const [nome, setNome] = useState(v.nome)
  const [erro, setErro] = useState<string>()
  const aplicar = () => {
    const n = nome.trim()
    if (n === v.nome) return setErro(undefined)
    if (!n) return setErro('O nome não pode ficar vazio.')
    if (outros.some((x) => x.toLowerCase() === n.toLowerCase())) return setErro('Já existe uma vista com esse nome.')
    setErro(undefined)
    aoRenomear(v.id, n)
  }
  const descricao = descricaoDosFiltros(filtrosDaUrl(v.filtros))
  return (
    <li className="vistas-salvas__linha">
      <CampoTexto
        rotulo={`Nome da vista ${v.nome}`}
        ajuda={descricao ? `${NOME_VISTA[v.vista]} · ${descricao}` : NOME_VISTA[v.vista]}
        erro={erro}
        valor={nome}
        aoMudar={setNome}
        maxLength={40}
        onBlur={aplicar}
        onKeyDown={(ev) => {
          if (ev.key === 'Enter') {
            ev.preventDefault()
            aplicar()
          }
        }}
      />
      <BotaoIcone icone="lixeira" rotulo={`Excluir a vista ${v.nome}`} onClick={() => aoExcluir(v)} />
    </li>
  )
}
