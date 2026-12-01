import type { Acao } from './acoes'
import type { Demo } from './tipos'
import { isoData } from './formato'

/**
 * Materiais de estudo (docs/PLANO-MATERIAIS.md): fotos do quadro, PDFs, slides, listas. Aqui ficam só os DADOS de cada
 * material (nome, matéria, datas, tipo, assunto, notas). O arquivo em si fica no navegador, em IndexedDB
 * (src/modulos/estudos/materiais/cofre.ts), com o mesmo id: o localStorage não comporta arquivos, e o backup de
 * "Exportar tudo" leva só estes dados.
 *
 * Sem `materiaId`, o material está na fila "Para organizar": a tela sugere a matéria (horário da aula, nome, texto do
 * PDF, IA) e nada é arquivado sem a pessoa confirmar.
 */

export type TipoMaterial = 'slides' | 'lista' | 'prova' | 'anotacao' | 'quadro' | 'leitura' | 'outro'

export const TIPOS_MATERIAL: readonly { valor: TipoMaterial; rotulo: string }[] = [
  { valor: 'slides', rotulo: 'Slides' },
  { valor: 'lista', rotulo: 'Lista de exercícios' },
  { valor: 'prova', rotulo: 'Prova antiga' },
  { valor: 'anotacao', rotulo: 'Anotação' },
  { valor: 'quadro', rotulo: 'Foto do quadro' },
  { valor: 'leitura', rotulo: 'Livro ou artigo' },
  { valor: 'outro', rotulo: 'Outro' },
]

export const rotuloTipo = (t: TipoMaterial) => TIPOS_MATERIAL.find((x) => x.valor === t)?.rotulo ?? 'Outro'

export interface Material {
  id: string
  /** Nome do arquivo como veio ("aula-fisica-19-11.pdf"). */
  nome: string
  /** Tipo do arquivo (MIME), para abrir e escolher o ícone. Vazio quando o navegador não diz. */
  mime: string
  /** Tamanho em bytes. */
  tamanho: number
  /** Quando foi enviado ao Nexus (ISO): automático. */
  enviadoEm: string
  /** Data do arquivo (ISO): a da foto (EXIF) quando houver, senão a da última modificação. Usada na sugestão. */
  criadoEm?: string
  /** Matéria; sem ela, o material está em "Para organizar". */
  materiaId?: string
  /** Dia da aula 'YYYY-MM-DD' (sugerido pelo horário da aula ou digitado). */
  dataAula?: string
  tipo: TipoMaterial
  /** Assunto curto ("Atrito e plano inclinado"). */
  assunto?: string
  notas?: string
  favorito?: boolean
  /**
   * Posição escolhida pela pessoa dentro da matéria (arrastando na lista): 0, 1, 2… Sem ela, o material fica no topo,
   * pela data (o recém-organizado aparece primeiro).
   */
  ordem?: number
  /** Começo do texto (PDF, txt, md), para sugerir a matéria e para a busca. Guardado curto. */
  trecho?: string
  /** O que a IA sugeriu (escolhe entre as matérias existentes). */
  sugestaoIA?: { materiaId: string; assunto?: string }
  /** Material de exemplo (demonstração): só os dados, sem arquivo para abrir. */
  exemplo?: boolean
}

/** Tamanho máximo do trecho guardado (o resto do texto não vai para o localStorage). */
export const TAMANHO_TRECHO = 1200

export type AcaoMateriais =
  | { tipo: 'estudos/adicionarMateriais'; materiais: Material[] }
  /** Muda os dados de um material (organizar, editar, favoritar). `undefined` num campo opcional apaga o campo. */
  | { tipo: 'estudos/editarMaterial'; id: string; mudancas: Partial<Omit<Material, 'id'>> }
  /** Organiza vários de uma vez ("Aceitar as sugestões"): cada um com a sua matéria, data da aula e tipo. */
  | { tipo: 'estudos/organizarMateriais'; itens: { id: string; materiaId: string; dataAula?: string; tipo?: TipoMaterial; assunto?: string }[] }
  /**
   * Arrastar na lista: o material vai para a matéria `materiaId`, logo antes de `antesDe` (sem ele, no fim). A matéria
   * inteira ganha a ordem nova.
   */
  | { tipo: 'estudos/moverMaterial'; id: string; materiaId: string; antesDe?: string }
  /** Apaga os dados. O arquivo fica no navegador até a limpeza da abertura seguinte (o Desfazer o traz de volta). */
  | { tipo: 'estudos/removerMaterial'; id: string }
  /** Desfazer do apagar: devolve o material na mesma posição. */
  | { tipo: 'estudos/restaurarMaterial'; material: Material; indice: number }

