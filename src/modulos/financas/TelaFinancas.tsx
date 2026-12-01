import { diasDoFio, FioDoMes } from './FioDoMes'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Botao, BotaoIcone } from '../../componentes/Botao'
import { CabecalhoPagina } from '../../componentes/CabecalhoPagina'
import { EstadoVazio, Esqueleto } from '../../componentes/Estados'
import { plataformaDe, type Plataforma } from '../../componentes/plataforma'
import { Sobreposicao } from '../../componentes/Sobreposicao'
import type { Acao } from '../../dados/acoes'
import { coberturaDaReserva, fimDoMes, resumoDoMes, usoDosEnvelopes, type EstadoFinancas, type Lancamento } from '../../dados/financas'
import { dinheiro, horaMin, isoData, momento, novoId } from '../../dados/formato'
import { useLoja } from '../../dados/loja'
import { useAgora } from '../../dados/relogio'
import type { Ponto } from '../../ponto'
import { useRota } from '../../rotas'
import { lerArquivoDeExtrato } from './extrato'
import { ConfirmarImportacao } from './ConfirmarImportacao'
import { FormLancamento, type DadosLancamento, type TipoLancamento } from './FormLancamento'
import { prepararImportacao, type PreviaImportacao } from './importar'
import { AvisoImportacao, Envelopes, Reserva, ResumoDoMesCartoes, SecaoLancamentos, SemLancamentos, TrocaMes } from './Partes'
import { atualizadoEm, nomeDoMes, plural } from './textos'
import './financas.css'

type Formulario = { inicial?: Lancamento; tipo: TipoLancamento }

/** Antes de 300 ms, só o que já é conhecido (o título); depois, o esqueleto; passou de 10 s, o erro com Tentar de novo. */
const ESQUELETO_MS = 300
const DEMOROU_MS = 10_000

/**
 * A importação que o Desfazer devolve: a última que deu certo. Se a de antes foi um arquivo ruim, o aviso dele já
 * foi resolvido por esta, e não deve voltar.
 */
export function importacaoAnterior(atual: EstadoFinancas['importacao']): EstadoFinancas['importacao'] {
  return atual.estado === 'erro' ? { estado: 'ok', em: atual.em } : atual
}

/**
 * Finanças (#/financas; um mês que já fechou em #/financas/AAAA-MM): o mês em números, os lançamentos (tabela a partir de 1024, lista abaixo), os envelopes,
 * a reserva e a importação do extrato (OFX ou CSV, lido no navegador e confirmado antes de salvar).
 */
