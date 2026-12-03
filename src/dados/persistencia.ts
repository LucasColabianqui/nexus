/**
 * Os dados ficam neste navegador (localStorage), até existir a conta com sincronização.
 *
 * - A loja vai para `nexus.dados`, menos a `ui` (toasts, gaveta, captura aberta), que é do momento, e o `acesso`, que é
 *   a sessão desta aba (sessionStorage, ver acesso.ts): Sair numa aba não tira as outras, e uma aba nova começa dentro.
 * - O que se lê é conferido fatia a fatia e item a item (`ESQUEMA`): campo obrigatório que falta ou veio com o tipo
 *   errado volta ao exemplo; campo opcional ou anulável guardado vazio continua vazio; item de lista que não bate com o
 *   formato fica de fora (e o conteúdo original é guardado à parte, em `nexus.dados.ilegivel`). Um arquivo ilegível
 *   também vai para `nexus.dados.ilegivel`, e o app começa do exemplo, com um aviso. Nada guardado pode quebrar a tela.
 * - O relógio de demonstração (que começa na terça, 17/11, 14:32) também fica ancorado (`nexus.relogio`): sem isso,
 *   cada carga voltaria às 14:32 e o que foi feito "depois" ficaria no futuro. Pelo mesmo motivo ele nunca fica antes
 *   do último instante gravado (`relogio` do guardado) nem de um backup importado.
 * - Com ?estado= ou ?acesso= na URL é demonstração: nada é lido, gravado nem apagado, e o relógio recomeça às 14:32.
 *   Em desenvolvimento, os ganchos de demonstração dos fluxos (?pedido=, ?pomodoro=, ?capturar=…) também.
 * - Nos testes (Vitest) nada é lido nem gravado.
 */
import type { EstadoAgenda, Evento } from './agenda'
import type { Alteracao, Decisao, Mensagem, OpcaoDecisao, Proposta } from './assistente'
import type { EstadoEstudos, Materia, Pomodoro, Revisao, SessaoEstudo } from './estudos'
import type { Material } from './materiais'
import type { Envelope, EstadoFinancas, Lancamento } from './financas'
import { adiantarRelogio, agora, partidaPara, usarRelogioReal } from './formato'
import type { Atributo, CriterioMissao, EstadoJogador, Missao, MissaoFechada, SemanaJogador } from './jogador'
import type { Estado } from './loja'
import { estadoInicial } from './loja'
import type { EstadoConfig, Habito, Nota } from './pequenas'
import type { Bloco, Subtarefa, Tarefa, VistaSalva } from './tarefas'
import type { Cartao, Simulado } from './cartoes'
import type { Ref } from './tipos'

export const CHAVE_DADOS = 'nexus.dados'
export const CHAVE_ILEGIVEL = 'nexus.dados.ilegivel'
export const CHAVE_RELOGIO = 'nexus.relogio'
/** Valor de `nexus.relogio` quando o app usa o relógio real (depois de conectar o Google Calendar). */
export const RELOGIO_REAL = 'real'
export const FORMATO = 'nexus-dados'
/** Sobe quando o formato guardado mudar de um jeito que pede migração (ver `migrar`). */
export const VERSAO = 1

/** Fatias que vão para o navegador e voltam dele. */
type FatiaGuardada = Exclude<keyof Estado, 'ui' | 'acesso' | 'demo'>

/** O que vai para o navegador. O backup de "Exportar tudo" tem o mesmo miolo (`dados`). */
export interface Guardado {
  formato: string
  versao: number
  /** Instante real (Date.now()) em ISO, não o do relógio de demonstração. */
  salvoEm: string
  /** Instante do relógio de demonstração quando foi gravado (o relógio nunca volta para antes dele). */
  relogio: string
  dados: Omit<Estado, 'ui' | 'acesso'>
}

export function paraGuardar(e: Estado, real: number, demo = agora().getTime()): Guardado {
  const { ui: _ui, acesso: _acesso, ...dados } = e
  return { formato: FORMATO, versao: VERSAO, salvoEm: new Date(real).toISOString(), relogio: new Date(demo).toISOString(), dados }
}

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

