import type { Evento } from '../../../dados/agenda'
import { citaMateria, semAcento, type EstadoEstudos, type Materia } from '../../../dados/estudos'
import { dataCurta, diaAbrev, horaMin, instante, isoData } from '../../../dados/formato'
import { familiaDe, type Material, type TipoMaterial } from '../../../dados/materiais'

/**
 * Sugestão de matéria para um material que acabou de chegar (fila "Para organizar"). Tudo aqui é puro e local; a IA
 * (quando ligada) só acrescenta a sugestão dela, guardada em `material.sugestaoIA`.
 *
 * Fontes, da mais forte para a mais fraca:
 * 1. Horário da aula: a data do arquivo (a da foto, quando há EXIF) cai dentro de um evento da Agenda que cita uma
 *    matéria ("Aula de Física II", 09:00–11:00, com 20 min de folga antes e depois). Também propõe a data da aula.
 * 2. Nome do arquivo e começo do texto: citam a matéria pelo nome ("fisica-2", "Cálculo II"), por uma abreviação
 *    ("calc"), ou falam de assuntos que a pessoa já estuda nela (sessões, revisões, materiais já organizados).
 * 3. IA: a matéria que ela escolheu entre as existentes.
 */

export interface Sugestao {
  materiaId: string
  /** Por que esta matéria, em frases curtas ("Foto de seg, 16/11, 10:15, durante “Aula de Cálculo II”"). */
  motivos: string[]
  /** Data da aula proposta 'YYYY-MM-DD' (do evento da Agenda). */
  dataAula?: string
  /** Assunto proposto (da IA ou do assunto que bateu). */
  assunto?: string
  pontos: number
}

const PESO_AULA = 6
const PESO_NOME = 4
const PESO_IA = 3.5
const PESO_ABREVIACAO = 2
const PESO_ASSUNTO = 1.5
/** Folga em volta da aula: a foto do quadro tirada logo antes ou logo depois também conta. */
const FOLGA_MS = 20 * 60_000

const ROMANOS: Record<string, string> = { i: '1', ii: '2', iii: '3', iv: '4', v: '5', vi: '6' }

/** Texto comparável: sem acento, minúsculo, separadores viram espaço e números romanos viram algarismos. */
export function normalizar(t: string): string {
  return semAcento(t)
    .replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((p) => ROMANOS[p] ?? p)
    .join(' ')
}

const PARADAS = new Set(
  'de da do das dos e o a os as em no na nos nas um uma para por com sem que se ao aos the and of to in for on with aula aulas lista prova img image foto scan pdf doc docx ppt pptx final versao parte unit'.split(
    ' ',
  ),
)

/** Palavras que dizem algo (4 letras ou mais, fora as de ligação). */
export function palavras(t: string): string[] {
  return normalizar(t)
    .split(' ')
    .filter((p) => p.length >= 4 && !PARADAS.has(p) && !/^\d+$/.test(p))
}

/** Vocabulário de cada matéria: os assuntos que a pessoa já estudou, revisou ou organizou nela. */
export function vocabulario(s: EstadoEstudos): Map<string, Map<string, string>> {
  const voc = new Map<string, Map<string, string>>()
  const somar = (materiaId: string, frase?: string) => {
    if (!frase) return
    let m = voc.get(materiaId)
    if (!m) voc.set(materiaId, (m = new Map()))
    for (const p of palavras(frase)) if (!m.has(p)) m.set(p, frase)
  }
  for (const x of s.sessoes) somar(x.materiaId, x.assunto)
  for (const r of s.revisoes) somar(r.materiaId, r.tema)
  for (const m of s.materiais ?? []) if (m.materiaId) somar(m.materiaId, m.assunto)
  return voc
}

/** O evento da Agenda (que cita uma matéria) em que o instante cai. */
export function aulaNoInstante(materias: readonly Materia[], eventos: readonly Evento[], ms: number): { evento: Evento; materia: Materia } | null {
  const porNome = [...materias].sort((a, b) => b.nome.length - a.nome.length)
  for (const evento of eventos) {
    if (evento.diaInteiro) continue
    const ini = instante(evento.data, evento.inicio) - FOLGA_MS
    const fim = instante(evento.data, evento.fim) + FOLGA_MS
    if (ms < ini || ms > fim) continue
    const titulo = semAcento(evento.titulo)
    const materia = porNome.find((m) => citaMateria(titulo, semAcento(m.nome)))
    if (materia) return { evento, materia }
  }
  return null
}

