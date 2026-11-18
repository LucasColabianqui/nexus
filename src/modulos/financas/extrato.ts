/**
 * Leitura de extrato bancário no navegador, sem servidor: OFX (1.x em SGML e 2.x em XML) e CSV (; , ou tab).
 * Funções puras: recebem bytes ou texto e devolvem os lançamentos lidos, ou o motivo de não ter dado.
 *
 * CSV aceito:
 *  - separador ; , ou tab (o mais frequente nas primeiras linhas, fora das aspas);
 *  - cabeçalho com data, descrição/histórico e valor (ou débito e crédito); sem cabeçalho, as colunas são deduzidas;
 *  - datas DD/MM/AAAA, DD/MM/AA, DD-MM-AAAA e AAAA-MM-DD;
 *  - valores 1.234,56 · -45,00 · R$ 45,00 · (45,00) · 45,00 D · 45.00 (o último separador com 1 ou 2 dígitos é o decimal);
 *  - linhas de saldo ("Saldo anterior", "SALDO DO DIA", o "S A L D O" do Banco do Brasil, "SDO CTA" do Itaú) ficam de fora
 *    sem contar como erro;
 *  - fatura de cartão no layout do Nubank (date,title,amount, com a compra positiva): o sinal é invertido e o
 *    "Pagamento recebido" (o pagamento da fatura, que já sai da conta) fica de fora.
 */

export interface LancamentoLido {
  /** 'YYYY-MM-DD' */
  data: string
  descricao: string
  /** Negativo = saída. */
  valorCentavos: number
  /** FITID do OFX, quando vem. */
  idExterno?: string
  /** Veio da fatura do cartão (compra no crédito). */
  cartao?: boolean
}

export type ResultadoExtrato =
  | { ok: true; formato: 'ofx' | 'csv'; lancamentos: LancamentoLido[]; /** Linhas com cara de lançamento que não deu para ler. */ ignorados: number }
  | { ok: false; motivo: 'formato' | 'vazio' | 'grande'; mensagem: string }

/** Acima disso o arquivo nem é lido (extrato de um ano inteiro em OFX passa longe). */
export const TAMANHO_MAXIMO = 5 * 1024 * 1024

// ---------------------------------------------------------------- texto

/** Bytes do arquivo em texto: UTF-8 quando é válido; senão Windows-1252 (o "CHARSET:1252" dos bancos brasileiros). */
export function decodificar(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^﻿/, '')
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

const normalizar = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim()

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
function desescapar(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(n) ? String.fromCodePoint(n) : m
    }
    return ENTIDADES[e.toLowerCase()] ?? m
  })
}

/** "UBER *TRIP  HELP" → "Uber *Trip Help": texto todo em maiúsculas fica legível; o resto só perde espaços repetidos. */
export function limparDescricao(s: string): string {
  const t = s.replace(/\s+/g, ' ').trim()
  if (!/\p{Lu}/u.test(t) || /\p{Ll}/u.test(t)) return t
  const pequenas = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'no', 'na'])
  return t
    .toLowerCase()
    .split(' ')
    .map((p, i) => (i > 0 && pequenas.has(p) ? p : p.replace(/(^|[*/.\-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())))
    .join(' ')
}

// ---------------------------------------------------------------- datas e valores

function dataValida(a: number, m: number, d: number): string | undefined {
  if (m < 1 || m > 12 || d < 1 || d > 31 || a < 1900 || a > 2200) return undefined
  const t = new Date(Date.UTC(a, m - 1, d))
  if (t.getUTCMonth() !== m - 1) return undefined
  return t.toISOString().slice(0, 10)
}

/** Data de extrato em 'YYYY-MM-DD': AAAA-MM-DD, DD/MM/AAAA, DD/MM/AA, DD-MM-AAAA, DD.MM.AAAA (com hora depois, ou não). */
export function lerData(s: string): string | undefined {
  const t = s.trim()
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?![\d])/)
  if (m) return dataValida(Number(m[1]), Number(m[2]), Number(m[3]))
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?![\d])/)
  if (m) {
    const ano = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
    return dataValida(ano, Number(m[2]), Number(m[1]))
  }
  return undefined
}