export function TelaFinancas({ ponto }: { ponto: Ponto }) {
  const { estado, despachar } = useLoja()
  const agora = useAgora(60_000)
  const hoje = isoData(agora)
  const f = estado.financas
  const { caminho, ir } = useRota()
  const mesAtual = hoje.slice(0, 7)
  // Um mês que já fechou (#/financas/AAAA-MM): a tela mostra tudo como estava no último dia dele.
  const pedido = caminho[1] && /^\d{4}-(0[1-9]|1[0-2])$/.test(caminho[1]) && caminho[1] < mesAtual ? caminho[1] : undefined
  const fechado = !!pedido
  const referencia = pedido ? fimDoMes(`${pedido}-01`) : hoje
  // Não volta antes do primeiro mês com dados (o saldo inicial ou o lançamento mais antigo).
  const primeiroMes = [f.saldoInicial.data, ...f.lancamentos.map((l) => l.data)].reduce((a, b) => (b < a ? b : a), hoje).slice(0, 7)
  const irMes = (m: string) => ir(m >= mesAtual ? 'financas' : `financas/${m}`)
  const celular = ponto === 'celular'
  const plataforma = plataformaDe(ponto)
  const tabela = ponto === 'notebook' || ponto === 'desktop'

  const [formulario, setFormulario] = useState<Formulario | null>(null)
  const [previa, setPrevia] = useState<PreviaImportacao | null>(null)
  const entrada = useRef<HTMLInputElement>(null)
  // O modal e a folha saem da árvore ao fechar: o foco volta a quem abriu (o botão, a linha ou o "Importar extrato").
  const quemAbriu = useRef<HTMLElement | null>(null)
  const lembrarQuemAbriu = () => {
    quemAbriu.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
  }
  const devolverFoco = () => {
    const alvo = quemAbriu.current
    quemAbriu.current = null
    if (alvo) requestAnimationFrame(() => alvo.isConnected && alvo.focus())
  }
  const fecharFormulario = () => {
    setFormulario(null)
    devolverFoco()
  }
  const fecharPrevia = () => {
    setPrevia(null)
    devolverFoco()
  }

  const resumo = resumoDoMes(f, referencia)
  const serie = diasDoFio(resumo, referencia).map((d) => d.saldoCentavos)
  const mes = nomeDoMes(resumo.mes)
  const vazio = resumo.lancamentos.length === 0

  const avisar = (mensagem: string, desfazer: Acao) =>
    despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), mensagem, tom: 'sucesso', acao: { rotulo: 'Desfazer', despachar: desfazer } } })

  const escolherArquivo = () => {
    lembrarQuemAbriu()
    entrada.current?.click()
  }

  async function aoEscolherArquivo(ev: ChangeEvent<HTMLInputElement>) {
    const arquivo = ev.target.files?.[0]
    ev.target.value = ''
    if (!arquivo) return
    let r: Awaited<ReturnType<typeof lerArquivoDeExtrato>>
    try {
      r = await lerArquivoDeExtrato(arquivo)
    } catch {
      // O arquivo mudou ou sumiu depois de escolhido (NotReadableError), ou o navegador não deixou ler.
      despachar({ tipo: 'financas/importacao', estado: 'erro', arquivo: arquivo.name, mensagem: `Não deu para ler o arquivo ${arquivo.name}. Escolha de novo.` })
      return
    }
    if (!r.ok) {
      despachar({ tipo: 'financas/importacao', estado: 'erro', arquivo: arquivo.name, mensagem: r.mensagem })
      return
    }
    setPrevia(prepararImportacao(f, arquivo.name, r.lancamentos, r.ignorados, resumo.mes))
  }

  function confirmarImportacao(p: PreviaImportacao, lancamentos: Lancamento[]) {
    const anterior = importacaoAnterior(f.importacao)
    despachar({ tipo: 'financas/importar', lancamentos, arquivo: p.arquivo, em: momento() })
    fecharPrevia()
    avisar(`${plural(lancamentos.length, 'lançamento importado', 'lançamentos importados')} de ${p.arquivo}.`, {
      tipo: 'financas/desfazerImportacao',
      ids: lancamentos.map((l) => l.id),
      anterior,
    })
  }

  function salvar(d: DadosLancamento) {
    const atual = formulario?.inicial
    fecharFormulario()
    if (atual) {
      const antes: Partial<Lancamento> = { descricao: atual.descricao, categoria: atual.categoria, envelopeId: atual.envelopeId, valorCentavos: atual.valorCentavos, data: atual.data }
      despachar({ tipo: 'financas/atualizar', id: atual.id, patch: d })
      avisar(`Lançamento atualizado: ${d.descricao}.`, { tipo: 'financas/atualizar', id: atual.id, patch: antes })
      return
    }
    const lancamento: Lancamento = { id: novoId('l'), versao: 1, ...d, hora: d.data === hoje ? horaMin(agora) : undefined, origem: 'manual', criadoEm: agora.toISOString() }
    despachar({ tipo: 'financas/lancar', lancamento })
    avisar(
      d.valorCentavos < 0 ? `Gasto registrado: ${dinheiro(d.valorCentavos)} em ${d.descricao}.` : `Receita registrada: ${dinheiro(d.valorCentavos, { sinal: true })} de ${d.descricao}.`,
      { tipo: 'financas/excluir', id: lancamento.id },
    )
  }

  /** Tira o lançamento aberto no formulário; o Desfazer devolve ele igual (mesmo id). */
  function excluir() {
    const atual = formulario?.inicial
    if (!atual) return
    fecharFormulario()
    despachar({ tipo: 'financas/excluir', id: atual.id })
    avisar(`Lançamento excluído: ${atual.descricao}.`, { tipo: 'financas/lancar', lancamento: atual })
  }

  const abrir = (l: Lancamento) => {
    lembrarQuemAbriu()
    setFormulario({ inicial: l, tipo: l.valorCentavos > 0 ? 'receita' : 'gasto' })
  }
  const novo = (tipo: TipoLancamento = 'gasto') => {
    lembrarQuemAbriu()
    setFormulario({ tipo })
  }

  // ---------------------------------------------------------------- cabeçalho

  const folio = celular
    ? mes
    : vazio
      ? `${mes} · nenhum lançamento`
      : f.importacao.em
        ? `${mes} · ${atualizadoEm(f.importacao.em)}`
        : mes
  const acoes = celular ? (
    <BotaoIcone icone="anexo" rotulo="Importar extrato" onClick={escolherArquivo} tipo="texto" />
  ) : (
    <>
      <Botao tipo="secundario" icone="anexo" onClick={escolherArquivo}>
        Importar extrato
      </Botao>
      {/* No vazio, o Primário é o "Registrar gasto" do estado vazio. */}
      {!vazio && (
        <Botao tipo="primario" icone="mais" onClick={() => novo()}>
          Novo lançamento
        </Botao>
      )}
    </>
  )
  const cabecalho = <CabecalhoPagina titulo="Finanças" folio={folio} acoes={acoes} plataforma={plataforma} />

  if (estado.demo === 'carregando') return <Carregando ponto={ponto} plataforma={plataforma} mes={mes} />

  // ---------------------------------------------------------------- conteúdo

  const lancamentos = (
    <SecaoLancamentos
      titulo="Lançamentos"
      tabela={tabela}
      lancamentos={resumo.lancamentos}
      rotulo={`Lançamentos de ${mes}`}
      total={{ rotulo: 'Saldo do mês', valorCentavos: resumo.saldoDoMesCentavos }}
      aoAbrir={abrir}
    />
  )
  const previstos = resumo.previstos.length > 0 && (
    <SecaoLancamentos titulo={`Previstos até ${resumo.fim.slice(8, 10)}/${resumo.fim.slice(5, 7)}`} tabela={tabela} lancamentos={resumo.previstos} rotulo="Lançamentos previstos" aoAbrir={abrir} />
  )
  const envelopes = <Envelopes usos={usoDosEnvelopes(f, referencia)} />
  const reserva = <Reserva cobertura={coberturaDaReserva(f, hoje)} />

  return (
    <div className={`financas financas--${ponto}`}>
      {cabecalho}
      <TrocaMes mes={resumo.mes} atual={mesAtual} primeiro={primeiroMes} aoIr={irMes} />
      {f.importacao.estado === 'erro' && <AvisoImportacao mensagem={f.importacao.mensagem} aoImportar={escolherArquivo} />}

      {vazio ? (
        <SemLancamentos mes={resumo.mes} aoRegistrar={() => novo('gasto')} />
      ) : celular ? (
        // Celular, como no Figma: o saldo, os envelopes e depois os lançamentos.
        <>
          <ResumoDoMesCartoes resumo={resumo} celular fechado={fechado} serie={serie} />
          <FioDoMes resumo={resumo} hoje={referencia} fechado={fechado} />
          {envelopes}
          {lancamentos}
          {previstos}
          {reserva}
        </>
      ) : (
        <>
          <ResumoDoMesCartoes resumo={resumo} celular={false} fechado={fechado} serie={serie} />
          <FioDoMes resumo={resumo} hoje={referencia} fechado={fechado} />
          <div className="financas__colunas">
            <div className="financas__principal">
              {lancamentos}
              {previstos}
            </div>
            <div className="financas__lateral">
              {envelopes}
              {reserva}
            </div>
          </div>
        </>
      )}

      <input ref={entrada} type="file" accept=".ofx,.csv" className="visualmente-oculto" tabIndex={-1} aria-hidden="true" onChange={aoEscolherArquivo} />

      {formulario && (
        <Sobreposicao aberto aoFechar={fecharFormulario} titulo={formulario.inicial ? 'Editar lançamento' : 'Novo lançamento'} variante={celular ? 'folha' : 'modal'} largura={celular ? undefined : 560}>
          <FormLancamento
            inicial={formulario.inicial}
            tipoInicial={formulario.tipo}
            envelopes={f.envelopes}
            categorias={f.lancamentos.map((l) => l.categoria)}
            hoje={hoje}
            plataforma={plataforma}
            aoSalvar={salvar}
            aoCancelar={fecharFormulario}
            aoExcluir={excluir}
          />
        </Sobreposicao>
      )}

      {previa && (
        <Sobreposicao aberto aoFechar={fecharPrevia} titulo="Importar extrato" variante={celular ? 'folha' : 'modal'} largura={celular ? undefined : 560}>
          <ConfirmarImportacao previa={previa} mes={resumo.mes} celular={celular} aoConfirmar={(lista) => confirmarImportacao(previa, lista)} aoCancelar={fecharPrevia} />
        </Sobreposicao>
      )}
    </div>
  )
}

