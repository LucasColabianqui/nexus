/**
 * Alertas (ESPECIFICACAO-V1, tópico 1; Figma página 03, "Alertas").
 *
 * Os alertas não moram aqui: saem dos dados dos módulos, por regras (gerarAlertas). A fatia guarda só o que é da
 * pessoa: os ids que ela já viu. Cada alerta tem um id estável (ex.: 'conta:l-fatura'), para o "lido" continuar valendo
 * enquanto o assunto for o mesmo.
 *
 * AS REGRAS (dia e hora em Recife):
 * - Conta prevista vencendo (Finanças): gasto com data de hoje em diante, até CONTA_DIAS_ANTES dias. Lembrete. No dia do
 *   vencimento ("vence hoje"), só conta o que já estava previsto antes de hoje (um gasto lançado hoje não é conta) e a
 *   fatura sai se o pagamento de verdade já entrou pelo extrato.
 * - Prova chegando (Estudos e Agenda): prova marcada na Agenda, de uma matéria de Estudos, até PROVA_DIAS_ANTES dias. Lembrete.
 * - Tarefa atrasada (Tarefas): prazo antes de hoje, sem entrega e fora da lixeira. Lembrete.
 * - Envelope perto ou acima do limite (Finanças): o gasto do mês passou de 90% (perto) ou de 100% (acima). Um alerta por
 *   envelope, mês e estado: passar de perto para acima é novidade.
 * - Proposta do assistente aplicada (Assistente).
 *
 * QUANDO CADA UM CHEGA (o `em`, que agrupa em Hoje e Esta semana e dá a hora):
 * - Os lembretes são o resumo da manhã: chegam às HORA_DO_LEMBRETE de cada dia enquanto valem (o mais recente que já
 *   passou), nunca antes de a janela abrir. Antes das 09:00, vale o de ontem.
 * - Envelope: quando entrou no Nexus o lançamento que fez o gasto passar da marca (criadoEm; no extrato importado, a
 *   hora da importação), nunca antes da data dele. Sem registro, a hora do lançamento ou o início do dia. Uma hora
 *   fixa: não anda com o relógio. Proposta: a hora em que foi aplicada.
 * - Só ficam os da semana: hoje e os 6 dias antes (JANELA_DIAS).
 *
 * Mantenha os nomes exportados (EstadoAlertas, AcaoAlertas, reduzirAlertas, alertasDeExemplo, contarNaoLidos):
 * a loja, a navegação e o Hoje usam.
 */
import type { Acao } from './acoes'
import { CATEGORIA_FATURA, mesDe, resumoDoMes, type EstadoFinancas, type Lancamento } from './financas'
import { provasMarcadas } from './estudos'
import { adicionarDias, atraso, dataCurta, diaDaSemana, diasEntre, dinheiro, instante, isoData } from './formato'
import type { Estado } from './loja'
import { moduloLigado } from './pequenas'
import type { Demo } from './tipos'

export interface EstadoAlertas {
  /** Ids dos alertas que a pessoa já viu. */
  lidos: string[]
}

export type AcaoAlertas =
  | { tipo: 'alertas/marcarLidos'; ids: string[] }
  /** O Desfazer do "Marcar todos como lidos": devolve os ids a não lidos. */
  | { tipo: 'alertas/desmarcarLidos'; ids: string[] }

export function reduzirAlertas(s: EstadoAlertas, a: Acao): EstadoAlertas {
  switch (a.tipo) {
    case 'alertas/marcarLidos': {
      const novos = a.ids.filter((id) => !s.lidos.includes(id))
      return novos.length ? { ...s, lidos: [...s.lidos, ...new Set(novos)] } : s
    }
    case 'alertas/desmarcarLidos': {
      const tirar = new Set(a.ids)
      return s.lidos.some((id) => tirar.has(id)) ? { ...s, lidos: s.lidos.filter((id) => !tirar.has(id)) } : s
    }
    default:
      return s
  }
}

// ---------------------------------------------------------------- regras

/** Hora do resumo da manhã: os lembretes (contas, provas e atrasos) chegam nela. */
export const HORA_DO_LEMBRETE = '09:00'
/** A conta prevista avisa a partir de 10 dias antes de vencer. */
export const CONTA_DIAS_ANTES = 10
/** A prova avisa a partir de 7 dias antes. */
export const PROVA_DIAS_ANTES = 7
/** Ficam os alertas de hoje e dos 6 dias antes. */
export const JANELA_DIAS = 7
/** O envelope fica "perto do limite" a partir de 90% (o mesmo critério da barra de Finanças). */
export const ENVELOPE_PERTO = 0.9

