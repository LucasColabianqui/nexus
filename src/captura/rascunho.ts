/**
 * Rascunho da captura: o que vai no cartão de confirmação, em campos editáveis (texto, como nos inputs).
 * Nada daqui toca a loja: `confirmarRascunho` só monta a ação de domínio, a inversa (Desfazer) e a mensagem do toast.
 */
import type { Acao } from '../dados/acoes'
import { RESERVA_SEM_FIM_MIN, type Evento } from '../dados/agenda'
import { envelopeDaCategoria, type Envelope, type Lancamento } from '../dados/financas'
import { dataMedia, diasEntre, dinheiro, novoId, paraHhmm, paraMinutos } from '../dados/formato'
import type { Estado } from '../dados/loja'
import type { Habito, Nota } from '../dados/pequenas'
import type { Tarefa } from '../dados/tarefas'
import { formatarValor, interpretar, lerValor, normalizar, type Agora, type TipoCaptura } from './interpretar'

export type OrigemCaptura = 'texto' | 'voz'

export interface Rascunho {
  tipo: TipoCaptura
  /** O que a pessoa disse ou escreveu ("Você disse: …"). */
  texto: string
  origem: OrigemCaptura
  /** Título, descrição do lançamento, texto da nota ou nome do hábito. */
  titulo: string
  /** Valor como no campo ("45,00"); vazio quando não foi dito ou ficou vago. */
  valor: string
  valorAmbiguo: boolean
  categoria: string
  /** '' = sem envelope. */
  envelopeId: string
  /** 'YYYY-MM-DD' ou ''. */
  data: string
  hora: string
  horaFim: string
  area: string
  duracaoMin?: number
  /** Campos que a pessoa mudou na edição: trocar o tipo não os perde. */
  editados?: CampoEditavel[]
}

export type CampoRascunho = 'valor' | 'titulo' | 'data' | 'hora' | 'horaFim'
export type CampoEditavel = 'titulo' | 'valor' | 'categoria' | 'envelopeId' | 'data' | 'hora' | 'horaFim' | 'area'

/** Os chips do Figma. Receita é detectada pelo texto ("recebi …") e entra pelo chip Gasto (lançamento). */
export const CHIPS: TipoCaptura[] = ['tarefa', 'nota', 'gasto', 'evento', 'habito']
export const ehDinheiro = (t: TipoCaptura) => t === 'gasto' || t === 'receita'
/** O chip aceso para um tipo (receita acende Gasto). */
export const chipDoTipo = (t: TipoCaptura): TipoCaptura => (t === 'receita' ? 'gasto' : t)

export const ROTULO_TIPO: Record<TipoCaptura, string> = { tarefa: 'Tarefa', nota: 'Nota', gasto: 'Gasto', receita: 'Receita', evento: 'Evento', habito: 'Hábito' }
export const NOME_TIPO: Record<TipoCaptura, string> = { tarefa: 'tarefa', nota: 'nota', gasto: 'gasto', receita: 'receita', evento: 'evento', habito: 'hábito' }
export const ICONE_TIPO: Record<TipoCaptura, string> = { tarefa: 'lista', nota: 'nota', gasto: 'carteira', receita: 'carteira', evento: 'calendario', habito: 'repetir' }
export const TITULO_CONFIRMACAO: Record<TipoCaptura, string> = {
  tarefa: 'Confirmar tarefa',
  nota: 'Confirmar nota',
  gasto: 'Confirmar gasto',
  receita: 'Confirmar receita',
  evento: 'Confirmar evento',
  habito: 'Confirmar hábito',
}
/** Nome do que está sendo proposto, para o grupo do cartão ("Gasto proposto"). */
export const PROPOSTO: Record<TipoCaptura, string> = {
  tarefa: 'Tarefa proposta',
  nota: 'Nota proposta',
  gasto: 'Gasto proposto',
  receita: 'Receita proposta',
  evento: 'Evento proposto',
  habito: 'Hábito proposto',
}

export const CATEGORIAS = ['Alimentação', 'Transporte', 'Saúde', 'Lazer', 'Moradia', 'Educação', 'Renda', 'Outros']
export const AREA_PADRAO = 'Pessoal'

