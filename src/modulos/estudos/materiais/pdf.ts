/**
 * Texto das primeiras páginas de um PDF, lido neste navegador com o pdf.js (carregado só quando um PDF chega: não pesa
 * na abertura do app). Serve para sugerir a matéria e para a busca; nada sai do aparelho por aqui.
 * PDF escaneado (só imagem) não tem texto: devolve vazio, e a sugestão fica com o nome e o horário.
 */
export async function textoDoPdf(arquivo: Blob, paginas = 3): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  const { default: trabalhador } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = trabalhador
  const tarefa = pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) })
  const doc = await tarefa.promise
  try {
    const partes: string[] = []
    for (let i = 1; i <= Math.min(paginas, doc.numPages); i++) {
      const pagina = await doc.getPage(i)
      const conteudo = await pagina.getTextContent()
      partes.push(conteudo.items.map((x) => ('str' in x ? x.str : '')).join(' '))
    }
    return partes.join(' ')
  } finally {
    void tarefa.destroy()
  }
}
