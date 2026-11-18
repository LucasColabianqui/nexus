/**
 * Leituras puras de Configurações (Módulos, Dados e backup) e do Mais do celular.
 * Nada aqui mexe na loja: a tela lê, mostra e despacha as ações de `config`, `acesso` e `ui`.
 */
import { contarNaoLidos } from '../dados/alertas'
import { isoData } from '../dados/formato'
import type { Estado } from '../dados/loja'
import { gruposDeModulos } from '../dados/modulos'
import { moduloLigado, type EstadoConfig } from '../dados/pequenas'
import { visiveis } from '../modulos/tarefas/dados'

// ---------------------------------------------------------------- Abas e rotas

export type IdAba = 'modulos' | 'assistente' | 'tema' | 'dados'

/** Abas da v1, na ordem do Figma. Integrações e Avisos no celular ficam para a v1.1 e não aparecem. */
export const ABAS_CONFIG: readonly { id: IdAba; rotulo: string }[] = [
  { id: 'modulos', rotulo: 'Módulos' },
  { id: 'assistente', rotulo: 'Assistente' },
  { id: 'tema', rotulo: 'Tema' },
  { id: 'dados', rotulo: 'Dados e backup' },
]

/** A aba de `#/configuracoes/<aba>`; sem aba (ou uma que não existe), `undefined`. */
export function abaDaRota(caminho: readonly string[]): IdAba | undefined {
  return ABAS_CONFIG.find((a) => a.id === caminho[1])?.id
}

export const rotuloDaAba = (id: IdAba) => ABAS_CONFIG.find((a) => a.id === id)!.rotulo

// ---------------------------------------------------------------- Módulos

export interface ModuloComEstado {
  id: string
  rotulo: string
  icone: string
  ligado: boolean
}

export interface LeituraModulos {
  grupos: { id: string; rotulo: string; modulos: ModuloComEstado[]; ligados: number }[]
  ligados: number
  total: number
  /** "5 de 5 ligados" (fólio da aba e da linha no celular). */
  folio: string
}

const ligadosDe = (n: number, total: number) => `${n} de ${total} ${n === 1 ? 'ligado' : 'ligados'}`

/** Os módulos da v1 por grupo, com o estado de cada um. Hoje e Assistente não são módulos: não entram aqui. */
export function lerModulos(config: Pick<EstadoConfig, 'modulos'>): LeituraModulos {
  const grupos = gruposDeModulos.map((g) => {
    const modulos = g.modulos.map((m) => ({ id: m.id, rotulo: m.rotulo, icone: m.icone, ligado: moduloLigado(config, m.id) }))
    return { id: g.id, rotulo: g.rotulo, modulos, ligados: modulos.filter((m) => m.ligado).length }
  })
  const total = grupos.reduce((n, g) => n + g.modulos.length, 0)
  const ligados = grupos.reduce((n, g) => n + g.ligados, 0)
  return { grupos, ligados, total, folio: ligadosDe(ligados, total) }
}

/** Contagem de um grupo, como no Figma: "2 de 2". */
export const contagemDoGrupo = (g: LeituraModulos['grupos'][number]) => `${g.ligados} de ${g.modulos.length}`

/** Mensagem do toast depois do toggle (o Desfazer volta o módulo como estava). */
export function mensagemDoToggle(rotulo: string, ligado: boolean): string {
  return ligado ? `${rotulo} ligado: voltou para o menu.` : `${rotulo} desligado: saiu do menu, nada foi apagado.`
}

// ---------------------------------------------------------------- Dados e backup

export const FORMATO_BACKUP = 'nexus-backup'
export const VERSAO_BACKUP = 1

export type DadosDoBackup = Omit<Estado, 'ui'>

export interface Backup {
  formato: typeof FORMATO_BACKUP
  versao: typeof VERSAO_BACKUP
  /** Instante da exportação, em ISO 8601 (UTC). */
  exportadoEm: string
  dados: DadosDoBackup
}