/** Data do OFX: AAAAMMDD[HHMMSS[.XXX]][[-3:BRT]]. */
function lerDataOfx(s: string): string | undefined {
  const m = s.trim().match(/^(\d{4})(\d{2})(\d{2})/)
  return m ? dataValida(Number(m[1]), Number(m[2]), Number(m[3])) : undefined
}

/**
 * Valor de extrato em centavos, com sinal. Aceita vírgula ou ponto decimal, milhar com o outro separador,
 * R$, o menos tipográfico, parênteses ou D no fim como saída e C no fim como entrada.
 */
export function lerValorExtrato(s: string): number | undefined {
  let t = s.trim().replace(/−/g, '-')
  if (!t) return undefined
  let negativo = false
  const parenteses = t.match(/^\((.*)\)$/)
  if (parenteses) {
    negativo = true
    t = parenteses[1]
  }
  const dc = t.match(/^(.*\d)\s*([DC])$/i)
  if (dc) {
    if (dc[2].toUpperCase() === 'D') negativo = true
    t = dc[1]
  }
  t = t.replace(/R\$/gi, '').replace(/\s+/g, '')
  if (t.startsWith('-')) {
    negativo = true
    t = t.slice(1)
  } else if (t.startsWith('+')) t = t.slice(1)
  if (t.endsWith('-')) {
    negativo = true
    t = t.slice(0, -1)
  }
  if (!/^\d[\d.,]*$/.test(t) || /[.,]$/.test(t)) return undefined

  let inteiro: string
  let decimal = ''
  const ponto = t.lastIndexOf('.')
  const virgula = t.lastIndexOf(',')
  if (ponto >= 0 && virgula >= 0) {
    // Os dois aparecem: o último é o decimal; o outro só pode ser milhar.
    const corte = Math.max(ponto, virgula)
    const milhar = corte === ponto ? ',' : '.'
    inteiro = t.slice(0, corte)
    decimal = t.slice(corte + 1)
    if (inteiro.includes(corte === ponto ? '.' : ',') || !milharValido(inteiro, milhar)) return undefined
    inteiro = inteiro.split(milhar).join('')
  } else if (ponto >= 0 || virgula >= 0) {
    const sep = ponto >= 0 ? '.' : ','
    const partes = t.split(sep)
    const ultima = partes[partes.length - 1]
    if (partes.length === 2 && ultima.length !== 3) {
      inteiro = partes[0]
      decimal = ultima
    } else if (milharValido(t, sep)) {
      inteiro = partes.join('')
    } else return undefined
  } else inteiro = t

  if (!inteiro || decimal.length > 4) return undefined
  const centavos = Number(inteiro) * 100 + Math.round(Number(`0.${decimal || '0'}`) * 100)
  if (!Number.isFinite(centavos)) return undefined
  return negativo ? -centavos : centavos
}

/** "1.234.567" com o separador de milhar dado: o primeiro grupo de 1 a 3 dígitos e os outros com 3. */
function milharValido(s: string, sep: string): boolean {
  const g = s.split(sep)
  return g.every((p, i) => (i === 0 ? /^\d{1,3}$/.test(p) : /^\d{3}$/.test(p)))
}

// ---------------------------------------------------------------- OFX

/** Pega o valor de uma tag folha no bloco: <TAG>valor (SGML, sem fechar) ou <TAG>valor</TAG> (XML). */
function tag(bloco: string, nome: string): string | undefined {
  const m = bloco.match(new RegExp(`<${nome}>([^<\\r\\n]*)`, 'i'))
  const v = m?.[1].trim()
  return v ? desescapar(v) : undefined
}

