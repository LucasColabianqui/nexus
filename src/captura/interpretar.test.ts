import { describe, expect, it } from 'vitest'
import { formatarValor, interpretar, lerValor, type Agora, type TipoCaptura } from './interpretar'

/** Terça, 17/11/2026, 14:32 (o "agora" do Figma). */
const AGORA: Agora = { data: '2026-11-17', hora: '14:32' }
const AREAS = ['Cálculo II', 'Física II', 'Estágio', 'Casa', 'Algoritmos']
const ler = (texto: string, forcar?: TipoCaptura) => interpretar(texto, AGORA, { areas: AREAS, forcar })

describe('valores (números em dígitos e por extenso)', () => {
  it.each([
    ['gastei 45 no mercado', 4500],
    ['gastei quarenta e cinco no mercado', 4500],
    ['paguei cento e vinte no aluguel', 12000],
    ['gastei dois mil no aluguel', 200000],
    ['paguei dois mil e quinhentos de aluguel', 250000],
    ['gastei 45,90 na farmácia', 4590],
    ['R$ 45 no uber', 4500],
    ['gastei R$45 no bar', 4500],
    ['paguei 45 reais de gasolina', 4500],
    ['gastei 45 conto no bar', 4500],
    ['gastei 1.200,50 no aluguel', 120050],
    ['gastei 2k no notebook', 200000],
    ['gastei 2 mil no notebook', 200000],
    ['quarenta e cinco reais e noventa centavos no mercado', 4590],
    ['gastei cem reais no mercado', 10000],
    ['paguei um real de xerox', 100],
  ])('“%s” → %i centavos', (texto, centavos) => {
    const r = ler(texto)
    expect(r.tipo).toBe('gasto')
    expect(r.valorCentavos).toBe(centavos)
    expect(r.valorAmbiguo).toBe(false)
  })

  it.each(['gastei quarenta e poucos no mercado', 'gastei uns 40 no mercado', 'gastei quase 50 no mercado', 'gastei entre 40 e 50 no mercado', 'gastei 40 ou 50 no mercado', 'gastei uns trocados no mercado'])(
    'valor vago fica vazio e marcado como ambíguo: “%s”',
    (texto) => {
      const r = ler(texto)
      expect(r.tipo).toBe('gasto')
      expect(r.valorCentavos).toBeUndefined()
      expect(r.valorAmbiguo).toBe(true)
      expect(r.titulo).toBe('Mercado')
    },
  )

  it('gasto sem valor dito não é ambíguo, só fica sem valor', () => {
    const r = ler('comprei pão')
    expect(r.tipo).toBe('gasto')
    expect(r.valorCentavos).toBeUndefined()
    expect(r.valorAmbiguo).toBe(false)
  })

  it('"no 99" é o aplicativo, não o valor', () => {
    const r = ler('gastei 15 no 99')
    expect(r.valorCentavos).toBe(1500)
    expect(r.titulo).toBe('99')
    expect(r.categoria).toBe('Transporte')
    expect(ler('paguei 99 no uber').valorCentavos).toBe(9900)
  })

  it('"comprei … por" usa o valor depois do "por", e não a quantidade', () => {
    const r = ler('comprei 2 cadernos por 30')
    expect(r.valorCentavos).toBe(3000)
    const livro = ler('comprei um livro por 50')
    expect(livro.valorCentavos).toBe(5000)
    expect(livro.titulo).toBe('Livro')
    expect(livro.categoria).toBe('Educação')
  })

  it('o valor e a hora não se confundem', () => {
    const r = ler('gastei 45 no mercado às 10h')
    expect(r.valorCentavos).toBe(4500)
    expect(r.hora).toBe('10:00')
  })
})