/** "nexus-2026-11-17.json": a data é a do dia em Recife, a mesma do resto do app. */
export function nomeDoBackup(agora: Date): string {
  return `nexus-${isoData(agora)}.json`
}

/** Tudo o que está na loja, menos a `ui` (toasts, captura e gaveta abertas não são dados da pessoa). */
export function montarBackup(estado: Estado, agora: Date): Backup {
  const { ui: _ui, ...dados } = estado
  return { formato: FORMATO_BACKUP, versao: VERSAO_BACKUP, exportadoEm: agora.toISOString(), dados }
}

/** O texto do arquivo: JSON legível, com recuo de 2. */
export function textoDoBackup(estado: Estado, agora: Date): string {
  return JSON.stringify(montarBackup(estado, agora), null, 2)
}

/** Tamanho legível do arquivo: "38 KB" (mínimo 1 KB). */
export function tamanhoDoArquivo(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

// ---------------------------------------------------------------- Mais (celular)

export interface DestinoMais {
  id: string
  rotulo: string
  icone: string
  descricao: string
  /** Número à direita, em mono (tarefas abertas, alertas não lidos). */
  contagem?: number
  /** O que o número conta, para o leitor de tela: "abertas", "não lidos". */
  rotuloContagem?: string
}

/** O que cada destino guarda, em uma linha (a linha da lista do Mais, como a galeria do Construtor). */
const DESCRICAO: Record<string, string> = {
  tarefas: 'kanban, lista de hoje e prazos',
  agenda: 'dia e semana, com o Google Calendar',
  estudos: 'matérias, Pomodoro e revisões',
  financas: 'mês, lançamentos e envelopes',
  jogador: 'XP, nível e missões da semana',
  alertas: 'faturas, provas e prazos',
  configuracoes: 'módulos, assistente, tema e backup',
}

export interface LeituraMais {
  /** Só os grupos com algum módulo ligado; só os módulos ligados. */
  grupos: { id: string; rotulo: string; destinos: DestinoMais[] }[]
  /** Alertas e Configurações, sempre. */
  geral: DestinoMais[]
  ligados: number
  /** "5 módulos ligados" / "nenhum módulo ligado". */
  folio: string
}

/** O Mais: os módulos ligados por grupo (com a mesma contagem do menu lateral) e, depois, Alertas e Configurações. */
export function lerMais(estado: Estado, agora: Date): LeituraMais {
  const abertas = visiveis(estado.tarefas.itens, estado.demo).filter((t) => t.etapa !== 'concluida').length
  const contagem = (id: string): Pick<DestinoMais, 'contagem' | 'rotuloContagem'> =>
    id === 'tarefas' && abertas > 0 ? { contagem: abertas, rotuloContagem: abertas === 1 ? 'aberta' : 'abertas' } : {}
  const grupos = gruposDeModulos
    .map((g) => ({
      id: g.id,
      rotulo: g.rotulo,
      destinos: g.modulos
        .filter((m) => moduloLigado(estado.config, m.id))
        .map((m) => ({ id: m.id, rotulo: m.rotulo, icone: m.icone, descricao: DESCRICAO[m.id] ?? '', ...contagem(m.id) })),
    }))
    .filter((g) => g.destinos.length > 0)
  const naoLidos = contarNaoLidos(estado, agora)
  const geral: DestinoMais[] = [
    { id: 'alertas', rotulo: 'Alertas', icone: 'sino', descricao: DESCRICAO.alertas, ...(naoLidos > 0 ? { contagem: naoLidos, rotuloContagem: naoLidos === 1 ? 'não lido' : 'não lidos' } : {}) },
    { id: 'configuracoes', rotulo: 'Configurações', icone: 'engrenagem', descricao: DESCRICAO.configuracoes },
  ]
  const ligados = grupos.reduce((n, g) => n + g.destinos.length, 0)
  return { grupos, geral, ligados, folio: ligados ? `${ligados} ${ligados === 1 ? 'módulo ligado' : 'módulos ligados'}` : 'nenhum módulo ligado' }
}
