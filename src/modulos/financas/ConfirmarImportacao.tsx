import { useState } from 'react'
import { Botao } from '../../componentes/Botao'
import { Toggle } from '../../componentes/Escolha'
import type { Lancamento } from '../../dados/financas'
import { dataCurta, dinheiro } from '../../dados/formato'
import { lancamentosParaImportar, resumirImportacao, type PreviaImportacao } from './importar'
import { ListaLancamentos } from './Partes'
import { nomeDoMes, plural } from './textos'

/** Quantos aparecem na prévia antes do "e mais N". */
const NA_PREVIA = 5
/** Quantos parecidos aparecem pelo nome na nota. */
const PARECIDOS_PELO_NOME = 3

interface Props {
  previa: PreviaImportacao
  /** 'YYYY-MM' do mês que a tela mostra. */
  mes: string
  celular: boolean
  /** Os lançamentos que entram (os novos e, se a pessoa pediu, os parecidos). */
  aoConfirmar: (lancamentos: Lancamento[]) => void
  aoCancelar: () => void
}

const comoFoiRegistrado = (l: Lancamento) => `${l.descricao}, ${dinheiro(l.valorCentavos)} em ${dataCurta(l.data)}`

/**
 * Conteúdo da confirmação do extrato (dentro do modal ou da folha): quantos entram, o período, as entradas e saídas,
 * o que fica de fora e por quê, e os primeiros lançamentos. Nada é salvo antes do Confirmar.
 */
export function ConfirmarImportacao({ previa: p, mes, celular, aoConfirmar, aoCancelar }: Props) {
  const [comParecidos, setComParecidos] = useState(false)
  const lista = lancamentosParaImportar(p, comParecidos)
  const r = resumirImportacao(lista, mes)
  const n = lista.length
  const resto = n - NA_PREVIA
  const np = p.parecidos.length
  const deFora = [
    p.repetidos > 0 && `${plural(p.repetidos, 'lançamento já estava', 'lançamentos já estavam')} no Nexus e ${p.repetidos === 1 ? 'fica' : 'ficam'} de fora.`,
    p.ignorados > 0 && `${plural(p.ignorados, 'linha não deu', 'linhas não deram')} para ler e ${p.ignorados === 1 ? 'fica' : 'ficam'} de fora.`,
    r.deOutrosMeses > 0 &&
      `${r.deOutrosMeses === 1 ? '1 é de outro mês: fica guardado' : `${r.deOutrosMeses} são de outros meses: ficam guardados`}, mas esta tela mostra só ${nomeDoMes(mes)}.`,
  ].filter((x): x is string => !!x)

  if (!p.novos.length && !np) {
    return (
      <div className="fin-importar">
        <p className="t-corpo">
          {p.lidos ? `Os ${plural(p.lidos, 'lançamento', 'lançamentos')} de ${p.arquivo} já estão no Nexus.` : `${p.arquivo} não trouxe lançamentos novos.`} Nada para
          importar.
        </p>
        <div className={`fin-acoes${celular ? ' fin-acoes--celular' : ''}`}>
          <Botao tipo="primario" onClick={aoCancelar}>
            Fechar
          </Botao>
        </div>
      </div>
    )
  }

  const nomes = p.parecidos.slice(0, PARECIDOS_PELO_NOME).map((x) => comoFoiRegistrado(x.jaRegistrado))
  const maisParecidos = np - nomes.length
  const notaParecidos =
    np > 0 &&
    `${np === 1 ? '1 lançamento do extrato parece o' : `${np} lançamentos do extrato parecem os`} que você já registrou (${nomes.join('; ')}${maisParecidos > 0 ? `; e mais ${maisParecidos}` : ''}): mesmo valor, com até um dia de diferença. ${
      comParecidos ? (np === 1 ? 'Ele entra também.' : 'Eles entram também.') : np === 1 ? 'Ele fica de fora para não contar o gasto duas vezes.' : 'Eles ficam de fora para não contar o gasto duas vezes.'
    }`

  // Só parecidos e nenhum escolhido: nada entra, e o Primário é fechar.
  const confirmar = n ? (
    <Botao key="confirmar" tipo="primario" icone="visto" onClick={() => aoConfirmar(lista)}>
      {`Importar ${plural(n, 'lançamento', 'lançamentos')}`}
    </Botao>
  ) : (
    <Botao key="confirmar" tipo="primario" onClick={aoCancelar}>
      Fechar
    </Botao>
  )
  const cancelar = n ? (
    <Botao key="cancelar" tipo="secundario" onClick={aoCancelar}>
      Cancelar
    </Botao>
  ) : null

  return (
    <div className="fin-importar">
      <div className="fin-importar__resumo">
        <p className="t-corpo">
          {n ? (
            <>
              <strong className="t-corpo-forte">{plural(n, 'lançamento entra', 'lançamentos entram')}</strong> de {p.arquivo}.
            </>
          ) : (
            `Nenhum lançamento novo em ${p.arquivo}.`
          )}
        </p>
        {n > 0 && (
          <p className="t-numero-p texto-2">
            {r.periodo && (r.periodo.de === r.periodo.ate ? `${dataCurta(r.periodo.de)}` : `${dataCurta(r.periodo.de)} a ${dataCurta(r.periodo.ate)}`)}
            {r.entradasCentavos > 0 && ` · entradas ${dinheiro(r.entradasCentavos, { sinal: true })}`}
            {r.saidasCentavos < 0 && ` · saídas ${dinheiro(r.saidasCentavos)}`}
          </p>
        )}
        {deFora.map((t) => (
          <p key={t} className="fin-importar__nota t-corpo-pequeno texto-2">
            {t}
          </p>
        ))}
      </div>

      {notaParecidos && (
        <div className="fin-importar__parecidos">
          <p className="t-corpo-pequeno texto-2">{notaParecidos}</p>
          <Toggle ligado={comParecidos} aoAlternar={setComParecidos} rotulo={np === 1 ? 'Importar mesmo assim' : 'Importar esses também'} />
        </div>
      )}

      {n > 0 && (
        <div className="fin-importar__previa">
          <ListaLancamentos lancamentos={lista.slice(0, NA_PREVIA)} rotulo={`Primeiros lançamentos de ${p.arquivo}`} />
          {resto > 0 && <p className="fin-importar__mais t-corpo-pequeno texto-2">e mais {plural(resto, 'lançamento', 'lançamentos')}</p>}
        </div>
      )}

      <p className="t-corpo-pequeno texto-2">Categoria e envelope vêm das palavras do banco; dá para mudar depois, na tabela. Nada é salvo antes de você confirmar.</p>

      {/* Celular: principal primeiro e lado a lado; computador: à direita, o principal por último (como na captura). */}
      <div className={`fin-acoes${celular ? ' fin-acoes--celular' : ''}`}>{celular ? [confirmar, cancelar] : [cancelar, confirmar]}</div>
    </div>
  )
}