describe('gastos: o cartão de confirmação do fluxo B', () => {
  it('“gastei 45 no mercado” → Mercado · Alimentação · envelope Mercado · hoje, 14:32', () => {
    expect(ler('gastei 45 no mercado')).toEqual({
      texto: 'gastei 45 no mercado',
      tipo: 'gasto',
      titulo: 'Mercado',
      valorCentavos: 4500,
      valorAmbiguo: false,
      categoria: 'Alimentação',
      envelope: 'Mercado',
      data: '2026-11-17',
      hora: '14:32',
    })
  })

  it.each([
    ['gastei 30 de uber', 'Transporte', 'Uber'],
    ['paguei 120 de gasolina', 'Transporte', 'Gasolina'],
    ['gastei 5 no ônibus', 'Transporte', 'Ônibus'],
    ['gastei 62,40 na farmácia', 'Saúde', 'Farmácia'],
    ['gastei 40 no cinema', 'Lazer', 'Cinema'],
    ['gastei 80 no bar', 'Lazer', 'Bar'],
    ['paguei 850 de aluguel', 'Moradia', 'Aluguel'],
    ['gastei 32,50 no ifood', 'Alimentação', 'Ifood'],
    ['gastei 70 no restaurante', 'Alimentação', 'Restaurante'],
    ['gastei 45 no mercado bom preço', 'Alimentação', 'Mercado bom preço'],
    ['gastei 15 com coisas', 'Outros', 'Coisas'],
  ])('“%s” → %s, “%s”', (texto, categoria, titulo) => {
    const r = ler(texto)
    expect(r.categoria).toBe(categoria)
    expect(r.titulo).toBe(titulo)
  })

  it('só o mercado sugere o envelope Mercado; os outros ficam com o envelope da categoria (resolvido na tela)', () => {
    expect(ler('gastei 45 no supermercado').envelope).toBe('Mercado')
    expect(ler('gastei 32 no ifood').envelope).toBeUndefined()
  })

  it('data dita num gasto olha para trás: ontem, sexta (a que passou), dia 10', () => {
    const ontem = ler('gastei R$45 ontem no restaurante')
    expect(ontem.data).toBe('2026-11-16')
    expect(ontem.hora).toBeUndefined()
    expect(ontem.titulo).toBe('Restaurante')
    expect(ler('gastei 20 sexta no bar').data).toBe('2026-11-13')
    expect(ler('gastei 20 na sexta passada').data).toBe('2026-11-13')
    expect(ler('paguei 100 dia 10 na farmácia').data).toBe('2026-11-10')
    expect(ler('paguei 100 dia 20 na farmácia').data).toBe('2026-10-20')
  })

  it('receita: “recebi 1600 da bolsa” → + Renda', () => {
    const r = ler('recebi 1600 da bolsa')
    expect(r).toMatchObject({ tipo: 'receita', valorCentavos: 160000, titulo: 'Bolsa', categoria: 'Renda', data: '2026-11-17' })
    expect(ler('recebi o salário').tipo).toBe('receita')
    expect(ler('recebi o livro').tipo).toBe('tarefa')
  })
})

