/**
 * Protocolo entre o app e o servidor local da IA (Groq). Usado dos dois lados: o servidor (vite.config.ts) monta a
 * chamada à Groq; o app monta o pedido e traduz a resposta.
 *
 * A IA não monta propostas: ela entende o pedido em palavras livres e chama UMA ferramenta (montar o dia, mover uma
 * tarefa, registrar um gasto, consultar valores, pedido de evento), ou responde em texto a partir do contexto. Quem
 * monta a proposta é o planejador do app (simulador.ts), com Confirmar, Desfazer e o limite de 20 mudanças.
 */

/** Uma fala da conversa, como vai para a IA. */
export interface Fala {
  autor: 'voce' | 'assistente'
  texto: string
}

export interface PedidoIa {
  /** O pedido de agora, como a pessoa escreveu ou falou. */
  pedido: string
  /** As últimas falas antes do pedido (no máximo HISTORICO_MAX), da mais antiga para a mais nova. */
  historico: Fala[]
  /** Resumo dos dados que a pessoa deixou o assistente ler (Configurações > Assistente). */
  contexto: string
  /** Nome da pessoa e o agora do app, já por extenso ("Terça-feira, 17/11, 14:32"). */
  nome: string
  agora: string
}

export type NomeFerramenta = 'montar_dia' | 'mover_tarefa' | 'espacar_tarefas' | 'replanejar' | 'registrar_lancamento' | 'consultar_financas' | 'pedido_de_evento' | 'criar_cartoes'

export type RespostaIa =
  | { tipo: 'texto'; texto: string }
  | { tipo: 'ferramenta'; nome: NomeFerramenta; argumentos: Record<string, unknown> }

/** Erros que o servidor devolve (com o status HTTP ao lado). */
export type ErroIa = 'sem-chave' | 'chave-invalida' | 'limite' | 'falha' | 'pedido-invalido' | 'sem-acesso'

export interface EstadoIa {
  ativa: boolean
  modelo?: string
}

export const HISTORICO_MAX = 6
/** Tamanho máximo do pedido e do contexto (caracteres): um pedido de chat não precisa de mais. */
export const PEDIDO_MAX = 2_000
export const CONTEXTO_MAX = 12_000

export const ROTA_IA = '/api/assistente'
export const ROTA_ESTADO_IA = '/api/assistente/estado'

