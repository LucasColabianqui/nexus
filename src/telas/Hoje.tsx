import { useRef, type CSSProperties, type ReactNode } from 'react'
import { Botao } from '../componentes/Botao'
import { EstadoVazio, Esqueleto } from '../componentes/Estados'
import { Icone } from '../componentes/Icone'
import { Secao } from '../componentes/Lista'
import { AgendaDoDia, HabitosDoDia, ResumoAssistente } from '../componentes/Paineis'
import { CartaoAgora, LinhaTarefa, TarefasFeitas } from '../componentes/Tarefa'
import { estalo, sairAntes, useFlip } from '../componentes/movimento'
import type { Acao } from '../dados/acoes'
import { propostaEsperando } from '../dados/assistente'
import { contarNaoLidos } from '../dados/alertas'
import { adicionarDias, dataLonga, dataMedia, duracao, horaMin, momento, novoId } from '../dados/formato'
import { useLoja } from '../dados/loja'
import { useAgora } from '../dados/relogio'
import type { Tarefa } from '../dados/tarefas'
import type { Ponto } from '../ponto'
import { useRota } from '../rotas'
import { agendaDoDia, lerHoje, naLista, resumoDoDia } from './hojeDados'
import './hoje.css'

const SAUDACAO = { manha: 'Bom dia', tarde: 'Boa tarde', noite: 'Boa noite' }

