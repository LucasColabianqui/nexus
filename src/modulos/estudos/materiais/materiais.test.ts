// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { estudosDeExemplo, reduzirEstudos } from '../../../dados/estudos'
import { agendaDeExemplo } from '../../../dados/agenda'
import { instante } from '../../../dados/formato'
import { estadoInicial } from '../../../dados/loja'
import { contagemPorMateria, familiaDe, materiaisDeExemplo, moverNaLista, ordemDaLista, paraOrganizar, tamanhoLegivel, type Material } from '../../../dados/materiais'
import { conferirGuardado, paraGuardar } from '../../../dados/persistencia'
import { CHAVE_APAGAR, cofreNaMemoria, limparMarcados, UM_DIA_MS } from './cofre'
import { aceito, encurtar } from './ler'
import { lerPedidoMaterial, lerRespostaMaterial, pedirSugestaoMaterial } from '../../../assistente/ia/materiais'
import { sugerirMaterialComGroq } from '../../../assistente/ia/servidor'
import { aulaNoInstante, dataDoExif, normalizar, sugerirMaterias, tipoProvavel, vocabulario } from './sugerir'

const estudos = estudosDeExemplo('cheio')
const eventos = agendaDeExemplo('cheio').eventos
const entrada = { materias: estudos.materias, eventos, vocabulario: vocabulario(estudos) }
const iso = (data: string, hora: string) => new Date(instante(data, hora)).toISOString()

const novo = (p: Partial<Material> & { nome: string }): Material => ({ id: 'mat-x', mime: '', tamanho: 10, enviadoEm: iso('2026-11-17', '14:00'), tipo: 'outro', ...p })

describe('sugestão de matéria', () => {
  it('foto tirada durante a aula da Agenda: sugere a matéria e a data da aula', () => {
    const s = sugerirMaterias(novo({ nome: 'IMG_0001.jpg', mime: 'image/jpeg', criadoEm: iso('2026-11-16', '10:15') }), entrada)
    expect(s[0]).toMatchObject({ materiaId: 'm-calculo', dataAula: '2026-11-16' })
    expect(s[0].motivos[0]).toBe('Foto de Seg, 16/11, 10:15, durante “Aula de Cálculo II”')
  })

  it('a folga de 20 min em volta da aula conta; uma hora depois, não', () => {
    expect(aulaNoInstante(estudos.materias, eventos, instante('2026-11-16', '11:15'))?.materia.id).toBe('m-calculo')
    expect(aulaNoInstante(estudos.materias, eventos, instante('2026-11-16', '12:00'))).toBeNull()
    // Evento que não cita matéria (Estágio) não conta.
    expect(aulaNoInstante(estudos.materias, eventos, instante('2026-11-16', '15:00'))).toBeNull()
  })

  it('o nome do arquivo cita a matéria, com número romano ou algarismo e sem acento', () => {
    expect(sugerirMaterias(novo({ nome: 'fisica2_lista.pdf' }), entrada)[0].materiaId).toBe('m-fisica')
    expect(sugerirMaterias(novo({ nome: 'Resumo de Física II.docx' }), entrada)[0].motivos).toContain('O nome do arquivo cita “Física II”')
    // "Cálculo II" não casa com um arquivo de "Cálculo III".
    expect(sugerirMaterias(novo({ nome: 'calculo 3 lista.pdf' }), entrada).find((s) => s.motivos.some((m) => m.startsWith('O nome')))).toBeUndefined()
  })

  it('abreviação no nome ("calc") lembra a matéria', () => {
    const s = sugerirMaterias(novo({ nome: 'calc-p1.pdf' }), entrada)
    expect(s[0]).toMatchObject({ materiaId: 'm-calculo' })
    expect(s[0].motivos[0]).toContain('“calc”')
  })

  it('o texto fala de assuntos que a pessoa já estuda na matéria', () => {
    const s = sugerirMaterias(novo({ nome: 'documento.pdf', trecho: 'Capítulo 4: atrito estático e plano inclinado, exemplos.' }), entrada)
    expect(s[0].materiaId).toBe('m-fisica')
    expect(s[0].assunto).toBe('atrito e plano inclinado')
  })

  it('a sugestão da IA entra (só se a matéria existir) e as fontes somam', () => {
    const s = sugerirMaterias(novo({ nome: 'x.pdf', sugestaoIA: { materiaId: 'm-ingles', assunto: 'Skimming' } }), entrada)
    expect(s[0]).toMatchObject({ materiaId: 'm-ingles', assunto: 'Skimming' })
    expect(sugerirMaterias(novo({ nome: 'x.pdf', sugestaoIA: { materiaId: 'm-sumiu' } }), entrada)).toEqual([])
    const juntas = sugerirMaterias(novo({ nome: 'IMG.jpg', mime: 'image/jpeg', criadoEm: iso('2026-11-16', '10:00'), sugestaoIA: { materiaId: 'm-calculo' } }), entrada)
    expect(juntas[0].motivos).toHaveLength(2)
  })

  it('nada bate: sem sugestão; nunca mais de 3', () => {
    expect(sugerirMaterias(novo({ nome: 'scan0001.pdf' }), entrada)).toEqual([])
    const muitas = sugerirMaterias(novo({ nome: 'calculo 2 fisica 2 algoritmos ingles instrumental.pdf' }), entrada)
    expect(muitas).toHaveLength(3)
  })

  it('normaliza acentos, separadores e romanos', () => {
    expect(normalizar('Física_II-Aula3.pdf')).toBe('fisica 2 aula 3 pdf')
  })
})