/** Carregando: o título na hora, o esqueleto depois de 300 ms e, passados 10 s, o erro com Tentar de novo (tópico 2). */
function Carregando({ ponto, plataforma, mes }: { ponto: Ponto; plataforma: Plataforma; mes: string }) {
  const celular = ponto === 'celular'
  const [fase, setFase] = useState<'nada' | 'esqueleto' | 'demorou'>('nada')
  const [tentativa, setTentativa] = useState(0)
  useEffect(() => {
    setFase('nada')
    const a = window.setTimeout(() => setFase('esqueleto'), ESQUELETO_MS)
    const b = window.setTimeout(() => setFase('demorou'), DEMOROU_MS)
    return () => {
      window.clearTimeout(a)
      window.clearTimeout(b)
    }
  }, [tentativa])

  const demorou = fase === 'demorou'
  const cabecalho = <CabecalhoPagina titulo="Finanças" folio={celular || demorou ? mes : `${mes} · carregando…`} plataforma={plataforma} />
  if (demorou) {
    return (
      <div className={`financas financas--${ponto}`}>
        {cabecalho}
        <EstadoVazio
          tipo="erro"
          titulo="Finanças não carregou"
          descricao="Passaram 10 segundos sem resposta. Os lançamentos que você já tinha continuam guardados."
          acao="Tentar de novo"
          aoAgir={() => setTentativa((n) => n + 1)}
        />
      </div>
    )
  }
  return (
    <div className={`financas financas--${ponto}`} role="status" aria-label="Carregando Finanças">
      {cabecalho}
      {fase === 'esqueleto' && (
        <>
          <div className="financas__resumo">
            <Esqueleto tipo="cartao" quantidade={celular ? 1 : 4} />
          </div>
          <div className="financas__colunas">
            <div className="financas__principal">
              <Esqueleto tipo="linha" quantidade={5} />
            </div>
            {!celular && (
              <div className="financas__lateral">
                <Esqueleto tipo="texto" quantidade={3} />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
