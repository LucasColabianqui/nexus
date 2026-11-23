/**
 * Conteúdo da paleta "Buscar ou capturar" (Comando/Paleta), a partir da loja e do texto digitado.
 * Sem texto: ações rápidas e recentes. Com texto: resultados por módulo (contagem em mono), capturar o texto
 * e, por último, perguntar ao assistente. Sem resultados: criar com o próprio texto.
 */
import type { Evento } from '../dados/agenda'
import type { Lancamento } from '../dados/financas'
import { rotuloTipo, type Material } from '../dados/materiais'
import { atraso, dataCurta, diaAbrev, diasEntre, dinheiro, isoData } from '../dados/formato'
import type { Estado } from '../dados/loja'
import type { Nota } from '../dados/pequenas'
import type { Tarefa } from '../dados/tarefas'
import { interpretar, normalizar, type Agora, type TipoCaptura } from './interpretar'
import { areasDe, NOME_TIPO } from './rascunho'

export type Execucao =
  | { k: 'ir'; destino: string }
  /** Abre a captura com o texto; `confirmar` vai direto para o cartão de confirmação. */
  | { k: 'capturar'; texto: string; tipo?: TipoCaptura; confirmar: boolean }
  | { k: 'falar' }
  | { k: 'perguntar'; texto?: string }

export interface ItemPaleta {
  id: string
  tipo: 'resultado' | 'acao'
  icone: string
  titulo: string
  contexto?: string
  execucao: Execucao
}

export interface GrupoPaleta {
  id: string
  rotulo: string
  /** Total encontrado no módulo (mono). */
  contagem?: number
  itens: ItemPaleta[]
}

export interface ConteudoPaleta {
  consulta: string
  grupos: GrupoPaleta[]
  /** Itens na ordem das setas. */
  itens: ItemPaleta[]
  /** Quantos resultados (sem contar as ações). */
  resultados: number
  semResultados: boolean
}

/** Itens por módulo; a contagem mostra o total. */
const LIMITE_POR_GRUPO = 5

const VERBO_TIPO: Record<TipoCaptura, string> = {
  tarefa: 'Criar tarefa',
  nota: 'Criar nota',
  gasto: 'Registrar gasto',
  receita: 'Registrar receita',
  evento: 'Criar evento',
  habito: 'Criar hábito',
}

function contextoTarefa(t: Tarefa, hoje: string): string {
  if (t.etapa === 'concluida') return 'feita'
  if (!t.prazo) return 'sem prazo'
  const d = diasEntre(t.prazo, hoje)
  if (d > 0) return `atrasada ${atraso(d)}`
  if (d === 0) return t.hora ? `vence hoje · ${t.hora}` : 'vence hoje'
  return `${diaAbrev(t.prazo)} ${dataCurta(t.prazo)}`
}

function contextoEvento(e: Evento, hoje: string): string {
  const d = diasEntre(hoje, e.data)
  const dia = d === 0 ? 'hoje' : d === 1 ? 'amanhã' : `${diaAbrev(e.data)} ${dataCurta(e.data)}`
  return `${dia} · ${e.inicio}`
}

function contextoNota(n: Nota, hoje: string): string {
  const d = isoData(new Date(n.criadaEm))
  const x = diasEntre(d, hoje)
  return x === 0 ? 'criada hoje' : x === 1 ? 'criada ontem' : `criada em ${dataCurta(d)}`
}

const contextoLancamento = (l: Lancamento) => `${dinheiro(l.valorCentavos, { sinal: true })} · ${dataCurta(l.data)}`

const tituloNota = (n: Nota) => {
  const linha = n.texto.split('\n')[0]
  return linha.length > 60 ? `${linha.slice(0, 59)}…` : linha
}

/** Tarefa que está no Hoje abre o Hoje; as outras, Tarefas. */
const destinoTarefa = (t: Tarefa) => (t.paraHoje && t.etapa !== 'concluida' ? 'hoje' : 'tarefas')

