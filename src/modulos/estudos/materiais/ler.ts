import { TAMANHO_TRECHO, familiaDe } from '../../../dados/materiais'
import { dataDoExif } from './sugerir'

/** Limite por arquivo. */
export const LIMITE_BYTES = 25 * 1024 * 1024

/** O que o seletor de arquivos aceita (no celular, o mesmo botão oferece a câmera e a galeria). */
export const ACEITOS =
  'image/*,application/pdf,.pdf,.doc,.docx,.odt,.rtf,.ppt,.pptx,.odp,.key,.xls,.xlsx,.ods,.csv,.txt,.md,text/plain,text/markdown'

const EXTENSOES = new Set(['pdf', 'doc', 'docx', 'odt', 'rtf', 'ppt', 'pptx', 'odp', 'key', 'xls', 'xlsx', 'ods', 'csv', 'txt', 'md', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif'])

/** O formato é aceito? (imagem, PDF, documento, apresentação, planilha ou texto) */
export function aceito(f: { name: string; type: string }): boolean {
  const ext = f.name.includes('.') ? f.name.slice(f.name.lastIndexOf('.') + 1).toLowerCase() : ''
  return f.type.startsWith('image/') || f.type === 'application/pdf' || f.type.startsWith('text/') || EXTENSOES.has(ext)
}

/** Texto curto, sem quebras repetidas, cortado no tamanho que vai para a loja. */
export function encurtar(t: string): string | undefined {
  const r = t.replace(/\s+/g, ' ').trim().slice(0, TAMANHO_TRECHO)
  return r || undefined
}

/**
 * Detalhes que ajudam a sugerir a matéria: quando o arquivo foi criado (a data da foto no EXIF, senão a última
 * modificação) e o começo do texto (txt, md; o PDF é lido à parte, ver pdf.ts). Nunca falha: o que não der para ler fica de fora.
 */
export async function lerDetalhes(f: File): Promise<{ criadoEm?: string; trecho?: string }> {
  const r: { criadoEm?: string; trecho?: string } = {}
  const familia = familiaDe({ nome: f.name, mime: f.type })
  try {
    if (familia === 'imagem' && (f.type === 'image/jpeg' || /\.jpe?g$/i.test(f.name))) {
      const exif = dataDoExif(await f.slice(0, 256 * 1024).arrayBuffer())
      if (exif) r.criadoEm = exif
    }
    if (familia === 'texto') r.trecho = encurtar(await f.slice(0, 16 * 1024).text())
  } catch {
    // Arquivo que não abriu: fica sem esses detalhes.
  }
  if (!r.criadoEm && f.lastModified) r.criadoEm = new Date(f.lastModified).toISOString()
  return r
}
