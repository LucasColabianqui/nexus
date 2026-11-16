/** Módulos da v1 (figma/ESPECIFICACAO-V1.md). O menu mostra só o que existe e está ligado. */
export interface Modulo {
  id: string
  rotulo: string
  icone: string
  contagem?: number
}

export const destinosFixos: Modulo[] = [
  { id: 'hoje', rotulo: 'Hoje', icone: 'casa' },
  { id: 'assistente', rotulo: 'Assistente', icone: 'assistente' },
]

export const gruposDeModulos: { id: string; rotulo: string; modulos: Modulo[] }[] = [
  {
    id: 'profissional',
    rotulo: 'Profissional',
    modulos: [
      { id: 'tarefas', rotulo: 'Tarefas', icone: 'lista', contagem: 12 },
      { id: 'agenda', rotulo: 'Agenda', icone: 'calendario' },
    ],
  },
  {
    id: 'pessoal',
    rotulo: 'Pessoal',
    modulos: [
      { id: 'estudos', rotulo: 'Estudos', icone: 'livro' },
      { id: 'financas', rotulo: 'Finanças', icone: 'carteira' },
      { id: 'jogador', rotulo: 'Jogador', icone: 'trofeu' },
    ],
  },
]

export const rotuloDe = (id: string) =>
  [...destinosFixos, ...gruposDeModulos.flatMap((g) => g.modulos), { id: 'alertas', rotulo: 'Alertas' }, { id: 'configuracoes', rotulo: 'Configurações' }, { id: 'mais', rotulo: 'Mais' }].find((m) => m.id === id)?.rotulo ?? id
