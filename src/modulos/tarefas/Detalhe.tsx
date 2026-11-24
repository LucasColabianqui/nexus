import { useId, useState, type FormEvent } from 'react'
import { Botao } from '../../componentes/Botao'
import { CampoTexto } from '../../componentes/Campos'
import { Radio } from '../../componentes/Escolha'
import { Prioridade, Tag } from '../../componentes/Etiquetas'
import { Elo, LinhaLista, Secao } from '../../componentes/Lista'
import { Icone } from '../../componentes/Icone'
import { Sobreposicao } from '../../componentes/Sobreposicao'
import { ocupados, sobrepoe } from '../../assistente/tempo'
import { adicionarDias, agora, diaDaSemana, diasEntre, horaMin, paraHhmm, paraMinutos } from '../../dados/formato'
import { useLoja, type Estado } from '../../dados/loja'
import type { EtapaTarefa, Tarefa } from '../../dados/tarefas'
import { diaCurto, eloDe, etiquetaDoPrazo, ETAPAS, NOME_ETAPA, previsaoDeEntrega, quandoDe, textoDaPrevisao, type Previsao } from './dados'
import { Menu, type GrupoMenu } from './Menu'

/** A caixa "Previsão de entrega", com a regra explicada em uma frase (a conta está em previsaoDeEntrega). */
export function CaixaPrevisao({ previsao, prazo }: { previsao: Previsao | undefined; prazo?: string }) {
  if (!previsao) {
    return (
      <div className="tarefas-previsao">
        <p className="t-rotulo texto-2">Previsão de entrega</p>
        <p className="t-corpo">Sem previsão ainda</p>
        <p className="t-corpo-pequeno texto-2">Ela aparece quando houver tarefas concluídas nas últimas 2 semanas para comparar.</p>
      </div>
    )
  }
  const { linha, explicacao } = textoDaPrevisao(previsao)
  return (
    <div className="tarefas-previsao">
      <p className="t-rotulo texto-2">Previsão de entrega</p>
      <p className="t-numero-m">{linha}</p>
      <p className="t-corpo-pequeno texto-2">{explicacao}</p>
      {/* Só avisa do risco enquanto o prazo não passou: a atrasada já diz "atrasada há N dias" nos metadados. */}
      {previsao.passaDoPrazo && prazo && (
        <p className="tarefas-previsao__risco t-corpo-pequeno">
          <Icone nome="alerta" tamanho={16} />
          Pode passar do prazo, {diaCurto(prazo).toLowerCase()}.
        </p>
      )}
    </div>
  )
}