describe('datas relativas (tarefas e eventos olham para a frente)', () => {
  it.each([
    ['comprar pão hoje', '2026-11-17'],
    ['comprar pão amanhã', '2026-11-18'],
    ['comprar pão depois de amanhã', '2026-11-19'],
    ['entregar relatório sexta', '2026-11-20'],
    ['entregar relatório na sexta-feira', '2026-11-20'],
    ['entregar relatório sexta que vem', '2026-11-27'],
    ['entregar relatório na próxima sexta', '2026-11-27'],
    ['revisar slides na terça', '2026-11-24'],
    ['lavar o carro domingo', '2026-11-22'],
    ['pagar boleto dia 20', '2026-11-20'],
    ['pagar boleto dia 10', '2026-12-10'],
    ['pagar boleto dia vinte', '2026-11-20'],
    ['pagar boleto 20/11', '2026-11-20'],
    ['pagar boleto 05/01', '2027-01-05'],
    ['pagar boleto 20/12/2026', '2026-12-20'],
    ['renovar livros 25 de novembro', '2026-11-25'],
  ])('“%s” → %s', (texto, data) => {
    const r = ler(texto)
    expect(r.tipo).toBe('tarefa')
    expect(r.data).toBe(data)
  })

  it('o título fica sem a data e sem o “preciso”', () => {
    expect(ler('comprar pão amanhã').titulo).toBe('Comprar pão')
    expect(ler('preciso ligar pro banco depois de amanhã').titulo).toBe('Ligar pro banco')
    expect(ler('entregar o relatório até sexta').titulo).toBe('Entregar o relatório')
    expect(ler('lembrar de pagar o boleto dia 20').titulo).toBe('Pagar o boleto')
  })

  it('“segunda” como ordinal não vira data', () => {
    const r = ler('ler a segunda parte do livro')
    expect(r.data).toBeUndefined()
    expect(r.titulo).toBe('Ler a segunda parte do livro')
  })

  it('liga a tarefa à área citada', () => {
    const r = ler('revisar algoritmos na segunda')
    expect(r).toMatchObject({ titulo: 'Revisar algoritmos', data: '2026-11-23', area: 'Algoritmos' })
    expect(ler('lista de cálculo ii').area).toBe('Cálculo II')
  })

  it('tarefa com hora e sem data: hoje se ainda dá, senão amanhã', () => {
    expect(ler('ligar pra Ana às 16h').data).toBe('2026-11-17')
    expect(ler('ligar pra Ana às 9h').data).toBe('2026-11-18')
  })

  it('“amanhã de manhã” sugere 09:00', () => {
    expect(ler('ligar pro banco amanhã de manhã')).toMatchObject({ titulo: 'Ligar pro banco', data: '2026-11-18', hora: '09:00' })
  })
})

describe('horas', () => {
  it.each([
    ['reunião amanhã às 10h', '10:00'],
    ['reunião amanhã 10:30', '10:30'],
    ['reunião amanhã às 14', '14:00'],
    ['reunião amanhã 14h30', '14:30'],
    ['reunião amanhã ao meio-dia', '12:00'],
    ['reunião amanhã às duas da tarde', '14:00'],
    ['reunião amanhã às 8 da noite', '20:00'],
    ['reunião amanhã às dez e meia', '10:30'],
    ['reunião amanhã às 3', '15:00'],
    ['reunião amanhã à uma', '13:00'],
    ['reunião amanhã às 10 da manhã', '10:00'],
    ['reunião amanhã às 2 horas', '14:00'],
  ])('“%s” → %s', (texto, hora) => {
    const r = ler(texto)
    expect(r.tipo).toBe('evento')
    expect(r.hora).toBe(hora)
  })

  it('“as 2 pizzas” é artigo, não hora', () => {
    const r = ler('comprar as 2 pizzas')
    expect(r.hora).toBeUndefined()
    expect(r.titulo).toBe('Comprar as 2 pizzas')
  })
})