describe('tipo provável', () => {
  it('pelo nome e pelo formato', () => {
    expect(tipoProvavel({ nome: 'Lista 3 - integrais.pdf', mime: 'application/pdf' })).toBe('lista')
    expect(tipoProvavel({ nome: 'P1 2025.pdf', mime: 'application/pdf' })).toBe('prova')
    expect(tipoProvavel({ nome: 'aula05.pptx', mime: '' })).toBe('slides')
    expect(tipoProvavel({ nome: 'IMG_1.jpg', mime: 'image/jpeg' }, true)).toBe('quadro')
    expect(tipoProvavel({ nome: 'IMG_1.jpg', mime: 'image/jpeg' })).toBe('anotacao')
    expect(tipoProvavel({ nome: 'qualquer.pdf', mime: 'application/pdf' })).toBe('outro')
  })
})

/** Um JPEG mínimo com EXIF (IFD0 → ExifIFD → DateTimeOriginal), little ou big endian. */
function jpegComExif(data: string, le: boolean): ArrayBuffer {
  const tiff = new DataView(new ArrayBuffer(8 + 18 + 18 + 20))
  const u16 = (o: number, v: number) => tiff.setUint16(o, v, le)
  const u32 = (o: number, v: number) => tiff.setUint32(o, v, le)
  tiff.setUint16(0, le ? 0x4949 : 0x4d4d)
  u16(2, 42)
  u32(4, 8)
  // IFD0: 1 entrada (ExifIFD em 26).
  u16(8, 1)
  u16(10, 0x8769)
  u16(12, 4)
  u32(14, 1)
  u32(18, 26)
  u32(22, 0)
  // ExifIFD: 1 entrada (DateTimeOriginal, 20 bytes em 44).
  u16(26, 1)
  u16(28, 0x9003)
  u16(30, 2)
  u32(32, 20)
  u32(36, 44)
  u32(40, 0)
  for (let i = 0; i < 19; i++) tiff.setUint8(44 + i, data.charCodeAt(i))
  const app1 = 2 + 6 + tiff.byteLength
  const out = new Uint8Array(4 + 6 + tiff.byteLength + 2)
  const v = new DataView(out.buffer)
  v.setUint16(0, 0xffd8)
  v.setUint16(2, 0xffe1)
  v.setUint16(4, app1)
  out.set([0x45, 0x78, 0x69, 0x66, 0, 0], 6)
  out.set(new Uint8Array(tiff.buffer), 12)
  return out.buffer.slice(0, 12 + tiff.byteLength)
}

describe('data da foto (EXIF)', () => {
  it('lê DateTimeOriginal como hora de Recife, nos dois sentidos de bytes', () => {
    expect(dataDoExif(jpegComExif('2026:11:16 10:15:12', true))).toBe('2026-11-16T13:15:12.000Z')
    expect(dataDoExif(jpegComExif('2026:11:16 10:15:12', false))).toBe('2026-11-16T13:15:12.000Z')
  })
  it('sem EXIF, ou não é JPEG: null', () => {
    expect(dataDoExif(new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer)).toBeNull()
    expect(dataDoExif(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2]).buffer)).toBeNull()
    expect(dataDoExif(jpegComExif('0000:00:00 00:00:00', true))).toBeNull()
  })
})