/** O nome da matéria, comparável e sem as palavras de ligação ("Inglês instrumental" → "ingles instrumental"). */
const nomeComparavel = (m: Materia) => normalizar(m.nome)

/** O texto cita o nome inteiro da matéria (palavra por palavra, "fisica 2" em "aula fisica 2 newton"). */
function citaNome(texto: string, m: Materia): boolean {
  const nome = nomeComparavel(m)
  return !!nome && ` ${texto} `.includes(` ${nome} `)
}

/** Uma palavra do texto abrevia a primeira palavra do nome ("calc" → "calculo", "alg" → "algoritmos"; 3+ letras). */
function abreviaNome(texto: string, m: Materia): string | null {
  const primeira = nomeComparavel(m).split(' ')[0]
  if (!primeira || primeira.length < 4) return null
  for (const p of texto.split(' ')) {
    if (p.length >= 3 && p.length < primeira.length && primeira.startsWith(p) && !PARADAS.has(p)) return p
  }
  return null
}

const lista = (xs: string[]) => xs.map((x) => `“${x}”`).join(', ')

export interface EntradaSugestao {
  materias: readonly Materia[]
  eventos: readonly Evento[]
  vocabulario: Map<string, Map<string, string>>
}

/** Até 3 matérias para o material, da mais provável para a menos, com os motivos. Vazio se nada bateu. */
export function sugerirMaterias(m: Pick<Material, 'nome' | 'mime' | 'criadoEm' | 'trecho' | 'sugestaoIA'>, e: EntradaSugestao): Sugestao[] {
  const porId = new Map<string, Sugestao>()
  const somar = (materiaId: string, pontos: number, motivo: string, extra: Partial<Sugestao> = {}) => {
    const s = porId.get(materiaId) ?? { materiaId, motivos: [], pontos: 0 }
    s.pontos += pontos
    s.motivos.push(motivo)
    if (extra.dataAula && !s.dataAula) s.dataAula = extra.dataAula
    if (extra.assunto && !s.assunto) s.assunto = extra.assunto
    porId.set(materiaId, s)
  }

  // 1. Horário da aula.
  if (m.criadoEm) {
    const ms = Date.parse(m.criadoEm)
    const aula = Number.isFinite(ms) ? aulaNoInstante(e.materias, e.eventos, ms) : null
    if (aula) {
      const d = new Date(ms)
      const quando = `${diaAbrev(isoData(d), true)}, ${dataCurta(isoData(d))}, ${horaMin(d)}`
      const oQue = familiaDe(m) === 'imagem' ? 'Foto' : 'Arquivo'
      somar(aula.materia.id, PESO_AULA, `${oQue} de ${quando}, durante “${aula.evento.titulo}”`, { dataAula: aula.evento.data })
    }
  }

  // 2. Nome do arquivo e começo do texto.
  const nome = normalizar(m.nome.replace(/\.[a-z0-9]{1,5}$/i, ''))
  const texto = m.trecho ? normalizar(m.trecho) : ''
  for (const materia of e.materias) {
    if (citaNome(nome, materia)) somar(materia.id, PESO_NOME, `O nome do arquivo cita “${materia.nome}”`)
    else if (texto && citaNome(texto, materia)) somar(materia.id, PESO_NOME - 1, `O texto cita “${materia.nome}”`)
    else {
      const abrev = abreviaNome(nome, materia)
      if (abrev) somar(materia.id, PESO_ABREVIACAO, `“${abrev}” no nome lembra “${materia.nome}”`)
    }
    const voc = e.vocabulario.get(materia.id)
    if (voc) {
      const achadas = new Map<string, string>()
      for (const p of new Set([...nome.split(' '), ...texto.split(' ')])) {
        const frase = voc.get(p)
        if (frase && !achadas.has(frase)) achadas.set(frase, p)
      }
      if (achadas.size) {
        const frases = [...achadas.keys()].slice(0, 2)
        somar(materia.id, PESO_ASSUNTO * Math.min(achadas.size, 3), `Fala de ${lista(frases)}, que você estuda em ${materia.nome}`, { assunto: frases[0] })
      }
    }
  }

  // 3. IA.
  if (m.sugestaoIA && e.materias.some((x) => x.id === m.sugestaoIA!.materiaId)) {
    somar(m.sugestaoIA.materiaId, PESO_IA, m.sugestaoIA.assunto ? `A IA leu como “${m.sugestaoIA.assunto}”` : 'Sugestão da IA', { assunto: m.sugestaoIA.assunto })
  }

  return [...porId.values()].sort((a, b) => b.pontos - a.pontos).slice(0, 3)
}

