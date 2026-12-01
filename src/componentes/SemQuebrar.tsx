import { Component, type ReactNode } from 'react'

/**
 * Uma parte que pode falhar sem derrubar a tela: se o que está dentro quebrar (uma parte do app que não baixou, sem
 * internet; o 3D sem WebGL), mostra `reserva` no lugar. Sem isto, o erro sobe até o Socorro do App, que é para dados
 * corrompidos e ofereceria voltar aos dados de exemplo por causa de uma conexão.
 */
export class SemQuebrar extends Component<{ reserva: ReactNode; children: ReactNode }, { quebrou: boolean }> {
  state = { quebrou: false }

  static getDerivedStateFromError() {
    return { quebrou: true }
  }

  render() {
    return this.state.quebrou ? this.props.reserva : this.props.children
  }
}