const TIPOS_SAIDA = new Set(['DEBIT', 'PAYMENT', 'FEE', 'SRVCHG', 'ATM', 'POS', 'CHECK', 'DIRECTDEBIT', 'REPEATPMT', 'CASH'])

export function lerOfx(texto: string): { lancamentos: LancamentoLido[]; ignorados: number } {
  const blocos = texto.split(/<STMTTRN>/i).slice(1).map((b) => b.split(/<\/STMTTRN>/i)[0])
  const lidos: (LancamentoLido & { tipo?: string })[] = []
  let ignorados = 0
  for (const b of blocos) {
    const data = lerDataOfx(tag(b, 'DTPOSTED') ?? tag(b, 'DTUSER') ?? '')
    const valor = lerValorExtrato(tag(b, 'TRNAMT') ?? '')
    const descricao = limparDescricao(tag(b, 'MEMO') ?? tag(b, 'NAME') ?? tag(b, 'PAYEE') ?? '')
    if (!data || valor === undefined) {
      ignorados++
      continue
    }
    if (valor === 0) continue
    const lido: LancamentoLido & { tipo?: string } = { data, descricao: descricao || (valor < 0 ? 'Saída sem descrição' : 'Entrada sem descrição'), valorCentavos: valor }
    const fitid = tag(b, 'FITID')
    if (fitid) lido.idExterno = fitid
    const tipo = tag(b, 'TRNTYPE')?.toUpperCase()
    if (tipo) lido.tipo = tipo
    lidos.push(lido)
  }
  // Alguns bancos mandam tudo positivo e dizem a direção só no TRNTYPE.
  const semNegativos = lidos.every((x) => x.valorCentavos > 0)
  const lancamentos = lidos.map(({ tipo, ...x }) => (semNegativos && tipo && TIPOS_SAIDA.has(tipo) ? { ...x, valorCentavos: -x.valorCentavos } : x))
  return { lancamentos, ignorados }
}

// ---------------------------------------------------------------- CSV

/** O separador mais frequente (fora das aspas) nas primeiras linhas com conteúdo. */
export function separadorCsv(texto: string): ';' | ',' | '\t' {
  const linhas = texto.split(/\r?\n/).filter((x) => x.trim()).slice(0, 10)
  const conta = { ';': 0, '\t': 0, ',': 0 }
  for (const linha of linhas) {
    let aspas = false
    for (const c of linha) {
      if (c === '"') aspas = !aspas
      else if (!aspas && c in conta) conta[c as keyof typeof conta]++
    }
  }
  if (conta[';'] >= linhas.length && conta[';'] > 0) return ';'
  if (conta['\t'] >= linhas.length && conta['\t'] > 0) return '\t'
  if (conta[','] > 0) return ','
  return conta[';'] > 0 ? ';' : conta['\t'] > 0 ? '\t' : ','
}

/** Linhas e células de um CSV, com aspas ("a; b", "diz ""oi""") e quebras de linha dentro das aspas. */
export function celulasCsv(texto: string, sep: string): string[][] {
  const linhas: string[][] = []
  let linha: string[] = []
  let celula = ''
  let aspas = false
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') {
        celula += '"'
        i++
      } else if (c === '"') aspas = false
      else celula += c
    } else if (c === '"' && celula.trim() === '') {
      aspas = true
      celula = ''
    } else if (c === sep) {
      linha.push(celula)
      celula = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++
      linha.push(celula)
      linhas.push(linha)
      linha = []
      celula = ''
    } else celula += c
  }
  if (celula !== '' || linha.length) {
    linha.push(celula)
    linhas.push(linha)
  }
  return linhas.map((l) => l.map((x) => x.trim())).filter((l) => l.some((x) => x !== ''))
}

interface Colunas {
  /** Fatura de cartão (compra positiva, pagamento negativo): o sinal vira ao contrário do da conta. */
  cartao?: boolean
  data: number
  descricao: number
  valor?: number
  debito?: number
  credito?: number
  /** Coluna D/C (débito ou crédito) quando o valor vem sem sinal. */
  natureza?: number
}