// ---------------------------------------------------------------- conferência (o formato de cada fatia)

const RUIM = Symbol('ruim')
/** Quantos itens ficaram de fora (ou campos voltaram ao exemplo) por não baterem com o formato. */
interface Contagem {
  n: number
}
/** Confere um valor guardado: devolve o valor (com as listas já limpas) ou RUIM. */
type Conferir = (v: unknown, c: Contagem) => unknown
interface Opcional {
  opcional: Conferir
}
type Regra = Conferir | Opcional
/**
 * Uma regra por campo do tipo (o TypeScript reclama se faltar ou sobrar um): campo opcional (`?:`) com `opc(...)`,
 * obrigatório com a regra direta. Assim, um campo novo num tipo obriga a dizer aqui como conferi-lo.
 */
type Campos<T> = { readonly [K in keyof T]-?: {} extends Pick<T, K> ? Opcional : Conferir }

const texto: Conferir = (v) => (typeof v === 'string' ? v : RUIM)
const numero: Conferir = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : RUIM)
const logico: Conferir = (v) => (typeof v === 'boolean' ? v : RUIM)
const um =
  (...opcoes: readonly (string | number)[]): Conferir =>
  (v) =>
    opcoes.includes(v as string | number) ? v : RUIM
const anulavel =
  (regra: Conferir): Conferir =>
  (v, c) =>
    v === null ? null : regra(v, c)
const opc = (regra: Conferir): Opcional => ({ opcional: regra })
/** Uma ação da loja guardada (Desfazer do assistente): só dá para conferir que é uma ação. */
const acao: Conferir = (v) => (ehObjeto(v) && typeof v.tipo === 'string' ? v : RUIM)

/** Lista: o item que não bate fica de fora (e conta). */
const lista =
  (regra: Conferir): Conferir =>
  (v, c) => {
    if (!Array.isArray(v)) return RUIM
    const r: unknown[] = []
    for (const item of v) {
      const x = regra(item, c)
      if (x === RUIM) c.n++
      else r.push(x)
    }
    return r
  }

/** Mapa (id → valor): a entrada que não bate fica de fora (e conta). */
const mapa =
  (regra: Conferir): Conferir =>
  (v, c) => {
    if (!ehObjeto(v)) return RUIM
    const r: Record<string, unknown> = {}
    for (const [k, x] of Object.entries(v)) {
      const y = regra(x, c)
      if (y === RUIM) c.n++
      else r[k] = y
    }
    return r
  }

/**
 * Objeto (um item de lista): obrigatório que falta ou não bate derruba o item; opcional guardado como null sai;
 * opcional com o tipo errado também derruba (melhor deixar o item de fora, com o original guardado, do que meio certo).
 * Campos que o tipo não conhece (de uma versão mais nova) passam como vieram.
 */
function objeto<T>(campos: Campos<T>): Conferir {
  return (v, c) => {
    if (!ehObjeto(v)) return RUIM
    const r: Record<string, unknown> = { ...v }
    for (const [k, regra] of Object.entries(campos) as [string, Regra][]) {
      const opcional = typeof regra !== 'function'
      const x = v[k]
      if (opcional && (x === undefined || x === null)) {
        delete r[k]
        continue
      }
      if (x === undefined) return RUIM
      const y = (opcional ? regra.opcional : regra)(x, c)
      if (y === RUIM) return RUIM
      r[k] = y
    }
    return r
  }
}

const versionado = { id: texto, versao: numero }