/** Áreas das tarefas que já existem, para sugerir e ligar. */
export function areasDe(estado: Estado): string[] {
  return [...new Set(estado.tarefas.itens.map((t) => t.area).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

function envelopeSugerido(estado: Estado, nome: string | undefined, categoria: string | undefined): Envelope | undefined {
  if (nome) {
    const porNome = estado.financas.envelopes.find((e) => normalizar(e.nome) === normalizar(nome))
    if (porNome) return porNome
  }
  return categoria ? envelopeDaCategoria(estado.financas, categoria) : undefined
}

/** Lê o texto e monta o rascunho. `forcar` é o tipo escolhido nos chips. */
export function novoRascunho(texto: string, origem: OrigemCaptura, agora: Agora, estado: Estado, forcar?: TipoCaptura): Rascunho {
  const i = interpretar(texto, agora, { forcar, areas: areasDe(estado) })
  const dinheiroTipo = i.tipo === 'gasto' || i.tipo === 'receita'
  return {
    tipo: i.tipo,
    texto: i.texto,
    origem,
    titulo: i.titulo,
    valor: i.valorCentavos !== undefined ? formatarValor(i.valorCentavos) : '',
    valorAmbiguo: i.valorAmbiguo,
    categoria: i.categoria ?? (i.tipo === 'receita' ? 'Renda' : 'Outros'),
    envelopeId: i.tipo === 'gasto' ? (envelopeSugerido(estado, i.envelope, i.categoria)?.id ?? '') : '',
    data: i.data ?? (dinheiroTipo ? agora.data : ''),
    hora: i.hora ?? '',
    horaFim: i.horaFim ?? '',
    area: i.area ?? AREA_PADRAO,
    duracaoMin: i.duracaoMin,
  }
}

/** Aplica a mudança de um campo e lembra que ele foi editado. */
export function editar(r: Rascunho, patch: Partial<Pick<Rascunho, CampoEditavel>>): Rascunho {
  const campos = Object.keys(patch) as CampoEditavel[]
  return { ...r, ...patch, editados: [...new Set([...(r.editados ?? []), ...campos])] }
}

/**
 * Troca o tipo na edição sem perder o que a pessoa já mudou: os campos editados ficam;
 * os outros (e os que só o novo tipo tem) vêm do texto, lido de novo com o tipo escolhido.
 * Entre gasto e receita (o Rádio da edição), só troca o sinal, a categoria padrão e o envelope.
 */
export function trocarTipo(r: Rascunho, novo: TipoCaptura, agora: Agora, estado: Estado): Rascunho {
  const editados = r.editados ?? []
  const manter = <K extends CampoEditavel>(k: K, outro: Rascunho[K]) => (editados.includes(k) ? r[k] : outro)
  if (ehDinheiro(r.tipo) && ehDinheiro(novo)) {
    const comoGasto = novoRascunho(r.texto, r.origem, agora, estado, 'gasto')
    return {
      ...r,
      tipo: novo,
      categoria: manter('categoria', novo === 'receita' ? 'Renda' : comoGasto.categoria),
      envelopeId: novo === 'receita' ? '' : manter('envelopeId', comoGasto.envelopeId),
    }
  }
  // O chip Gasto num texto de receita ("recebi 1600 da bolsa") vira receita.
  const alvo = novo === 'gasto' && interpretar(r.texto, agora, { areas: areasDe(estado) }).tipo === 'receita' ? 'receita' : novo
  const base = novoRascunho(r.texto, r.origem, agora, estado, alvo)
  const mantidos = Object.fromEntries(editados.map((k) => [k, r[k]])) as Partial<Rascunho>
  return { ...base, ...mantidos, editados }
}

/** O que falta para confirmar (o primeiro), com o motivo escrito ao lado do Confirmar. */
export function faltando(r: Rascunho): { campo: CampoRascunho; motivo: string } | undefined {
  if (r.tipo === 'gasto' || r.tipo === 'receita') {
    if (lerValor(r.valor) === undefined)
      return { campo: 'valor', motivo: r.valor.trim() ? 'Escreva o valor só com números, como 45,90.' : 'Falta o valor para confirmar.' }
    if (!r.titulo.trim()) return { campo: 'titulo', motivo: 'Falta a descrição para confirmar.' }
    if (!r.data) return { campo: 'data', motivo: 'Falta a data para confirmar.' }
    return undefined
  }
  if (r.tipo === 'evento') {
    if (!r.titulo.trim()) return { campo: 'titulo', motivo: 'Falta o título para confirmar.' }
    if (!r.data) return { campo: 'data', motivo: 'Falta a data para confirmar.' }
    if (!r.hora) return { campo: 'hora', motivo: 'Falta o horário de início para confirmar.' }
    // Fim vazio = só com a hora de início. 00:00 no fim = termina à meia-noite.
    if (r.horaFim && r.horaFim <= r.hora && r.horaFim !== '00:00') return { campo: 'horaFim', motivo: 'O fim precisa ser depois do início.' }
    return undefined
  }
  if (!r.titulo.trim()) {
    const motivo = r.tipo === 'nota' ? 'A nota está vazia.' : r.tipo === 'habito' ? 'Falta o nome do hábito.' : 'Falta o título para confirmar.'
    return { campo: 'titulo', motivo }
  }
  return undefined
}

const minuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

function diaRelativo(data: string, hoje: string): string | undefined {
  const d = diasEntre(hoje, data)
  return d === 0 ? 'Hoje' : d === 1 ? 'Amanhã' : d === -1 ? 'Ontem' : undefined
}

/** "Hoje, 14:32" / "terça, 17/11"; longe de hoje: "Sexta, 27/11 · 10:00" / "daqui a 10 dias". */
export function quando(data: string, hoje: string, hora?: string, horaFim?: string): { titulo: string; descricao: string } {
  const rel = diaRelativo(data, hoje)
  const horas = hora ? (horaFim ? `${hora}–${horaFim}` : hora) : ''
  if (rel) return { titulo: horas ? `${rel}, ${horas}` : rel, descricao: minuscula(dataMedia(data)) }
  const d = diasEntre(hoje, data)
  return { titulo: horas ? `${dataMedia(data)} · ${horas}` : dataMedia(data), descricao: d > 0 ? `daqui a ${d} dias` : `há ${-d} dias` }
}

/** "amanhã às 10:00", "sexta, 27/11". */
function quandoCurto(data: string, hoje: string, hora?: string): string {
  const rel = diaRelativo(data, hoje)
  const dia = rel ? rel.toLowerCase() : minuscula(dataMedia(data))
  return hora ? `${dia} às ${hora}` : dia
}

export interface LinhaResumo {
  icone: string
  titulo: string
  descricao?: string
  valor?: string
  /** Texto longo que quebra linha (nota). */
  quebra?: boolean
}

/** As linhas do cartão de confirmação (resumo, antes de Editar). */
export function resumoDe(r: Rascunho, envelopes: Envelope[], hoje: string): LinhaResumo[] {
  const centavos = lerValor(r.valor)
  switch (r.tipo) {
    case 'gasto':
    case 'receita': {
      const env = envelopes.find((e) => e.id === r.envelopeId)
      const valor = centavos === undefined ? undefined : dinheiro(r.tipo === 'gasto' ? -centavos : centavos, { sinal: true })
      return [
        { icone: 'carteira', titulo: r.titulo, descricao: env ? `${r.categoria} · envelope ${env.nome}` : r.categoria, valor },
        { icone: 'relogio', ...quando(r.data, hoje, r.hora || undefined) },
      ]
    }
    case 'evento':
      return [
        { icone: 'calendario', titulo: r.titulo, descricao: 'Agenda do Nexus · não vai para o Google Calendar' },
        { icone: 'relogio', ...quando(r.data, hoje, r.hora || undefined, r.horaFim || undefined) },
      ]
    case 'tarefa':
      return [
        { icone: 'lista', titulo: r.titulo, descricao: `Tarefa · ${r.area || AREA_PADRAO}` },
        r.data
          ? { icone: 'relogio', ...quando(r.data, hoje, r.hora || undefined) }
          : { icone: 'relogio', titulo: 'Sem prazo', descricao: 'fica na lista de Tarefas' },
      ]
    case 'nota':
      return [{ icone: 'nota', titulo: r.titulo, descricao: 'Nota', quebra: true }]
    case 'habito':
      return [
        { icone: 'repetir', titulo: r.titulo, descricao: 'Hábito · todo dia' },
        { icone: 'calendario', titulo: 'Começa hoje', descricao: minuscula(dataMedia(hoje)) },
      ]
  }
}

export interface Confirmacao {
  /** Ação de domínio que cria o item. */
  acao: Acao
  /** Ação que desfaz (exclusão do que foi criado). */
  desfazer: Acao
  /** Texto do toast de sucesso. */
  mensagem: string
}

/** Monta a criação, o Desfazer e a mensagem. Só chame quando `faltando(r)` for indefinido. */
export function confirmarRascunho(r: Rascunho, ctx: { em: string; hoje: string }): Confirmacao {
  const titulo = r.titulo.trim()
  switch (r.tipo) {
    case 'gasto':
    case 'receita': {
      const c = lerValor(r.valor) ?? 0
      const valorCentavos = r.tipo === 'gasto' ? -c : c
      const lancamento: Lancamento = {
        id: novoId('l'),
        versao: 1,
        descricao: titulo,
        categoria: r.categoria,
        envelopeId: r.tipo === 'gasto' && r.envelopeId ? r.envelopeId : undefined,
        valorCentavos,
        data: r.data,
        hora: r.hora || undefined,
        origem: r.origem === 'voz' ? 'voz' : 'manual',
        criadoEm: ctx.em,
      }
      const mensagem =
        r.tipo === 'gasto' ? `Gasto registrado: ${dinheiro(valorCentavos)} em ${titulo}.` : `Receita registrada: ${dinheiro(valorCentavos, { sinal: true })} de ${titulo}.`
      return { acao: { tipo: 'financas/lancar', lancamento }, desfazer: { tipo: 'financas/excluir', id: lancamento.id }, mensagem }
    }
    case 'tarefa': {
      const tarefa: Tarefa = {
        id: novoId('t'),
        versao: 1,
        titulo,
        area: r.area.trim() || AREA_PADRAO,
        etapa: 'pendente',
        prazo: r.data || undefined,
        hora: r.data && r.hora ? r.hora : undefined,
        duracaoMin: r.duracaoMin,
        paraHoje: r.data === ctx.hoje,
        subtarefas: [],
        criadaPor: 'captura',
        criadaEm: ctx.em,
      }
      const prazo = r.data ? `, para ${quandoCurto(r.data, ctx.hoje, r.hora || undefined)}` : ''
      return { acao: { tipo: 'tarefas/criar', tarefa }, desfazer: { tipo: 'tarefas/excluir', id: tarefa.id }, mensagem: `Tarefa criada: “${titulo}”${prazo}.` }
    }
    case 'evento': {
      // Só com início: o fim guardado é a reserva da grade, e o evento leva semFim.
      const fim = r.horaFim || paraHhmm(Math.min(paraMinutos(r.hora) + RESERVA_SEM_FIM_MIN, 23 * 60 + 59))
      const evento: Evento = { id: novoId('e'), versao: 1, titulo, data: r.data, inicio: r.hora, fim, ...(r.horaFim ? {} : { semFim: true }), origem: 'nexus' }
      return {
        acao: { tipo: 'agenda/criar', evento },
        desfazer: { tipo: 'agenda/excluir', id: evento.id },
        mensagem: `Evento criado: “${titulo}”, ${quandoCurto(r.data, ctx.hoje, r.hora)}.`,
      }
    }
    case 'nota': {
      const nota: Nota = { id: novoId('n'), versao: 1, texto: titulo, criadaEm: ctx.em }
      return { acao: { tipo: 'notas/criar', nota }, desfazer: { tipo: 'notas/excluir', id: nota.id }, mensagem: 'Nota guardada.' }
    }
    case 'habito': {
      const habito: Habito = { id: novoId('h'), versao: 1, nome: titulo, sequencia: 0, feitoHoje: false }
      return { acao: { tipo: 'habitos/criar', habito }, desfazer: { tipo: 'habitos/excluir', id: habito.id }, mensagem: `Hábito criado: “${titulo}”.` }
    }
  }
}
