import type { ReactNode } from 'react'
import { plataformaDe } from '../../componentes/plataforma'
import { coberturaDaReserva, financasDeExemplo, resumoDoMes, usoDosEnvelopes, type EstadoFinancas, type Lancamento } from '../../dados/financas'
import type { Ponto } from '../../ponto'
import { ConfirmarImportacao } from './ConfirmarImportacao'
import { lerExtrato } from './extrato'
import { FormLancamento } from './FormLancamento'
import { prepararImportacao } from './importar'
import { AvisoImportacao, Envelopes, Reserva, ResumoDoMesCartoes, SecaoLancamentos, SemLancamentos } from './Partes'
import './financas.css'

/** Dados fixos: os de exemplo com o gasto do fluxo B (os números do Figma), terça 17/11. */
const HOJE = '2026-11-17'
const FLUXO_B: Lancamento = {
  id: 'l-fluxo-b',
  versao: 1,
  descricao: 'Mercado Bom Preço',
  categoria: 'Alimentação',
  envelopeId: 'env-mercado',
  valorCentavos: -4500,
  data: HOJE,
  hora: '14:32',
  origem: 'voz',
}
const BASE = financasDeExemplo('cheio')
const COMO_NO_FIGMA: EstadoFinancas = { ...BASE, lancamentos: [FLUXO_B, ...BASE.lancamentos] }
const SEM_FIXOS: EstadoFinancas = { ...BASE, lancamentos: BASE.lancamentos.filter((l) => l.categoria !== 'Moradia') }

/** Envelopes nos três estados (e o "no limite", que conta como perto). */
const LIMITES: EstadoFinancas = {
  ...BASE,
  envelopes: [...BASE.envelopes, { id: 'env-farmacia', nome: 'Farmácia', limiteCentavos: 6240 }],
  lancamentos: [FLUXO_B, ...BASE.lancamentos.map((l) => (l.id === 'l-farmacia' ? { ...l, envelopeId: 'env-farmacia' } : l))],
}

const OFX = `OFXHEADER:100
DATA:OFXSGML
CHARSET:1252

<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261117100000[-3:BRT]<TRNAMT>-23.50<FITID>A1<MEMO>PADARIA DO BAIRRO</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261116<TRNAMT>-18.00<FITID>A2<MEMO>UBER *TRIP</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261116<TRNAMT>120.00<FITID>A3<MEMO>PIX RECEBIDO MONITORIA</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261115<TRNAMT>-62.90<FITID>A4<MEMO>SUPERMERCADO BOM PRECO</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261115<TRNAMT>-18.90<FITID>A5<MEMO>Uber</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261031<TRNAMT>-35.00<FITID>A6<MEMO>CINEMA SHOPPING</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261030<TRNAMT>-14.00<FITID>A7<MEMO>FARMACIA</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`
const lido = lerExtrato('extrato-novembro.ofx', OFX)
let n = 0
const PREVIA = prepararImportacao(BASE, 'extrato-novembro.ofx', lido.ok ? lido.lancamentos : [], 1, '2026-11', () => `vitrine-${++n}`)
/** Depois do fluxo B, o banco traz o mesmo gasto com outro nome: fica de fora como "parecido". */
const COM_PARECIDO = prepararImportacao(
  COMO_NO_FIGMA,
  'extrato.csv',
  [
    { data: '2026-11-17', descricao: 'Compra com cartão', valorCentavos: -4500 },
    { data: '2026-11-17', descricao: 'Padaria do Bairro', valorCentavos: -1200 },
  ],
  0,
  '2026-11',
  () => `vitrine-${++n}`,
)
const NADA_NOVO = { ...PREVIA, novos: [], lidos: 4, repetidos: 4, ignorados: 0, deOutrosMeses: 0, periodo: undefined, entradasCentavos: 0, saidasCentavos: 0 }

const nada = () => {}

function Secao({ titulo, nota, children }: { titulo: string; nota: string; children: ReactNode }) {
  return (
    <section className="vitrine-financas__secao">
      <div className="vitrine-financas__nota">
        <h2 className="t-subtitulo">{titulo}</h2>
        <p className="t-corpo-pequeno texto-2">{nota}</p>
      </div>
      {children}
    </section>
  )
}

function Caso({ legenda, celular, children }: { legenda: string; celular?: boolean; children: ReactNode }) {
  return (
    <figure className={celular ? 'vitrine-financas__celular' : undefined} style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
      <figcaption className="t-legenda texto-3">{legenda}</figcaption>
      {children}
    </figure>
  )
}