const subtarefa = objeto<Subtarefa>({ id: texto, titulo: texto, feita: logico })
const tarefa = objeto<Tarefa>({
  ...versionado,
  titulo: texto,
  area: texto,
  projeto: opc(texto),
  etapa: um('pendente', 'andamento', 'concluida'),
  prioridade: opc(um('alta', 'media', 'baixa')),
  prazo: opc(texto),
  hora: opc(texto),
  duracaoMin: opc(numero),
  paraHoje: logico,
  ordemHoje: opc(numero),
  motivo: opc(texto),
  subtarefas: lista(subtarefa),
  quando: opc(texto),
  onde: opc(texto),
  ondeNota: opc(texto),
  notas: opc(texto),
  eventoId: opc(texto),
  bloco: opc(objeto<Bloco>({ terminaEm: opc(texto), restanteSeg: opc(numero) })),
  focoEm: opc(lista(texto)),
  feitaEm: opc(texto),
  prazoNaEntrega: opc(texto),
  vencidaEm: opc(texto),
  removidaEm: opc(texto),
  criadaPor: um('voce', 'assistente', 'captura'),
  criadaEm: texto,
})

const evento = objeto<Evento>({ ...versionado, titulo: texto, data: texto, inicio: texto, fim: texto, origem: um('google', 'nexus'), local: opc(texto), diaInteiro: opc(logico), semFim: opc(logico) })

const lancamento = objeto<Lancamento>({
  ...versionado,
  descricao: texto,
  categoria: texto,
  envelopeId: opc(texto),
  valorCentavos: numero,
  data: texto,
  hora: opc(texto),
  origem: um('manual', 'voz', 'importacao', 'assistente'),
  idExterno: opc(texto),
  criadoEm: opc(texto),
  meio: opc(um('cartao')),
})
const envelope = objeto<Envelope>({ id: texto, nome: texto, limiteCentavos: numero })

const nota = objeto<Nota>({ ...versionado, texto, criadaEm: texto })
const habito = objeto<Habito>({ ...versionado, nome: texto, sequencia: numero, feitoHoje: logico })

const INTERVALOS = um(1, 7, 30)
const materia = objeto<Materia>({
  id: texto,
  nome: texto,
  metaSemanaMin: numero,
  ultimoSimulado: opc(objeto<NonNullable<Materia['ultimoSimulado']>>({ nota: numero, total: numero, observacao: opc(texto) })),
})
const sessao = objeto<SessaoEstudo>({ id: texto, materiaId: texto, assunto: opc(texto), inicio: texto, fim: texto, minutos: numero, blocosEm: lista(texto) })
const revisao = objeto<Revisao>({
  id: texto,
  materiaId: texto,
  tema: texto,
  intervalo: INTERVALOS,
  data: texto,
  duracaoMin: numero,
  concluidaEm: opc(texto),
  feitas: lista(objeto<Revisao['feitas'][number]>({ intervalo: INTERVALOS, data: texto, feitaEm: texto })),
})
const material = objeto<Material>({
  id: texto,
  nome: texto,
  mime: texto,
  tamanho: numero,
  enviadoEm: texto,
  criadoEm: opc(texto),
  materiaId: opc(texto),
  dataAula: opc(texto),
  tipo: um('slides', 'lista', 'prova', 'anotacao', 'quadro', 'leitura', 'outro'),
  assunto: opc(texto),
  notas: opc(texto),
  favorito: opc(logico),
  ordem: opc(numero),
  trecho: opc(texto),
  sugestaoIA: opc(objeto<NonNullable<Material['sugestaoIA']>>({ materiaId: texto, assunto: opc(texto) })),
  exemplo: opc(logico),
})
const cartao = objeto<Cartao>({
  id: texto,
  materiaId: texto,
  frente: texto,
  verso: texto,
  caixa: um(1, 2, 3, 4, 5),
  proxima: texto,
  criadoEm: texto,
  respostas: opc(lista(objeto<NonNullable<Cartao['respostas']>[number]>({ em: texto, acertou: logico }))),
})
const simulado = objeto<Simulado>({ id: texto, materiaId: texto, feitoEm: texto, total: numero, acertos: numero, duracaoSeg: numero, tempoSeg: numero })
const pomodoro = objeto<Pomodoro>({
  sessaoId: texto,
  materiaId: texto,
  assunto: opc(texto),
  iniciadaEm: texto,
  duracaoFocoSeg: numero,
  duracaoPausaSeg: numero,
  duracaoPausaLongaSeg: numero,
  rapido: opc(logico),
  bloco: numero,
  blocosEm: lista(texto),
  focoAcumuladoSeg: numero,
  fase: um('foco', 'pausa'),
  terminaEm: opc(texto),
  restanteSeg: opc(numero),
  ultimoFoco: opc(um('concluido', 'interrompido')),
})