export type TipoAlerta = 'conta' | 'prova' | 'atraso' | 'envelope' | 'proposta'

export interface Alerta {
  /** Estável: o mesmo assunto tem sempre o mesmo id ('conta:l-fatura', 'atraso:t-fisica'). */
  id: string
  tipo: TipoAlerta
  icone: string
  titulo: string
  /** O detalhe e o módulo de origem ("R$ 860,00 · Finanças"). */
  descricao: string
  /** Quando chegou (ms). */
  em: number
  /** Tem data para agir (conta, prova e tarefa atrasada): entra no filtro Lembretes. */
  lembrete: boolean
  /** Rota ao tocar: o módulo e, quando dá, a tarefa ou o dia. */
  destino: string
}

/** O que as regras leem. */
export type FontesAlertas = Pick<Estado, 'tarefas' | 'agenda' | 'financas' | 'estudos' | 'assistente' | 'config'>

/** Ordem de desempate quando dois alertas chegam no mesmo instante. */
const ORDEM: Record<TipoAlerta, number> = { conta: 0, prova: 1, atraso: 2, envelope: 3, proposta: 4 }

/** O resumo da manhã mais recente que já passou (hoje às 09:00, ou ontem antes disso). */
function ultimoResumo(agoraMs: number): number {
  const hoje = isoData(new Date(agoraMs))
  const deHoje = instante(hoje, HORA_DO_LEMBRETE)
  return deHoje <= agoraMs ? deHoje : instante(adicionarDias(hoje, -1), HORA_DO_LEMBRETE)
}

/** Chegada de um lembrete cuja janela abre no dia `abre`: o último resumo, mas nunca antes de abrir. */
function chegadaDoLembrete(abre: string, agoraMs: number): number | undefined {
  const abertura = instante(abre, HORA_DO_LEMBRETE)
  if (abertura > agoraMs) return undefined
  return Math.max(abertura, ultimoResumo(agoraMs))
}

const NOMES_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** 'hoje', 'amanhã', 'na sexta, 20/11' ou 'no sábado, 21/11'. */
export function quandoDia(data: string, hoje: string): string {
  const d = diasEntre(hoje, data)
  if (d === 0) return 'hoje'
  if (d === 1) return 'amanhã'
  const w = diaDaSemana(data)
  return `${w === 0 || w === 6 ? 'no' : 'na'} ${NOMES_DIA[w]}, ${dataCurta(data)}`
}

const emDias = (d: number) => (d === 0 ? 'hoje' : d === 1 ? 'amanhã' : `em ${d} dias`)
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const ehPagamentoDeFatura = (l: Lancamento) => l.categoria === CATEGORIA_FATURA && l.meio !== 'cartao' && l.valorCentavos < 0

/**
 * Gasto com data de hoje que é conta vencendo, e não um gasto do dia: estava previsto antes de hoje (lançado num dia
 * anterior; sem criadoEm, só o que não veio do extrato). A fatura sai se outro pagamento dela já entrou no mês.
 */
function venceHoje(f: EstadoFinancas, l: Lancamento, hoje: string): boolean {
  const previstoAntes = l.criadoEm ? isoData(new Date(l.criadoEm)) < hoje : l.origem !== 'importacao'
  if (!previstoAntes) return false
  if (!ehPagamentoDeFatura(l)) return true
  return !f.lancamentos.some((x) => x.id !== l.id && ehPagamentoDeFatura(x) && mesDe(x.data) === mesDe(hoje) && x.data <= hoje)
}

function contas(f: EstadoFinancas, hoje: string, agoraMs: number): Alerta[] {
  // Os previstos do mês como Finanças mostra (a fatura já paga pelo extrato sai); os do mês seguinte entram direto.
  // O do dia do vencimento já não é previsto em Finanças: vale a regra de venceHoje.
  const previstosDoMes = new Set(resumoDoMes(f, hoje).previstos.map((l) => l.id))
  const limite = adicionarDias(hoje, CONTA_DIAS_ANTES)
  return f.lancamentos
    .filter(
      (l) =>
        l.valorCentavos < 0 &&
        l.data >= hoje &&
        l.data <= limite &&
        (l.data === hoje ? venceHoje(f, l, hoje) : mesDe(l.data) !== mesDe(hoje) || previstosDoMes.has(l.id)),
    )
    .flatMap((l) => {
      const em = chegadaDoLembrete(adicionarDias(l.data, -CONTA_DIAS_ANTES), agoraMs)
      if (em === undefined) return []
      return [
        {
          id: `conta:${l.id}`,
          tipo: 'conta' as const,
          icone: 'alerta',
          titulo: l.data === hoje ? `${l.descricao} vence hoje` : `${l.descricao} vence em ${dataCurta(l.data)}`,
          descricao: `${dinheiro(-l.valorCentavos)} · Finanças`,
          em,
          lembrete: true,
          destino: 'financas',
        },
      ]
    })
}