/** Aplica as mudanças, apagando os campos opcionais que vieram como `undefined`. */
function mudar(m: Material, mudancas: Partial<Omit<Material, 'id'>>): Material {
  const r: Record<string, unknown> = { ...m }
  for (const [k, v] of Object.entries(mudancas)) {
    if (k === 'id') continue
    if (v === undefined || v === '') delete r[k]
    else r[k] = v
  }
  return r as unknown as Material
}

/** O dia que organiza o material na linha do tempo: o da aula, senão o do envio. */
export const diaDoMaterial = (m: Material) => m.dataAula ?? isoData(new Date(m.enviadoEm))

/** Pela data: a aula mais nova primeiro; no mesmo dia, o enviado por último. */
export const ordemPorData = (a: Material, b: Material) => {
  const da = diaDoMaterial(a)
  const db = diaDoMaterial(b)
  return da < db ? 1 : da > db ? -1 : b.enviadoEm.localeCompare(a.enviadoEm)
}

/** A ordem da lista dentro da matéria: os sem posição primeiro (pela data), depois a ordem que a pessoa arrastou. */
export const ordemDaLista = (a: Material, b: Material) => {
  if (a.ordem === undefined && b.ordem === undefined) return ordemPorData(a, b)
  if (a.ordem === undefined) return -1
  if (b.ordem === undefined) return 1
  return a.ordem - b.ordem || ordemPorData(a, b)
}

/**
 * Leva o material para a matéria, antes de `antesDe` (ou no fim), renumerando a matéria de destino. Devolve a mesma
 * lista quando nada muda (soltou no mesmo lugar). Só para os já organizados.
 */
export function moverNaLista(lista: Material[], id: string, materiaId: string, antesDe?: string): Material[] {
  const m = lista.find((x) => x.id === id)
  if (!m || !m.materiaId || antesDe === id) return lista
  const grupo = lista.filter((x) => x.materiaId === materiaId && x.id !== id).sort(ordemDaLista)
  const k = antesDe ? grupo.findIndex((x) => x.id === antesDe) : -1
  grupo.splice(k < 0 ? grupo.length : k, 0, m)
  const posicao = new Map(grupo.map((x, i) => [x.id, i]))
  let mudou = false
  const nova = lista.map((x) => {
    const ordem = posicao.get(x.id)
    if (ordem === undefined || (x.ordem === ordem && x.materiaId === materiaId)) return x
    mudou = true
    return { ...x, ordem, materiaId }
  })
  return mudou ? nova : lista
}

/** Redutor da lista de materiais (fica dentro da fatia de Estudos). Devolve a mesma lista se nada mudou. */
export function reduzirMateriais(lista: Material[], a: Acao, materiasIds: ReadonlySet<string>): Material[] {
  switch (a.tipo) {
    case 'estudos/adicionarMateriais': {
      const ids = new Set(lista.map((m) => m.id))
      const novos = a.materiais.filter((m) => !ids.has(m.id))
      return novos.length ? [...lista, ...novos] : lista
    }
    case 'estudos/editarMaterial': {
      if (a.mudancas.materiaId && !materiasIds.has(a.mudancas.materiaId)) return lista
      let mudou = false
      const nova = lista.map((m) => {
        if (m.id !== a.id) return m
        mudou = true
        return mudar(m, a.mudancas)
      })
      return mudou ? nova : lista
    }
    case 'estudos/organizarMateriais': {
      const porId = new Map(a.itens.filter((i) => materiasIds.has(i.materiaId)).map((i) => [i.id, i]))
      if (!porId.size) return lista
      let mudou = false
      const nova = lista.map((m) => {
        const i = porId.get(m.id)
        if (!i) return m
        mudou = true
        const { id: _id, ...resto } = i
        // O que a pessoa já tinha preenchido (data, tipo, assunto) não é trocado por uma sugestão vazia.
        return mudar(m, Object.fromEntries(Object.entries(resto).filter(([, v]) => v !== undefined && v !== '')))
      })
      return mudou ? nova : lista
    }
    case 'estudos/moverMaterial':
      return materiasIds.has(a.materiaId) ? moverNaLista(lista, a.id, a.materiaId, a.antesDe) : lista
    case 'estudos/removerMaterial':
      return lista.some((m) => m.id === a.id) ? lista.filter((m) => m.id !== a.id) : lista
    case 'estudos/restaurarMaterial': {
      if (lista.some((m) => m.id === a.material.id)) return lista
      const nova = [...lista]
      nova.splice(Math.max(0, Math.min(a.indice, nova.length)), 0, a.material)
      return nova
    }
    default:
      return lista
  }
}

// ---------------------------------------------------------------- leituras

export const organizados = (lista: readonly Material[]) => lista.filter((m) => m.materiaId)
export const paraOrganizar = (lista: readonly Material[]) => lista.filter((m) => !m.materiaId)

