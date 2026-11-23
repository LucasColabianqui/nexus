import { useEffect, useId, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { Aviso } from '../../../componentes/Aviso'
import { Botao, BotaoIcone } from '../../../componentes/Botao'
import { CampoSelect, CampoTexto } from '../../../componentes/Campos'
import { Chip } from '../../../componentes/Escolha'
import { EstadoVazio } from '../../../componentes/Estados'
import { Icone } from '../../../componentes/Icone'
import { Secao } from '../../../componentes/Lista'
import type { Plataforma } from '../../../componentes/plataforma'
import { Segmentado } from '../../../componentes/Segmentado'
import { Sobreposicao } from '../../../componentes/Sobreposicao'
import type { Acao } from '../../../dados/acoes'
import type { Materia } from '../../../dados/estudos'
import { adicionarDias, agora, dataCurta, dataMedia, isoData, momento, novoId } from '../../../dados/formato'
import { useLoja } from '../../../dados/loja'
import {
  familiaDe,
  ICONE_FAMILIA,
  organizados,
  paraOrganizar,
  rotuloTipo,
  tamanhoLegivel,
  TIPOS_MATERIAL,
  type Material,
  type TipoMaterial,
} from '../../../dados/materiais'
import { cofre, espacoNoNavegador, marcarParaApagar, pedirArmazenamentoPersistente } from './cofre'
import { ACEITOS, aceito, lerDetalhes, LIMITE_BYTES } from './ler'
import { aulaNoInstante, palavras, sugerirMaterias, tipoProvavel, vocabulario, type Sugestao } from './sugerir'
import { consultarEstadoIa, iaPermitida } from '../../../assistente/ia/cliente'
import { pedirSugestaoMaterial } from '../../../assistente/ia/materiais'
import { estalo, sairAntes } from '../../../componentes/movimento'
import './materiais.css'

type Agrupar = 'materia' | 'data'

interface Props {
  plataforma: Plataforma
  /**
   * O que veio na rota (#/estudos/materiais/<id>): uma matéria (da aba Matérias: a lista abre filtrada) ou um material
   * (da busca do Ctrl K: abre o detalhe dele).
   */
  materiaInicial?: string
}

const toast = (despachar: (a: Acao) => void, mensagem: string, desfazer?: Acao, tom: 'sucesso' | 'neutro' | 'perigo' = 'sucesso') =>
  despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), mensagem, tom, acao: desfazer ? { rotulo: 'Desfazer', despachar: desfazer } : undefined } })

const plural = (n: number, um: string, varios: string) => (n === 1 ? `1 ${um}` : `${n} ${varios}`)

/** O dia que organiza o material na linha do tempo: o da aula, senão o do envio. */
const diaDo = (m: Material) => m.dataAula ?? isoData(new Date(m.enviadoEm))

/**
 * Aba Materiais de Estudos (docs/PLANO-MATERIAIS.md): enviar (botão, arrastar e soltar, colar), a fila "Para
 * organizar" com as sugestões de matéria e a lista organizada, com busca e filtros. Os arquivos ficam no navegador.
 */