const criterio: Conferir = (v, c) => {
  if (!ehObjeto(v)) return RUIM
  if (v.tipo === 'tarefa') return objeto<Extract<CriterioMissao, { tipo: 'tarefa' }>>({ tipo: texto, tarefaId: texto })(v, c)
  if (v.tipo === 'habito') return objeto<Extract<CriterioMissao, { tipo: 'habito' }>>({ tipo: texto, habitoId: texto, dias: numero })(v, c)
  if (v.tipo === 'fechada') return objeto<Extract<CriterioMissao, { tipo: 'fechada' }>>({ tipo: texto, em: texto })(v, c)
  return RUIM
}
const missao = objeto<Missao>({ id: texto, titulo: texto, xp: numero, criterio })
const semana = objeto<SemanaJogador>({ inicio: texto, manchete: texto, missoes: lista(missao), rotulosDeAtraso: mapa(texto) })

const alvo = objeto<Ref>({ colecao: um('tarefas', 'eventos', 'lancamentos', 'notas', 'habitos', 'cartoes'), id: texto, versao: opc(numero) })
const alteracao = objeto<Alteracao>({
  id: texto,
  tipo: um('criada', 'movida', 'alterada', 'removida'),
  rotulo: texto,
  campo: opc(texto),
  antes: opc(texto),
  depois: opc(texto),
  detalhe: opc(texto),
  acao,
  inversa: acao,
  alvo,
  versaoAplicada: opc(numero),
  desfeita: opc(logico),
  dias: opc(lista(texto)),
})
const decisao = objeto<Decisao>({
  id: texto,
  pergunta: texto,
  opcoes: lista(objeto<OpcaoDecisao>({ id: texto, rotulo: texto, alteracoes: lista(alteracao) })),
  escolhida: opc(texto),
})
const proposta = objeto<Proposta>({
  id: texto,
  numero,
  pedido: texto,
  resumo: texto,
  estado: um('aberta', 'aplicada', 'cancelada', 'erro', 'desfeita'),
  alteracoes: lista(alteracao),
  decisoes: lista(decisao),
  removidas: lista(texto),
  criadaEm: texto,
  aplicadaEm: opc(texto),
  erro: opc(texto),
  dia: opc(texto),
  avisoAplicada: opc(texto),
})
const mensagem = objeto<Mensagem>({
  id: texto,
  autor: um('voce', 'assistente'),
  tipo: um('texto', 'proposta', 'erro', 'voz', 'permissao'),
  texto: opc(texto),
  propostaId: opc(texto),
  em: texto,
})