describe('eventos', () => {
  it('“reunião com a Ana amanhã às 10” → evento só com o início, na quarta', () => {
    expect(ler('reunião com a Ana amanhã às 10')).toMatchObject({ tipo: 'evento', titulo: 'Reunião com a Ana', data: '2026-11-18', hora: '10:00', horaFim: undefined })
  })

  it('intervalo e dia da semana: “aula de cálculo das 10 às 12 na quinta”', () => {
    expect(ler('aula de cálculo das 10 às 12 na quinta')).toMatchObject({ tipo: 'evento', titulo: 'Aula de cálculo', data: '2026-11-19', hora: '10:00', horaFim: '12:00' })
  })

  it('duração dita vira o fim: “consulta no dentista sexta às 14h30 por meia hora”', () => {
    expect(ler('consulta no dentista sexta às 14h30 por meia hora')).toMatchObject({ titulo: 'Consulta no dentista', data: '2026-11-20', hora: '14:30', horaFim: '15:00' })
  })

  it('“prova de física 20 de novembro às 8” e “marcar reunião…”', () => {
    expect(ler('prova de física 20 de novembro às 8')).toMatchObject({ tipo: 'evento', titulo: 'Prova de física', data: '2026-11-20', hora: '08:00' })
    expect(ler('marcar reunião de equipe quinta às 9').titulo).toBe('Reunião de equipe')
  })

  it('sem data: hoje se a hora ainda não passou, senão amanhã', () => {
    expect(ler('reunião às três da tarde').data).toBe('2026-11-17')
    expect(ler('reunião às duas da tarde').data).toBe('2026-11-18')
  })

  it('reunião sem hora é tarefa (o evento precisa de hora)', () => {
    expect(ler('reunião com a Ana').tipo).toBe('tarefa')
  })
})

describe('notas e hábitos', () => {
  it('nota guarda o texto como foi escrito, sem procurar datas', () => {
    const prova = ler('nota: a prova é dia 20')
    expect(prova).toMatchObject({ tipo: 'nota', titulo: 'A prova é dia 20' })
    expect(prova.data).toBeUndefined()
    expect(ler('anotar ideia do TCC').titulo).toBe('Ideia do TCC')
    expect(ler('anota que o Wi-Fi da biblioteca é nexus123').titulo).toBe('O Wi-Fi da biblioteca é nexus123')
    expect(ler('nota fiscal do mercado 45 reais').tipo).toBe('gasto')
  })

  it('hábito: “todo dia” e “hábito:” saem do nome', () => {
    expect(ler('beber 2 litros de água todo dia')).toMatchObject({ tipo: 'habito', titulo: 'Beber 2 litros de água' })
    expect(ler('hábito: meditar 10 minutos').titulo).toBe('Meditar 10 minutos')
    expect(ler('criar hábito de ler 20 min').titulo).toBe('Ler 20 min')
  })

  it('tarefa é o padrão', () => {
    const r = ler('estudar física')
    expect(r).toMatchObject({ tipo: 'tarefa', titulo: 'Estudar física' })
    expect(r.data).toBeUndefined()
  })
})

describe('tipo escolhido pela pessoa', () => {
  it('gasto forçado lê o valor mesmo sem verbo', () => {
    expect(ler('uber 25', 'gasto')).toMatchObject({ tipo: 'gasto', valorCentavos: 2500, titulo: 'Uber', categoria: 'Transporte' })
  })

  it('nota forçada guarda o texto inteiro', () => {
    expect(ler('gastei 45 no mercado', 'nota')).toMatchObject({ tipo: 'nota', titulo: 'Gastei 45 no mercado' })
  })

  it('tarefa forçada não tira o valor do título', () => {
    expect(ler('pagar 50 de luz', 'tarefa').titulo).toBe('Pagar 50 de luz')
  })

  it('evento forçado sem hora fica sem hora (a tela pede)', () => {
    const r = ler('almoço com a mãe', 'evento')
    expect(r).toMatchObject({ tipo: 'evento', titulo: 'Almoço com a mãe', data: '2026-11-17' })
    expect(r.hora).toBeUndefined()
  })
})