export function AbaMateriais({ plataforma, materiaInicial }: Props) {
  const { estado, despachar } = useLoja()
  const s = estado.estudos
  const materiais = useMemo(() => s.materiais ?? [], [s.materiais])
  const celular = plataforma === 'celular'
  const [enviando, setEnviando] = useState<string[]>([])
  /** Materiais que a IA está lendo agora (ids). */
  const [lendoIa, setLendoIa] = useState<string[]>([])
  const [erros, setErros] = useState<string[]>([])
  const [arrastando, setArrastando] = useState(false)
  const [aberto, setAberto] = useState<string | null>(null)
  const [espaco, setEspaco] = useState<{ usado: number; total: number } | null>(null)
  const entrada = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let vivo = true
    void espacoNoNavegador().then((e) => vivo && setEspaco(e))
    return () => {
      vivo = false
    }
  }, [materiais.length])

  /**
   * A IA sugere a matéria dos que acabaram de chegar, um por vez: só com a IA ligada no servidor e com "Notas e estudos"
   * liberado em Configurações > Assistente. Vai só o nome, o trecho do texto e as matérias (nunca o arquivo).
   */
  const perguntarIa = async (novos: Material[]) => {
    if (!iaPermitida() || !estado.config.assistente.lerNotasEstudos || !s.materias.length) return
    if (!(await consultarEstadoIa()).ativa) return
    const materias = s.materias.map(({ id, nome }) => ({ id, nome }))
    for (const m of novos) {
      // Sem texto e com um nome sem palavras ("IMG_2031.jpg"), a IA não tem o que ler.
      if (!m.trecho && !palavras(m.nome).length) continue
      setLendoIa((xs) => [...xs, m.id])
      const r = await pedirSugestaoMaterial({ nome: m.nome, trecho: m.trecho, materias })
      setLendoIa((xs) => xs.filter((x) => x !== m.id))
      if (r?.materiaId) despachar({ tipo: 'estudos/editarMaterial', id: m.id, mudancas: { sugestaoIA: { materiaId: r.materiaId, ...(r.assunto ? { assunto: r.assunto } : {}) } } })
    }
  }

  const enviar = async (arquivos: File[]) => {
    if (!arquivos.length) return
    pedirArmazenamentoPersistente()
    const novosErros: string[] = []
    const novos: Material[] = []
    for (const f of arquivos) {
      if (!aceito(f)) {
        novosErros.push(`“${f.name}”: formato não aceito. Envie imagens, PDF, documentos, apresentações, planilhas ou texto.`)
        continue
      }
      if (f.size > LIMITE_BYTES) {
        novosErros.push(`“${f.name}” tem ${tamanhoLegivel(f.size)}: o limite é 25 MB por arquivo.`)
        continue
      }
      const id = novoId('mat')
      setEnviando((xs) => [...xs, f.name])
      try {
        await cofre().guardar(id, f)
        const { criadoEm, trecho } = await lerDetalhes(f)
        const naAula = !!criadoEm && !!aulaNoInstante(s.materias, estado.agenda.eventos, Date.parse(criadoEm))
        novos.push({ id, nome: f.name, mime: f.type, tamanho: f.size, enviadoEm: momento(), criadoEm, trecho, tipo: tipoProvavel({ nome: f.name, mime: f.type }, naAula) })
      } catch (e) {
        const cheio = e instanceof DOMException && e.name === 'QuotaExceededError'
        novosErros.push(
          cheio
            ? `“${f.name}” não coube: o espaço deste navegador acabou. Apague materiais que não usa mais e tente de novo.`
            : `Não deu para guardar “${f.name}” neste navegador. Tente de novo.`,
        )
      } finally {
        setEnviando((xs) => {
          const i = xs.indexOf(f.name)
          return i < 0 ? xs : [...xs.slice(0, i), ...xs.slice(i + 1)]
        })
      }
    }
    setErros((xs) => [...xs, ...novosErros])
    if (novos.length) {
      despachar({ tipo: 'estudos/adicionarMateriais', materiais: novos })
      toast(despachar, `${plural(novos.length, 'material enviado', 'materiais enviados')}: confira a matéria em Para organizar.`)
      void perguntarIa(novos)
    }
  }

  // Colar (Ctrl V) uma captura de tela ou um arquivo copiado, fora dos campos de texto.
  const enviarRef = useRef(enviar)
  enviarRef.current = enviar
  useEffect(() => {
    const colar = (ev: ClipboardEvent) => {
      const alvo = ev.target as HTMLElement | null
      if (alvo?.closest('input, textarea, [contenteditable="true"], dialog')) return
      const arquivos = [...(ev.clipboardData?.files ?? [])]
      if (!arquivos.length) return
      ev.preventDefault()
      void enviarRef.current(arquivos.map((f, i) => (f.name && f.name !== 'image.png' ? f : new File([f], `captura-${isoData()}-${i + 1}.${f.type.split('/')[1] || 'png'}`, { type: f.type, lastModified: Date.now() }))))
    }
    document.addEventListener('paste', colar)
    return () => document.removeEventListener('paste', colar)
  }, [])

  const soltar = (ev: DragEvent) => {
    ev.preventDefault()
    setArrastando(false)
    void enviar([...ev.dataTransfer.files])
  }
  const sobre = (ev: DragEvent) => {
    if (![...ev.dataTransfer.types].includes('Files')) return
    ev.preventDefault()
    setArrastando(true)
  }

  // Veio um material na rota (busca do Ctrl K): abre o detalhe, com a lista filtrada pela matéria dele.
  const doLink = materiais.find((m) => m.id === materiaInicial)
  useEffect(() => {
    if (doLink) setAberto(doLink.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doLink?.id])
  const filtroInicial = doLink ? doLink.materiaId : materiaInicial

  const fila = paraOrganizar(materiais)
  const lista = organizados(materiais)
  const materialAberto = materiais.find((m) => m.id === aberto)

  const apagar = (m: Material) => {
    const indice = materiais.findIndex((x) => x.id === m.id)
    despachar({ tipo: 'estudos/removerMaterial', id: m.id })
    marcarParaApagar([m.id])
    toast(despachar, `“${m.nome}” apagado.`, { tipo: 'estudos/restaurarMaterial', material: m, indice }, 'neutro')
  }

  return (
    <div
      className={`materiais${arrastando ? ' materiais--arrastando' : ''}`}
      onDragOver={sobre}
      onDragLeave={(ev) => {
        if (!ev.currentTarget.contains(ev.relatedTarget as Node)) setArrastando(false)
      }}
      onDrop={soltar}
    >
      <input
        ref={entrada}
        type="file"
        multiple
        accept={ACEITOS}
        className="visualmente-oculto"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(ev) => {
          const arquivos = [...(ev.target.files ?? [])]
          ev.target.value = ''
          void enviar(arquivos)
        }}
      />

      <section className="materiais__envio" aria-label="Enviar materiais">
        <Icone nome="anexo" className="materiais__envio-icone" />
        <div className="materiais__envio-texto">
          <p className="t-corpo-forte">{celular ? 'Tire uma foto do quadro ou envie arquivos' : 'Arraste arquivos para cá, cole uma imagem ou envie'}</p>
          <p className="t-corpo-pequeno texto-2">Fotos, PDF, slides, documentos e planilhas, até 25 MB cada. O Nexus sugere a matéria.</p>
        </div>
        <Botao tipo="primario" icone="mais" onClick={() => entrada.current?.click()} carregando={enviando.length > 0}>
          Enviar materiais
        </Botao>
      </section>

      {enviando.length > 0 && (
        <p className="materiais__enviando t-corpo-pequeno texto-2" role="status">
          Guardando {enviando.length === 1 ? `“${enviando[0]}”` : `${enviando.length} arquivos`}…
        </p>
      )}
      {erros.length > 0 && (
        <Aviso
          tom="perigo"
          titulo={erros.length === 1 ? 'Um arquivo não foi enviado' : `${erros.length} arquivos não foram enviados`}
          descricao={erros.join(' ')}
          aoFechar={() => setErros([])}
          rotuloFechar="Fechar o aviso dos arquivos"
        />
      )}

      {!materiais.length ? (
        <EstadoVazio
          tipo="vazio"
          titulo="Nenhum material ainda"
          descricao="Guarde aqui as fotos do quadro, os slides, as listas e as provas antigas. O Nexus sugere a matéria pelo horário da aula na Agenda, pelo nome e pelo texto do arquivo."
          acao="Enviar materiais"
          aoAgir={() => entrada.current?.click()}
        />
      ) : (
        <>
          {fila.length > 0 && <FilaOrganizar fila={fila} lendoIa={lendoIa} plataforma={plataforma} aoAbrir={setAberto} aoApagar={apagar} />}
          <ListaOrganizada lista={lista} materias={s.materias} plataforma={plataforma} materiaInicial={filtroInicial} aoAbrir={setAberto} />
        </>
      )}

      <p className="materiais__espaco t-legenda texto-2">
        <Icone nome="info" tamanho={16} />
        Os arquivos ficam guardados neste navegador{espaco ? ` (${tamanhoLegivel(espaco.usado)} usados de ${tamanhoLegivel(espaco.total)})` : ''} e não entram no
        backup de “Exportar tudo”, que leva só os dados de cada material.
      </p>

      <DetalheMaterial material={materialAberto} materias={s.materias} plataforma={plataforma} aoFechar={() => setAberto(null)} aoApagar={apagar} />
    </div>
  )
}