/** O formato de cada fatia guardada, campo a campo (o primeiro nível de cada fatia é conferido por `conferirFatia`). */
const ESQUEMA: { readonly [F in FatiaGuardada]: Campos<Estado[F]> } = {
  tarefas: {
    itens: lista(tarefa),
    diaDoHoje: opc(texto),
    vistas: opc(lista(objeto<VistaSalva>({ id: texto, nome: texto, vista: um('hoje', 'kanban', 'calendario', 'lista'), filtros: texto }))),
  },
  agenda: {
    eventos: lista(evento),
    sincronizacao: objeto<EstadoAgenda['sincronizacao']>({ estado: um('ok', 'sem-resposta', 'desconectado'), salvoAs: opc(texto), real: opc(logico) }),
  },
  financas: {
    lancamentos: lista(lancamento),
    envelopes: lista(envelope),
    importacao: objeto<EstadoFinancas['importacao']>({ estado: um('ok', 'erro'), arquivo: opc(texto), mensagem: opc(texto), em: opc(texto) }),
    saldoInicial: objeto<EstadoFinancas['saldoInicial']>({ valorCentavos: numero, data: texto }),
    reserva: objeto<EstadoFinancas['reserva']>({ guardadoCentavos: numero, metaMeses: numero }),
  },
  notas: { itens: lista(nota) },
  habitos: { itens: lista(habito) },
  config: {
    nome: texto,
    livreMin: numero,
    assistente: objeto<EstadoConfig['assistente']>({
      lerAgendaTarefas: logico,
      lerNotasEstudos: logico,
      lerValoresFinancas: logico,
      transcricao: um('aparelho', 'nuvem'),
      guardarConversas: logico,
    }),
    modulos: mapa(logico),
    googleAgendas: opc(lista(texto)),
  },
  estudos: {
    materias: lista(materia),
    sessoes: lista(sessao),
    revisoes: lista(revisao),
    foco: anulavel(objeto<NonNullable<EstadoEstudos['foco']>>({ materiaId: texto, assunto: opc(texto) })),
    pomodoro: anulavel(pomodoro),
    som: logico,
    materiais: opc(lista(material)),
    cartoes: opc(lista(cartao)),
    simulados: opc(lista(simulado)),
  },
  jogador: {
    xpBase: numero,
    marcos: lista(objeto<EstadoJogador['marcos'][number]>({ nivel: numero, em: texto })),
    semana: opc(semana),
    atributos: lista(objeto<Atributo>({ id: um('foco', 'constancia', 'saude', 'financas'), nome: texto, valor: numero, naSemana: numero })),
    sequencia: objeto<EstadoJogador['sequencia']>({ dias: numero, ate: opc(texto) }),
    descanso: lista(texto),
    semanasDeProva: lista(texto),
    missoesAnteriores: lista(objeto<MissaoFechada>({ ref: texto, xp: numero, em: texto })),
    chegouEm: opc(texto),
  },
  alertas: { lidos: lista(texto) },
  assistente: {
    conversa: lista(mensagem),
    propostas: lista(proposta),
    numero,
    pensando: logico,
    fila: opc(lista(texto)),
    valoresLiberados: opc(logico),
  },
}

/**
 * O primeiro nível de uma fatia: obrigatório que falta volta ao exemplo (um formato mais antigo); obrigatório com o
 * tipo errado também, e conta; opcional ou anulável guardado vazio fica vazio (não vira dado da Bia); as listas já
 * voltam limpas, item a item. Campos que o esquema não conhece passam como vieram.
 */
function conferirFatia(campos: Readonly<Record<string, Regra>>, base: unknown, guardado: unknown, c: Contagem): unknown {
  if (!ehObjeto(guardado)) {
    if (guardado !== undefined) c.n++
    return base
  }
  const b = base as Record<string, unknown>
  const r: Record<string, unknown> = { ...guardado }
  for (const [k, regra] of Object.entries(campos)) {
    const opcional = typeof regra !== 'function'
    const vg = guardado[k]
    if (opcional && (vg === undefined || vg === null)) {
      delete r[k]
      continue
    }
    if (vg === undefined) {
      r[k] = b[k]
      continue
    }
    const v = (opcional ? regra.opcional : regra)(vg, c)
    if (v !== RUIM) {
      r[k] = v
      continue
    }
    c.n++
    if (opcional) delete r[k]
    else r[k] = b[k]
  }
  return r
}

/** Formatos antigos → o atual. Hoje só existe a versão 1; o backup de Configurações usa o mesmo miolo. */
function migrar(bruto: Record<string, unknown>): Record<string, unknown> | null {
  const versao = bruto.versao
  if (typeof versao !== 'number' || versao < 1 || versao > VERSAO) return null
  return ehObjeto(bruto.dados) ? bruto.dados : null
}

/** Formatos aceitos: o que o app guarda e o arquivo de "Exportar tudo" (mesmos `dados`). */
const FORMATOS = [FORMATO, 'nexus-backup']

export interface Conferido {
  estado: Estado
  /** Itens que ficaram de fora (ou campos que voltaram ao exemplo) por não baterem com o formato. */
  descartados: number
}

/**
 * O estado guardado, conferido e completado com o exemplo, e quanto ficou de fora; `null` se não for um guardado do
 * Nexus. A `ui` e o `acesso` vêm sempre da base: nada do momento passa de uma visita para outra, e a sessão é da aba.
 */