/** Quantos materiais cada matéria tem. */
export function contagemPorMateria(lista: readonly Material[]): Map<string, number> {
  const r = new Map<string, number>()
  for (const m of lista) if (m.materiaId) r.set(m.materiaId, (r.get(m.materiaId) ?? 0) + 1)
  return r
}

/** "2,3 MB", "840 KB", "12 B". */
export function tamanhoLegivel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  const mb = bytes / (1024 * 1024)
  if (mb < 1024) return `${mb.toLocaleString('pt-BR', { maximumFractionDigits: mb < 10 ? 1 : 0 })} MB`
  return `${(mb / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} GB`
}

/** Extensão em minúsculas, sem o ponto ('' se não houver). */
export const extensao = (nome: string) => (nome.includes('.') ? nome.slice(nome.lastIndexOf('.') + 1).toLowerCase() : '')

export type FamiliaArquivo = 'imagem' | 'pdf' | 'apresentacao' | 'planilha' | 'documento' | 'texto' | 'outro'

/** A família do arquivo, pelo tipo e pela extensão. */
export function familiaDe(m: Pick<Material, 'nome' | 'mime'>): FamiliaArquivo {
  const ext = extensao(m.nome)
  if (m.mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif'].includes(ext)) return 'imagem'
  if (m.mime === 'application/pdf' || ext === 'pdf') return 'pdf'
  if (['ppt', 'pptx', 'odp', 'key'].includes(ext)) return 'apresentacao'
  if (['xls', 'xlsx', 'ods', 'csv'].includes(ext)) return 'planilha'
  if (['doc', 'docx', 'odt', 'rtf'].includes(ext)) return 'documento'
  if (['txt', 'md'].includes(ext) || m.mime.startsWith('text/')) return 'texto'
  return 'outro'
}

export const ICONE_FAMILIA: Record<FamiliaArquivo, string> = {
  imagem: 'olho',
  pdf: 'livro',
  apresentacao: 'grade',
  planilha: 'grafico',
  documento: 'nota',
  texto: 'nota',
  outro: 'anexo',
}

// ---------------------------------------------------------------- exemplo (a Bia, semana de 16 a 22/11)

/** Materiais de exemplo: só os dados (sem arquivo), dois deles ainda para organizar. */
export function materiaisDeExemplo(demo: Demo): Material[] {
  if (demo === 'vazio') return []
  const base = { exemplo: true as const }
  return [
    {
      ...base,
      id: 'mat-ex-newton',
      nome: 'Física II - aula 05 - leis de Newton.pdf',
      mime: 'application/pdf',
      tamanho: 2_412_000,
      enviadoEm: '2026-11-10T13:20:00.000Z',
      materiaId: 'm-fisica',
      dataAula: '2026-11-10',
      tipo: 'slides',
      assunto: 'Leis de Newton',
      favorito: true,
    },
    {
      ...base,
      id: 'mat-ex-lista3',
      nome: 'lista-3-integrais.pdf',
      mime: 'application/pdf',
      tamanho: 384_000,
      enviadoEm: '2026-11-13T22:05:00.000Z',
      materiaId: 'm-calculo',
      dataAula: '2026-11-13',
      tipo: 'lista',
      assunto: 'Integrais por partes',
    },
    {
      ...base,
      id: 'mat-ex-bigo',
      nome: 'Resumo Big O.md',
      mime: 'text/markdown',
      tamanho: 6_200,
      enviadoEm: '2026-11-16T23:40:00.000Z',
      materiaId: 'm-algoritmos',
      tipo: 'anotacao',
      assunto: 'Notação Big O',
      notas: 'Revisar os exemplos de O(n log n) antes da prova.',
    },
    {
      ...base,
      id: 'mat-ex-p1',
      nome: 'P1 2025.2 - Cálculo II.pdf',
      mime: 'application/pdf',
      tamanho: 912_000,
      enviadoEm: '2026-11-15T15:00:00.000Z',
      materiaId: 'm-calculo',
      tipo: 'prova',
      assunto: 'Prova do semestre passado',
    },
    // Para organizar: a foto tirada durante a aula de Cálculo II (seg, 10:15) e um PDF de leitura.
    {
      ...base,
      id: 'mat-ex-quadro',
      nome: 'IMG_20261116_101512.jpg',
      mime: 'image/jpeg',
      tamanho: 3_150_000,
      enviadoEm: '2026-11-16T14:10:00.000Z',
      criadoEm: '2026-11-16T13:15:12.000Z',
      tipo: 'quadro',
    },
    {
      ...base,
      id: 'mat-ex-reading',
      nome: 'reading-comprehension-unit4.pdf',
      mime: 'application/pdf',
      tamanho: 1_280_000,
      enviadoEm: '2026-11-17T16:45:00.000Z',
      tipo: 'leitura',
      trecho: 'Unit 4. Reading strategies: skimming and scanning. Instrumental English for academic texts.',
    },
  ]
}