/** Finanças em todos os estados do Figma, com dados fixos (#/vitrine/financas). */
export function VitrineFinancas({ ponto }: { ponto: Ponto }) {
  const resumo = resumoDoMes(COMO_NO_FIGMA, HOJE)
  const plataforma = plataformaDe(ponto)
  return (
    <div className="vitrine-financas financas">
      <header className="vitrine-financas__nota">
        <h1 className="t-titulo">Finanças · vitrine</h1>
        <p className="t-corpo-pequeno texto-2">
          Dados de exemplo mais o gasto do fluxo B (“gastei 45 no mercado”, aqui como Mercado Bom Preço): são os números do Figma, página 05.
        </p>
      </header>

      <Secao titulo="Resumo do mês" nota="Saldo, Receitas, Despesas e Previsão saem da soma dos lançamentos. No celular, os mesmos cartões num carrossel que gira sozinho e para quando a pessoa arrasta.">
        <Caso legenda="Computador">
          <ResumoDoMesCartoes resumo={resumo} celular={false} />
        </Caso>
        <Caso legenda="Celular" celular>
          <div className="financas--celular">
            <ResumoDoMesCartoes resumo={resumo} celular />
          </div>
        </Caso>
      </Secao>

      <Secao titulo="Lançamentos" nota="Tabela a partir de 1024 (linha clicável de 44 px, total embaixo); abaixo disso, lista com o valor à direita. Sinal escrito, sem cor.">
        <div className="financas__colunas">
          <Caso legenda="Tabela/Linha · Clicável, com Tabela/Total">
            <SecaoLancamentos
              titulo="Lançamentos"
              tabela
              lancamentos={resumo.lancamentos.slice(0, 6)}
              rotulo="Lançamentos de novembro (vitrine)"
              total={{ rotulo: 'Saldo do mês', valorCentavos: resumo.saldoDoMesCentavos }}
              aoAbrir={nada}
            />
          </Caso>
          <Caso legenda="Tabela/Linha · Leitura (previstos)">
            <SecaoLancamentos titulo="Previstos até 30/11" tabela lancamentos={resumo.previstos} rotulo="Previstos (vitrine)" />
          </Caso>
        </div>
        <Caso legenda="Lista (celular e tablet)" celular>
          <SecaoLancamentos titulo="Lançamentos" tabela={false} lancamentos={resumo.lancamentos.slice(0, 4)} rotulo="Lançamentos (vitrine, lista)" aoAbrir={nada} />
        </Caso>
      </Secao>

      <Secao titulo="Envelopes e reserva" nota="Normal, Perto do limite (a partir de 90%) e Acima do limite, com ícone e mensagem. A reserva conta meses de gastos fixos (Moradia).">
        <div className="vitrine-financas__grade">
          <Caso legenda="Envelopes: Normal, Perto, Acima e no limite">
            <Envelopes usos={usoDosEnvelopes(LIMITES, HOJE)} />
          </Caso>
          <Caso legenda="Reserva de emergência">
            <Reserva cobertura={coberturaDaReserva(COMO_NO_FIGMA, HOJE)} />
          </Caso>
          <Caso legenda="Reserva sem gastos fixos no mês">
            <Reserva cobertura={coberturaDaReserva(SEM_FIXOS, HOJE)} />
          </Caso>
        </div>
      </Secao>

      <Secao titulo="Sem lançamentos · importação falha" nota="Estados do tópico 2: Aviso Perigo dizendo o que fazer de diferente, e o vazio com a ação Primária.">
        <Caso legenda="Aviso e estado vazio">
          <AvisoImportacao mensagem="O arquivo extrato-outubro.ofx não tem lançamentos legíveis." aoImportar={nada} />
          <SemLancamentos mes="2026-11" aoRegistrar={nada} />
        </Caso>
      </Secao>

      <Secao titulo="Importar extrato" nota="O arquivo é lido no navegador; nada é salvo antes do Confirmar. Repetidos, linhas ilegíveis e outros meses aparecem escritos.">
        <div className="vitrine-financas__grade">
          <Caso legenda="Confirmação (computador)">
            <div className="vitrine-financas__caixa">
              <ConfirmarImportacao previa={PREVIA} mes="2026-11" celular={false} aoConfirmar={nada} aoCancelar={nada} />
            </div>
          </Caso>
          <Caso legenda="Mesmo gasto já registrado (depois do fluxo B)">
            <div className="vitrine-financas__caixa">
              <ConfirmarImportacao previa={COM_PARECIDO} mes="2026-11" celular={false} aoConfirmar={nada} aoCancelar={nada} />
            </div>
          </Caso>
          <Caso legenda="Nada novo no arquivo">
            <div className="vitrine-financas__caixa">
              <ConfirmarImportacao previa={NADA_NOVO} mes="2026-11" celular={false} aoConfirmar={nada} aoCancelar={nada} />
            </div>
          </Caso>
        </div>
      </Secao>

      <Secao titulo="Novo lançamento e edição" nota="Categoria e envelope se sugerem pela descrição até a pessoa escolher. Erros só depois de tentar salvar.">
        <div className="vitrine-financas__grade">
          <Caso legenda="Novo gasto">
            <div className="vitrine-financas__caixa">
              <FormLancamento envelopes={BASE.envelopes} hoje={HOJE} plataforma={plataforma} aoSalvar={nada} aoCancelar={nada} />
            </div>
          </Caso>
          <Caso legenda="Editar (lançamento do extrato)">
            <div className="vitrine-financas__caixa">
              <FormLancamento
                inicial={BASE.lancamentos.find((l) => l.id === 'l-atacadao-2')}
                envelopes={BASE.envelopes}
                hoje={HOJE}
                plataforma={plataforma}
                aoSalvar={nada}
                aoCancelar={nada}
              />
            </div>
          </Caso>
        </div>
      </Secao>
    </div>
  )
}