/** Cabeçalhos exatos da fatura do cartão (Nubank, com e sem a categoria). */
const CABECALHOS_DE_FATURA = ['date,title,amount', 'date,category,title,amount']

function colunasDoCabecalho(linha: string[]): Colunas | undefined {
  const n = linha.map(normalizar)
  if (CABECALHOS_DE_FATURA.includes(n.join(','))) return { cartao: true, data: n.indexOf('date'), descricao: n.indexOf('title'), valor: n.indexOf('amount') }
  const achar = (re: RegExp, fora: number[] = []) => n.findIndex((x, i) => !fora.includes(i) && re.test(x))
  const data = achar(/^(data|date|dt)\b|^data[\s_]|\bdata$/)
  if (data < 0) return undefined
  const valor = achar(/\b(valor|value|amount|montante|quantia|importancia)\b/, [data])
  const debito = achar(/\b(debito|debitos|saida|saidas|debit)\b/, [data, valor])
  const credito = achar(/\b(credito|creditos|entrada|entradas|credit)\b/, [data, valor, debito])
  const natureza = achar(/^(tipo|natureza|d\/c|dc|c\/d|cd)$/, [data, valor, debito, credito])
  if (valor < 0 && (debito < 0 || credito < 0)) return undefined
  const usadas = [data, valor, debito, credito, natureza].filter((i) => i >= 0)
  let descricao = achar(/\b(descricao|historico|lancamento|memo|detalhe|detalhes|estabelecimento|title|titulo|description|nome|identificacao)\b/, usadas)
  if (descricao < 0) descricao = n.findIndex((_, i) => !usadas.includes(i) && !/saldo|documento|doc|id|identificador/.test(n[i]))
  if (descricao < 0) return undefined
  const sim = (i: number) => (i >= 0 ? i : undefined)
  return { data, descricao, valor: sim(valor), debito: valor < 0 ? sim(debito) : undefined, credito: valor < 0 ? sim(credito) : undefined, natureza: sim(natureza) }
}

/** Sem cabeçalho: a data é a primeira coluna que parece data, o valor a última que parece valor, a descrição o texto mais longo. */
function colunasDeduzidas(linha: string[]): Colunas | undefined {
  const data = linha.findIndex((x) => lerData(x) !== undefined)
  if (data < 0) return undefined
  let valor = -1
  for (let i = linha.length - 1; i >= 0; i--) if (i !== data && lerValorExtrato(linha[i]) !== undefined) {
    valor = i
    break
  }
  if (valor < 0) return undefined
  let descricao = -1
  linha.forEach((x, i) => {
    if (i !== data && i !== valor && /\p{L}/u.test(x) && (descricao < 0 || x.length > linha[descricao].length)) descricao = i
  })
  if (descricao < 0) return undefined
  return { data, descricao, valor }
}

/**
 * Linha de saldo, que não é lançamento: "Saldo anterior", "SALDO DO DIA", "SDO CTA/APLIC AUTOM" e o "S A L D O"
 * do Banco do Brasil (as letras soltas são juntadas antes de testar).
 */
export function ehLinhaDeSaldo(descricao: string): boolean {
  const junto = normalizar(descricao).replace(/\b(\p{L}) (?=\p{L}\b)/gu, '$1')
  return /^(saldo|sdo)\b|\bsaldo (anterior|do dia|final|inicial|disponivel|atual)\b/.test(junto)
}

