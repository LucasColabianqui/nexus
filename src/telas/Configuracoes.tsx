import { Secao } from '../componentes/Lista'
import type { Densidade, Tema } from '../aparencia'
import './configuracoes.css'

interface Props {
  tema: Tema
  densidade: Densidade
  aoMudarTema: (t: Tema) => void
  aoMudarDensidade: (d: Densidade) => void
}

function Opcao<T extends string>({ nome, valor, atual, rotulo, aoEscolher }: { nome: string; valor: T; atual: T; rotulo: string; aoEscolher: (v: T) => void }) {
  return (
    <label className="opcao">
      <input type="radio" className="visualmente-oculto" name={nome} value={valor} checked={atual === valor} onChange={() => aoEscolher(valor)} />
      <span className="opcao__circulo" aria-hidden="true" />
      <span className="t-corpo">{rotulo}</span>
    </label>
  )
}

/** Configurações > Tema (página 06 do Figma): claro é o padrão; densidade compacta só vale com mouse. */
export function Configuracoes({ tema, densidade, aoMudarTema, aoMudarDensidade }: Props) {
  return (
    <div className="configuracoes">
      <header>
        <h1 className="t-display">Configurações</h1>
        <p className="t-numero-p texto-2">conta de Bia · aparência</p>
      </header>
      <fieldset className="configuracoes__grupo">
        <legend className="visualmente-oculto">Tema</legend>
        <Secao titulo="Tema" />
        <Opcao nome="tema" valor="light" atual={tema} rotulo="Claro (padrão)" aoEscolher={aoMudarTema} />
        <Opcao nome="tema" valor="dark" atual={tema} rotulo="Escuro" aoEscolher={aoMudarTema} />
        <Opcao nome="tema" valor="system" atual={tema} rotulo="Seguir o sistema" aoEscolher={aoMudarTema} />
      </fieldset>
      <fieldset className="configuracoes__grupo">
        <legend className="visualmente-oculto">Densidade no computador</legend>
        <Secao titulo="Densidade no computador" />
        <Opcao nome="densidade" valor="comfortable" atual={densidade} rotulo="Confortável: alvos de 44 px" aoEscolher={aoMudarDensidade} />
        <Opcao nome="densidade" valor="compact" atual={densidade} rotulo="Compacta: alvos de 36 px, para quem usa mouse" aoEscolher={aoMudarDensidade} />
        <p className="t-corpo-pequeno texto-2">No celular, os alvos ficam sempre com 48 px.</p>
      </fieldset>
    </div>
  )
}