export function conferirGuardado(bruto: unknown, base: Estado = estadoInicial('cheio')): Conferido | null {
  if (!ehObjeto(bruto) || !FORMATOS.includes(bruto.formato as string)) return null
  const dados = migrar(bruto)
  if (!dados) return null
  const c: Contagem = { n: 0 }
  const r = { ...base } as Record<string, unknown>
  for (const fatia of Object.keys(ESQUEMA) as FatiaGuardada[]) r[fatia] = conferirFatia(ESQUEMA[fatia], base[fatia], dados[fatia], c)
  // O que foi guardado é sempre do uso normal: a demonstração (?estado=) não grava.
  r.demo = 'cheio'
  return { estado: r as unknown as Estado, descartados: c.n }
}

/** O estado guardado, conferido (ver `conferirGuardado`); `null` se não for um guardado do Nexus. */
export function doGuardado(bruto: unknown, base?: Estado): Estado | null {
  return conferirGuardado(bruto, base)?.estado ?? null
}

/**
 * Instante do relógio de demonstração em que o arquivo foi feito: `relogio` (o que o app grava) ou `exportadoEm`
 * (o backup de "Exportar tudo", que já usa o relógio do app). Sem ele (formato antigo), `undefined`.
 */
export function instanteDoArquivo(bruto: unknown): number | undefined {
  if (!ehObjeto(bruto)) return undefined
  const v = bruto.formato === FORMATO ? bruto.relogio : bruto.exportadoEm
  const ms = typeof v === 'string' ? Date.parse(v) : NaN
  return Number.isFinite(ms) ? ms : undefined
}

// ---------------------------------------------------------------- navegador