/** As ferramentas, no formato de function calling da Groq (o mesmo da OpenAI). */
export const FERRAMENTAS = [
  {
    type: 'function',
    function: {
      name: 'montar_dia',
      description:
        'Monta ou reorganiza o plano de hoje ou de amanhã (tarefas e blocos entre os compromissos). Use para "monte meu dia", "organiza meu dia", "planeja amanhã". Mudanças ditas no mesmo pedido ("a reunião passou para quinta") entram junto: o app lê o pedido inteiro. Só monta hoje ou amanhã: para outro dia ou vários dias, use replanejar.',
      parameters: {
        type: 'object',
        properties: { dia: { type: 'string', enum: ['hoje', 'amanha'], description: 'Qual dia montar.' } },
        required: ['dia'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'mover_tarefa',
      description:
        'Muda o dia (e, se dito, a hora) de UMA tarefa que está no contexto. Use quando a pessoa pede para adiar, passar ou remarcar uma tarefa. Para dar mais espaço entre várias tarefas, use espacar_tarefas.',
      parameters: {
        type: 'object',
        properties: {
          tarefa: { type: 'string', description: 'O título da tarefa exatamente como aparece no contexto.' },
          dia: { type: 'string', description: 'Novo dia, no formato AAAA-MM-DD.' },
          hora: { type: 'string', description: 'Nova hora HH:MM, só se a pessoa disse.' },
        },
        required: ['tarefa', 'dia'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'espacar_tarefas',
      description:
        'Dá mais espaço entre as tarefas de UM dia: o app recalcula os horários uma depois da outra, com um intervalo entre elas, sem bater com a agenda. Use para "espace minhas tarefas", "dê mais intervalo entre elas", "remarque as duas com mais espaçamento", "separe mais os horários".',
      parameters: {
        type: 'object',
        properties: {
          dia: { type: 'string', description: 'O dia, AAAA-MM-DD (padrão: hoje).' },
          tarefas: { type: 'array', items: { type: 'string' }, description: 'Títulos exatos (como no contexto) das tarefas a espaçar. Vazio = todas com horário no dia.' },
          intervalo_min: { type: 'number', description: 'Minutos entre uma tarefa e a próxima, só se a pessoa disse.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'registrar_lancamento',
      description: 'Registra um gasto ou uma receita que a pessoa contou ("gastei 30 de uber", "recebi a bolsa de 1600"). Só com o valor exato dito.',
      parameters: {
        type: 'object',
        properties: {
          tipo: { type: 'string', enum: ['gasto', 'receita'] },
          valor: { type: 'number', description: 'Valor em reais, positivo (ex.: 45.9).' },
          descricao: { type: 'string', description: 'Do que foi, curto (ex.: "mercado", "uber", "bolsa").' },
          quando: { type: 'string', enum: ['hoje', 'ontem', 'anteontem'] },
        },
        required: ['tipo', 'valor', 'descricao', 'quando'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'consultar_financas',
      description:
        'Responde perguntas de valores das Finanças: quanto gastou ou recebeu num período (de uma categoria ou no total), ou o saldo da conta agora. O app calcula e confere se a pessoa liberou os valores. Para períodos fora da lista (outro mês pelo nome, o ano), responda em texto que só sabe estes.',
      parameters: {
        type: 'object',
        properties: {
          tipo: { type: 'string', enum: ['gasto', 'receita', 'saldo'], description: 'gasto = despesas; receita = entradas; saldo = o dinheiro na conta agora.' },
          periodo: { type: 'string', enum: ['mes', 'mes_passado', 'hoje', 'ontem', 'semana'], description: 'mes = este mês; semana = os últimos 7 dias.' },
          categoria: { type: 'string', description: 'Categoria ou lugar, curto (ex.: "mercado", "ifood", "uber"). Vazio = tudo.' },
        },
        required: ['tipo', 'periodo'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'replanejar',
      description:
        'Reorganiza VÁRIAS tarefas em VÁRIOS dias numa proposta só: o app acha os horários livres, respeita o tempo livre de cada dia e mostra tudo para a pessoa confirmar. Use para "refaça minhas tarefas", "remarque todas as tarefas", "reorganize minha semana", "reagende as atrasadas", "distribua tudo até sexta". Para UMA tarefa, use mover_tarefa; para só hoje ou amanhã no jeito de sempre, montar_dia.',
      parameters: {
        type: 'object',
        properties: {
          de: { type: 'string', description: 'Primeiro dia do período, AAAA-MM-DD (padrão: hoje).' },
          ate: { type: 'string', description: 'Último dia do período, AAAA-MM-DD (padrão: 6 dias depois do primeiro; no máximo 14 dias).' },
          modo: {
            type: 'string',
            enum: ['ajustar', 'tudo'],
            description: '"ajustar" (padrão): só o que precisa (atrasadas, sem horário, em conflito, dias cheios demais). "tudo": redistribui todas as tarefas abertas do período, quando a pessoa pede para refazer tudo.',
          },
          prioridade: { type: 'array', items: { type: 'string' }, description: 'Títulos exatos (como no contexto) das tarefas que a pessoa quer primeiro, na ordem. Só se ela disse.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'pedido_de_evento',
      description: 'A pessoa pediu para criar, mudar ou apagar um evento ou compromisso na agenda (Google Calendar ou não). O app explica que o Google é só leitura e oferece uma tarefa.',
      parameters: {
        type: 'object',
        properties: {
          titulo: { type: 'string', description: 'O compromisso, curto (ex.: "Dentista"), se a pessoa disse.' },
          dia: { type: 'string', description: 'O dia, no formato AAAA-MM-DD, se a pessoa disse.' },
          hora: { type: 'string', description: 'A hora HH:MM, se a pessoa disse.' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'criar_cartoes',
      description:
        'Cria flashcards (pergunta na frente, resposta no verso) numa matéria de Estudos: "crie 5 flashcards de Física sobre as leis de Newton", "faça cartões deste resumo: …". Escreva você as perguntas e respostas, corretas e curtas, em português. O app mostra os cartões para a pessoa confirmar.',
      parameters: {
        type: 'object',
        properties: {
          materia: { type: 'string', description: 'O nome da matéria como está no contexto (ex.: "Física II").' },
          cartoes: {
            type: 'array',
            description: 'De 1 a 12 cartões (padrão: 5).',
            items: {
              type: 'object',
              properties: {
                frente: { type: 'string', description: 'A pergunta, até 200 caracteres.' },
                verso: { type: 'string', description: 'A resposta, até 300 caracteres.' },
              },
              required: ['frente', 'verso'],
            },
          },
        },
        required: ['materia', 'cartoes'],
      },
    },
  },
] as const

export const NOMES_FERRAMENTAS: readonly NomeFerramenta[] = FERRAMENTAS.map((f) => f.function.name)

/** As regras do assistente, com o contexto já montado pelo app. */
export function instrucoes(p: Pick<PedidoIa, 'nome' | 'agora' | 'contexto'>): string {
  return [
    `Você é o assistente do Nexus, o organizador pessoal de ${p.nome}. Agora é ${p.agora}.`,
    'Responda sempre em português do Brasil, curto e direto (até 3 frases), sem listas longas nem markdown pesado.',
    'Regras:',
    '1. Você nunca muda dados sozinho. Para mudar algo, chame UMA ferramenta: o app mostra uma proposta e a pessoa confirma. Nunca diga que já mudou, marcou ou registrou algo.',
    '2. Use só o que está no contexto abaixo. Se algo não está nele (por exemplo, valores de Finanças fechados), diga que não tem acesso a isso. Não invente tarefas, eventos, datas nem valores.',
    '3. Perguntas de valores em dinheiro (gastos, receitas, saldo) deste mês, do mês passado, de hoje, de ontem ou da semana: chame consultar_financas. Outros períodos: diga que só sabe esses.',
    '4. O Google Calendar é só leitura. Pedidos de criar, mudar ou apagar eventos: chame pedido_de_evento.',
    '5. Para mover uma tarefa, use o título exatamente como está no contexto e a data em AAAA-MM-DD. Para espaçar várias tarefas de um dia, chame espacar_tarefas (nunca mover_tarefa sem hora nova).',
    '6. Se o pedido não couber numa ferramenta nem no contexto, diga em uma frase o que você pode fazer: montar o dia, planejar amanhã, mover tarefas, replanejar vários dias, registrar gastos, criar flashcards e responder sobre a agenda, as tarefas e os estudos.',
    '7. Para listar o que a pessoa tem num dia ou contar as horas, copie o "Plano de cada dia" do contexto: uma atividade por linha, com horário e duração, e as contas do fim. Não some de novo nem invente. Aqui a lista pode passar de 3 frases.',
    '8. O contexto mostra os dados como estão agora, já com as propostas que a pessoa aceitou ("Pronto: apliquei…" na conversa quer dizer que a mudança foi feita). Não diga que algo ainda não foi feito se o contexto mostra que foi.',
    '9. Para criar flashcards, chame criar_cartoes com a matéria pelo nome do contexto e os cartões já escritos (sem repetir os que a pessoa já tem). Se a pessoa não disse a matéria e houver mais de uma, pergunte qual.',
    '',
    'Contexto (o que a pessoa deixou você ler):',
    p.contexto || '(nada liberado)',
  ].join('\n')
}

const ehTexto = (v: unknown, max: number) => typeof v === 'string' && v.length <= max

/** Confere o corpo que chega no servidor. Devolve o pedido limpo ou null. */
export function lerPedidoIa(corpo: unknown): PedidoIa | null {
  if (typeof corpo !== 'object' || corpo === null) return null
  const c = corpo as Record<string, unknown>
  if (!ehTexto(c.pedido, PEDIDO_MAX) || !(c.pedido as string).trim()) return null
  if (!ehTexto(c.contexto, CONTEXTO_MAX) || !ehTexto(c.nome, 80) || !ehTexto(c.agora, 80)) return null
  if (!Array.isArray(c.historico)) return null
  const historico: Fala[] = []
  for (const f of c.historico.slice(-HISTORICO_MAX)) {
    const x = f as Record<string, unknown>
    if ((x?.autor !== 'voce' && x?.autor !== 'assistente') || !ehTexto(x.texto, PEDIDO_MAX)) return null
    historico.push({ autor: x.autor, texto: x.texto as string })
  }
  return { pedido: c.pedido as string, historico, contexto: c.contexto as string, nome: c.nome as string, agora: c.agora as string }
}