function provas(e: FontesAlertas, hoje: string, agoraMs: number): Alerta[] {
  const agendaLigada = moduloLigado(e.config, 'agenda')
  return provasMarcadas(e.estudos, e.agenda.eventos, agoraMs)
    .filter((p) => p.dias <= PROVA_DIAS_ANTES)
    .flatMap(({ evento, dias }) => {
      const em = chegadaDoLembrete(adicionarDias(evento.data, -PROVA_DIAS_ANTES), agoraMs)
      if (em === undefined) return []
      return [
        {
          id: `prova:${evento.id}`,
          tipo: 'prova' as const,
          icone: 'livro',
          titulo: `${evento.titulo} ${quandoDia(evento.data, hoje)}`,
          descricao: `${maiuscula(emDias(dias))}, às ${evento.inicio}${evento.local ? `, ${evento.local}` : ''} · Estudos`,
          em,
          lembrete: true,
          destino: agendaLigada ? `agenda/dia/${evento.data}` : 'estudos',
        },
      ]
    })
}

function atrasos(e: FontesAlertas, hoje: string, agoraMs: number): Alerta[] {
  return e.tarefas.itens
    .filter((t) => t.etapa !== 'concluida' && !t.removidaEm && t.prazo && t.prazo < hoje)
    .flatMap((t) => {
      const em = chegadaDoLembrete(adicionarDias(t.prazo!, 1), agoraMs)
      if (em === undefined) return []
      return [
        {
          id: `atraso:${t.id}`,
          tipo: 'atraso' as const,
          icone: 'relogio',
          titulo: t.titulo,
          descricao: `Atrasada ${atraso(diasEntre(t.prazo!, hoje))} · Tarefas`,
          em,
          lembrete: true,
          destino: `tarefas/${t.id}`,
        },
      ]
    })
}

/**
 * Quando o lançamento entrou (ms). Primeiro o registro no Nexus (criadoEm; no extrato importado, a hora da importação),
 * nunca antes da data do lançamento; depois a hora do lançamento; por fim o início do dia dele. Fica o primeiro que já
 * passou. Todos são horas fixas: o resultado só muda quando o agora passa de uma delas, e não a cada minuto.
 */
function chegadaDoLancamento(l: Lancamento, importadoEm: string | undefined, agoraMs: number): number {
  const doDia = instante(l.data)
  const daData = l.hora ? instante(l.data, l.hora) : doDia
  const textoRegistro = l.criadoEm ?? (l.origem === 'importacao' ? importadoEm : undefined)
  const registro = textoRegistro ? Date.parse(textoRegistro) : NaN
  const candidatos = [Number.isNaN(registro) ? NaN : Math.max(registro, daData), daData]
  // O início do dia sempre já passou: o lançamento só conta no envelope com data até hoje.
  return candidatos.find((t) => !Number.isNaN(t) && t <= agoraMs) ?? doDia
}