function armazenamento(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

/** Recarregar a página (num objeto, para os testes trocarem: o jsdom não recarrega). */
export const pagina = {
  recarregar: () => window.location.reload(),
}

/** Demonstração de dados: começa sempre do exemplo pedido. */
const DEMONSTRACAO = ['estado', 'acesso']
/**
 * Ganchos de demonstração dos fluxos (README, "Demonstração dos fluxos"; só em desenvolvimento): pedem um começo
 * conhecido e mexem nos dados sozinhos (aplicam uma proposta, põem um Pomodoro para rodar).
 */
const DEMONSTRACAO_DEV = ['pedido', 'passo', 'pomodoro', 'capturar', 'digitar', 'buscar']

/** Demonstração: algum parâmetro de demonstração na URL. Lido antes de qualquer parâmetro sair da URL. */
export function ehDemonstracao(busca = typeof window === 'undefined' ? '' : window.location.search, dev: boolean = import.meta.env.DEV): boolean {
  const q = new URLSearchParams(busca)
  return DEMONSTRACAO.some((p) => q.has(p)) || (dev && DEMONSTRACAO_DEV.some((p) => q.has(p)))
}

let ativaNestaCarga = false
/** A persistência vale nesta carga? (Para a tela de Dados e backup dizer a verdade sobre onde os dados estão.) */
export const persistenciaAtiva = () => ativaNestaCarga

/** A partida do relógio guardada em `nexus.relogio` (NaN se não há ou não é um número). */
export function marcaDoRelogio(textoGuardado: string | null): number {
  return textoGuardado === null || textoGuardado.trim() === '' ? NaN : Number(textoGuardado)
}

export interface Persistencia {
  /** Ler e gravar valem nesta carga (não é demonstração, nem teste, e o navegador deixa). */
  ativa: boolean
  /** O estado guardado, se havia um legível. */
  inicial?: Estado
  /** Havia algo guardado, mas ilegível: foi posto de lado em `nexus.dados.ilegivel`. */
  ilegivel?: boolean
  /** Itens guardados que ficaram de fora por estarem incompletos (o original foi para `nexus.dados.ilegivel`). */
  incompletos?: number
  /** Instante real em que o relógio de demonstração começou (para ancorá-lo). */
  partidaReal?: number
  /** O app usa o relógio real (marca `real` em nexus.relogio): não há partida para ancorar. */
  relogioReal?: boolean
}

/**
 * Chamada uma vez, antes de montar o app: decide se a persistência vale, lê o que estiver guardado e diz de onde o
 * relógio de demonstração parte. Não mexe no relógio: quem ancora é o `main.tsx`.
 */
export function prepararPersistencia(agoraReal = Date.now()): Persistencia {
  // Uma carga nova: nada vale da anterior (nos testes, cada chamada é como abrir a página de novo).
  ativaNestaCarga = false
  suspensa = false
  const s = armazenamento()
  if (!s || ehDemonstracao()) return { ativa: false }
  try {
    const textoRelogio = s.getItem(CHAVE_RELOGIO)
    const relogioReal = textoRelogio === RELOGIO_REAL
    const marca = marcaDoRelogio(relogioReal ? null : textoRelogio)
    let partidaReal = Number.isFinite(marca) && marca <= agoraReal ? marca : agoraReal
    const bruto = s.getItem(CHAVE_DADOS)
    let r: Persistencia = { ativa: true }
    if (bruto !== null) {
      let json: unknown = undefined
      let lido: Conferido | null = null
      try {
        json = JSON.parse(bruto)
        lido = conferirGuardado(json)
      } catch {
        lido = null
      }
      if (!lido) {
        s.setItem(CHAVE_ILEGIVEL, bruto)
        s.removeItem(CHAVE_DADOS)
        r = { ativa: true, ilegivel: true }
      } else {
        r = { ativa: true, inicial: lido.estado }
        if (lido.descartados > 0) {
          r.incompletos = lido.descartados
          // O original fica à parte: o que ficou de fora não se perde quando a próxima gravação vier por cima.
          try {
            s.setItem(CHAVE_ILEGIVEL, bruto)
          } catch {
            // Sem espaço para a cópia: segue com o que deu para ler.
          }
        }
        // O relógio nunca fica antes do que está guardado (a marca do relógio sumiu, ou o relógio do sistema voltou).
        const ultimo = instanteDoArquivo(json)
        if (ultimo !== undefined) partidaReal = Math.min(partidaReal, partidaPara(ultimo, agoraReal))
      }
    }
    ativaNestaCarga = true
    // No relógio real não há partida: o "agora" é o de verdade, e a marca `real` fica como está.
    if (relogioReal) return { ...r, relogioReal: true }
    s.setItem(CHAVE_RELOGIO, String(partidaReal))
    return { ...r, partidaReal }
  } catch {
    // O navegador recusou (modo privado, armazenamento bloqueado): segue sem guardar, como antes.
    ativaNestaCarga = false
    return { ativa: false }
  }
}

let suspensa = false
/** Para de gravar até a página recarregar (usado antes de recarregar para recomeçar do exemplo). */
export function suspenderGravacao() {
  suspensa = true
}

/** Grava o estado. Devolve false se o navegador recusou (cota cheia, armazenamento bloqueado). */
export function gravar(e: Estado, real = Date.now()): boolean {
  if (suspensa) return true
  const s = armazenamento()
  if (!s) return false
  try {
    s.setItem(CHAVE_DADOS, JSON.stringify(paraGuardar(e, real)))
    // Os dados estão guardados: o pedido de "voltar ao exemplo" já foi atendido.
    s.removeItem(CHAVE_COMECO)
    return true
  } catch {
    return false
  }
}

const CHAVE_COMECO = 'nexus.comeco'

/**
 * "Voltar aos dados de exemplo" (Configurações e o socorro): apaga e recarrega, e a próxima carga, sem nada guardado,
 * abre no exemplo, já dentro, e não na tela de entrada de um aparelho novo. O pedido fica guardado (as outras abas,
 * que recarregam junto, também atendem) e sai na primeira gravação.
 */
export function pedirExemploNaProximaCarga() {
  try {
    armazenamento()?.setItem(CHAVE_COMECO, 'exemplo')
  } catch {
    // Sem armazenamento: a próxima carga é a de um aparelho novo.
  }
}

/** A carga anterior pediu para voltar aos dados de exemplo? */
export function pediuExemplo(): boolean {
  try {
    return armazenamento()?.getItem(CHAVE_COMECO) === 'exemplo'
  } catch {
    return false
  }
}

/** Tira o relógio e os dados. O relógio sai primeiro: é o sinal para as outras abas recarregarem (ver Gravador). */
function tirarGuardado(s: Storage) {
  s.removeItem(CHAVE_RELOGIO)
  s.removeItem(CHAVE_DADOS)
}

/**
 * "Voltar aos dados de exemplo": apaga o que está guardado e o relógio recomeça na próxima carga. Só vale com a
 * persistência ativa nesta carga: uma demonstração (?estado=, ?acesso=) nunca apaga os dados de verdade. Devolve se
 * apagou.
 */
export function apagarGuardado(): boolean {
  if (!ativaNestaCarga) return false
  const s = armazenamento()
  try {
    if (s) tirarGuardado(s)
  } catch {
    // Nada a fazer: na próxima carga o app tenta ler e confere o que vier.
  }
  return true
}

/**
 * O que está guardado agora (conferido), para a loja começar dele quando o app é montado de novo na mesma carga (no
 * desenvolvimento, o Vite remonta o app a cada edição do código). Sem isto, a loja voltava ao que foi lido ao abrir a
 * página e o Gravador gravava essa versão antiga por cima do que foi feito depois. `undefined` sem nada legível.
 */
export function guardadoAgora(): Estado | undefined {
  if (!ativaNestaCarga) return undefined
  try {
    const bruto = armazenamento()?.getItem(CHAVE_DADOS)
    return bruto ? (conferirGuardado(JSON.parse(bruto))?.estado ?? undefined) : undefined
  } catch {
    return undefined
  }
}

/** O texto guardado agora em `nexus.dados` (para baixar como está, quando a tela quebra). */
export function guardadoComoEsta(): string | null {
  if (!ativaNestaCarga) return null
  try {
    return armazenamento()?.getItem(CHAVE_DADOS) ?? null
  } catch {
    return null
  }
}

/**
 * A tela quebrou: o guardado vai para `nexus.dados.ilegivel` (nada é apagado de vez), a gravação para e a próxima
 * carga começa do exemplo. Só com a persistência ativa. Devolve se pôs de lado.
 */
export function porDeLado(): boolean {
  if (!ativaNestaCarga) return false
  suspenderGravacao()
  const s = armazenamento()
  try {
    const bruto = s?.getItem(CHAVE_DADOS)
    if (bruto) s!.setItem(CHAVE_ILEGIVEL, bruto)
    if (s) tirarGuardado(s)
  } catch {
    // Sem como mexer no armazenamento: a próxima carga confere o que vier.
  }
  return true
}

/**
 * Passa o app para o relógio real e guarda a escolha (as próximas cargas e as outras abas seguem). Chamado quando o
 * Google Calendar conecta. Na demonstração (persistência desligada), vale só nesta carga.
 */
export function passarParaRelogioReal() {
  usarRelogioReal()
  if (!ativaNestaCarga) return
  try {
    armazenamento()?.setItem(CHAVE_RELOGIO, RELOGIO_REAL)
  } catch {
    // Sem como guardar: nesta carga já vale; na próxima, o app volta ao relógio de demonstração.
  }
}

/**
 * Adianta o relógio de demonstração até `instanteMs` (um backup de dias depois) e grava a nova partida, que as outras
 * abas seguem. Nunca volta. Devolve se adiantou.
 */
export function adiantarRelogioAte(instanteMs: number): boolean {
  const delta = adiantarRelogio(instanteMs)
  if (!delta) return false
  if (ativaNestaCarga) {
    try {
      const s = armazenamento()
      const marca = marcaDoRelogio(s?.getItem(CHAVE_RELOGIO) ?? null)
      if (s && Number.isFinite(marca)) s.setItem(CHAVE_RELOGIO, String(marca - delta))
    } catch {
      // A próxima carga confere o relógio contra o último instante gravado (`relogio` do guardado).
    }
  }
  return true
}
