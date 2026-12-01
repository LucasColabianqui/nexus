import { describe, expect, it } from 'vitest'
import { cartoesDoTexto, filtrarCartoes, lerPedidoCartoes, lerRespostaCartoes, pedirCartoesDoMaterial, ROTA_CARTOES_IA } from './cartoesMaterial'
import { cartoesDoMaterialComGroq } from './servidor'

const TEXTO = 'Notação Big O descreve o crescimento do tempo de um algoritmo conforme a entrada cresce.'

describe('pedido de flashcards do material', () => {
  it('confere o que chega do navegador', () => {
    expect(lerPedidoCartoes(null)).toBeNull()
    expect(lerPedidoCartoes({ materia: 'Algoritmos', nome: 'a.md', texto: 'curto' })).toBeNull()
    const p = lerPedidoCartoes({ materia: 'Algoritmos', nome: 'a.md', texto: `${TEXTO}\n\u0007${'x'.repeat(20_000)}`, existentes: ['O que é Big O?', 3], quantos: 99 })!
    expect(p.quantos).toBe(12)
    expect(p.texto.length).toBe(12_000)
    expect(p.texto).not.toMatch(/[\u0000-\u001f]/)
    expect(p.existentes).toEqual(['O que é Big O?'])
    expect(lerPedidoCartoes({ materia: 'Algoritmos', nome: 'a.md', texto: TEXTO })!.quantos).toBe(8)
  })

  it('lê a resposta da IA: JSON com texto em volta, sem repetir os que já existem nem entre si', () => {
    const r = lerRespostaCartoes(
      'Aqui: {"cartoes": [{"frente": "O que é Big O?", "verso": "x"}, {"frente": "O que mede a notação Θ?", "verso": "O limite justo."}, {"frente": "o que mede a notacao θ", "verso": "dup"}, {"frente": "", "verso": "vazio"}]} fim',
      ['O que é Big O?'],
    )
    expect(r).toEqual([{ frente: 'O que mede a notação Θ?', verso: 'O limite justo.' }])
    expect(lerRespostaCartoes('sem json')).toBeNull()
    expect(lerRespostaCartoes('{"outra": 1}')).toBeNull()
    expect(filtrarCartoes(Array.from({ length: 20 }, (_, i) => ({ frente: `P${i}`, verso: 'R' })), [])).toHaveLength(12)
  })

  it('sem a IA: termo: definição e títulos com o parágrafo de baixo', () => {
    const md = [
      '# Resumo de complexidade',
      '',
      '## Notação Big O',
      'Limite superior do crescimento de uma função. Usada para o pior caso.',
      '',
      '- **Theta (Θ)**: limite justo, por cima e por baixo.',
      '- Ômega — limite inferior.',
      '1. Busca binária: O(log n) num vetor ordenado.',
      'Esta frase longa com dois pontos no fim de muitas palavras soltas aqui: não é termo.',
      'Versão: 2',
    ].join('\n')
    expect(cartoesDoTexto(md)).toEqual([
      { frente: 'Notação Big O', verso: 'Limite superior do crescimento de uma função. Usada para o pior caso.' },
      { frente: 'Theta (Θ)', verso: 'limite justo, por cima e por baixo.' },
      { frente: 'Ômega', verso: 'limite inferior.' },
      { frente: 'Busca binária', verso: 'O(log n) num vetor ordenado.' },
    ])
    expect(cartoesDoTexto(md, ['notação big o', 'Ômega']).map((c) => c.frente)).toEqual(['Theta (Θ)', 'Busca binária'])
  })

  it('o app pede à rota local; sem resposta boa, devolve null (o app monta pelo texto)', async () => {
    const pedido = { materia: 'Algoritmos', nome: 'a.md', texto: TEXTO, existentes: ['O que é Big O?'], quantos: 8 }
    let url = ''
    const ok = (async (u: string) => {
      url = u
      return new Response(JSON.stringify({ cartoes: [{ frente: 'O que é Big O?', verso: 'x' }, { frente: 'O que descreve a notação?', verso: 'O crescimento.' }] }))
    }) as unknown as typeof fetch
    expect(await pedirCartoesDoMaterial(pedido, ok)).toEqual([{ frente: 'O que descreve a notação?', verso: 'O crescimento.' }])
    expect(url).toBe(ROTA_CARTOES_IA)
    const falha = (async () => new Response('{}', { status: 503 })) as unknown as typeof fetch
    expect(await pedirCartoesDoMaterial(pedido, falha)).toBeNull()
  })

  it('o servidor manda o texto à Groq e devolve só os cartões lidos', async () => {
    let corpo: { messages: { role: string; content: string }[] } | null = null
    const groq = (async (_u: string, init: RequestInit) => {
      corpo = JSON.parse(String(init.body))
      return new Response(JSON.stringify({ choices: [{ message: { content: '{"cartoes":[{"frente":"Q1","verso":"R1"},{"frente":"Q2","verso":"R2"}]}' } }] }))
    }) as unknown as typeof fetch
    const r = await cartoesDoMaterialComGroq({ materia: 'Algoritmos', nome: 'a.md', texto: TEXTO, existentes: [], quantos: 3 }, { chave: 'k', buscar: groq })
    expect(r).toEqual({ ok: true, cartoes: [{ frente: 'Q1', verso: 'R1' }, { frente: 'Q2', verso: 'R2' }] })
    expect(corpo!.messages[1].content).toContain('Notação Big O')
    expect(await cartoesDoMaterialComGroq({ materia: 'A', nome: 'a', texto: TEXTO, existentes: [], quantos: 3 }, { chave: '' })).toMatchObject({ ok: false, erro: 'sem-chave' })
    const limite = (async () => new Response('', { status: 429 })) as unknown as typeof fetch
    expect(await cartoesDoMaterialComGroq({ materia: 'A', nome: 'a', texto: TEXTO, existentes: [], quantos: 3 }, { chave: 'k', buscar: limite })).toMatchObject({ ok: false, erro: 'limite' })
  })
})
