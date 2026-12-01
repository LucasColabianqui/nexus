import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Aviso } from '../../componentes/Aviso'
import { Botao } from '../../componentes/Botao'
import { CampoSelect, CampoTexto } from '../../componentes/Campos'
import { Icone } from '../../componentes/Icone'
import { Menu } from '../tarefas/Menu'
import { LinhaLista, Secao } from '../../componentes/Lista'
import type { Plataforma } from '../../componentes/plataforma'
import { ProgressoBarra } from '../../componentes/Progresso'
import { Sobreposicao } from '../../componentes/Sobreposicao'
import type { ProvaMarcada, Revisao } from '../../dados/estudos'
import { atraso, dataCurta, diaAbrev, diasEntre, duracao } from '../../dados/formato'
import { contagemProva, horas, notaSimulado, quandoProva, type ItemDepois, type VistaPomodoro } from './leitura'
import { Timer } from './Timer'

// ---------------------------------------------------------------- Pomodoro

export interface AcoesCartaoPomodoro {
  aoIniciar: () => void
  aoPausar: () => void
  aoRetomar: () => void
  aoConcluirBloco: () => void
  aoPular: () => void
  aoProximoBloco: () => void
  aoEncerrar: () => void
}

interface PropsCartaoPomodoro extends AcoesCartaoPomodoro {
  vista: VistaPomodoro
  /** Na tela do Pomodoro (e no celular) aparece o "Pular para a pausa"; no cartão da visão geral, não (Figma). */
  comPular?: boolean
  /** Escolha da matéria, mostrada só com o Pomodoro parado. */
  seletor?: ReactNode
  /** O cartão leva o Primário do contexto; quando outro já leva (a vitrine), passe false. */
  primario?: boolean
  className?: string
}

/** O cartão do Pomodoro: matéria do bloco, Timer e controles. Na pausa, a sugestão e "Próximo bloco" ou "Encerrar sessão". */
export function CartaoPomodoro({ vista, comPular, seletor, primario = true, className = '', ...a }: PropsCartaoPomodoro) {
  const idTitulo = useId()
  const tipoPrincipal = primario ? 'primario' : 'secundario'
  const { modo } = vista
  const foco = modo === 'rodando' || modo === 'pausado'
  const pausa = modo === 'pausa' || modo === 'pausaAcabou'
  const controles = useRef<HTMLDivElement>(null)
  const modoAntes = useRef(modo)
  /** Um clique tirou o próprio botão da tela ("Pular para a pausa", "Encerrar sessão"): o foco vai para a nova fase. */
  const levarFoco = useRef(false)
  const comFoco = (f: () => void) => () => {
    levarFoco.current = true
    f()
  }

  /** O foco do teclado está (ou estava, antes de o botão dele sumir da tela) dentro do cartão. */
  const focoNoCartao = useRef(false)

  // Na troca de fase, o foco do teclado não cai no <body>: vai para o controle equivalente da fase nova.
  // Os botões ficam em dois lugares fixos (secundário e principal), então "Concluir bloco" → "Próximo bloco" e
  // "Pausar" → "Retomar" reaproveitam o mesmo nó. Começar um bloco leva o foco a "Pausar".
  useLayoutEffect(() => {
    const antes = modoAntes.current
    modoAntes.current = modo
    const pedido = levarFoco.current
    levarFoco.current = false
    if (antes === modo) return
    const caixa = controles.current
    if (!caixa) return
    const ativo = document.activeElement
    const dentro = !!ativo && caixa.contains(ativo)
    const perdido = !ativo || ativo === document.body
    if (!pedido && !dentro && !(perdido && focoNoCartao.current)) return
    const alvo = alvoDoFoco(antes, modo)
    if (alvo) caixa.querySelector<HTMLButtonElement>(`.cartao-pomodoro__${alvo}`)?.focus()
  }, [modo])

  let secundario: { rotulo: string; icone?: string; aoClicar: () => void } | null = null
  let principal: { rotulo: string; icone?: string; aoClicar: () => void }
  if (foco) {
    secundario = modo === 'rodando' ? { rotulo: 'Pausar', icone: 'pausar', aoClicar: a.aoPausar } : { rotulo: 'Retomar', icone: 'tocar', aoClicar: a.aoRetomar }
    principal = { rotulo: 'Concluir bloco', icone: 'visto', aoClicar: a.aoConcluirBloco }
  } else if (pausa) {
    secundario = { rotulo: 'Encerrar sessão', aoClicar: comFoco(a.aoEncerrar) }
    principal = { rotulo: 'Próximo bloco', aoClicar: a.aoProximoBloco }
  } else {
    principal = { rotulo: 'Iniciar Pomodoro', icone: 'tocar', aoClicar: a.aoIniciar }
  }

  return (
    <section
      className={`cartao-estudos cartao-pomodoro ${className}`}
      aria-labelledby={idTitulo}
      onFocus={() => {
        focoNoCartao.current = true
      }}
      onBlur={(ev) => {
        if (ev.relatedTarget) {
          if (!ev.currentTarget.contains(ev.relatedTarget as Node)) focoNoCartao.current = false
          return
        }
        // Sem destino: ou o botão sumiu da tela (troca de fase; o foco volta para o cartão), ou o clique foi fora.
        const el = ev.target
        queueMicrotask(() => {
          if (el.isConnected) focoNoCartao.current = false
        })
      }}
    >
      <div className="cartao-pomodoro__materia">
        <p className="t-rotulo texto-2">{vista.rotulo}</p>
        <h2 id={idTitulo} className="t-subtitulo">
          {vista.titulo}
        </h2>
      </div>
      {/* Só a troca de fase é anunciada (o tempo não fala a cada segundo). */}
      <p className="visualmente-oculto" aria-live="polite">
        {modo === 'parado' ? '' : `${vista.rotulo}. ${vista.titulo}.`}
      </p>
      <Timer estado={vista.estadoTimer} restanteSeg={vista.restanteSeg} totalSeg={vista.totalSeg} legenda={vista.legenda} />
      {pausa && vista.sugestao && <Aviso tom="info" titulo="Sugestão para a pausa" descricao={vista.sugestao} className="cartao-pomodoro__sugestao" />}
      {modo === 'parado' && seletor}
      <div className="cartao-pomodoro__controles" ref={controles}>
        {secundario && (
          <Botao key="secundario" tipo="secundario" icone={secundario.icone} className="cartao-pomodoro__secundario" onClick={secundario.aoClicar}>
            {secundario.rotulo}
          </Botao>
        )}
        <Botao key="principal" tipo={tipoPrincipal} icone={principal.icone} className="cartao-pomodoro__principal" onClick={principal.aoClicar}>
          {principal.rotulo}
        </Botao>
      </div>
      {foco && comPular && (
        <Botao tipo="texto" onClick={comFoco(a.aoPular)}>
          Pular para a pausa
        </Botao>
      )}
      {vista.rapido && <p className="t-legenda texto-3">Demonstração: blocos de 10 s (?pomodoro=rapido).</p>}
    </section>
  )
}

