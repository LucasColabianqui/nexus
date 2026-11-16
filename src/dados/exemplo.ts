import type { Dia } from './tipos'

/**
 * Dados de exemplo, os mesmos do Figma: Bia, universitária que estagia em Recife, terça 17/11, 14:32.
 * Ficam aqui até existir o backend; a ordem de "Para hoje" é a proposta pelo assistente.
 */
export const diaDeExemplo: Dia = {
  saudacao: 'Boa tarde, Bia',
  clima: '26° e sol em Recife',
  dataLonga: 'Terça-feira, 17/11',
  dataCurta: 'Terça, 17/11',
  agora: '14:32',
  planejado: '5h20',
  livre: '6h',
  tarefas: [
    { id: 't0', titulo: 'Revisar lista 3 de Cálculo II', elo: 'Cálculo II', estado: 'agora', motivo: 'vence hoje', subtarefas: { feitas: 2, total: 5 }, restante: '24:10' },
    { id: 't1', titulo: 'Entregar resumo de Física II', elo: 'Física II', estado: 'atrasada', atraso: 'há 2 dias', hora: '45 min' },
    { id: 't2', titulo: 'Reunião de alinhamento com a Ana', elo: 'Estágio', estado: 'proxima', motivo: 'Ana esperando', hora: '14:30' },
    { id: 't3', titulo: 'Comprar ingredientes do jantar', elo: 'Casa', estado: 'proxima', motivo: 'antes das 19:00', hora: '20 min' },
    { id: 't4', titulo: 'Ler capítulo 4 de Algoritmos', elo: 'Algoritmos', estado: 'proxima', motivo: 'prova em 4 dias', hora: '19:30' },
    { id: 't5', titulo: 'Enviar relatório semanal do estágio', elo: 'Estágio', estado: 'feita', feitaAs: '08:40' },
    { id: 't6', titulo: 'Pagar boleto da faculdade', elo: 'Casa', estado: 'feita', feitaAs: '09:15' },
  ],
  agenda: [
    { id: 'e1', hora: '14:30', titulo: 'Reunião com a Ana', descricao: 'Google Calendar · 1h', icone: 'calendario' },
    { id: 'e2', hora: '16:00', titulo: 'Plantão de dúvidas de Cálculo', descricao: 'Sala B12 · 1h', icone: 'calendario' },
    { id: 'e3', hora: '19:30', titulo: 'Ler capítulo 4 de Algoritmos', descricao: 'tarefa · 45 min', icone: 'lista' },
  ],
  habitos: [
    { id: 'h1', nome: 'Beber 2 L de água', sequencia: 6, feito: true },
    { id: 'h2', nome: 'Ler 20 min', sequencia: 2, feito: false },
    { id: 'h3', nome: 'Alongar 5 min', sequencia: 0, feito: false },
  ],
  resumo: 'Dia apertado: 5h20 planejadas para 6h livres. O resumo de Física está 2 dias atrasado; dá para encaixar antes da reunião das 14:30.',
  alertas: 3,
}