function envelopes(f: EstadoFinancas, hoje: string, agoraMs: number): Alerta[] {
  const mes = mesDe(hoje)
  const alertas: Alerta[] = []
  for (const envelope of f.envelopes) {
    if (envelope.limiteCentavos <= 0) continue
    const doMes = f.lancamentos
      .filter((l) => l.envelopeId === envelope.id && mesDe(l.data) === mes && l.data <= hoje)
      .sort((a, b) => a.data.localeCompare(b.data) || (a.hora ?? '').localeCompare(b.hora ?? ''))
    // Anda pelo mês somando o gasto e guarda a última vez que ele subiu de cada marca (um estorno pode descer).
    let gasto = 0
    let perto: number | undefined
    let acima: number | undefined
    for (const l of doMes) {
      const antes = gasto
      gasto -= l.valorCentavos
      const marcaPerto = envelope.limiteCentavos * ENVELOPE_PERTO
      if (gasto >= marcaPerto && antes < marcaPerto) perto = chegadaDoLancamento(l, f.importacao.em, agoraMs)
      else if (gasto < marcaPerto) perto = undefined
      if (gasto > envelope.limiteCentavos && antes <= envelope.limiteCentavos) acima = chegadaDoLancamento(l, f.importacao.em, agoraMs)
      else if (gasto <= envelope.limiteCentavos) acima = undefined
    }
    const fracao = `${dinheiro(Math.max(0, gasto))} de ${dinheiro(envelope.limiteCentavos)} · Finanças`
    const base = { tipo: 'envelope' as const, icone: 'carteira', descricao: fracao, lembrete: false, destino: 'financas' }
    if (acima !== undefined) alertas.push({ ...base, id: `envelope:${envelope.id}:${mes}:acima`, titulo: `${envelope.nome} acima do limite`, em: acima })
    else if (perto !== undefined) alertas.push({ ...base, id: `envelope:${envelope.id}:${mes}:perto`, titulo: `${envelope.nome} perto do limite`, em: perto })
  }
  return alertas
}

function propostas(e: FontesAlertas, agoraMs: number): Alerta[] {
  return e.assistente.propostas
    .filter((p) => p.estado === 'aplicada' && p.aplicadaEm)
    .map((p) => ({
      id: `proposta:${p.id}`,
      tipo: 'proposta' as const,
      icone: 'assistente',
      titulo: `Proposta nº ${p.numero} aplicada`,
      descricao: `${p.resumo} · Assistente`,
      em: Math.min(Date.parse(p.aplicadaEm!), agoraMs),
      lembrete: false,
      destino: 'assistente',
    }))
}

/**
 * Os alertas da semana, do mais novo para o mais antigo. Puro: os mesmos dados e o mesmo agora dão os mesmos alertas.
 * Módulo desligado em Configurações não gera alerta.
 */
export function gerarAlertas(e: FontesAlertas, agora: Date): Alerta[] {
  const agoraMs = agora.getTime()
  const hoje = isoData(agora)
  const ligado = (id: string) => moduloLigado(e.config, id)
  const todos = [
    ...(ligado('financas') ? contas(e.financas, hoje, agoraMs) : []),
    ...(ligado('estudos') ? provas(e, hoje, agoraMs) : []),
    ...(ligado('tarefas') ? atrasos(e, hoje, agoraMs) : []),
    ...(ligado('financas') ? envelopes(e.financas, hoje, agoraMs) : []),
    ...propostas(e, agoraMs),
  ]
  const desde = instante(adicionarDias(hoje, -(JANELA_DIAS - 1)))
  return todos.filter((a) => a.em >= desde).sort((a, b) => b.em - a.em || ORDEM[a.tipo] - ORDEM[b.tipo] || a.id.localeCompare(b.id))
}

/** Quantos alertas ainda não foram vistos: o número do sino (menu lateral e Hoje no celular). */
export function contarNaoLidos(e: Estado, agora: Date): number {
  const lidos = new Set(e.alertas.lidos)
  return gerarAlertas(e, agora).filter((a) => !lidos.has(a.id)).length
}

// ---------------------------------------------------------------- dados de exemplo

/** Os envelopes do exemplo, que chegaram no domingo e na segunda. */
const ENVELOPES_DE_EXEMPLO = ['envelope:env-transporte:2026-11:perto', 'envelope:env-lazer:2026-11:acima']
/** Os lembretes do exemplo: a fatura (25/11), a prova de Física II (sexta, 20/11) e o resumo de Física atrasado. */
const LEMBRETES_DE_EXEMPLO = ['conta:l-fatura', 'prova:e-prova-sex', 'atraso:t-fisica']

/**
 * Como no Figma ("3 não lidos · 5 nesta semana"): os dois envelopes já foram vistos; ficam não lidos os três lembretes.
 * Em ?estado=concluido, tudo já foi visto ("tudo lido · N nesta semana"), como nos outros estados de tudo feito.
 */
export function alertasDeExemplo(demo: Demo): EstadoAlertas {
  if (demo === 'vazio') return { lidos: [] }
  if (demo === 'concluido') return { lidos: [...ENVELOPES_DE_EXEMPLO, ...LEMBRETES_DE_EXEMPLO] }
  return { lidos: [...ENVELOPES_DE_EXEMPLO] }
}