// ---------------------------------------------------------------- fila "Para organizar"

function useSugestoes(fila: Material[]): Map<string, Sugestao[]> {
  const { estado } = useLoja()
  const s = estado.estudos
  const eventos = estado.agenda.eventos
  return useMemo(() => {
    const entrada = { materias: s.materias, eventos, vocabulario: vocabulario(s) }
    return new Map(fila.map((m) => [m.id, sugerirMaterias(m, entrada)]))
  }, [fila, s, eventos])
}

interface PropsFila {
  fila: Material[]
  lendoIa: string[]
  plataforma: Plataforma
  aoAbrir: (id: string) => void
  aoApagar: (m: Material) => void
}

function FilaOrganizar({ fila, lendoIa, plataforma, aoAbrir, aoApagar }: PropsFila) {
  const { estado, despachar } = useLoja()
  const sugestoes = useSugestoes(fila)
  const comSugestao = fila.filter((m) => sugestoes.get(m.id)?.length)

  const aceitarTodas = () => {
    const itens = comSugestao.map((m) => {
      const top = sugestoes.get(m.id)![0]
      return { id: m.id, materiaId: top.materiaId, dataAula: m.dataAula ?? top.dataAula, assunto: m.assunto ?? top.assunto, tipo: m.tipo }
    })
    const voltar: Acao = {
      tipo: 'sistema/lote',
      acoes: comSugestao.map((m) => ({ tipo: 'estudos/editarMaterial', id: m.id, mudancas: { materiaId: undefined, dataAula: m.dataAula, assunto: m.assunto, tipo: m.tipo } })),
    }
    despachar({ tipo: 'estudos/organizarMateriais', itens })
    toast(despachar, `${plural(itens.length, 'material organizado', 'materiais organizados')} pelas sugestões.`, voltar)
  }

  return (
    <section className="estudos__secao" aria-labelledby="secao-organizar">
      <Secao id="secao-organizar" titulo="Para organizar" contagem={String(fila.length)} />
      <p className="t-corpo-pequeno texto-2 materiais__explica">Confira a matéria sugerida e organize. Nada é arquivado sem você confirmar.</p>
      {comSugestao.length >= 2 && (
        <Botao tipo="secundario" icone="visto" className="materiais__aceitar-todas" onClick={aceitarTodas}>
          Aceitar as {comSugestao.length} sugestões
        </Botao>
      )}
      <ul className="materiais__fila">
        {fila.map((m) => (
          <ItemOrganizar
            key={m.id}
            material={m}
            sugestoes={sugestoes.get(m.id) ?? []}
            lendoIa={lendoIa.includes(m.id)}
            materias={estado.estudos.materias}
            plataforma={plataforma}
            aoAbrir={() => aoAbrir(m.id)}
            aoApagar={() => aoApagar(m)}
          />
        ))}
      </ul>
    </section>
  )
}

