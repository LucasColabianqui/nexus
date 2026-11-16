import { Botao } from './Botao'
import { No } from './Fio'
import './estados.css'

interface PropsVazio {
  tipo: 'vazio' | 'erro' | 'concluido'
  titulo: string
  descricao: string
  acao?: string
  aoAgir?: () => void
}

/** Área sem conteúdo: diz o que aconteceu e o próximo passo, com uma ação. Vazio = fio tracejado; concluído = nó feito. */
export function EstadoVazio({ tipo, titulo, descricao, acao, aoAgir }: PropsVazio) {
  return (
    <div className={`estado-vazio estado-vazio--${tipo}`} role={tipo === 'erro' ? 'alert' : undefined}>
      <span className="estado-vazio__fio" aria-hidden="true">
        <span className="estado-vazio__seg" />
        <No estado={tipo === 'concluido' ? 'feito' : 'pendente'} />
      </span>
      <h2 className="t-subtitulo">{titulo}</h2>
      <p className="t-corpo texto-2">{descricao}</p>
      {acao && (
        <Botao tipo="primario" onClick={aoAgir}>
          {acao}
        </Botao>
      )}
    </div>
  )
}

/** Carregando: formas em superfície 2, sem brilho. O leitor de tela ouve "Carregando". */
export function Esqueleto({ tipo, quantidade = 1 }: { tipo: 'linha' | 'cartao' | 'texto'; quantidade?: number }) {
  return (
    <>
      {Array.from({ length: quantidade }, (_, i) => (
        <div key={i} className={`esqueleto esqueleto--${tipo}`} aria-hidden="true">
          {tipo === 'linha' && (
            <>
              <span className="esqueleto__no" />
              <span className="esqueleto__barras">
                <span style={{ width: '60%' }} />
                <span style={{ width: '35%' }} />
              </span>
            </>
          )}
          {tipo === 'cartao' && (
            <span className="esqueleto__barras">
              <span style={{ width: '20%' }} />
              <span style={{ width: '70%', height: 20 }} />
              <span style={{ width: '45%' }} />
            </span>
          )}
          {tipo === 'texto' && (
            <span className="esqueleto__barras">
              <span style={{ width: '90%' }} />
              <span style={{ width: '75%' }} />
            </span>
          )}
        </div>
      ))}
    </>
  )
}
