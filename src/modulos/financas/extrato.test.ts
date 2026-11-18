import { describe, expect, it } from 'vitest'
import { celulasCsv, decodificar, ehLinhaDeSaldo, lerArquivoDeExtrato, lerCsv, lerData, lerExtrato, lerOfx, lerValorExtrato, limparDescricao, separadorCsv } from './extrato'

/** Bytes em Windows-1252 (o "CHARSET:1252" dos bancos): cada caractere até U+00FF vira um byte. */
const em1252 = (s: string) => Uint8Array.from([...s].map((c) => c.charCodeAt(0)))

const OFX_SGML = `OFXHEADER:100
DATA:OFXSGML
VERSION:102
SECURITY:NONE
ENCODING:USASCII
CHARSET:1252
COMPRESSION:NONE
OLDFILEUID:NONE
NEWFILEUID:NONE

<OFX>
<SIGNONMSGSRSV1><SONRS><STATUS><CODE>0<SEVERITY>INFO</STATUS><DTSERVER>20261117091200[-3:BRT]<LANGUAGE>POR</SONRS></SIGNONMSGSRSV1>
<BANKMSGSRSV1><STMTTRNRS><TRNUID>1<STMTRS><CURDEF>BRL
<BANKTRANLIST>
<DTSTART>20261101<DTEND>20261117
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261103120000[-3:BRT]
<TRNAMT>-850.00
<FITID>2026110301
<MEMO>ALUGUEL NOVEMBRO
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20261105
<TRNAMT>1600,00
<FITID>2026110501
<NAME>ESTAGIO BOLSA
</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261112<TRNAMT>-62.40<FITID>2026111201<MEMO>FARMÁCIA SÃO JOÃO &amp; CIA</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>sem data<TRNAMT>-10.00<FITID>X</STMTTRN>
</BANKTRANLIST>
<LEDGERBAL><BALAMT>1285.00<DTASOF>20261117</LEDGERBAL>
</STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>`

const OFX_XML = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<?OFX OFXHEADER="200" VERSION="211" SECURITY="NONE" OLDFILEUID="NONE" NEWFILEUID="NONE"?>
<OFX>
  <CREDITCARDMSGSRSV1><CCSTMTTRNRS><CCSTMTRS>
    <BANKTRANLIST>
      <STMTTRN>
        <TRNTYPE>DEBIT</TRNTYPE>
        <DTPOSTED>20261115000000.000[-3:BRT]</DTPOSTED>
        <TRNAMT>-18.90</TRNAMT>
        <FITID>abc-1</FITID>
        <MEMO>Uber *Trip</MEMO>
      </STMTTRN>
      <STMTTRN>
        <TRNTYPE>CREDIT</TRNTYPE>
        <DTPOSTED>20261110</DTPOSTED>
        <TRNAMT>450.00</TRNAMT>
        <FITID>abc-2</FITID>
        <NAME>Pix recebido</NAME>
        <MEMO>Freela site da padaria</MEMO>
      </STMTTRN>
    </BANKTRANLIST>
  </CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1>