describe('achados da revisão', () => {
  it.each([
    ['lembrar de pagar 120 reais da fatura dia 25', 'Pagar 120 reais da fatura', '2026-11-25'],
    ['preciso pagar R$ 200 de aluguel sexta', 'Pagar R$ 200 de aluguel', '2026-11-20'],
    ['pagar 50 reais de luz amanhã', 'Pagar 50 reais de luz', '2026-11-18'],
  ])('intenção para a frente com valor é tarefa, com o valor no título: “%s”', (texto, titulo, data) => {
    expect(ler(texto)).toMatchObject({ tipo: 'tarefa', titulo, data })
  })

  it.each([
    ['gastei dezoito e noventa no uber', 1890],
    ['gastei 18 e 90 no uber', 1890],
    ['gastei trinta e cinco e cinquenta no mercado', 3550],
    ['gastei R$ 18 e 90 no uber', 1890],
    ['gastei 10 e 5 no ônibus', 1005],
  ])('“N e M” logo depois do valor são centavos: “%s” → %i', (texto, centavos) => {
    const r = ler(texto)
    expect(r).toMatchObject({ tipo: 'gasto', valorCentavos: centavos, valorAmbiguo: false })
    expect(r.titulo).not.toMatch(/\d|noventa|cinquenta/)
  })

  it('“dia 31” num mês de 30 vai para o próximo mês que tem o dia (num gasto, o anterior)', () => {
    expect(ler('pagar boleto dia 31')).toMatchObject({ titulo: 'Pagar boleto', data: '2026-12-31' })
    expect(ler('paguei 100 dia 31 na farmácia').data).toBe('2026-10-31')
    expect(ler('pagar boleto dia 30').data).toBe('2026-11-30')
  })

  it('data que não existe fica no título, sem cair em hoje', () => {
    const r = ler('pagar boleto 31/11')
    expect(r.data).toBeUndefined()
    expect(r.titulo).toBe('Pagar boleto 31/11')
  })

  it('“estudar cálculo 2h hoje”: 2h é duração, não 02:00', () => {
    const r = ler('estudar cálculo 2h hoje')
    expect(r).toMatchObject({ tipo: 'tarefa', data: '2026-11-17', duracaoMin: 120 })
    expect(r.hora).toBeUndefined()
  })

  it('“reunião daqui a 2 horas”: hoje, agora + 2 h', () => {
    expect(ler('reunião daqui a 2 horas')).toMatchObject({ tipo: 'evento', titulo: 'Reunião', data: '2026-11-17', hora: '16:32', horaFim: undefined })
    expect(ler('ligar pra mãe daqui a 30 minutos')).toMatchObject({ tipo: 'tarefa', titulo: 'Ligar pra mãe', data: '2026-11-17', hora: '15:02' })
  })

  it('“reunião amanhã das 22h à meia-noite”: 22:00–00:00', () => {
    expect(ler('reunião amanhã das 22h à meia-noite')).toMatchObject({ tipo: 'evento', data: '2026-11-18', hora: '22:00', horaFim: '00:00' })
  })

  it('“estudar das 14h às 16h”: tarefa de 120 min', () => {
    expect(ler('estudar das 14h às 16h')).toMatchObject({ tipo: 'tarefa', titulo: 'Estudar', hora: '14:00', duracaoMin: 120 })
  })

  it('“café com a Ana amanhã às 9” e “reunião hoje à noite” são eventos', () => {
    expect(ler('café com a Ana amanhã às 9')).toMatchObject({ tipo: 'evento', titulo: 'Café com a Ana', data: '2026-11-18', hora: '09:00', horaFim: undefined })
    expect(ler('reunião hoje à noite')).toMatchObject({ tipo: 'evento', titulo: 'Reunião', data: '2026-11-17', hora: '19:00' })
  })
})

describe('campo de valor', () => {
  it.each([
    ['45', 4500],
    ['45,9', 4590],
    ['45,90', 4590],
    ['45.90', 4590],
    ['R$ 1.200,50', 120050],
    ['1200', 120000],
  ])('lerValor(“%s”) = %i', (texto, centavos) => {
    expect(lerValor(texto)).toBe(centavos)
  })

  it.each(['', 'abc', '0', '-5', '45,999'])('lerValor(“%s”) é indefinido', (texto) => {
    expect(lerValor(texto)).toBeUndefined()
  })

  it('formatarValor', () => {
    expect(formatarValor(4500)).toBe('45,00')
    expect(formatarValor(120050)).toBe('1.200,50')
  })
})