interface PropsItem {
  material: Material
  sugestoes: Sugestao[]
  lendoIa: boolean
  materias: Materia[]
  plataforma: Plataforma
  aoAbrir: () => void
  aoApagar: () => void
}

function ItemOrganizar({ material: m, sugestoes, lendoIa, materias, plataforma, aoAbrir, aoApagar }: PropsItem) {
  const { despachar } = useLoja()
  const idTitulo = useId()
  const primeira = sugestoes[0]
  const [materiaId, setMateriaId] = useState(primeira?.materiaId ?? '')
  const [dataAula, setDataAula] = useState(m.dataAula ?? primeira?.dataAula ?? '')
  const [tipo, setTipo] = useState<TipoMaterial>(m.tipo)
  const [assunto, setAssunto] = useState(m.assunto ?? primeira?.assunto ?? '')
  const [erro, setErro] = useState<string>()
  const mexeu = useRef({ data: false, assunto: false })

  // A primeira sugestão pode chegar depois (a IA responde, outra matéria foi criada): entra se nada foi escolhido.
  useEffect(() => {
    if (!materiaId && primeira) escolher(primeira.materiaId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primeira?.materiaId])

  // O assunto que a IA trouxe depois entra se a pessoa ainda não escreveu um.
  useEffect(() => {
    if (primeira?.assunto && primeira.materiaId === materiaId && !mexeu.current.assunto && !assunto) setAssunto(primeira.assunto)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primeira?.assunto])

  const escolher = (id: string) => {
    setMateriaId(id)
    setErro(undefined)
    const s = sugestoes.find((x) => x.materiaId === id)
    if (!mexeu.current.data) setDataAula(m.dataAula ?? s?.dataAula ?? '')
    if (!mexeu.current.assunto) setAssunto(m.assunto ?? s?.assunto ?? '')
  }

  const escolhida = sugestoes.find((x) => x.materiaId === materiaId)
  const nomeMateria = (id: string) => materias.find((x) => x.id === id)?.nome ?? ''

  const cartao = useRef<HTMLLIElement>(null)
  const organizar = () => {
    if (!materiaId) return setErro('Escolha a matéria.')
    const antes: Acao = { tipo: 'estudos/editarMaterial', id: m.id, mudancas: { materiaId: undefined, dataAula: m.dataAula, assunto: m.assunto, tipo: m.tipo } }
    // O cartão sai da fila (encolhe) e o material aparece na lista organizada (que entra com a fila de movimento.css).
    sairAntes(
      cartao.current,
      () => {
        despachar({ tipo: 'estudos/editarMaterial', id: m.id, mudancas: { materiaId, dataAula: dataAula || undefined, tipo, assunto: assunto.trim() || undefined } })
        toast(despachar, `“${m.nome}” organizado em ${nomeMateria(materiaId)}.`, antes)
      },
      'encolher',
    )
  }

  const familia = familiaDe(m)
  return (
    <li className="item-organizar" aria-labelledby={idTitulo} ref={cartao}>
      <div className="item-organizar__topo">
        <span className="materiais__icone" aria-hidden="true">
          <Icone nome={ICONE_FAMILIA[familia]} />
        </span>
        <span className="item-organizar__nome">
          <button type="button" id={idTitulo} className="materiais__link t-corpo-forte" onClick={aoAbrir}>
            {m.nome}
          </button>
          <span className="t-corpo-pequeno texto-2">
            {tamanhoLegivel(m.tamanho)} · enviado em {dataCurta(isoData(new Date(m.enviadoEm)))}
          </span>
        </span>
        <BotaoIcone icone="lixeira" rotulo={`Apagar ${m.nome}`} onClick={aoApagar} />
      </div>

      <div className="item-organizar__sugestoes" role="group" aria-label={`Matéria de ${m.nome}`}>
        {sugestoes.length ? (
          <>
            <span className="t-rotulo-medio texto-2">Sugestões</span>
            <div className="item-organizar__chips">
              {sugestoes.map((x) => (
                <Chip key={x.materiaId} selecionado={materiaId === x.materiaId} aoAlternar={() => escolher(x.materiaId)}>
                  {nomeMateria(x.materiaId)}
                </Chip>
              ))}
            </div>
            {escolhida && (
              <ul className="item-organizar__motivos t-corpo-pequeno texto-2">
                {escolhida.motivos.map((t) => (
                  <li key={t}>
                    <Icone nome="info" tamanho={16} />
                    {t}
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          !lendoIa && <p className="t-corpo-pequeno texto-2">Sem pista de matéria no horário, no nome nem no texto deste arquivo: escolha abaixo.</p>
        )}
        {lendoIa && (
          <p className="item-organizar__ia t-corpo-pequeno texto-2" role="status">
            <Icone nome="assistente" tamanho={16} />A IA está lendo o nome e o texto do arquivo…
          </p>
        )}
      </div>

      <div className="item-organizar__campos">
        <CampoSelect
          rotulo="Matéria"
          valor={materiaId}
          aoMudar={escolher}
          opcoes={materias.map((x) => ({ valor: x.id, rotulo: x.nome }))}
          exemplo="Escolha a matéria"
          erro={erro}
          plataforma={plataforma}
        />
        <CampoTexto
          rotulo="Data da aula"
          tipo="date"
          valor={dataAula}
          aoMudar={(v) => {
            mexeu.current.data = true
            setDataAula(v)
          }}
          plataforma={plataforma}
        />
        <CampoSelect rotulo="Tipo" valor={tipo} aoMudar={setTipo} opcoes={TIPOS_MATERIAL} plataforma={plataforma} />
        <CampoTexto
          rotulo="Assunto"
          valor={assunto}
          aoMudar={(v) => {
            mexeu.current.assunto = true
            setAssunto(v)
          }}
          exemplo="Ex.: Atrito e plano inclinado"
          plataforma={plataforma}
          autoComplete="off"
        />
      </div>
      <div className="item-organizar__acoes">
        <Botao tipo="primario" icone="visto" onClick={organizar}>
          Organizar
        </Botao>
      </div>
    </li>
  )
}

// ---------------------------------------------------------------- lista organizada

interface PropsLista {
  lista: Material[]
  materias: Materia[]
  plataforma: Plataforma
  materiaInicial?: string
  aoAbrir: (id: string) => void
}

/** Busca sem acento em nome, assunto, notas, tipo e começo do texto. */
function bate(m: Material, termo: string, nomeMateria: string): boolean {
  const n = (t?: string) => (t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR')
  const alvo = n([m.nome, m.assunto, m.notas, rotuloTipo(m.tipo), nomeMateria, m.trecho].join(' '))
  return n(termo)
    .split(/\s+/)
    .filter(Boolean)
    .every((p) => alvo.includes(p))
}

function ListaOrganizada({ lista, materias, plataforma, materiaInicial, aoAbrir }: PropsLista) {
  const { despachar } = useLoja()
  const [busca, setBusca] = useState('')
  const [agrupar, setAgrupar] = useState<Agrupar>('materia')
  const [materiaId, setMateriaId] = useState(materiaInicial && materias.some((m) => m.id === materiaInicial) ? materiaInicial : 'todas')
  const [tipo, setTipo] = useState<TipoMaterial | 'todos'>('todos')
  const [favoritos, setFavoritos] = useState(false)
  const nomeDe = (id?: string) => materias.find((m) => m.id === id)?.nome ?? 'Sem matéria'

  useEffect(() => {
    if (materiaInicial && materias.some((m) => m.id === materiaInicial)) setMateriaId(materiaInicial)
  }, [materiaInicial, materias])

  const filtrada = lista
    .filter((m) => (materiaId === 'todas' || m.materiaId === materiaId) && (tipo === 'todos' || m.tipo === tipo) && (!favoritos || m.favorito) && (!busca.trim() || bate(m, busca, nomeDe(m.materiaId))))
    .sort((a, b) => (diaDo(a) < diaDo(b) ? 1 : diaDo(a) > diaDo(b) ? -1 : b.enviadoEm.localeCompare(a.enviadoEm)))

  const grupos: { chave: string; titulo: string; itens: Material[] }[] = []
  if (agrupar === 'materia') {
    for (const mat of materias) {
      const itens = filtrada.filter((m) => m.materiaId === mat.id)
      if (itens.length) grupos.push({ chave: mat.id, titulo: mat.nome, itens })
    }
    const soltos = filtrada.filter((m) => !materias.some((x) => x.id === m.materiaId))
    if (soltos.length) grupos.push({ chave: 'sem', titulo: 'Sem matéria', itens: soltos })
  } else {
    for (const m of filtrada) {
      const dia = diaDo(m)
      const g = grupos.find((x) => x.chave === dia)
      if (g) g.itens.push(m)
      else grupos.push({ chave: dia, titulo: dataMedia(dia), itens: [m] })
    }
  }

  const filtrando = materiaId !== 'todas' || tipo !== 'todos' || favoritos || !!busca.trim()
  const limpar = () => {
    setBusca('')
    setMateriaId('todas')
    setTipo('todos')
    setFavoritos(false)
  }

  const favoritar = (m: Material) => despachar({ tipo: 'estudos/editarMaterial', id: m.id, mudancas: { favorito: m.favorito ? undefined : true } })

  return (
    <section className="estudos__secao materiais__lista" aria-labelledby="secao-materiais">
      <Secao id="secao-materiais" titulo="Materiais" contagem={filtrando ? `${filtrada.length} de ${lista.length}` : String(lista.length)} />
      {lista.length > 0 && (
        <div className="materiais__filtros">
          <CampoTexto rotulo="Buscar" tipo="search" icone="busca" valor={busca} aoMudar={setBusca} exemplo="Nome, assunto, notas ou texto" plataforma={plataforma} className="materiais__busca" />
          <CampoSelect
            rotulo="Matéria"
            valor={materiaId}
            aoMudar={setMateriaId}
            opcoes={[{ valor: 'todas', rotulo: 'Todas' }, ...materias.map((m) => ({ valor: m.id, rotulo: m.nome }))]}
            plataforma={plataforma}
          />
          <CampoSelect rotulo="Tipo" valor={tipo} aoMudar={setTipo} opcoes={[{ valor: 'todos' as const, rotulo: 'Todos' }, ...TIPOS_MATERIAL]} plataforma={plataforma} />
          <div className="materiais__filtros-linha">
            <Segmentado
              rotulo="Agrupar materiais"
              opcoes={[
                { valor: 'materia', rotulo: 'Por matéria' },
                { valor: 'data', rotulo: 'Por data' },
              ]}
              valor={agrupar}
              aoMudar={setAgrupar}
              plataforma={plataforma}
            />
            <Chip selecionado={favoritos} aoAlternar={() => setFavoritos((f) => !f)} icone="estrela">
              Favoritos
            </Chip>
          </div>
        </div>
      )}

      {!lista.length ? (
        <p className="estudos__nota t-corpo-pequeno texto-2">Os materiais organizados aparecem aqui, por matéria ou por data.</p>
      ) : !filtrada.length ? (
        <div className="materiais__nada">
          <p className="t-corpo-pequeno texto-2">Nenhum material com esses filtros.</p>
          <Botao tipo="texto" onClick={limpar}>
            Limpar filtros
          </Botao>
        </div>
      ) : (
        grupos.map((g) => (
          <div key={`${agrupar}-${materiaId}-${tipo}-${favoritos}-${g.chave}`} className="materiais__grupo">
            <h3 className="materiais__grupo-titulo t-rotulo texto-2">
              {g.titulo}
              <span className="t-numero-p texto-3">{g.itens.length}</span>
            </h3>
            <ul>
              {g.itens.map((m) => (
                <LinhaMaterial key={m.id} material={m} contexto={agrupar === 'materia' ? undefined : nomeDe(m.materiaId)} aoAbrir={() => aoAbrir(m.id)} aoFavoritar={() => favoritar(m)} />
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  )
}

function LinhaMaterial({ material: m, contexto, aoAbrir, aoFavoritar }: { material: Material; contexto?: string; aoAbrir: () => void; aoFavoritar: () => void }) {
  const partes = [contexto, rotuloTipo(m.tipo), m.dataAula ? `aula ${dataCurta(m.dataAula)}` : `enviado ${dataCurta(isoData(new Date(m.enviadoEm)))}`, tamanhoLegivel(m.tamanho)].filter(Boolean)
  return (
    <li className="linha-lista linha-material">
      <button type="button" className="linha-material__abrir" onClick={aoAbrir}>
        <span className="materiais__icone" aria-hidden="true">
          <Icone nome={ICONE_FAMILIA[familiaDe(m)]} />
        </span>
        <span className="linha-lista__texto">
          <span className="t-corpo-forte">{m.assunto || m.nome}</span>
          <span className="t-corpo-pequeno texto-2">{m.assunto ? `${m.nome} · ${partes.join(' · ')}` : partes.join(' · ')}</span>
        </span>
      </button>
      <BotaoIcone
        icone="estrela"
        rotulo={m.favorito ? `Tirar ${m.nome} dos favoritos` : `Favoritar ${m.nome}`}
        aria-pressed={!!m.favorito}
        className={`linha-material__estrela${m.favorito ? ' linha-material__estrela--ligada' : ''}`}
        onClick={(ev) => {
          if (!m.favorito) estalo(ev.currentTarget.querySelector('.icone'), 1.4)
          aoFavoritar()
        }}
      />
    </li>
  )
}

// ---------------------------------------------------------------- detalhe (ver, baixar, editar, apagar)

type Arquivo = { estado: 'carregando' } | { estado: 'ok'; url: string } | { estado: 'faltando' }

/** O arquivo do material como URL local (revogada ao fechar). */
function useArquivo(m: Material | undefined): Arquivo {
  const [r, setR] = useState<Arquivo>({ estado: 'carregando' })
  const id = m?.id
  const exemplo = m?.exemplo
  useEffect(() => {
    if (!id) return
    if (exemplo) {
      setR({ estado: 'faltando' })
      return
    }
    let vivo = true
    let url: string | null = null
    setR({ estado: 'carregando' })
    cofre()
      .ler(id)
      .then((blob) => {
        if (!vivo) return
        if (!blob) return setR({ estado: 'faltando' })
        url = URL.createObjectURL(blob)
        setR({ estado: 'ok', url })
      })
      .catch(() => vivo && setR({ estado: 'faltando' }))
    return () => {
      vivo = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [id, exemplo])
  return r
}

function baixar(url: string, nome: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.append(a)
  a.click()
  a.remove()
}

interface PropsDetalhe {
  material?: Material
  materias: Materia[]
  plataforma: Plataforma
  aoFechar: () => void
  aoApagar: (m: Material) => void
}

function DetalheMaterial({ material, materias, plataforma, aoFechar, aoApagar }: PropsDetalhe) {
  // O último material aberto continua desenhado enquanto o diálogo fecha.
  const ultimo = useRef<Material | undefined>(material)
  if (material) ultimo.current = material
  const m = material ?? ultimo.current
  return (
    <Sobreposicao aberto={!!material} aoFechar={aoFechar} titulo={m?.nome ?? 'Material'} variante={plataforma === 'celular' ? 'folha' : 'modal'} largura={760} className="detalhe-material">
      {m && <CorpoDetalhe key={m.id} material={m} materias={materias} plataforma={plataforma} aoFechar={aoFechar} aoApagar={aoApagar} />}
    </Sobreposicao>
  )
}

function CorpoDetalhe({ material: m, materias, plataforma, aoFechar, aoApagar }: Required<Pick<PropsDetalhe, 'materias' | 'plataforma' | 'aoFechar' | 'aoApagar'>> & { material: Material }) {
  const { despachar } = useLoja()
  const arquivo = useArquivo(m)
  const familia = familiaDe(m)
  const [materiaId, setMateriaId] = useState(m.materiaId ?? '')
  const [dataAula, setDataAula] = useState(m.dataAula ?? '')
  const [tipo, setTipo] = useState<TipoMaterial>(m.tipo)
  const [assunto, setAssunto] = useState(m.assunto ?? '')
  const [notas, setNotas] = useState(m.notas ?? '')
  const idNotas = useId()

  const salvar = () => {
    despachar({
      tipo: 'estudos/editarMaterial',
      id: m.id,
      mudancas: { materiaId: materiaId || undefined, dataAula: dataAula || undefined, tipo, assunto: assunto.trim() || undefined, notas: notas.trim() || undefined },
    })
    toast(despachar, 'Material salvo.')
    aoFechar()
  }

  let previa: ReactNode
  if (arquivo.estado === 'carregando') previa = <p className="t-corpo-pequeno texto-2">Abrindo o arquivo…</p>
  else if (arquivo.estado === 'faltando')
    previa = (
      <Aviso
        tom="info"
        titulo={m.exemplo ? 'Material de exemplo' : 'O arquivo não está neste navegador'}
        descricao={
          m.exemplo
            ? 'Os materiais de exemplo têm só os dados, sem arquivo para abrir. Envie os seus para ver aqui.'
            : 'Os dados vieram de um backup ou de outro navegador, mas o arquivo fica só onde foi enviado. Envie de novo para ter o arquivo aqui.'
        }
      />
    )
  else if (familia === 'imagem') previa = <img className="detalhe-material__imagem" src={arquivo.url} alt={m.assunto ? `${m.assunto} (${m.nome})` : m.nome} />
  else if (familia === 'pdf' && plataforma !== 'celular') previa = <iframe className="detalhe-material__pdf" src={arquivo.url} title={`PDF: ${m.nome}`} />
  else
    previa = (
      <div className="detalhe-material__sem-previa">
        <Icone nome={ICONE_FAMILIA[familia]} tamanho={24} />
        <p className="t-corpo-pequeno texto-2">{familia === 'pdf' ? 'Abra o PDF no leitor do aparelho.' : 'Este formato abre no programa do computador: baixe para abrir.'}</p>
      </div>
    )

  return (
    <div className="detalhe-material__corpo">
      <div className="detalhe-material__previa">{previa}</div>
      <p className="t-corpo-pequeno texto-2">
        {tamanhoLegivel(m.tamanho)} · enviado em {dataMedia(isoData(new Date(m.enviadoEm)))}
      </p>
      {arquivo.estado === 'ok' && (
        <div className="detalhe-material__arquivo">
          <Botao tipo="secundario" icone="seta-direita" onClick={() => baixar(arquivo.url, m.nome)}>
            Baixar
          </Botao>
          {(familia === 'pdf' || familia === 'imagem') && (
            <Botao tipo="texto" icone="externo" onClick={() => window.open(arquivo.url, '_blank', 'noopener')}>
              Abrir em outra aba
            </Botao>
          )}
        </div>
      )}
      <RevisaoDoMaterial material={m} />
      <form
        className="detalhe-material__campos"
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault()
          salvar()
        }}
      >
        <CampoSelect rotulo="Matéria" valor={materiaId} aoMudar={setMateriaId} opcoes={materias.map((x) => ({ valor: x.id, rotulo: x.nome }))} exemplo="Para organizar" plataforma={plataforma} />
        <CampoTexto rotulo="Data da aula" tipo="date" valor={dataAula} aoMudar={setDataAula} plataforma={plataforma} />
        <CampoSelect rotulo="Tipo" valor={tipo} aoMudar={setTipo} opcoes={TIPOS_MATERIAL} plataforma={plataforma} />
        <CampoTexto rotulo="Assunto" valor={assunto} aoMudar={setAssunto} plataforma={plataforma} autoComplete="off" />
        <div className="campo-form detalhe-material__notas">
          <label htmlFor={idNotas} className="campo-form__rotulo t-rotulo-medio">
            Notas
          </label>
          <textarea id={idNotas} className="campo-form__entrada t-corpo" rows={3} value={notas} onChange={(ev) => setNotas(ev.target.value)} placeholder="O que lembrar deste material" />
        </div>
        <div className="detalhe-material__acoes">
          <Botao tipo="primario" type="submit">
            Salvar
          </Botao>
          <Botao tipo="texto" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao
            tipo="perigo"
            icone="lixeira"
            className="detalhe-material__apagar"
            onClick={() => {
              aoFechar()
              aoApagar(m)
            }}
          >
            Apagar
          </Botao>
        </div>
      </form>
    </div>
  )
}

/**
 * "Criar revisão": o assunto do material entra nas revisões espaçadas da matéria (amanhã, depois 7 e 30 dias). Usa os
 * dados já salvos do material; se já houver revisão em andamento do mesmo assunto, só mostra quando ela volta.
 */
function RevisaoDoMaterial({ material: m }: { material: Material }) {
  const { estado, despachar } = useLoja()
  if (!m.materiaId) return null
  if (!m.assunto) return <p className="t-corpo-pequeno texto-2">Dê um assunto ao material (e salve) para criar uma revisão espaçada dele.</p>
  const tema = m.assunto
  const igual = (t: string) => t.trim().toLocaleLowerCase('pt-BR') === tema.trim().toLocaleLowerCase('pt-BR')
  const existente = estado.estudos.revisoes.find((r) => r.materiaId === m.materiaId && !r.concluidaEm && igual(r.tema))
  if (existente) {
    return (
      <p className="detalhe-material__revisao t-corpo-pequeno texto-2">
        <Icone nome="repetir" tamanho={16} />
        Revisão de “{existente.tema}” marcada para {dataCurta(existente.data)}.
      </p>
    )
  }
  const criar = () => {
    const id = novoId('rev')
    const amanha = adicionarDias(isoData(agora()), 1)
    despachar({ tipo: 'estudos/adicionarRevisao', revisao: { id, materiaId: m.materiaId!, tema, intervalo: 1, data: amanha, duracaoMin: 15, feitas: [] } })
    toast(despachar, `Revisão de “${tema}” marcada para amanhã; depois volta em 7 e 30 dias.`, { tipo: 'estudos/removerRevisao', id })
  }
  return (
    <div className="detalhe-material__revisao">
      <Botao tipo="secundario" icone="repetir" onClick={criar}>
        Criar revisão
      </Botao>
      <span className="t-corpo-pequeno texto-2">Revisa “{tema}” amanhã, em 7 e em 30 dias.</span>
    </div>
  )
}