/** Os passos (subtarefas) como caixas de marcar de 44 px (48 no celular). */
export function Passos({ tarefa, aoAlternar }: { tarefa: Tarefa; aoAlternar: (subId: string) => void }) {
  const id = useId()
  const feitos = tarefa.subtarefas.filter((s) => s.feita).length
  return (
    <section className="tarefas-detalhe__secao" aria-labelledby={id}>
      <Secao id={id} titulo="Passos" contagem={tarefa.subtarefas.length ? `${feitos} de ${tarefa.subtarefas.length}` : undefined} />
      {tarefa.subtarefas.length ? (
        <ul className="tarefas-passos">
          {tarefa.subtarefas.map((s) => (
            <li key={s.id}>
              <label className="tarefas-passo">
                <input type="checkbox" className="visualmente-oculto" checked={s.feita} onChange={() => aoAlternar(s.id)} />
                <span className="tarefas-passo__caixa" aria-hidden="true">
                  {s.feita && <Icone nome="visto" tamanho={16} />}
                </span>
                <span className="t-corpo">{s.titulo}</span>
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="t-corpo-pequeno texto-2 tarefas-detalhe__nada">Esta tarefa não tem passos.</p>
      )}
    </section>
  )
}

function QuandoEOnde({ tarefa, hoje }: { tarefa: Tarefa; hoje: string }) {
  const id = useId()
  const q = quandoDe(tarefa, hoje)
  return (
    <section className="tarefas-detalhe__secao" aria-labelledby={id}>
      <Secao id={id} titulo="Quando e onde" />
      <ul className="tarefas-quando">
        <LinhaLista icone="calendario" titulo={q.titulo} descricao={q.descricao} />
        {tarefa.onde && <LinhaLista icone="alvo" titulo={tarefa.onde} descricao={tarefa.ondeNota} />}
      </ul>
    </section>
  )
}

export function gruposDoMenu(t: Tarefa, aoMover: (para: EtapaTarefa) => void, aoReagendar: () => void, aoRemover: () => void): GrupoMenu[] {
  return [
    {
      titulo: 'Mover para',
      itens: ETAPAS.map((e) => ({ id: e, rotulo: NOME_ETAPA[e], prefixoOculto: 'Mover para ', desabilitado: e === t.etapa, nota: e === t.etapa ? 'atual' : undefined, aoEscolher: () => aoMover(e) })),
    },
    {
      itens: [
        { id: 'reagendar', rotulo: 'Reagendar…', icone: 'calendario', aoEscolher: aoReagendar },
        { id: 'lixeira', rotulo: 'Mover para a lixeira', icone: 'lixeira', aoEscolher: aoRemover },
      ],
    },
  ]
}

interface PropsPainel {
  tarefa: Tarefa
  todas: readonly Tarefa[]
  hoje: string
  celular?: boolean
  aoMover: (para: EtapaTarefa) => void
  aoReagendar: () => void
  aoRemover: () => void
  aoAlternarPasso: (subId: string) => void
}

/**
 * O Detalhe da tarefa: título, elo, prazo (ícone + texto) e prioridade; as ações (Concluir é a principal; "Iniciar
 * foco" chega na v1.1); a previsão de entrega; os passos marcáveis; e "Quando e onde".
 * No computador fica numa superfície ao lado da lista; no celular, o título é o da página (vem do cabeçalho).
 */
export function PainelDetalhe({ tarefa: t, todas, hoje, celular, aoMover, aoReagendar, aoRemover, aoAlternarPasso }: PropsPainel) {
  const etiqueta = etiquetaDoPrazo(t, hoje)
  const feita = t.etapa === 'concluida'
  return (
    <article className={`tarefas-detalhe${celular ? ' tarefas-detalhe--celular' : ''}`} aria-label={celular ? undefined : t.titulo}>
      <div className="tarefas-detalhe__topo">
        {!celular && (
          <div className="tarefas-detalhe__titulo">
            <h2 className="t-titulo">{t.titulo}</h2>
            <Menu
              rotulo={`Ações de “${t.titulo}”`}
              grupos={gruposDoMenu(t, aoMover, aoReagendar, aoRemover)}
              gatilho={(p) => (
                <button type="button" className="botao-icone botao-icone--texto" aria-label="Mais opções" title="Mais opções" {...p}>
                  <Icone nome="mais-opcoes" />
                </button>
              )}
            />
          </div>
        )}
        <p className="tarefas-detalhe__metadados">
          <Elo>{eloDe(t)}</Elo>
          <span className="tarefas-detalhe__etapa t-corpo-pequeno texto-2">{NOME_ETAPA[t.etapa].toLowerCase()}</span>
          {etiqueta && (
            <Tag tom={etiqueta.tom} icone={etiqueta.tom === 'neutro' ? 'calendario' : undefined}>
              {etiqueta.texto}
            </Tag>
          )}
          {t.prioridade && <Prioridade nivel={t.prioridade} />}
        </p>
      </div>
      <div className="tarefas-detalhe__acoes">
        {feita ? (
          <Botao tipo="secundario" icone="desfazer" onClick={() => aoMover('pendente')}>
            Reabrir
          </Botao>
        ) : (
          <Botao tipo="primario" icone="visto" onClick={() => aoMover('concluida')}>
            Concluir
          </Botao>
        )}
        <Botao tipo="secundario" icone="calendario" onClick={aoReagendar}>
          Reagendar
        </Botao>
        <span className="tarefas-detalhe__foco">
          <Botao tipo="texto" icone="tocar" disabled aria-describedby={`foco-${t.id}`}>
            Iniciar foco
          </Botao>
          <span id={`foco-${t.id}`} className="t-corpo-pequeno texto-3">
            chega na v1.1
          </span>
        </span>
      </div>
      {!feita && <CaixaPrevisao previsao={previsaoDeEntrega(t, todas, hoje)} prazo={t.prazo} />}
      <Passos tarefa={t} aoAlternar={aoAlternarPasso} />
      <QuandoEOnde tarefa={t} hoje={hoje} />
      {t.notas && (
        <section className="tarefas-detalhe__secao">
          <Secao titulo="Notas" />
          <p className="t-corpo">{t.notas}</p>
        </section>
      )}
    </article>
  )
}

// ---------------------------------------------------------------- reagendar

/** Próximo dia da semana `alvo` (0 = domingo) depois de `de`. */
function proximo(de: string, alvo: number): string {
  const d = (alvo - diaDaSemana(de) + 7) % 7 || 7
  return adicionarDias(de, d)
}

interface PropsReagendar {
  tarefa: Tarefa | null
  hoje: string
  celular?: boolean
  aoFechar: () => void
  aoReagendar: (t: Tarefa, para: string | undefined, horario?: { hora?: string; duracaoMin?: number }) => void
}

/**
 * Reagendar: hoje, amanhã, a próxima sexta, a segunda que vem, outra data ou sem prazo; e, se quiser, a hora e a
 * duração. Com hora, avisa (sem impedir) se bate com um compromisso ou outra tarefa do dia, ou se já passou.
 * Só mudar a hora mantém o dia. Modal no computador, folha no celular.
 */
export function DialogoReagendar({ tarefa, hoje, celular, aoFechar, aoReagendar }: PropsReagendar) {
  const [escolha, setEscolha] = useState<string>()
  const [data, setData] = useState('')
  const [erro, setErro] = useState<string>()
  const [hora, setHora] = useState<string>()
  const [duracaoTexto, setDuracaoTexto] = useState<string>()
  const { estado } = useLoja()
  const amanha = adicionarDias(hoje, 1)
  const opcoes = [
    { valor: hoje, rotulo: 'Hoje' },
    { valor: amanha, rotulo: 'Amanhã' },
    { valor: proximo(amanha, 5), rotulo: 'Sexta' },
    { valor: proximo(hoje, 1), rotulo: 'Segunda que vem' },
  ].filter((o, i, xs) => xs.findIndex((x) => x.valor === o.valor) === i)

  const fechar = () => {
    setEscolha(undefined)
    setData('')
    setErro(undefined)
    setHora(undefined)
    setDuracaoTexto(undefined)
    aoFechar()
  }

  // Os campos começam com o que a tarefa já tem.
  const horaAtual = hora ?? tarefa?.hora ?? ''
  const duracaoAtual = duracaoTexto ?? (tarefa?.duracaoMin ? String(tarefa.duracaoMin) : '')
  const duracaoMin = duracaoAtual.trim() ? Number(duracaoAtual.replace(',', '.')) : 0
  const mudouHorario = !!tarefa && (horaAtual !== (tarefa.hora ?? '') || duracaoAtual !== (tarefa.duracaoMin ? String(tarefa.duracaoMin) : ''))
  /** O dia que vale: o escolhido, ou o de agora (quando só a hora ou a duração mudou). */
  const diaEscolhido = escolha === 'sem' ? undefined : escolha === 'outra' ? data || undefined : escolha ?? tarefa?.prazo
  const aviso = tarefa && diaEscolhido && horaAtual ? avisoDoHorario(estado, tarefa, diaEscolhido, horaAtual, duracaoMin || tarefa.duracaoMin || 30, hoje) : undefined

  const enviar = (ev: FormEvent) => {
    ev.preventDefault()
    if (!tarefa) return
    if (!escolha && !mudouHorario) return setErro('Escolha o novo prazo ou mude a hora.')
    if (escolha === 'outra' && !data) return setErro('Escolha a data no campo acima.')
    if (!escolha && !tarefa.prazo) return setErro('Para marcar a hora, escolha também o dia.')
    if (duracaoAtual.trim() && (!Number.isFinite(duracaoMin) || duracaoMin < 5 || duracaoMin > 720)) return setErro('A duração vai de 5 a 720 minutos.')
    const para = escolha === 'sem' ? undefined : escolha === 'outra' ? data : (escolha ?? tarefa.prazo)
    aoReagendar(tarefa, para, { hora: horaAtual, duracaoMin: duracaoAtual.trim() ? Math.round(duracaoMin) : 0 })
    fechar()
  }

  return (
    <Sobreposicao aberto={!!tarefa} aoFechar={fechar} titulo="Reagendar" variante={celular ? 'folha' : 'modal'} largura={440}>
      {tarefa && (
        <form className="tarefas-reagendar" onSubmit={enviar}>
          <p className="t-corpo texto-2">
            “{tarefa.titulo}”{tarefa.prazo ? `, hoje com prazo ${diaCurto(tarefa.prazo).toLowerCase()}` : ', sem prazo'}.
          </p>
          <fieldset className="tarefas-reagendar__opcoes">
            <legend className="t-rotulo-medio">Novo prazo</legend>
            {opcoes.map((o) => (
              <Radio
                key={o.valor}
                nome="reagendar"
                valor={o.valor}
                atual={escolha}
                aoEscolher={(v) => {
                  setEscolha(v)
                  setErro(undefined)
                }}
                desabilitado={o.valor === tarefa.prazo}
                rotulo={
                  <>
                    {o.rotulo} <span className="t-numero-p texto-2">{diaCurto(o.valor).toLowerCase()}</span>
                    {o.valor === tarefa.prazo && <span className="texto-3"> · prazo atual</span>}
                    {diasEntre(hoje, o.valor) === 0 && o.valor !== tarefa.prazo && <span className="texto-3"> · entra na lista do Hoje</span>}
                  </>
                }
              />
            ))}
            <Radio nome="reagendar" valor="outra" atual={escolha} aoEscolher={setEscolha} rotulo="Outra data" />
            {escolha === 'outra' && <CampoTexto rotulo="Data" tipo="date" valor={data} aoMudar={setData} min={hoje} />}
            {tarefa.prazo && <Radio nome="reagendar" valor="sem" atual={escolha} aoEscolher={setEscolha} rotulo="Sem prazo" />}
          </fieldset>
          {escolha !== 'sem' && (
            <div className="tarefas-reagendar__horario">
              <CampoTexto
                rotulo="Hora (opcional)"
                tipo="time"
                valor={horaAtual}
                aoMudar={(v) => {
                  setHora(v)
                  setErro(undefined)
                }}
                step={300}
              />
              <CampoTexto
                rotulo="Duração (min)"
                tipo="number"
                valor={duracaoAtual}
                aoMudar={(v) => {
                  setDuracaoTexto(v)
                  setErro(undefined)
                }}
                min={5}
                max={720}
                step={5}
                inputMode="numeric"
              />
            </div>
          )}
          {aviso && (
            <p className="tarefas-reagendar__aviso t-corpo-pequeno" role="status">
              <Icone nome="alerta" tamanho={16} />
              {aviso}
            </p>
          )}
          {erro && (
            <p className="tarefas-reagendar__erro t-corpo-pequeno" role="alert">
              <Icone nome="erro" tamanho={16} />
              {erro}
            </p>
          )}
          <div className="tarefas-reagendar__acoes">
            <Botao tipo="primario" type="submit">
              Reagendar
            </Botao>
            <Botao tipo="texto" onClick={fechar}>
              Cancelar
            </Botao>
          </div>
        </form>
      )}
    </Sobreposicao>
  )
}

/**
 * O que avisar sobre um horário escolhido à mão: já passou (hoje) ou bate com um compromisso ou outra tarefa do dia.
 * Só avisa: a pessoa pode marcar mesmo assim (ex.: estudar durante uma aula online).
 */
export function avisoDoHorario(e: Estado, t: Tarefa, dia: string, hora: string, duracao: number, hoje: string): string | undefined {
  const ini = paraMinutos(hora)
  const fim = ini + duracao
  if (dia === hoje && ini < paraMinutos(horaMin(agora()))) return `Esse horário já passou hoje (agora são ${horaMin(agora())}).`
  const choque = ocupados(e, dia, agora(), new Set([t.id])).find((o) => o.origem !== 'agora' && sobrepoe(o, { ini, fim }))
  if (!choque) return undefined
  return `Bate com “${choque.titulo}” (${paraHhmm(choque.ini)}–${paraHhmm(choque.fim)}). Dá para marcar assim mesmo.`
}
