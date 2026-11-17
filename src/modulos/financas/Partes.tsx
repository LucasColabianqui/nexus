/**
 * Peças da tela de Finanças, só com props (a tela e a vitrine montam com os dados que tiverem):
 * resumo do mês, tabela e lista de lançamentos, envelopes, reserva, aviso de importação e o estado vazio.
 */
import { useId } from 'react'
import { Aviso } from '../../componentes/Aviso'
import { CartaoNumero } from '../../componentes/CartaoNumero'
import { EstadoVazio } from '../../componentes/Estados'
import { Icone } from '../../componentes/Icone'
import { Secao } from '../../componentes/Lista'
import { estadoDoLimite, ProgressoBarra } from '../../componentes/Progresso'
import type { CoberturaDaReserva, Lancamento, ResumoDoMes, UsoDoEnvelope } from '../../dados/financas'
import { dataCurta, dinheiro } from '../../dados/formato'
import { decimal, fracaoDinheiro, mensagemDoLimite, minuscula, nomeDoMes, nomeDoMesAnterior, plural, valorComSinal } from './textos'

// ---------------------------------------------------------------- resumo do mês

function detalhePrevisao(previstos: Lancamento[]): string {
  if (!previstos.length) return 'nada agendado até lá'
  if (previstos.length === 1) return `com ${minuscula(previstos[0].descricao)} de ${dataCurta(previstos[0].data)}`
  return `com ${previstos.length} lançamentos previstos`
}

/** Saldo, Receitas, Despesas e Previsão (no celular, só o Saldo, com a previsão no detalhe). */
export function ResumoDoMesCartoes({ resumo, celular }: { resumo: ResumoDoMes; celular: boolean }) {
  const r = resumo
  const fim = dataCurta(r.fim)
  if (celular) {
    return (
      <div className="financas__resumo">
        <CartaoNumero rotulo="Saldo" valor={dinheiro(r.saldoCentavos)} detalhe={`hoje · previsão de ${dinheiro(r.previsaoCentavos)} em ${fim}`} />
      </div>
    )
  }
  // O saldo da conta inclui o que veio do mês anterior; o total da tabela ("Saldo do mês") não.
  const saldo = r.anteriorCentavos ? `hoje, com ${dinheiro(r.anteriorCentavos)} de ${nomeDoMesAnterior(r.mes)}` : 'disponível hoje'
  return (
    <div className="financas__resumo">
      <CartaoNumero rotulo="Saldo" valor={dinheiro(r.saldoCentavos)} detalhe={saldo} />
      <CartaoNumero rotulo="Receitas" valor={dinheiro(r.receitasCentavos, { sinal: true })} detalhe={plural(r.nReceitas, 'lançamento', 'lançamentos')} />
      <CartaoNumero rotulo="Despesas" valor={dinheiro(r.despesasCentavos)} detalhe={plural(r.nDespesas, 'lançamento', 'lançamentos')} />
      <CartaoNumero rotulo={`Previsão em ${fim}`} valor={dinheiro(r.previsaoCentavos)} detalhe={detalhePrevisao(r.previstos)} />
    </div>
  )
}

// ---------------------------------------------------------------- lançamentos

interface PropsLancamentos {
  lancamentos: Lancamento[]
  /** Nome acessível da tabela ou da lista (ex.: "Lançamentos de novembro"). */
  rotulo: string
  /** Linha de total ("Saldo do mês"), só na tabela. */
  total?: { rotulo: string; valorCentavos: number }
  /** Clique na linha: abre o lançamento para editar. Sem ele, as linhas são só leitura. */
  aoAbrir?: (l: Lancamento) => void
}

/** Tabela (computador, a partir de 1024): Data, Descrição, Categoria e Valor; linha clicável de 44 px e total embaixo. */
export function TabelaLancamentos({ lancamentos, rotulo, total, aoAbrir }: PropsLancamentos) {
  return (
    <table className={`fin-tabela${aoAbrir ? ' fin-tabela--clicavel' : ''}`}>
      <caption className="visualmente-oculto">{rotulo}</caption>
      <colgroup>
        <col className="fin-tabela__col-data" />
        <col />
        <col className="fin-tabela__col-categoria" />
        <col className="fin-tabela__col-valor" />
      </colgroup>
      <thead>
        <tr className="t-legenda">
          <th scope="col">Data</th>
          <th scope="col">Descrição</th>
          <th scope="col">Categoria</th>
          <th scope="col" className="fin-tabela__valor">
            Valor
          </th>
        </tr>
      </thead>
      <tbody>
        {lancamentos.map((l) => (
          <tr key={l.id}>
            <td className="fin-tabela__data t-numero-p">{dataCurta(l.data)}</td>
            <td className="fin-tabela__descricao t-corpo">
              {aoAbrir ? (
                <button type="button" className="fin-tabela__abrir" onClick={() => aoAbrir(l)} aria-label={`Editar ${l.descricao}`}>
                  {l.descricao}
                </button>
              ) : (
                <span className="fin-tabela__texto">{l.descricao}</span>
              )}
            </td>
            <td className="fin-tabela__categoria t-corpo-pequeno">{l.categoria}</td>
            <td className="fin-tabela__valor t-numero-p">{valorComSinal(l.valorCentavos)}</td>
          </tr>
        ))}
      </tbody>
      {total && (
        <tfoot>
          <tr>
            <th scope="row" colSpan={3} className="t-rotulo">
              {total.rotulo}
            </th>
            <td className="fin-tabela__valor t-numero-m">{dinheiro(total.valorCentavos)}</td>
          </tr>
        </tfoot>
      )}
    </table>
  )
}