/** O tipo provável, pelo nome e pelo formato (a pessoa troca se não for). `naAula`: o arquivo é de durante uma aula. */
export function tipoProvavel(m: Pick<Material, 'nome' | 'mime'>, naAula = false): TipoMaterial {
  // Sem separar letra de número aqui: "P1" é prova, não "p 1".
  const n = semAcento(m.nome).replace(/[^a-z0-9]+/g, ' ')
  const tem = (re: RegExp) => re.test(n)
  if (tem(/\b(lista|exercicios?|exercises?|problem set)\b/)) return 'lista'
  if (tem(/\b(prova|p1|p2|p3|exame|exam|simulado|gabarito)\b/)) return 'prova'
  if (tem(/\b(slides?|apresentacao)\b/)) return 'slides'
  if (tem(/\b(livro|capitulo|artigo|paper|reading|book|chapter)\b/)) return 'leitura'
  const f = familiaDe(m)
  if (f === 'apresentacao') return 'slides'
  if (f === 'imagem') return naAula ? 'quadro' : 'anotacao'
  if (f === 'documento' || f === 'texto') return 'anotacao'
  return 'outro'
}

// ---------------------------------------------------------------- data da foto (EXIF)

/**
 * A data em que a foto foi tirada (EXIF DateTimeOriginal, ou DateTime), em ISO; null se não houver. Lê só o começo do
 * JPEG. A data do EXIF não tem fuso: vale a hora local do app (Recife), como a da Agenda.
 */
export function dataDoExif(buf: ArrayBuffer): string | null {
  const v = new DataView(buf)
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null
  let p = 2
  while (p + 4 <= v.byteLength) {
    if (v.getUint8(p) !== 0xff) return null
    const marcador = v.getUint8(p + 1)
    const tamanho = v.getUint16(p + 2)
    if (marcador === 0xe1 && p + 10 <= v.byteLength && v.getUint32(p + 4) === 0x45786966) return lerTiff(v, p + 10, Math.min(v.byteLength, p + 2 + tamanho))
    if (marcador === 0xda) return null
    p += 2 + tamanho
  }
  return null
}

function lerTiff(v: DataView, ini: number, fim: number): string | null {
  if (ini + 8 > fim) return null
  const le = v.getUint16(ini) === 0x4949
  const u16 = (o: number) => v.getUint16(ini + o, le)
  const u32 = (o: number) => v.getUint32(ini + o, le)
  const entradas = (ifd: number): Map<number, number> => {
    const r = new Map<number, number>()
    if (ini + ifd + 2 > fim) return r
    const n = u16(ifd)
    for (let i = 0; i < n; i++) {
      const e = ifd + 2 + i * 12
      if (ini + e + 12 > fim) break
      r.set(u16(e), e)
    }
    return r
  }
  const texto = (e: number): string | null => {
    const n = u32(e + 4)
    const o = n > 4 ? u32(e + 8) : e + 8
    if (n < 19 || ini + o + 19 > fim) return null
    let s = ''
    for (let i = 0; i < 19; i++) s += String.fromCharCode(v.getUint8(ini + o + i))
    return s
  }
  const ifd0 = entradas(u32(4))
  let bruto: string | null = null
  const exif = ifd0.get(0x8769)
  if (exif !== undefined) {
    const sub = entradas(u32(exif + 8))
    const original = sub.get(0x9003)
    if (original !== undefined) bruto = texto(original)
  }
  if (!bruto) {
    const dt = ifd0.get(0x0132)
    if (dt !== undefined) bruto = texto(dt)
  }
  const m = bruto?.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/)
  if (!m || m[1] === '0000') return null
  return new Date(instante(`${m[1]}-${m[2]}-${m[3]}`, `${m[4]}:${m[5]}`) + Number(m[6]) * 1000).toISOString()
}
