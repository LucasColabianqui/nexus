// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { Toasts } from '../../componentes/Toasts'
import { definirRelogio, dinheiro } from '../../dados/formato'
import { resumoDoMes } from '../../dados/financas'
import { estadoInicial, ProvedorLoja, useLoja, type Estado } from '../../dados/loja'
import type { Demo } from '../../dados/tipos'
import type { Ponto } from '../../ponto'
import { GIRO_MS, ResumoDoMesCartoes } from './Partes'
import { TelaFinancas } from './TelaFinancas'

let atual: Estado
function Espiao() {
  atual = useLoja().estado
  return null
}

function montar(demo: Demo = 'cheio', ponto: Ponto = 'desktop') {
  const r = render(
    <ProvedorLoja demo={demo}>
      <TelaFinancas ponto={ponto} />
      <Toasts />
      <Espiao />
    </ProvedorLoja>,
  )
  return { ...r, user: userEvent.setup() }
}

const entradaDeArquivo = () => document.querySelector('input[type=file]') as HTMLInputElement
const arquivo = (nome: string, conteudo: string) => new File([conteudo], nome, { type: 'text/plain' })

const OFX = `OFXHEADER:100
<OFX><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261117<TRNAMT>-23.50<FITID>A1<MEMO>SUPERMERCADO BOM PRECO</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261116<TRNAMT>120.00<FITID>A2<MEMO>PIX MONITORIA</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261115<TRNAMT>-18.90<FITID>A3<MEMO>Uber</STMTTRN>
</BANKTRANLIST></OFX>`