describe('arquivos aceitos e trecho', () => {
  it('aceita imagem, PDF, documentos e texto; recusa executável', () => {
    expect(aceito({ name: 'a.heic', type: '' })).toBe(true)
    expect(aceito({ name: 'slides.PPTX', type: '' })).toBe(true)
    expect(aceito({ name: 'a.pdf', type: 'application/pdf' })).toBe(true)
    expect(aceito({ name: 'virus.exe', type: 'application/x-msdownload' })).toBe(false)
  })
  it('o trecho junta espaços e corta em 1200', () => {
    expect(encurtar('  a\n\n  b ')).toBe('a b')
    expect(encurtar('x'.repeat(5000))).toHaveLength(1200)
    expect(encurtar('   ')).toBeUndefined()
  })
})

describe('redutor dos materiais', () => {
  const s0 = estudosDeExemplo('cheio')
  const m = novo({ id: 'mat-1', nome: 'aula.pdf' })

  it('adiciona, organiza, edita (campo vazio sai) e não aceita matéria que não existe', () => {
    let s = reduzirEstudos(s0, { tipo: 'estudos/adicionarMateriais', materiais: [m] })
    expect(paraOrganizar(s.materiais!).map((x) => x.id)).toContain('mat-1')
    expect(reduzirEstudos(s, { tipo: 'estudos/editarMaterial', id: 'mat-1', mudancas: { materiaId: 'm-sumiu' } })).toBe(s)
    s = reduzirEstudos(s, { tipo: 'estudos/organizarMateriais', itens: [{ id: 'mat-1', materiaId: 'm-fisica', dataAula: '2026-11-19', assunto: '' }] })
    expect(s.materiais!.find((x) => x.id === 'mat-1')).toMatchObject({ materiaId: 'm-fisica', dataAula: '2026-11-19' })
    s = reduzirEstudos(s, { tipo: 'estudos/editarMaterial', id: 'mat-1', mudancas: { dataAula: undefined, favorito: true } })
    const x = s.materiais!.find((y) => y.id === 'mat-1')!
    expect('dataAula' in x).toBe(false)
    expect(x.favorito).toBe(true)
    expect(contagemPorMateria(s.materiais!).get('m-fisica')).toBe(2)
  })

  it('apagar e o Desfazer devolvem na mesma posição; matéria com material não é removida', () => {
    const lista = s0.materiais!
    const alvo = lista[1]
    const sem = reduzirEstudos(s0, { tipo: 'estudos/removerMaterial', id: alvo.id })
    expect(sem.materiais).toHaveLength(lista.length - 1)
    const volta = reduzirEstudos(sem, { tipo: 'estudos/restaurarMaterial', material: alvo, indice: 1 })
    expect(volta.materiais).toEqual(lista)
    const soMateria = { ...s0, sessoes: [], revisoes: [], pomodoro: null }
    expect(reduzirEstudos(soMateria, { tipo: 'estudos/removerMateria', id: 'm-calculo' })).toBe(soMateria)
  })

  it('outras ações não tocam a lista', () => {
    expect(reduzirEstudos(s0, { tipo: 'estudos/alternarSom', ligado: true }).materiais).toBe(s0.materiais)
  })
})

describe('persistência dos dados dos materiais', () => {
  it('vão e voltam no guardado; o dado de antes desta versão fica sem materiais (nunca os de exemplo)', () => {
    const e = estadoInicial('cheio')
    const volta = conferirGuardado(JSON.parse(JSON.stringify(paraGuardar(e, Date.now()))))!
    expect(volta.estado.estudos.materiais).toEqual(e.estudos.materiais)
    expect(volta.descartados).toBe(0)

    const antigo = JSON.parse(JSON.stringify(paraGuardar(e, Date.now())))
    delete antigo.dados.estudos.materiais
    expect(conferirGuardado(antigo)!.estado.estudos.materiais).toBeUndefined()
  })

  it('material com campo errado fica de fora e conta', () => {
    const g = JSON.parse(JSON.stringify(paraGuardar(estadoInicial('cheio'), Date.now())))
    g.dados.estudos.materiais[0].tipo = 'video'
    const r = conferirGuardado(g)!
    expect(r.estado.estudos.materiais).toHaveLength(estadoInicial('cheio').estudos.materiais!.length - 1)
    expect(r.descartados).toBe(1)
  })
})