export function lerCsv(texto: string): { lancamentos: LancamentoLido[]; ignorados: number } | undefined {
  const linhas = celulasCsv(texto, separadorCsv(texto))
  if (!linhas.length) return undefined
  let inicio = 0
  let colunas: Colunas | undefined
  for (let i = 0; i < Math.min(15, linhas.length); i++) {
    colunas = colunasDoCabecalho(linhas[i])
    if (colunas) {
      inicio = i + 1
      break
    }
  }
  if (!colunas) {
    const i = linhas.findIndex((l) => colunasDeduzidas(l))
    if (i < 0) return undefined
    colunas = colunasDeduzidas(linhas[i])!
    inicio = i
  }
  const c = colunas
  const lancamentos: LancamentoLido[] = []
  let ignorados = 0
  for (const linha of linhas.slice(inicio)) {
    const descricaoBruta = linha[c.descricao] ?? ''
    if (ehLinhaDeSaldo(descricaoBruta)) continue
    // Na fatura, o pagamento é dinheiro que já saiu da conta: entrar aqui seria contar a mesma coisa duas vezes.
    if (c.cartao && /^pagamento recebido\b/.test(normalizar(descricaoBruta))) continue
    const data = lerData(linha[c.data] ?? '')
    let valor: number | undefined
    if (c.valor !== undefined) {
      valor = lerValorExtrato(linha[c.valor] ?? '')
      const natureza = c.natureza !== undefined ? normalizar(linha[c.natureza] ?? '') : ''
      if (valor !== undefined && valor > 0 && /^(d|deb|debito|saida)/.test(natureza)) valor = -valor
    } else {
      const deb = lerValorExtrato(linha[c.debito!] ?? '')
      const cred = lerValorExtrato(linha[c.credito!] ?? '')
      if (deb !== undefined || cred !== undefined) valor = (cred ?? 0) - Math.abs(deb ?? 0)
    }
    if (!data || valor === undefined) {
      ignorados++
      continue
    }
    if (valor === 0) continue
    if (c.cartao) valor = -valor
    const descricao = limparDescricao(descricaoBruta) || (valor < 0 ? 'Saída sem descrição' : 'Entrada sem descrição')
    lancamentos.push({ data, descricao, valorCentavos: valor, ...(c.cartao ? { cartao: true } : {}) })
  }
  return { lancamentos, ignorados }
}

// ---------------------------------------------------------------- entrada única

const pareceOfx = (texto: string) => /<OFX>|^\s*OFXHEADER\s*:/im.test(texto) || /<STMTTRN>/i.test(texto)

/**
 * Lê o extrato pelo conteúdo (o nome só ajuda a decidir quando o conteúdo não diz).
 * Devolve os lançamentos do mais antigo para o mais novo, como vêm do banco.
 */
export function lerExtrato(nome: string, texto: string): ResultadoExtrato {
  const ext = nome.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1]
  const semLancamentos = { ok: false as const, motivo: 'vazio' as const, mensagem: `O arquivo ${nome} não tem lançamentos legíveis.` }
  if (pareceOfx(texto) || ext === 'ofx') {
    const r = lerOfx(texto)
    return r.lancamentos.length ? { ok: true, formato: 'ofx', ...r } : semLancamentos
  }
  if (ext && ext !== 'csv' && ext !== 'txt') return { ok: false, motivo: 'formato', mensagem: `O arquivo ${nome} não é um extrato em OFX ou CSV.` }
  if (/[\0]/.test(texto)) return { ok: false, motivo: 'formato', mensagem: `O arquivo ${nome} não é um extrato em OFX ou CSV.` }
  const r = lerCsv(texto)
  return r?.lancamentos.length ? { ok: true, formato: 'csv', ...r } : semLancamentos
}

/** Lê o arquivo escolhido no <input type=file>: confere o tamanho, decodifica e interpreta. */
export async function lerArquivoDeExtrato(arquivo: { name: string; size: number; arrayBuffer: () => Promise<ArrayBuffer> }): Promise<ResultadoExtrato> {
  if (arquivo.size > TAMANHO_MAXIMO) return { ok: false, motivo: 'grande', mensagem: `O arquivo ${arquivo.name} passa de 5 MB e não parece um extrato.` }
  const bytes = new Uint8Array(await arquivo.arrayBuffer())
  return lerExtrato(arquivo.name, decodificar(bytes))
}