/** Para onde vai o foco do teclado quando a fase muda (null: fica onde está, no mesmo nó). */
function alvoDoFoco(antes: VistaPomodoro['modo'], modo: VistaPomodoro['modo']): 'principal' | 'secundario' | null {
  if ((antes === 'rodando' && modo === 'pausado') || (antes === 'pausado' && modo === 'rodando') || (antes === 'pausa' && modo === 'pausaAcabou')) return null
  if (modo === 'rodando' || modo === 'pausado') return 'secundario'
  return 'principal'
}

/** Escolha da matéria do próximo Pomodoro. */
export function SeletorMateria({ materias, valor, aoMudar, plataforma }: { materias: { id: string; nome: string }[]; valor: string; aoMudar: (id: string) => void; plataforma: Plataforma }) {
  return (
    <CampoSelect
      rotulo="Matéria do bloco"
      valor={valor}
      aoMudar={aoMudar}
      opcoes={materias.map((m) => ({ valor: m.id, rotulo: m.nome }))}
      plataforma={plataforma}
      className="cartao-pomodoro__seletor"
    />
  )
}

/** "Depois": a pausa e o que vem na volta. */
export function FilaDepois({ itens }: { itens: ItemDepois[] }) {
  if (!itens.length) return null
  return (
    <section className="estudos__secao" aria-labelledby="secao-depois">
      <Secao id="secao-depois" titulo="Depois" />
      <ul>
        {itens.map((i) => (
          <LinhaLista key={i.titulo} icone={i.icone} titulo={i.titulo} descricao={i.descricao} />
        ))}
      </ul>
    </section>
  )
}

// ---------------------------------------------------------------- matérias, revisões e provas

interface PropsListaMaterias {
  materias: { id: string; nome: string; feitoMin: number; metaMin: number }[]
  /** Quantos materiais cada matéria tem (aba Materiais). */
  materiais?: Map<string, number>
  aoVerMateriais?: (materiaId: string) => void
  rodape?: ReactNode
  /** O ⋯ de cada matéria: "Excluir matéria…" (abre a confirmação). */
  aoExcluir?: (id: string) => void
}