describe('cofre dos arquivos', () => {
  beforeEach(() => localStorage.clear())

  it('guarda, lê e apaga (na memória)', async () => {
    const c = cofreNaMemoria()
    await c.guardar('a', new Blob(['oi']))
    expect(await (await c.ler('a'))!.text()).toBe('oi')
    await c.apagar('a')
    expect(await c.ler('a')).toBeUndefined()
  })

  it('só os marcados há mais de um dia e fora de uso saem; os de volta pelo Desfazer ficam', async () => {
    const c = cofreNaMemoria()
    for (const id of ['velho', 'novo', 'voltou', 'semMarca']) await c.guardar(id, new Blob(['x']))
    const agora = Date.now()
    localStorage.setItem(CHAVE_APAGAR, JSON.stringify({ velho: agora - UM_DIA_MS - 1, novo: agora - 1000, voltou: agora - UM_DIA_MS - 1 }))
    expect(await limparMarcados(c, new Set(['voltou']), agora)).toBe(1)
    expect(await c.ler('velho')).toBeUndefined()
    expect(await c.ler('novo')).toBeDefined()
    expect(await c.ler('voltou')).toBeDefined()
    expect(await c.ler('semMarca')).toBeDefined()
    expect(JSON.parse(localStorage.getItem(CHAVE_APAGAR)!)).toEqual({ novo: agora - 1000 })
  })
})

describe('apoio', () => {
  it('tamanho legível e família do arquivo', () => {
    expect(tamanhoLegivel(840 * 1024)).toBe('840 KB')
    expect(tamanhoLegivel(2_412_000)).toBe('2,3 MB')
    expect(familiaDe({ nome: 'a.HEIC', mime: '' })).toBe('imagem')
    expect(familiaDe({ nome: 'a.md', mime: '' })).toBe('texto')
  })
})

describe('IA na sugestão de matéria', () => {
  const materias = [
    { id: 'm-fisica', nome: 'Física II' },
    { id: 'm-calculo', nome: 'Cálculo II' },
  ]

  it('confere o pedido: nome obrigatório, matérias limpas, trecho cortado', () => {
    expect(lerPedidoMaterial({ nome: '', materias })).toBeNull()
    expect(lerPedidoMaterial({ nome: 'a.pdf', materias: [] })).toBeNull()
    const p = lerPedidoMaterial({ nome: 'a\npdf', trecho: 'x'.repeat(5000), materias: [...materias, { id: 1 }] })!
    expect(p.nome).toBe('a pdf')
    expect(p.trecho).toHaveLength(1500)
    expect(p.materias).toHaveLength(2)
  })

  it('lê a resposta: só matéria da lista; texto em volta do JSON não atrapalha', () => {
    expect(lerRespostaMaterial('Claro! {"materiaId":"m-fisica","assunto":"Atrito"} ok', materias)).toEqual({ materiaId: 'm-fisica', assunto: 'Atrito' })
    expect(lerRespostaMaterial('{"materiaId":"m-inventada","assunto":"x"}', materias)).toEqual({ materiaId: null, assunto: null })
    expect(lerRespostaMaterial('sem json', materias)).toBeNull()
  })

  it('o servidor manda só nome, trecho e matérias, e devolve a escolha', async () => {
    let corpo: { model: string; messages: { content: string }[]; reasoning_effort?: string } | undefined
    const buscar = (async (_url: string, init: RequestInit) => {
      corpo = JSON.parse(String(init.body))
      return new Response(JSON.stringify({ choices: [{ message: { content: '{"materiaId":"m-calculo","assunto":"Integrais"}' } }] }), { status: 200 })
    }) as unknown as typeof fetch
    const r = await sugerirMaterialComGroq({ nome: 'lista.pdf', trecho: 'integral de x', materias }, { chave: 'k', buscar })
    expect(r).toEqual({ ok: true, resposta: { materiaId: 'm-calculo', assunto: 'Integrais' } })
    expect(JSON.parse(corpo!.messages[1].content)).toEqual({ arquivo: 'lista.pdf', texto: 'integral de x', materias })
    expect(corpo!.reasoning_effort).toBe('low')
    expect(await sugerirMaterialComGroq({ nome: 'a', materias }, { chave: undefined })).toMatchObject({ ok: false, erro: 'sem-chave' })
  })

  it('o app aceita só uma matéria que ele mandou', async () => {
    const resposta = (c: unknown) => (async () => new Response(JSON.stringify(c), { status: 200 })) as unknown as typeof fetch
    expect(await pedirSugestaoMaterial({ nome: 'a', materias }, resposta({ materiaId: 'm-fisica', assunto: 'x' }))).toEqual({ materiaId: 'm-fisica', assunto: 'x' })
    expect(await pedirSugestaoMaterial({ nome: 'a', materias }, resposta({ materiaId: 'm-outra' }))).toBeNull()
  })
})

