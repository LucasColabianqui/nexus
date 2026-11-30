import { Botao } from '../../componentes/Botao'
import { Sobreposicao } from '../../componentes/Sobreposicao'
import type { Plataforma } from '../../componentes/plataforma'
import { retratoDaMateria } from '../../dados/estudos'
import { novoId } from '../../dados/formato'
import { useLoja } from '../../dados/loja'

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
/** "a, b e c" */
const juntar = (itens: string[]) => (itens.length < 2 ? (itens[0] ?? '') : `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`)

/**
 * Confirmação de "Excluir matéria": diz o que sai junto (revisões, flashcards, simulados) e o que fica (as sessões,
 * com o histórico e o XP; os materiais, sem matéria). Com um Pomodoro dela rodando, explica e não deixa excluir.
 * Excluir tem Desfazer no toast.
 */
export function DialogoExcluirMateria({ id, plataforma, aoFechar }: { id: string; plataforma: Plataforma; aoFechar: () => void }) {
  const { estado, despachar } = useLoja()
  const s = estado.estudos
  const retrato = retratoDaMateria(s, id)
  if (!retrato) return null
  const nome = retrato.materia.nome
  const rodando = s.pomodoro?.materiaId === id
  const sessoes = s.sessoes.filter((x) => x.materiaId === id).length

  const saem = [
    retrato.revisoes.length && contar(retrato.revisoes.length, 'revisão', 'revisões'),
    retrato.cartoes.length && contar(retrato.cartoes.length, 'flashcard', 'flashcards'),
    retrato.simulados.length && contar(retrato.simulados.length, 'simulado', 'simulados'),
  ].filter(Boolean) as string[]
  const ficam = [
    sessoes && `${contar(sessoes, 'sessão de estudo continua', 'sessões de estudo continuam')} no histórico (o XP que deram fica)`,
    retrato.materiais.length && `${contar(retrato.materiais.length, 'material fica', 'materiais ficam')} sem matéria`,
  ].filter(Boolean) as string[]

  const excluir = () => {
    despachar({ tipo: 'estudos/excluirMateria', id })
    despachar({
      tipo: 'ui/toast',
      toast: { id: novoId('toast'), tom: 'sucesso', mensagem: `Matéria “${nome}” excluída.`, acao: { rotulo: 'Desfazer', despachar: { tipo: 'estudos/restaurarMateria', retrato } } },
    })
    aoFechar()
  }

  const celular = plataforma === 'celular'
  return (
    <Sobreposicao aberto aoFechar={aoFechar} titulo={`Excluir ${nome}?`} variante={celular ? 'folha' : 'modal'} largura={celular ? undefined : 480}>
      {rodando ? (
        <p className="t-corpo texto-2">Há um Pomodoro de {nome} em andamento. Encerre a sessão antes de excluir a matéria.</p>
      ) : (
        <div className="excluir-materia__texto">
          <p className="t-corpo">{saem.length ? `Saem junto: ${juntar(saem)}.` : 'Ela não tem revisões, flashcards nem simulados.'}</p>
          {ficam.length > 0 && <p className="t-corpo texto-2">{juntar(ficam)}.</p>}
          <p className="t-corpo-pequeno texto-2">Dá para desfazer logo depois, no aviso.</p>
        </div>
      )}
      <div className="excluir-materia__acoes">
        <Botao tipo="secundario" onClick={aoFechar}>
          {rodando ? 'Fechar' : 'Cancelar'}
        </Botao>
        {!rodando && (
          <Botao tipo="perigo" icone="lixeira" onClick={excluir}>
            Excluir matéria
          </Botao>
        )}
      </div>
    </Sobreposicao>
  )
}