export function ListaMaterias({ materias, materiais, aoVerMateriais, rodape, aoExcluir }: PropsListaMaterias) {
  return (
    <section className="estudos__secao" aria-labelledby="secao-materias">
      <Secao id="secao-materias" titulo="Matérias" contagem={String(materias.length)} />
      <ul className="estudos__materias">
        {materias.map((m) => {
          const n = materiais?.get(m.id) ?? 0
          return (
            <li key={m.id} className={`estudos__materia${aoExcluir ? ' estudos__materia--com-menu' : ''}`}>
              <ProgressoBarra rotulo={m.nome} valor={m.feitoMin} maximo={m.metaMin} fracao={`${horas(m.feitoMin)} de ${horas(m.metaMin)}`} />
              {aoExcluir && (
                <Menu
                  rotulo={`Opções de ${m.nome}`}
                  alinhar="fim"
                  grupos={[{ itens: [{ id: 'excluir', rotulo: 'Excluir matéria…', icone: 'lixeira', aoEscolher: () => aoExcluir(m.id) }] }]}
                  gatilho={(p) => (
                    <button type="button" className="botao-icone botao-icone--texto estudos__materia-menu" aria-label={`Opções de ${m.nome}`} title="Mais opções" {...p}>
                      <Icone nome="mais-opcoes" />
                    </button>
                  )}
                />
              )}
              {n > 0 && aoVerMateriais && (
                <button type="button" className="estudos__ver-materiais t-corpo-pequeno" onClick={() => aoVerMateriais(m.id)}>
                  <Icone nome="anexo" tamanho={16} />
                  {n === 1 ? '1 material' : `${n} materiais`}
                  <span className="visualmente-oculto"> de {m.nome}</span>
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {rodape}
    </section>
  )
}

interface PropsLinhaRevisao {
  revisao: Revisao
  contexto: string
  hoje: string
  /** Sem aoFazer, a linha mostra o dia marcado (revisões dos próximos dias). */
  aoFazer?: (r: Revisao) => void
}

/** Linha de revisão espaçada: ícone de repetir, tema, matéria e intervalo; duração em mono e "Marcar feita". */
export function LinhaRevisao({ revisao: r, contexto, hoje, aoFazer }: PropsLinhaRevisao) {
  const atrasada = r.data < hoje ? diasEntre(r.data, hoje) : 0
  return (
    <li className="linha-lista linha-revisao">
      <Icone nome="repetir" className="texto-2" />
      <span className="linha-lista__texto">
        <span className="t-corpo-forte">{r.tema}</span>
        <span className="t-corpo-pequeno texto-2">{contexto}</span>
        {atrasada > 0 && (
          <span className="linha-revisao__atraso t-corpo-pequeno">
            <Icone nome="relogio" tamanho={16} />
            atrasada {atraso(atrasada)}
          </span>
        )}
      </span>
      <span className="t-numero-p texto-2">{aoFazer ? duracao(r.duracaoMin) : `${diaAbrev(r.data)} ${dataCurta(r.data)}`}</span>
      {aoFazer && (
        <Botao tipo="texto" icone="visto" className="linha-revisao__feita" aria-label={`Marcar feita: revisão de ${r.tema}`} onClick={() => aoFazer(r)}>
          Marcar feita
        </Botao>
      )}
    </li>
  )
}

interface PropsCartaoProva {
  prova?: ProvaMarcada
  /** Indicador curto quando o Google Calendar não responde ("Data salva às 13:10"). O Aviso com a ação fica no topo da página. */
  avisoAgenda?: string
  /** Materiais de estudo guardados da matéria da prova; com mais de zero, um atalho para a aba Materiais filtrada. */
  materiais?: number
  aoVerMateriais?: () => void
  /** Flashcards da matéria da prova: com o mínimo, o "Fazer simulado cronometrado" funciona. */
  cartoes?: number
  aoSimulado?: () => void
}

/** Próxima prova (da Agenda), com a contagem regressiva em Número/G e o último simulado. Simulado cronometrado: v1.1. */
export function CartaoProva({ prova, avisoAgenda, materiais = 0, aoVerMateriais, cartoes = 0, aoSimulado }: PropsCartaoProva) {
  const idTitulo = useId()
  const idMotivo = useId()
  const sim = prova?.materia.ultimoSimulado
  return (
    <section className="cartao-estudos cartao-prova" aria-labelledby={idTitulo}>
      <p className="cartao-prova__rotulo t-rotulo texto-2">
        <Icone nome="livro" />
        Próxima prova
      </p>
      {prova ? (
        <>
          <h2 id={idTitulo} className="t-subtitulo">
            {prova.evento.titulo}
          </h2>
          <p className="cartao-prova__contagem">
            <span className="t-numero-g">{contagemProva(prova.dias)}</span>
            <span className="t-numero-p texto-2">{quandoProva(prova)}</span>
          </p>
          {sim && (
            <p className="t-corpo-pequeno texto-2">
              Último simulado: {notaSimulado(sim.nota, sim.total)}.{sim.observacao ? ` ${sim.observacao}` : ''}
            </p>
          )}
          {avisoAgenda && (
            <p className="cartao-prova__aviso t-corpo-pequeno">
              <Icone nome="alerta" tamanho={16} />
              {avisoAgenda}
            </p>
          )}
          {materiais > 0 && aoVerMateriais && (
            <button type="button" className="estudos__ver-materiais t-corpo-pequeno" onClick={aoVerMateriais}>
              <Icone nome="anexo" tamanho={16} />
              {materiais === 1 ? '1 material' : `${materiais} materiais`} de {prova.materia.nome} para revisar
            </button>
          )}
          <div className="cartao-prova__acao">
            <Botao tipo="secundario" icone="relogio" disabled={!aoSimulado || cartoes < 3} aria-describedby={cartoes < 3 ? idMotivo : undefined} onClick={aoSimulado}>
              Fazer simulado cronometrado
            </Botao>
            {cartoes < 3 && (
              <span id={idMotivo} className="t-legenda texto-2">
                crie {cartoes ? `mais ${3 - cartoes}` : '3'} flashcards de {prova.materia.nome}
              </span>
            )}
          </div>
        </>
      ) : (
        <>
          <h2 id={idTitulo} className="t-subtitulo">
            Nenhuma prova marcada
          </h2>
          <p className="t-corpo-pequeno texto-2">Marque na Agenda um evento como “Prova de Cálculo II” e a contagem aparece aqui.</p>
        </>
      )}
    </section>
  )
}

// ---------------------------------------------------------------- adicionar matéria

interface PropsFormMateria {
  aberto: boolean
  aoFechar: () => void
  /** Devolve a mensagem de erro do nome (duplicado), ou nada se adicionou. */
  aoAdicionar: (nome: string, metaMin: number) => string | undefined
  plataforma: Plataforma
}

/** Adicionar matéria: nome e meta de horas na semana. Modal no computador, folha no celular. */
export function FormMateria({ aberto, aoFechar, aoAdicionar, plataforma }: PropsFormMateria) {
  const [nome, setNome] = useState('')
  const [meta, setMeta] = useState('4')
  const [erros, setErros] = useState<{ nome?: string; meta?: string }>({})
  const fechar = () => {
    setNome('')
    setMeta('4')
    setErros({})
    aoFechar()
  }
  const enviar = () => {
    const h = Number(meta.replace(',', '.'))
    const e: typeof erros = {}
    if (!nome.trim()) e.nome = 'Escreva o nome da matéria.'
    if (!Number.isFinite(h) || h < 0.5 || h > 60) e.meta = 'A meta vai de 0,5 a 60 horas na semana.'
    if (!e.nome && !e.meta) {
      const erroNome = aoAdicionar(nome.trim(), Math.round(h * 60))
      if (!erroNome) return fechar()
      e.nome = erroNome
    }
    setErros(e)
  }
  return (
    <Sobreposicao aberto={aberto} aoFechar={fechar} titulo="Adicionar matéria" variante={plataforma === 'celular' ? 'folha' : 'modal'} largura={480}>
      <form
        className="form-materia"
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault()
          enviar()
        }}
      >
        <CampoTexto rotulo="Nome" valor={nome} aoMudar={setNome} exemplo="Disciplina, curso ou livro" erro={erros.nome} plataforma={plataforma} autoComplete="off" />
        <CampoTexto
          rotulo="Meta na semana (horas)"
          valor={meta}
          aoMudar={setMeta}
          inputMode="decimal"
          mono
          erro={erros.meta}
          ajuda="O Pomodoro soma as horas estudadas nessa meta."
          plataforma={plataforma}
        />
        <div className="form-materia__acoes">
          <Botao tipo="primario" type="submit">
            Adicionar
          </Botao>
          <Botao tipo="texto" onClick={fechar}>
            Cancelar
          </Botao>
        </div>
      </form>
    </Sobreposicao>
  )
}