/** Lista (abaixo de 1024): ícone, descrição, "categoria · data" e o valor à direita, em mono. */
export function ListaLancamentos({ lancamentos, rotulo, aoAbrir }: PropsLancamentos) {
  return (
    <ul className="fin-lista" aria-label={rotulo}>
      {lancamentos.map((l) => {
        const miolo = (
          <>
            <Icone nome="carteira" className="texto-2" />
            <span className="linha-lista__texto">
              <span className="t-corpo-forte">{l.descricao}</span>
              <span className="t-corpo-pequeno texto-2">
                {l.categoria} · {dataCurta(l.data)}
              </span>
            </span>
            <span className="t-numero-p fin-lista__valor">{valorComSinal(l.valorCentavos)}</span>
          </>
        )
        return (
          <li key={l.id}>
            {aoAbrir ? (
              <button
                type="button"
                className="linha-lista fin-lista__linha"
                onClick={() => aoAbrir(l)}
                aria-label={`Editar ${l.descricao}, ${l.categoria}, ${dataCurta(l.data)}, ${valorComSinal(l.valorCentavos)}`}
              >
                {miolo}
              </button>
            ) : (
              <div className="linha-lista fin-lista__linha">{miolo}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Seção de lançamentos: cabeçalho com a contagem e a tabela ou a lista, conforme a largura. */
export function SecaoLancamentos({
  titulo,
  tabela,
  ...props
}: PropsLancamentos & { titulo: string; tabela: boolean }) {
  const id = useId()
  return (
    <section className="financas__secao" aria-labelledby={id}>
      <Secao id={id} titulo={titulo} contagem={String(props.lancamentos.length)} />
      {tabela ? <TabelaLancamentos {...props} /> : <ListaLancamentos {...props} />}
    </section>
  )
}

// ---------------------------------------------------------------- envelopes e reserva

/** Envelopes com limite: fração em mono, e Perto ou Acima do limite com ícone e quanto falta ou passou. */
export function Envelopes({ usos }: { usos: UsoDoEnvelope[] }) {
  const id = useId()
  return (
    <section className="financas__secao" aria-labelledby={id}>
      <Secao id={id} titulo="Envelopes" contagem={String(usos.length)} />
      <div className="fin-envelopes">
        {usos.map(({ envelope: e, gastoCentavos: g }) => {
          const estado = estadoDoLimite(g, e.limiteCentavos)
          return (
            <ProgressoBarra
              key={e.id}
              rotulo={e.nome}
              valor={g}
              maximo={e.limiteCentavos}
              fracao={fracaoDinheiro(g, e.limiteCentavos)}
              estado={estado}
              mensagem={mensagemDoLimite(estado, g, e.limiteCentavos)}
              className="fin-envelopes__item"
            />
          )
        })}
      </div>
    </section>
  )
}

/** Reserva de emergência: meses de gasto fixo que o guardado cobre, contra a meta. */
export function Reserva({ cobertura: c }: { cobertura: CoberturaDaReserva }) {
  const meses = c.meses ?? 0
  const explicacao =
    c.meses === undefined
      ? `${dinheiro(c.guardadoCentavos)} guardados. Os meses aparecem quando houver gastos fixos (moradia) no mês.`
      : `${dinheiro(c.guardadoCentavos)} guardados cobrem ${decimal(meses)} ${meses === 1 ? 'mês' : 'meses'} dos seus gastos fixos, de ${dinheiro(c.fixosCentavos)} por mês.`
  return (
    <section className="fin-reserva" aria-label="Reserva de emergência">
      <ProgressoBarra
        rotulo="Reserva de emergência"
        valor={meses}
        maximo={c.metaMeses}
        fracao={`${c.meses === undefined ? '—' : decimal(meses)} de ${plural(c.metaMeses, 'mês', 'meses')}`}
      />
      <p className="t-corpo-pequeno texto-2">{explicacao}</p>
    </section>
  )
}

// ---------------------------------------------------------------- importação e vazio

/** Arquivo ruim: Aviso Perigo com o que fazer de diferente e "Importar de novo". */
export function AvisoImportacao({ mensagem, aoImportar }: { mensagem?: string; aoImportar: () => void }) {
  return (
    <Aviso
      tom="perigo"
      titulo="Extrato não importado"
      descricao={`${mensagem ?? 'O arquivo não tem lançamentos legíveis.'} Exporte de novo no app do banco, em OFX ou CSV, e tente outra vez.`}
      acao="Importar de novo"
      aoAgir={aoImportar}
    />
  )
}

/** Sem lançamentos no mês: o próximo passo e a ação Primária. */
export function SemLancamentos({ mes, aoRegistrar }: { mes: string; aoRegistrar: () => void }) {
  return (
    <div className="financas__vazio">
      <EstadoVazio
        tipo="vazio"
        titulo={`Nenhum lançamento em ${nomeDoMes(mes)}`}
        descricao="Registre um gasto com o + ou pela voz (“gastei 45 no mercado”), ou importe o extrato do banco."
        acao="Registrar gasto"
        aoAgir={aoRegistrar}
      />
    </div>
  )
}