const itemTarefa = (t: Tarefa, hoje: string, prefixo = ''): ItemPaleta => ({
  id: `tarefa-${t.id}`,
  tipo: 'resultado',
  icone: 'lista',
  titulo: t.titulo,
  contexto: prefixo + contextoTarefa(t, hoje),
  execucao: { k: 'ir', destino: destinoTarefa(t) },
})
const itemEvento = (e: Evento, hoje: string, prefixo = ''): ItemPaleta => ({
  id: `evento-${e.id}`,
  tipo: 'resultado',
  icone: 'calendario',
  titulo: e.titulo,
  contexto: prefixo + contextoEvento(e, hoje),
  execucao: { k: 'ir', destino: `agenda/dia/${e.data}` },
})
const itemNota = (n: Nota, hoje: string, prefixo = ''): ItemPaleta => ({
  id: `nota-${n.id}`,
  tipo: 'resultado',
  icone: 'nota',
  titulo: tituloNota(n),
  contexto: prefixo + contextoNota(n, hoje),
  execucao: { k: 'ir', destino: 'notas' },
})
const itemLancamento = (l: Lancamento, prefixo = ''): ItemPaleta => ({
  id: `lancamento-${l.id}`,
  tipo: 'resultado',
  icone: 'carteira',
  titulo: l.descricao,
  contexto: prefixo + contextoLancamento(l),
  execucao: { k: 'ir', destino: 'financas' },
})

/** Material de estudo: abre o detalhe na aba Materiais (#/estudos/materiais/<id do material>). */
function itemMaterial(m: Material, nomeMateria: string | undefined): ItemPaleta {
  const quando = m.dataAula ? `aula ${dataCurta(m.dataAula)}` : `enviado ${dataCurta(isoData(new Date(m.enviadoEm)))}`
  return {
    id: `material-${m.id}`,
    tipo: 'resultado',
    icone: 'anexo',
    titulo: m.assunto || m.nome,
    contexto: [nomeMateria ?? 'Para organizar', rotuloTipo(m.tipo), quando].join(' · '),
    execucao: { k: 'ir', destino: `estudos/materiais/${m.id}` },
  }
}

function grupo(id: string, rotulo: string, todos: ItemPaleta[]): GrupoPaleta[] {
  return todos.length ? [{ id, rotulo, contagem: todos.length, itens: todos.slice(0, LIMITE_POR_GRUPO) }] : []
}

function sugestoes(estado: Estado, ag: Agora): GrupoPaleta[] {
  const rapidas: ItemPaleta[] = [
    { id: 'rapida-tarefa', tipo: 'acao', icone: 'mais', titulo: 'Criar tarefa', execucao: { k: 'capturar', texto: '', tipo: 'tarefa', confirmar: false } },
    { id: 'rapida-gasto', tipo: 'acao', icone: 'carteira', titulo: 'Registrar gasto', execucao: { k: 'capturar', texto: '', tipo: 'gasto', confirmar: false } },
    { id: 'rapida-nota', tipo: 'acao', icone: 'nota', titulo: 'Criar nota', execucao: { k: 'capturar', texto: '', tipo: 'nota', confirmar: false } },
    { id: 'rapida-falar', tipo: 'acao', icone: 'microfone', titulo: 'Falar', execucao: { k: 'falar' } },
    { id: 'rapida-perguntar', tipo: 'acao', icone: 'assistente', titulo: 'Perguntar ao assistente', execucao: { k: 'perguntar' } },
  ]
  const hoje = ag.data
  const recentes: ItemPaleta[] = []
  const agoraTarefa = estado.tarefas.itens.find((t) => t.etapa === 'andamento' && !t.removidaEm)
  if (agoraTarefa) recentes.push(itemTarefa(agoraTarefa, hoje, 'Tarefas · '))
  const proximo = [...estado.agenda.eventos]
    .filter((e) => !e.diaInteiro && (e.data > hoje || (e.data === hoje && e.inicio >= ag.hora)))
    .sort((a, b) => (a.data + a.inicio).localeCompare(b.data + b.inicio))[0]
  if (proximo) recentes.push(itemEvento(proximo, hoje, 'Agenda · '))
  const nota = [...estado.notas.itens].sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))[0]
  if (nota) recentes.push(itemNota(nota, hoje, 'Notas · '))
  const lancamento = [...estado.financas.lancamentos].sort((a, b) => b.data.localeCompare(a.data))[0]
  if (lancamento) recentes.push(itemLancamento(lancamento, 'Finanças · '))
  return [{ id: 'rapidas', rotulo: 'Ações rápidas', itens: rapidas }, ...(recentes.length ? [{ id: 'recentes', rotulo: 'Recentes', itens: recentes }] : [])]
}