</OFX>`

describe('OFX', () => {
  it('1.x em SGML (tags sem fechar, tudo numa linha ou uma por linha), com FITID, MEMO ou NAME e entidades', () => {
    const r = lerOfx(OFX_SGML)
    expect(r.lancamentos).toEqual([
      { data: '2026-11-03', descricao: 'Aluguel Novembro', valorCentavos: -85000, idExterno: '2026110301' },
      { data: '2026-11-05', descricao: 'Estagio Bolsa', valorCentavos: 160000, idExterno: '2026110501' },
      { data: '2026-11-12', descricao: 'Farmácia São João & Cia', valorCentavos: -6240, idExterno: '2026111201' },
    ])
    // A transação sem data não entra, e conta como ilegível.
    expect(r.ignorados).toBe(1)
  })

  it('2.x em XML (tags fechadas, cartão de crédito): MEMO tem preferência sobre NAME', () => {
    const r = lerExtrato('fatura.ofx', OFX_XML)
    expect(r).toEqual({
      ok: true,
      formato: 'ofx',
      ignorados: 0,
      lancamentos: [
        { data: '2026-11-15', descricao: 'Uber *Trip', valorCentavos: -1890, idExterno: 'abc-1' },
        { data: '2026-11-10', descricao: 'Freela site da padaria', valorCentavos: 45000, idExterno: 'abc-2' },
      ],
    })
  })

  it('banco que manda tudo positivo: a direção vem do TRNTYPE', () => {
    const ofx = '<OFX><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261101<TRNAMT>38.00<MEMO>CINEMA</STMTTRN><STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261102<TRNAMT>100.00<MEMO>PIX</STMTTRN></OFX>'
    expect(lerOfx(ofx).lancamentos.map((l) => l.valorCentavos)).toEqual([-3800, 10000])
  })

  it('arquivo .ofx sem transação legível: "não tem lançamentos legíveis"', () => {
    expect(lerExtrato('extrato-outubro.ofx', 'OFXHEADER:100\n<OFX><BANKTRANLIST></BANKTRANLIST></OFX>')).toEqual({
      ok: false,
      motivo: 'vazio',
      mensagem: 'O arquivo extrato-outubro.ofx não tem lançamentos legíveis.',
    })
    expect(lerExtrato('extrato.ofx', 'isto não é um extrato')).toMatchObject({ ok: false, motivo: 'vazio' })
  })

  it('CHARSET 1252: os acentos voltam certos; UTF-8 com BOM também', () => {
    const texto = decodificar(em1252('<OFX><STMTTRN><DTPOSTED>20261112<TRNAMT>-62.40<MEMO>FARMÁCIA SÃO JOÃO</STMTTRN></OFX>'))
    expect(lerOfx(texto).lancamentos[0].descricao).toBe('Farmácia São João')
    expect(decodificar(new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('Data;Histórico')]))).toBe('Data;Histórico')
  })
})

describe('CSV', () => {
  it('com ; e cabeçalho: datas DD/MM/AAAA, valores com vírgula decimal e milhar com ponto; linhas de saldo ficam de fora', () => {
    const csv = [
      'Extrato conta corrente',
      'Agência 1234;Conta 56789-0',
      '',
      'Data;Histórico;Docto.;Valor (R$);Saldo (R$)',
      '01/11/2026;SALDO ANTERIOR;;;837,40',
      '03/11/2026;ALUGUEL;000123;-850,00;-12,60',
      '05/11/2026;Estágio · bolsa;000124;1.600,00;1.587,40',
      '12/11/2026;"Farmácia São João; Boa Viagem";;-62,40;1.525,00',
      '15/11/2026;SALDO DO DIA;;;1.525,00',
      '16/11/2026;linha quebrada;;;',
    ].join('\r\n')
    expect(separadorCsv(csv)).toBe(';')
    const r = lerCsv(csv)
    expect(r?.lancamentos).toEqual([
      { data: '2026-11-03', descricao: 'Aluguel', valorCentavos: -85000 },
      { data: '2026-11-05', descricao: 'Estágio · bolsa', valorCentavos: 160000 },
      { data: '2026-11-12', descricao: 'Farmácia São João; Boa Viagem', valorCentavos: -6240 },
    ])
    expect(r?.ignorados).toBe(1)
  })

  it('com , e aspas: datas AAAA-MM-DD, valor com ponto decimal e "-45,00" entre aspas', () => {
    const csv = 'Data,Valor,Identificador,Descrição\n2026-11-15,-18.90,abc,Uber *Trip\n2026-11-16,"-45,00",def,"Mercado ""Bom Preço"""\n2026-11-10,450,ghi,Freela\n'
    expect(separadorCsv(csv)).toBe(',')
    expect(lerExtrato('nubank.csv', csv)).toEqual({
      ok: true,
      formato: 'csv',
      ignorados: 0,
      lancamentos: [
        { data: '2026-11-15', descricao: 'Uber *Trip', valorCentavos: -1890 },
        { data: '2026-11-16', descricao: 'Mercado "Bom Preço"', valorCentavos: -4500 },
        { data: '2026-11-10', descricao: 'Freela', valorCentavos: 45000 },
      ],
    })
  })

  it('colunas de débito e crédito separadas', () => {
    const csv = 'Data;Lançamento;Débito;Crédito\n03/11/2026;Aluguel;850,00;\n05/11/2026;Bolsa;;1.600,00\n'
    expect(lerCsv(csv)?.lancamentos.map((l) => [l.descricao, l.valorCentavos])).toEqual([
      ['Aluguel', -85000],
      ['Bolsa', 160000],
    ])
  })

  it('valor sem sinal com coluna D/C', () => {
    const csv = 'data;descricao;valor;tipo\n03/11/26;Aluguel;850,00;D\n05/11/26;Bolsa;1600,00;C\n'
    expect(lerCsv(csv)?.lancamentos.map((l) => [l.data, l.valorCentavos])).toEqual([
      ['2026-11-03', -85000],
      ['2026-11-05', 160000],
    ])
  })

  it('sem cabeçalho: a data, o valor e a descrição são deduzidos', () => {
    const csv = '03/11/2026;ALUGUEL;-850,00\n12/11/2026;FARMACIA SAO JOAO;-62,40\n'
    expect(lerCsv(csv)?.lancamentos).toEqual([
      { data: '2026-11-03', descricao: 'Aluguel', valorCentavos: -85000 },
      { data: '2026-11-12', descricao: 'Farmacia Sao Joao', valorCentavos: -6240 },
    ])
  })

  it('tab como separador', () => {
    expect(lerCsv('Data\tDescrição\tValor\n17/11/2026\tCafé\t-7,50\n')?.lancamentos).toEqual([{ data: '2026-11-17', descricao: 'Café', valorCentavos: -750 }])
  })

  it('CSV sem nada legível, ou que não é extrato', () => {
    expect(lerExtrato('notas.csv', 'nome;idade\nBia;20\n')).toEqual({ ok: false, motivo: 'vazio', mensagem: 'O arquivo notas.csv não tem lançamentos legíveis.' })
    expect(lerExtrato('extrato.csv', '')).toMatchObject({ ok: false, motivo: 'vazio' })
    expect(lerExtrato('extrato.pdf', '%PDF-1.7')).toEqual({ ok: false, motivo: 'formato', mensagem: 'O arquivo extrato.pdf não é um extrato em OFX ou CSV.' })
  })

  it('células com aspas e quebra de linha dentro', () => {
    expect(celulasCsv('a;"b\nc";"d ""e"""\n\n1;2;3', ';')).toEqual([
      ['a', 'b\nc', 'd "e"'],
      ['1', '2', '3'],
    ])
  })
})

describe('datas, valores e descrições', () => {
  it.each([
    ['17/11/2026', '2026-11-17'],
    ['1/2/2026', '2026-02-01'],
    ['17/11/26', '2026-11-17'],
    ['17-11-2026', '2026-11-17'],
    ['17.11.2026', '2026-11-17'],
    ['2026-11-17', '2026-11-17'],
    ['2026-11-17T10:00:00-03:00', '2026-11-17'],
    ['17/11/2026 14:32', '2026-11-17'],
    ['31/11/2026', undefined],
    ['2026-13-01', undefined],
    ['ontem', undefined],
  ])('data "%s" → %s', (texto, esperado) => {
    expect(lerData(texto)).toBe(esperado)
  })

  it.each([
    ['-45,00', -4500],
    ['45,90', 4590],
    ['45,9', 4590],
    ['1.234,56', 123456],
    ['-1.234.567,89', -123456789],
    ['1,234.56', 123456],
    ['-850.00', -85000],
    ['1.500', 150000],
    ['1500', 150000],
    ['R$ 45,00', 4500],
    ['R$ -45,00', -4500],
    ['- R$ 45,00', -4500],
    ['− R$ 45,00', -4500],
    ['(45,00)', -4500],
    ['45,00 D', -4500],
    ['45,00C', 4500],
    ['45,00-', -4500],
    ['+1.600,00', 160000],
    ['0,05', 5],
    ['', undefined],
    ['abc', undefined],
    ['12,34,56', undefined],
    ['45,', undefined],
  ])('valor "%s" → %s', (texto, esperado) => {
    expect(lerValorExtrato(texto)).toBe(esperado)
  })

  it('descrição toda em maiúsculas fica legível; o resto só perde espaços repetidos', () => {
    expect(limparDescricao('UBER   *TRIP HELP.UBER.COM')).toBe('Uber *Trip Help.Uber.Com')
    expect(limparDescricao('PAG FEIRA DE CASA AMARELA')).toBe('Pag Feira de Casa Amarela')
    expect(limparDescricao('  Mercado  Bom Preço ')).toBe('Mercado Bom Preço')
  })
})

describe('arquivo escolhido', () => {
  const arquivo = (name: string, conteudo: Uint8Array, size = conteudo.length) => ({ name, size, arrayBuffer: async () => conteudo.slice().buffer })

  it('lê os bytes, decodifica e interpreta', async () => {
    const r = await lerArquivoDeExtrato(arquivo('extrato.csv', em1252('Data;Histórico;Valor\n12/11/2026;FARMÁCIA;-62,40\n')))
    expect(r).toMatchObject({ ok: true, formato: 'csv', lancamentos: [{ descricao: 'Farmácia', valorCentavos: -6240 }] })
  })

  it('falha ao ler os bytes (arquivo mudou depois de escolhido) rejeita, para a tela avisar', async () => {
    const quebrado = { name: 'x.csv', size: 10, arrayBuffer: () => Promise.reject(new DOMException('mudou', 'NotReadableError')) }
    await expect(lerArquivoDeExtrato(quebrado)).rejects.toThrow()
  })

  it('arquivo grande demais nem é lido', async () => {
    const r = await lerArquivoDeExtrato(arquivo('enorme.csv', new Uint8Array(1), 6 * 1024 * 1024))
    expect(r).toMatchObject({ ok: false, motivo: 'grande' })
  })
})

describe('CSV · layouts de banco que enganavam', () => {
  it('Banco do Brasil: "Saldo Anterior" no começo e "S A L D O" no fim ficam de fora (não viram receita)', () => {
    const bb = [
      '"Data","Dependencia Origem","Histórico","Data do Balancete","Número do documento","Valor",',
      '"31/10/2026","","Saldo Anterior","","0","837,40",',
      '"16/11/2026","","Pix - Recebido","","1","250,00",',
      '"17/11/2026","","Compra com Cartão","","2","-45,00",',
      '"17/11/2026","","S A L D O","","0","1587,40",',
    ].join('\n')
    const r = lerExtrato('bb.csv', bb)
    expect(r).toMatchObject({ ok: true, ignorados: 0 })
    if (!r.ok) return
    expect(r.lancamentos.map((l) => [l.descricao, l.valorCentavos])).toEqual([
      ['Pix - Recebido', 25000],
      ['Compra com Cartão', -4500],
    ])
  })

  it('linhas de saldo: junto, com letras soltas e abreviado; o que só começa parecido continua', () => {
    for (const s of ['Saldo Anterior', 'SALDO DO DIA', 'S A L D O', 's a l d o  anterior', 'SDO CTA/APLIC AUTOM', 'Saldo', 'Total: saldo atual']) expect(ehLinhaDeSaldo(s), s).toBe(true)
    for (const s of ['Saldão da Ótica', 'Pix a Maria', 'Rua Saldanha', 'Sdomini Lanches', 'Compra com cartão']) expect(ehLinhaDeSaldo(s), s).toBe(false)
  })

  it('fatura do cartão (Nubank: date,title,amount): compra positiva vira gasto, estorno vira entrada e o pagamento da fatura fica de fora', () => {
    const r = lerExtrato('nubank-cartao.csv', 'date,title,amount\n2026-11-01,Uber *Trip,18.90\n2026-11-02,Pagamento recebido,-500.00\n2026-11-03,Estorno de "Loja X",-30.00\n')
    expect(r).toMatchObject({ ok: true, formato: 'csv', ignorados: 0 })
    if (!r.ok) return
    expect(r.lancamentos.map((l) => [l.descricao, l.valorCentavos])).toEqual([
      ['Uber *Trip', -1890],
      ['Estorno de "Loja X"', 3000],
    ])
  })

  it('fatura antiga do Nubank, com a categoria (date,category,title,amount), também', () => {
    const r = lerExtrato('fatura.csv', 'date,category,title,amount\n2026-11-04,transporte,99 Pop,12.50\n')
    expect(r.ok && r.lancamentos).toEqual([{ data: '2026-11-04', descricao: '99 Pop', valorCentavos: -1250, cartao: true }])
  })

  it('a conta do Nubank (Data,Valor,Identificador,Descrição) continua com o sinal do banco', () => {
    const r = lerExtrato('nubank-conta.csv', 'Data,Valor,Identificador,Descrição\n17/11/2026,-45.00,abc,Compra no débito\n16/11/2026,120.00,def,Transferência recebida\n')
    expect(r.ok && r.lancamentos.map((l) => l.valorCentavos)).toEqual([-4500, 12000])
  })
})