beforeAll(() => {
  // O jsdom não tem showModal/close no <dialog>.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})
// Terça, 17/11/2026, 14:32 em Recife.
beforeEach(() => definirRelogio(Date.UTC(2026, 10, 17, 17, 32)))
afterEach(cleanup)

describe('Finanças · mês', () => {
  it('computador: resumo, tabela com o total, envelopes nos três estados e a reserva', () => {
    montar()
    expect(screen.getByRole('heading', { level: 1, name: 'Finanças' })).toBeTruthy()
    expect(screen.getByText('novembro · atualizado em 17/11 às 09:12')).toBeTruthy()
    expect(screen.getByText('R$ 1.285,00')).toBeTruthy()
    expect(screen.getByText('+ R$ 2.300,00')).toBeTruthy()
    expect(screen.getByText('− R$ 1.852,40')).toBeTruthy()
    expect(screen.getByText('Previsão em 30/11')).toBeTruthy()

    const tabela = screen.getByRole('table', { name: 'Lançamentos de novembro' })
    expect(within(tabela).getAllByRole('row')).toHaveLength(1 + 22 + 1)
    const total = within(tabela).getByRole('rowheader', { name: 'Saldo do mês' }).closest('tr')!
    expect(total.textContent).toContain('R$ 447,60')
    expect(within(tabela).getByRole('button', { name: 'Editar Uber' }).closest('tr')!.textContent).toContain('− R$ 18,90')

    expect(screen.getByRole('progressbar', { name: 'Mercado' }).getAttribute('aria-valuetext')).toBe('R$ 330,00 de R$ 500,00')
    expect(screen.getByText('Perto do limite: faltam R$ 20,00')).toBeTruthy()
    expect(screen.getByText('Acima do limite em R$ 30,00')).toBeTruthy()
    expect(screen.getByRole('progressbar', { name: 'Reserva de emergência' }).getAttribute('aria-valuetext')).toBe('2,4 de 6 meses')
    // Um Primário por tela.
    expect(document.querySelectorAll('.botao--primario')).toHaveLength(1)
  })

  it('celular: lista em vez de tabela; o resumo é um carrossel com os 4 cartões', () => {
    montar('cheio', 'celular')
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByRole('list', { name: 'Lançamentos de novembro' }).children).toHaveLength(22)
    const carrossel = screen.getByRole('region', { name: 'Resumo do mês' })
    for (const r of ['Saldo', 'Receitas', 'Despesas', 'Previsão em 30/11']) expect(within(carrossel).getByText(r)).toBeTruthy()
    expect(within(carrossel).getAllByRole('button', { name: /Mostrar o cartão/ })).toHaveLength(4)
  })

  it('o carrossel gira sozinho e para de vez quando a pessoa arrasta', () => {
    vi.useFakeTimers()
    try {
      montar('cheio', 'celular')
      const atual = () => screen.getAllByRole('button', { name: /Mostrar o cartão/ }).findIndex((b) => b.getAttribute('aria-current') === 'true')
      expect(atual()).toBe(0)
      act(() => vi.advanceTimersByTime(GIRO_MS))
      expect(atual()).toBe(1)
      fireEvent.pointerDown(document.querySelector('.fin-carrossel__trilho')!)
      act(() => vi.advanceTimersByTime(GIRO_MS * 3))
      expect(atual()).toBe(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('o gasto do fluxo B chega ao mês: os números do Figma', async () => {
    const { rerender } = montar()
    const lancamento = { id: 'l-b', versao: 1, descricao: 'Mercado', categoria: 'Alimentação', envelopeId: 'env-mercado', valorCentavos: -4500, data: '2026-11-17', hora: '14:32', origem: 'voz' as const }
    function Lancar() {
      const { despachar } = useLoja()
      return (
        <button type="button" onClick={() => despachar({ tipo: 'financas/lancar', lancamento })}>
          lançar
        </button>
      )
    }
    rerender(
      <ProvedorLoja demo="cheio">
        <TelaFinancas ponto="desktop" />
        <Lancar />
        <Espiao />
      </ProvedorLoja>,
    )
    await userEvent.setup().click(screen.getByRole('button', { name: 'lançar' }))
    expect(screen.getByText('R$ 1.240,00')).toBeTruthy()
    expect(screen.getByText('R$ 380,00')).toBeTruthy()
    expect(screen.getByRole('progressbar', { name: 'Mercado' }).getAttribute('aria-valuetext')).toBe('R$ 375,00 de R$ 500,00')
    expect(within(screen.getByRole('table', { name: 'Lançamentos de novembro' })).getAllByRole('row')[1].textContent).toContain('Mercado')
  })
})

describe('Finanças · importar extrato', () => {
  it('mostra quantos entram e nada é salvo antes de Confirmar; depois, toast com Desfazer', async () => {
    const { user } = montar()
    const antes = atual.financas.lancamentos.length
    await user.upload(entradaDeArquivo(), arquivo('extrato-novembro.ofx', OFX))

    const dialogo = await screen.findByRole('dialog', { name: 'Importar extrato' })
    expect(dialogo.textContent).toContain('2 lançamentos entram de extrato-novembro.ofx.')
    expect(dialogo.textContent).toContain('1 lançamento já estava no Nexus e fica de fora.')
    expect(dialogo.textContent).toContain('Nada é salvo antes de você confirmar.')
    expect(atual.financas.lancamentos.length).toBe(antes)

    await user.click(within(dialogo).getByRole('button', { name: 'Importar 2 lançamentos' }))
    expect(atual.financas.lancamentos.length).toBe(antes + 2)
    expect(atual.financas.lancamentos.find((l) => l.descricao === 'Supermercado Bom Preco')).toMatchObject({ envelopeId: 'env-mercado', origem: 'importacao', idExterno: 'A1' })
    expect(screen.getByText('2 lançamentos importados de extrato-novembro.ofx.')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(atual.financas.lancamentos.length).toBe(antes)
    expect(atual.financas.importacao.arquivo).toBe('extrato-novembro.ofx')
  })

  it('Cancelar descarta a prévia sem salvar', async () => {
    const { user } = montar()
    const antes = atual.financas
    await user.upload(entradaDeArquivo(), arquivo('extrato.ofx', OFX))
    await user.click(within(await screen.findByRole('dialog', { name: 'Importar extrato' })).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(atual.financas).toBe(antes)
  })

  it('arquivo ruim: Aviso Perigo "Extrato não importado" com "Importar de novo"; um bom tira o aviso', async () => {
    const { user } = montar()
    await user.upload(entradaDeArquivo(), arquivo('extrato.csv', 'nome;idade\nBia;20\n'))
    const aviso = await screen.findByRole('alert')
    expect(aviso.textContent).toContain('Extrato não importado')
    expect(aviso.textContent).toContain('O arquivo extrato.csv não tem lançamentos legíveis. Exporte de novo no app do banco, em OFX ou CSV, e tente outra vez.')
    expect(within(aviso).getByRole('button', { name: 'Importar de novo' })).toBeTruthy()
    expect(atual.financas.importacao).toMatchObject({ estado: 'erro', arquivo: 'extrato.csv' })

    await user.upload(entradaDeArquivo(), arquivo('extrato.ofx', OFX))
    await user.click(await screen.findByRole('button', { name: 'Importar 2 lançamentos' }))
    await waitFor(() => expect(screen.queryByText('Extrato não importado')).toBeNull())
  })

  it('falha ao ler o arquivo (mudou depois de escolhido): o aviso Perigo pede para escolher de novo', async () => {
    const { user } = montar()
    const quebrado = arquivo('extrato.ofx', OFX)
    Object.defineProperty(quebrado, 'arrayBuffer', { value: () => Promise.reject(new DOMException('mudou', 'NotReadableError')) })
    await user.upload(entradaDeArquivo(), quebrado)
    const aviso = await screen.findByRole('alert')
    expect(aviso.textContent).toContain('Extrato não importado')
    expect(aviso.textContent).toContain('Não deu para ler o arquivo extrato.ofx. Escolha de novo.')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Desfazer de uma importação boa feita depois de um arquivo ruim não traz o aviso antigo de volta', async () => {
    const { user } = montar('erro')
    const em = atual.financas.importacao.em
    expect(screen.getByRole('alert')).toBeTruthy()
    await user.upload(entradaDeArquivo(), arquivo('novo.ofx', OFX))
    await user.click(await screen.findByRole('button', { name: 'Importar 2 lançamentos' }))
    await waitFor(() => expect(screen.queryByText('Extrato não importado')).toBeNull())

    await user.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(screen.queryByText('Extrato não importado')).toBeNull()
    expect(atual.financas.importacao).toEqual({ estado: 'ok', em })
    expect(screen.getByText('novembro · atualizado em 17/11 às 09:12')).toBeTruthy()
  })

  it('gasto já registrado à mão com o mesmo valor (até 1 dia antes) fica de fora, com nota; "Importar mesmo assim" põe de volta', async () => {
    const { user } = montar()
    const antes = atual.financas.lancamentos.length
    // O Boliche (− R$ 40,00, 16/11) foi registrado à mão; o banco escreve outra coisa.
    await user.upload(entradaDeArquivo(), arquivo('extrato.csv', 'Data;Histórico;Valor\n17/11/2026;COMPRA CARTAO BOLICHE STRIKE;-40,00\n17/11/2026;PADARIA;-12,00\n'))
    const dialogo = await screen.findByRole('dialog', { name: 'Importar extrato' })
    expect(dialogo.textContent).toContain('1 lançamento entra de extrato.csv.')
    expect(dialogo.textContent).toContain('1 lançamento do extrato parece o que você já registrou (Boliche, − R$ 40,00 em 16/11)')
    expect(dialogo.textContent).toContain('Ele fica de fora para não contar o gasto duas vezes.')
    expect(within(dialogo).getByRole('list', { name: 'Primeiros lançamentos de extrato.csv' }).children).toHaveLength(1)

    await user.click(within(dialogo).getByRole('switch', { name: 'Importar mesmo assim' }))
    expect(dialogo.textContent).toContain('Ele entra também.')
    await user.click(within(dialogo).getByRole('button', { name: 'Importar 2 lançamentos' }))
    expect(atual.financas.lancamentos.length).toBe(antes + 2)
  })

  it('?estado=erro já começa com o aviso', () => {
    montar('erro')
    expect(screen.getByRole('alert').textContent).toContain('O arquivo extrato-outubro.ofx não tem lançamentos legíveis.')
  })
})

describe('Finanças · lançamento à mão', () => {
  it('sem lançamentos: o estado vazio; "Registrar gasto" abre o formulário e o gasto entra com Desfazer', async () => {
    const { user } = montar('vazio')
    expect(screen.getByRole('heading', { name: 'Nenhum lançamento em novembro' })).toBeTruthy()
    expect(screen.getByText('novembro · nenhum lançamento')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Novo lançamento' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Registrar gasto' }))
    const dialogo = screen.getByRole('dialog', { name: 'Novo lançamento' })
    // Salvar sem valor: o erro diz como corrigir e nada é salvo.
    await user.click(within(dialogo).getByRole('button', { name: 'Registrar gasto' }))
    expect(within(dialogo).getByText('Falta o valor.')).toBeTruthy()
    expect(atual.financas.lancamentos).toHaveLength(0)

    await user.type(within(dialogo).getByRole('textbox', { name: 'Valor' }), '45')
    await user.type(within(dialogo).getByRole('textbox', { name: 'Descrição' }), 'Mercado do bairro')
    // A descrição sugere a categoria e o envelope.
    expect((within(dialogo).getByRole('combobox', { name: 'Categoria' }) as HTMLSelectElement).value).toBe('Alimentação')
    expect((within(dialogo).getByRole('combobox', { name: 'Envelope' }) as HTMLSelectElement).value).toBe('env-mercado')
    await user.click(within(dialogo).getByRole('button', { name: 'Registrar gasto' }))

    expect(atual.financas.lancamentos).toHaveLength(1)
    expect(atual.financas.lancamentos[0]).toMatchObject({ descricao: 'Mercado do bairro', valorCentavos: -4500, envelopeId: 'env-mercado', data: '2026-11-17', hora: '14:32', origem: 'manual' })
    expect(screen.getByText('Gasto registrado: − R$ 45,00 em Mercado do bairro.')).toBeTruthy()
    expect(screen.getByRole('progressbar', { name: 'Mercado' }).getAttribute('aria-valuetext')).toBe('R$ 45,00 de R$ 500,00')

    await user.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(atual.financas.lancamentos).toHaveLength(0)
    expect(screen.getByRole('heading', { name: 'Nenhum lançamento em novembro' })).toBeTruthy()
  })

  it('clicar na linha edita; Desfazer volta o que era', async () => {
    const { user } = montar()
    await user.click(screen.getByRole('button', { name: 'Editar Uber' }))
    const dialogo = screen.getByRole('dialog', { name: 'Editar lançamento' })
    const valor = within(dialogo).getByRole('textbox', { name: 'Valor' })
    expect((valor as HTMLInputElement).value).toBe('18,90')
    await user.clear(valor)
    await user.type(valor, '21,90')
    await user.click(within(dialogo).getByRole('button', { name: 'Salvar alterações' }))
    expect(atual.financas.lancamentos.find((l) => l.id === 'l-uber')).toMatchObject({ valorCentavos: -2190, versao: 2 })
    expect(screen.getByRole('progressbar', { name: 'Transporte' }).getAttribute('aria-valuetext')).toBe('R$ 183,00 de R$ 200,00')

    await user.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(atual.financas.lancamentos.find((l) => l.id === 'l-uber')).toMatchObject({ valorCentavos: -1890, envelopeId: 'env-transporte' })
  })

  it('lançado errado: "Excluir lançamento" na edição tira; Desfazer põe de volta igual', async () => {
    const { user } = montar()
    const uber = atual.financas.lancamentos.find((l) => l.id === 'l-uber')!
    await user.click(screen.getByRole('button', { name: 'Editar Uber' }))
    const dialogo = screen.getByRole('dialog', { name: 'Editar lançamento' })
    await user.click(within(dialogo).getByRole('button', { name: 'Excluir lançamento' }))
    expect(atual.financas.lancamentos.some((l) => l.id === 'l-uber')).toBe(false)
    expect(screen.getByText('Lançamento excluído: Uber.')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(atual.financas.lancamentos.find((l) => l.id === 'l-uber')).toEqual(uber)
  })

  it('lançamento novo não tem Excluir', async () => {
    const { user } = montar()
    await user.click(screen.getAllByRole('button', { name: /Registrar gasto|Novo gasto|Novo lançamento/ })[0])
    const dialogo = screen.getByRole('dialog')
    expect(within(dialogo).queryByRole('button', { name: 'Excluir lançamento' })).toBeNull()
  })
})

describe('Finanças · carregando', () => {
  afterEach(() => vi.useRealTimers())

  it('título na hora, esqueleto depois de 300 ms; passou de 10 s, o erro com "Tentar de novo", que recomeça a espera', () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 10, 17, 17, 32) })
    montar('carregando')
    expect(screen.getByRole('heading', { level: 1, name: 'Finanças' })).toBeTruthy()
    const status = screen.getByRole('status', { name: 'Carregando Finanças' })
    expect(status.querySelector('.esqueleto')).toBeNull()

    act(() => vi.advanceTimersByTime(300))
    expect(status.querySelector('.esqueleto')).not.toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()

    act(() => vi.advanceTimersByTime(9_700))
    const erro = screen.getByRole('alert')
    expect(erro.textContent).toContain('Finanças não carregou')
    expect(document.querySelector('.esqueleto')).toBeNull()
    expect(document.querySelectorAll('.botao--primario')).toHaveLength(1)

    fireEvent.click(within(erro).getByRole('button', { name: 'Tentar de novo' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('status', { name: 'Carregando Finanças' }).querySelector('.esqueleto')).toBeNull()
    act(() => vi.advanceTimersByTime(300))
    expect(document.querySelector('.esqueleto')).not.toBeNull()
  })
})

describe('meses que já fecharam', () => {
  afterEach(() => {
    window.location.hash = ''
  })

  it('a seta volta ao mês anterior (fechado, aqui sem lançamentos) e "Voltar" traz o mês atual', async () => {
    window.location.hash = '#/financas'
    const { user } = montar()
    expect(screen.getByRole('button', { name: 'Ver dezembro' })).toHaveProperty('disabled', true)
    await user.click(screen.getByRole('button', { name: 'Ver outubro' }))
    expect(window.location.hash).toBe('#/financas/2026-10')
    expect(await screen.findByText('fechado')).toBeTruthy()
    expect(screen.queryByText(/Previsão em/)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Voltar para novembro' }))
    expect(window.location.hash).toBe('#/financas')
    expect(await screen.findByText('Previsão em 30/11')).toBeTruthy()
  })

  it('o resumo de um mês fechado: saldo do último dia e resultado do mês, sem previsão', () => {
    const r = resumoDoMes(estadoInicial('cheio').financas, '2026-11-30')
    render(<ResumoDoMesCartoes resumo={r} celular={false} fechado />)
    expect(screen.getByText('Saldo no fim do mês')).toBeTruthy()
    expect(screen.getByText('Resultado do mês')).toBeTruthy()
    expect(screen.getByText(dinheiro(r.saldoDoMesCentavos, { sinal: true }))).toBeTruthy()
    expect(screen.queryByText(/Previsão/)).toBeNull()
  })

  it('um mês no futuro pelo endereço mostra o mês atual', () => {
    window.location.hash = '#/financas/2027-01'
    montar()
    expect(screen.getByText('Previsão em 30/11')).toBeTruthy()
  })
})