describe('revisão criada a partir de um material', () => {
  const s0 = estudosDeExemplo('cheio')
  const rev = { id: 'rev-novo', materiaId: 'm-calculo', tema: 'P1 antiga', intervalo: 1 as const, data: '2026-11-18', duracaoMin: 15, feitas: [] }
  it('entra, e o Desfazer só tira se ainda não foi feita', () => {
    const s = reduzirEstudos(s0, { tipo: 'estudos/adicionarRevisao', revisao: rev })
    expect(s.revisoes.at(-1)).toEqual(rev)
    expect(reduzirEstudos(s, { tipo: 'estudos/adicionarRevisao', revisao: { ...rev, id: 'outro', materiaId: 'm-sumiu' } })).toBe(s)
    expect(reduzirEstudos(s, { tipo: 'estudos/removerRevisao', id: 'rev-novo' }).revisoes).toEqual(s0.revisoes)
    const feita = reduzirEstudos(s, { tipo: 'estudos/concluirRevisao', id: 'rev-novo', em: '2026-11-18T12:00:00.000Z', noDia: true })
    expect(reduzirEstudos(feita, { tipo: 'estudos/removerRevisao', id: 'rev-novo' })).toBe(feita)
  })
})

describe('vizinhos do visor', () => {
  it('os da mesma matéria na ordem da lista; sem matéria, a fila', async () => {
    const { vizinhos } = await import('./Visor')
    const todos = materiaisDeExemplo('cheio')
    const p1 = todos.find((m) => m.id === 'mat-ex-p1')!
    expect(vizinhos(p1, todos).map((m) => m.id)).toEqual(['mat-ex-p1', 'mat-ex-lista3'])
    const quadro = todos.find((m) => m.id === 'mat-ex-quadro')!
    expect(vizinhos(quadro, todos).map((m) => m.id)).toEqual(['mat-ex-quadro', 'mat-ex-reading'])
  })
})

describe('arrastar materiais (ordem e matéria)', () => {
  const ids = (l: Material[], materiaId: string) => l.filter((m) => m.materiaId === materiaId).sort(ordemDaLista).map((m) => m.id)
  const todos = materiaisDeExemplo('cheio')

  it('muda a posição dentro da matéria e renumera a matéria', () => {
    expect(ids(todos, 'm-calculo')).toEqual(['mat-ex-p1', 'mat-ex-lista3'])
    const l = moverNaLista(todos, 'mat-ex-lista3', 'm-calculo', 'mat-ex-p1')
    expect(ids(l, 'm-calculo')).toEqual(['mat-ex-lista3', 'mat-ex-p1'])
    expect(l.find((m) => m.id === 'mat-ex-lista3')!.ordem).toBe(0)
  })

  it('cair em outro grupo troca a matéria; sem lugar, vai para o fim', () => {
    const l = moverNaLista(todos, 'mat-ex-newton', 'm-calculo', 'mat-ex-lista3')
    expect(l.find((m) => m.id === 'mat-ex-newton')!.materiaId).toBe('m-calculo')
    expect(ids(l, 'm-calculo')).toEqual(['mat-ex-p1', 'mat-ex-newton', 'mat-ex-lista3'])
    expect(ids(moverNaLista(todos, 'mat-ex-newton', 'm-calculo'), 'm-calculo')).toEqual(['mat-ex-p1', 'mat-ex-lista3', 'mat-ex-newton'])
  })

  it('o recém-organizado (sem posição) fica no topo; soltar no mesmo lugar não muda nada', () => {
    const l = moverNaLista(todos, 'mat-ex-lista3', 'm-calculo', 'mat-ex-p1')
    const novo: Material = { ...todos.find((m) => m.id === 'mat-ex-quadro')!, materiaId: 'm-calculo' }
    expect(ids([...l, novo], 'm-calculo')).toEqual(['mat-ex-quadro', 'mat-ex-lista3', 'mat-ex-p1'])
    expect(moverNaLista(l, 'mat-ex-lista3', 'm-calculo', 'mat-ex-p1')).toBe(l)
    // Na fila (sem matéria) não se arrasta.
    expect(moverNaLista(todos, 'mat-ex-quadro', 'm-calculo')).toBe(todos)
  })

  it('o redutor ignora matéria que não existe; a ordem passa pela conferência do guardado', () => {
    const s0 = { ...estudosDeExemplo('cheio'), materiais: todos }
    expect(reduzirEstudos(s0, { tipo: 'estudos/moverMaterial', id: 'mat-ex-newton', materiaId: 'm-sumiu' })).toBe(s0)
    const s1 = reduzirEstudos(s0, { tipo: 'estudos/moverMaterial', id: 'mat-ex-lista3', materiaId: 'm-calculo', antesDe: 'mat-ex-p1' })
    expect(ids(s1.materiais!, 'm-calculo')).toEqual(['mat-ex-lista3', 'mat-ex-p1'])
  })
})