/** O Hoje: responde "o que eu faço agora?" em menos de 5 segundos. */
export function Hoje({ ponto }: { ponto: Ponto }) {
  const { estado, despachar } = useLoja()
  const lista = useRef<HTMLUListElement>(null)
  const flip = useFlip(lista, ':scope > li')
  const { ir } = useRota()
  const agora = useAgora(1000)
  const celular = ponto === 'celular'
  const { hoje, doDia, agora: tAgora, pendentes, feitas, planejadoMin, faltaMin } = lerHoje(estado, agora)
  const hora = Number(horaMin(agora).slice(0, 2))
  const saudacao = `${hora < 12 ? SAUDACAO.manha : hora < 18 ? SAUDACAO.tarde : SAUDACAO.noite}${estado.config.nome ? `, ${estado.config.nome}` : ''}`

  if (estado.demo === 'carregando') {
    return (
      <div className="hoje" role="status" aria-label="Carregando o seu dia">
        <Cabecalho saudacao={saudacao} hoje={hoje} folio="carregando o seu dia…" celular={celular} />
        <div className="hoje__colunas">
          <div className="hoje__principal">
            <Esqueleto tipo="cartao" />
            <Esqueleto tipo="linha" quantidade={4} />
          </div>
          {!celular && (
            <div className="hoje__lateral">
              <Esqueleto tipo="cartao" />
              <Esqueleto tipo="texto" quantidade={2} />
            </div>
          )}
        </div>
      </div>
    )
  }

  const total = doDia.length
  const vazio = total === 0
  const tudoFeito = total > 0 && feitas.length === total
  const livre = estado.config.livreMin
  const em = momento(agora)

  const retrato = (ids: (string | undefined)[]): Tarefa[] => estado.tarefas.itens.filter((t) => ids.includes(t.id))
  const avisar = (mensagem: string, desfazer?: Acao) =>
    despachar({ tipo: 'ui/toast', toast: { id: novoId('toast'), mensagem, tom: 'sucesso', acao: desfazer ? { rotulo: 'Desfazer', despachar: desfazer } : undefined } })

  const concluir = (t: Tarefa) => {
    const antes = retrato([t.id, t.etapa === 'andamento' ? pendentes[0]?.id : undefined])
    despachar({ tipo: 'tarefas/concluir', id: t.id, em })
    avisar(`“${t.titulo}” concluída.`, { tipo: 'tarefas/restaurarRetrato', itens: antes })
  }

  const alternar = (id: string) => {
    const t = doDia.find((x) => x.id === id)
    if (!t) return
    if (t.etapa === 'concluida') {
      flip.marcar()
      despachar({ tipo: 'tarefas/reabrir', id })
      return
    }
    // Concluir pela lista: o nó estala, a linha sai para o lado e as de baixo sobem deslizando (docs/MOVIMENTO.md).
    const linha = lista.current?.querySelector(`li[data-id="${CSS.escape(id)}"]`)
    estalo(linha?.querySelector('.no'))
    sairAntes(linha, () => {
      flip.marcar()
      concluir(t)
    })
  }

  const adiarAgora = (t: Tarefa) => {
    const prox = pendentes[0]
    const antes = retrato([t.id, prox?.id])
    const acoes: Acao[] = [{ tipo: 'tarefas/adiar', id: t.id, para: adicionarDias(hoje, 1), hoje }]
    if (prox) acoes.push({ tipo: 'tarefas/atualizar', id: prox.id, patch: { etapa: 'andamento', bloco: { restanteSeg: (prox.duracaoMin ?? 25) * 60 } } })
    despachar({ tipo: 'sistema/lote', acoes })
    avisar(`“${t.titulo}” foi para amanhã.`, { tipo: 'tarefas/restaurarRetrato', itens: antes })
  }

  const abrirAssistente = (pedido?: string) => {
    if (celular) ir('assistente')
    else despachar({ tipo: 'ui/abrirAssistente' })
    if (pedido) despachar({ tipo: 'assistente/enviar', mensagem: { id: novoId('msg'), autor: 'voce', tipo: 'texto', texto: pedido, em } })
  }

  // Com algo já feito, o que falta vem primeiro: é a conta que bate com a lista aberta (as feitas ficam no total).
  const planejadoTexto = `${celular ? '' : 'Planejado '}${duracao(planejadoMin)} de ${duracao(livre)}`
  const folio = vazio
    ? `Nada planejado · ${duracao(livre)} livres`
    : feitas.length && !tudoFeito
      ? `Faltam ${duracao(faltaMin)} · ${celular ? '' : `${planejadoTexto} · `}${feitas.length} de ${total} feitas`
      : `${planejadoTexto} · ${feitas.length} de ${total} feitas`

  const acaoCabecalho = vazio ? (
    <Botao tipo="secundario" icone="mais" onClick={() => despachar({ tipo: 'ui/abrirCaptura', modo: 'digitar' })}>
      Capturar tarefa
    </Botao>
  ) : tudoFeito ? (
    <Botao tipo="secundario" icone="calendario" onClick={() => abrirAssistente('Monte meu dia de amanhã.')}>
      Planejar amanhã
    </Botao>
  ) : (
    <Botao tipo="secundario" icone="assistente" onClick={() => abrirAssistente('Monte meu dia.')}>
      Monte meu dia
    </Botao>
  )

  let restanteSeg = 0
  let pausado = false
  if (tAgora) {
    pausado = !tAgora.bloco?.terminaEm
    restanteSeg = tAgora.bloco?.terminaEm ? Math.max(0, (Date.parse(tAgora.bloco.terminaEm) - agora.getTime()) / 1000) : (tAgora.bloco?.restanteSeg ?? 25 * 60)
  }

  const itensAgenda = agendaDoDia(estado, agora)
  const amanha = estado.tarefas.itens.filter((t) => t.prazo === adicionarDias(hoje, 1) && t.etapa !== 'concluida' && !t.removidaEm).length

  const paraHoje = (
    <section className={`para-hoje${celular ? ' para-hoje--celular' : ''}`} aria-labelledby="secao-para-hoje">
      <Secao id="secao-para-hoje" titulo="Para hoje" contagem={vazio ? '0' : `${feitas.length} de ${total}`} />
      {vazio ? (
        <EstadoVazio
          tipo="vazio"
          titulo="Nada para hoje ainda"
          descricao="Capture o que está na cabeça ou peça ao assistente para montar o seu dia."
          acao="Monte meu dia"
          aoAgir={() => abrirAssistente('Monte meu dia.')}
        />
      ) : (
        <>
          {pendentes.length > 0 && <p className="para-hoje__ordem t-corpo-pequeno texto-2">Ordem do assistente: prazos primeiro, depois o que cabe entre os compromissos.</p>}
          <ul className="para-hoje__lista" ref={lista}>
            {pendentes.map((t, i) => (
              <LinhaTarefa key={t.id} tarefa={naLista(t, hoje)} numero={String(i + 1).padStart(2, '0')} fio={i === 0 ? 'inicio' : 'continuo'} aoAlternar={alternar} />
            ))}
            <TarefasFeitas feitas={feitas.map((t) => naLista(t, hoje))} sozinha={pendentes.length === 0} aoAlternar={alternar} />
          </ul>
        </>
      )}
    </section>
  )

  return (
    <div className="hoje">
      <Cabecalho saudacao={saudacao} hoje={hoje} folio={folio} celular={celular} acao={celular ? undefined : acaoCabecalho} progresso={vazio ? undefined : { feitas: feitas.length, total }} />
      <div className="hoje__colunas">
        <div className="hoje__principal">
          {tudoFeito && (
            <EstadoVazio
              tipo="concluido"
              titulo="Tudo feito por hoje"
              descricao={`${total} de ${total} feitas. Amanhã começa com ${amanha === 1 ? '1 tarefa' : `${amanha} tarefas`}.`}
              acao="Ver amanhã"
              aoAgir={() => ir(`agenda/dia/${adicionarDias(hoje, 1)}`)}
            />
          )}
          {tAgora && (
            <CartaoAgora
              // A chave troca com a tarefa: a próxima entra (movimento.css), em vez de o texto só trocar.
              key={tAgora.id}
              tarefa={naLista(tAgora, hoje)}
              restanteSeg={restanteSeg}
              pausado={pausado}
              concluirSecundario={!celular && estado.ui.assistenteAberto && !!propostaEsperando(estado.assistente)}
              aoConcluir={() => concluir(tAgora)}
              aoPausarOuRetomar={() => despachar({ tipo: pausado ? 'tarefas/retomar' : 'tarefas/pausar', id: tAgora.id, em })}
              aoAdiar={() => adiarAgora(tAgora)}
            />
          )}
          {paraHoje}
        </div>
        <div className="hoje__lateral">
          {!celular && <ResumoAssistente texto={resumoDoDia(estado, agora)} aoAbrir={() => abrirAssistente()} />}
          {!tudoFeito && <AgendaDoDia itens={itensAgenda} agora={vazio ? undefined : horaMin(agora)} contagem={`${itensAgenda.length} ${vazio ? 'hoje' : 'a seguir'}`} />}
          {!celular && estado.habitos.itens.length > 0 && <HabitosDoDia habitos={estado.habitos.itens} aoAlternar={(id) => despachar({ tipo: 'habitos/alternar', id })} />}
        </div>
      </div>
    </div>
  )
}

