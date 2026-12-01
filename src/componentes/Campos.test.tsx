// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { CampoSelect, CampoTexto } from './Campos'

afterEach(cleanup)

const descricao = (el: HTMLElement) =>
  (el.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent?.trim())
    .join(' | ')

describe('CampoTexto', () => {
  it('tem rótulo visível, ajuda ligada por aria-describedby e não fica inválido', () => {
    render(<CampoTexto rotulo="E-mail" tipo="email" exemplo="voce@exemplo.com" ajuda="Usamos só para avisos da conta." />)
    const campo = screen.getByRole('textbox', { name: 'E-mail' })
    expect(campo.getAttribute('placeholder')).toBe('voce@exemplo.com')
    expect(campo.hasAttribute('aria-invalid')).toBe(false)
    expect(descricao(campo)).toBe('Usamos só para avisos da conta.')
  })

  it('com erro: aria-invalid e a mensagem no lugar da ajuda', () => {
    render(<CampoTexto rotulo="E-mail" ajuda="Usamos só para avisos da conta." erro="Confira o formato: nome@dominio.com" aria-describedby="externa" />)
    const campo = screen.getByRole('textbox', { name: 'E-mail' })
    expect(campo.getAttribute('aria-invalid')).toBe('true')
    expect(campo.getAttribute('aria-describedby')).toMatch(/^externa /)
    expect(descricao(campo)).toContain('Confira o formato: nome@dominio.com')
    expect(screen.queryByText('Usamos só para avisos da conta.')).toBeNull()
  })

  it('controlado: digitar chama aoMudar; desabilitado não aceita texto', async () => {
    const u = userEvent.setup()
    function Teste() {
      const [v, setV] = useState('')
      return <CampoTexto rotulo="Título" valor={v} aoMudar={setV} />
    }
    render(
      <>
        <Teste />
        <CampoTexto rotulo="Bloqueado" desabilitado ajuda="A sessão já começou." />
      </>,
    )
    await u.type(screen.getByRole('textbox', { name: 'Título' }), 'Ler capítulo 4')
    expect((screen.getByRole('textbox', { name: 'Título' }) as HTMLInputElement).value).toBe('Ler capítulo 4')
    expect((screen.getByRole('textbox', { name: 'Bloqueado' }) as HTMLInputElement).disabled).toBe(true)
  })

  it('data e hora usam o input nativo, em mono', () => {
    const { container } = render(
      <>
        <CampoTexto rotulo="Prazo" tipo="date" valor="2026-11-20" aoMudar={() => {}} />
        <CampoTexto rotulo="Início" tipo="time" valor="14:30" aoMudar={() => {}} />
      </>,
    )
    const [data, hora] = container.querySelectorAll('input')
    expect(data.type).toBe('date')
    expect(hora.type).toBe('time')
    expect(data.classList.contains('t-numero-m')).toBe(true)
  })
})

describe('CampoSelect', () => {
  it('com uma opção vazia de verdade ("Todas"), mostra ela e não o aviso de nada escolhido', () => {
    render(<CampoSelect rotulo="Matéria" valor="" aoMudar={() => {}} opcoes={[{ valor: '', rotulo: 'Todas as matérias' }, { valor: 'm1', rotulo: 'Cálculo II' }]} />)
    const campo = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Matéria' })
    expect(campo.selectedOptions[0].textContent).toBe('Todas as matérias')
    expect(screen.queryByText('Escolha uma opção')).toBeNull()
    expect(campo.className).not.toContain('campo-form__entrada--vazio')
  })

  it('tem rótulo, opções e erro com aria-invalid + aria-describedby', async () => {
    const u = userEvent.setup()
    function Teste() {
      const [v, setV] = useState<'calculo' | 'fisica' | ''>('')
      return (
        <CampoSelect
          rotulo="Disciplina"
          valor={v}
          aoMudar={setV}
          exemplo="Escolha a disciplina"
          erro={v === '' ? 'Escolha uma disciplina para salvar.' : undefined}
          opcoes={[
            { valor: 'calculo', rotulo: 'Cálculo II' },
            { valor: 'fisica', rotulo: 'Física II' },
          ]}
        />
      )
    }
    render(<Teste />)
    const select = screen.getByRole('combobox', { name: 'Disciplina' })
    expect(select.getAttribute('aria-invalid')).toBe('true')
    expect(descricao(select)).toBe('Escolha uma disciplina para salvar.')
    await u.selectOptions(select, 'Física II')
    expect((select as HTMLSelectElement).value).toBe('fisica')
    expect(select.hasAttribute('aria-invalid')).toBe(false)
  })
})