export function montarPaleta(estado: Estado, consultaBruta: string, ag: Agora): ConteudoPaleta {
  const consulta = consultaBruta.trim()
  if (!consulta) {
    const grupos = sugestoes(estado, ag)
    return { consulta, grupos, itens: grupos.flatMap((g) => g.itens), resultados: 0, semResultados: false }
  }

  const termos = normalizar(consulta).split(/\s+/).filter(Boolean)
  const casa = (...campos: (string | undefined)[]) => {
    const n = normalizar(campos.filter(Boolean).join(' '))
    return termos.every((t) => n.includes(t))
  }
  const hoje = ag.data

  const tarefas = estado.tarefas.itens
    .filter((t) => !t.removidaEm && casa(t.titulo, t.area))
    .sort((a, b) => Number(a.etapa === 'concluida') - Number(b.etapa === 'concluida') || (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999'))
    .map((t) => itemTarefa(t, hoje))
  const eventos = estado.agenda.eventos
    .filter((e) => casa(e.titulo, e.local))
    .sort((a, b) => (a.data + a.inicio).localeCompare(b.data + b.inicio))
    .map((e) => itemEvento(e, hoje))
  const notas = estado.notas.itens
    .filter((n) => casa(n.texto))
    .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))
    .map((n) => itemNota(n, hoje))
  const lancamentos = estado.financas.lancamentos
    .filter((l) => casa(l.descricao, l.categoria))
    .sort((a, b) => b.data.localeCompare(a.data))
    .map((l) => itemLancamento(l))

  const nomeMateria = (id?: string) => estado.estudos.materias.find((m) => m.id === id)?.nome
  const materiais = (estado.estudos.materiais ?? [])
    .filter((m) => casa(m.nome, m.assunto, m.notas, m.trecho, nomeMateria(m.materiaId), rotuloTipo(m.tipo)))
    .sort((a, b) => (b.dataAula ?? b.enviadoEm).localeCompare(a.dataAula ?? a.enviadoEm))
    .map((m) => itemMaterial(m, nomeMateria(m.materiaId)))

  const resultados = [
    ...grupo('tarefas', 'Tarefas', tarefas),
    ...grupo('agenda', 'Agenda', eventos),
    ...grupo('notas', 'Notas', notas),
    ...grupo('financas', 'Finanças', lancamentos),
    ...grupo('materiais', 'Materiais de estudo', materiais),
  ]
  const total = tarefas.length + eventos.length + notas.length + lancamentos.length + materiais.length
  const tipo = interpretar(consulta, ag, { areas: areasDe(estado) }).tipo
  const capturar: Execucao = { k: 'capturar', texto: consulta, confirmar: true }

  const acoes: ItemPaleta[] = total
    ? [
        { id: 'acao-capturar', tipo: 'acao', icone: 'mais', titulo: `Capturar “${consulta}” como ${NOME_TIPO[tipo]}`, execucao: capturar },
        { id: 'acao-perguntar', tipo: 'acao', icone: 'assistente', titulo: `Perguntar ao assistente sobre “${consulta}”`, execucao: { k: 'perguntar', texto: consulta } },
      ]
    : [
        { id: 'acao-criar', tipo: 'acao', icone: 'mais', titulo: `${VERBO_TIPO[tipo]} “${consulta}”`, execucao: capturar },
        { id: 'acao-perguntar', tipo: 'acao', icone: 'assistente', titulo: 'Perguntar ao assistente', execucao: { k: 'perguntar', texto: consulta } },
      ]

  const grupos = [...resultados, { id: 'acoes', rotulo: 'Ações', itens: acoes }]
  return { consulta, grupos, itens: grupos.flatMap((g) => g.itens), resultados: total, semResultados: total === 0 }
}