/**
 * O fio do dia: as tarefas feitas de hoje como um fio que avança até o nó cobre. Anda deslizando quando uma tarefa é
 * concluída; completo, o nó dá um pulso (o "tudo feito" está escrito no fólio e no estado de concluído).
 */
function FioDoDia({ feitas, total }: { feitas: number; total: number }) {
  const p = total ? Math.min(1, feitas / total) : 0
  return (
    <div
      className={`fio-do-dia${p >= 1 ? ' fio-do-dia--completo' : ''}`}
      role="progressbar"
      aria-label="Tarefas de hoje"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={feitas}
      aria-valuetext={`${feitas} de ${total} feitas`}
      style={{ '--fio-p': p } as CSSProperties}
    >
      <span className="fio-do-dia__cheio" />
      <span className="fio-do-dia__no" />
    </div>
  )
}

function Cabecalho({ saudacao, hoje, folio, celular, acao, progresso }: { saudacao: string; hoje: string; folio: string; celular: boolean; acao?: ReactNode; progresso?: { feitas: number; total: number } }) {
  const { estado } = useLoja()
  const { ir } = useRota()
  const naoLidos = contarNaoLidos(estado, useAgora(60_000))
  return (
    <header className="hoje__cabecalho">
      <div className="hoje__titulos">
        <p className="hoje__saudacao t-corpo-pequeno texto-2">
          <Icone nome="sol" tamanho={16} />
          {saudacao} · {celular ? '26° e sol' : '26° e sol em Recife'}
        </p>
        <h1 className={celular ? 't-titulo' : 't-display'}>{celular ? dataMedia(hoje) : dataLonga(hoje)}</h1>
        <p className="t-numero-p texto-2">{folio}</p>
        {progresso && <FioDoDia {...progresso} />}
      </div>
      {celular ? (
        <button type="button" className="hoje__alertas" aria-label={naoLidos ? `Alertas, ${naoLidos} ${naoLidos === 1 ? 'novo' : 'novos'}` : 'Alertas'} onClick={() => ir('alertas')}>
          <Icone nome="sino" />
          {naoLidos > 0 && <span className="t-numero-p">{naoLidos}</span>}
        </button>
      ) : (
        acao
      )}
    </header>
  )
}
