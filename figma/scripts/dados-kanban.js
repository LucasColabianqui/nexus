// Kanban/Cartão e Kanban/Coluna (colunas são etapas; cartões separados por fio, sem sombra).
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Dados e tempo', '', 6);
  NX.dropBlock(g, 'Kanban');
  const id = async (n) => (await NX.find('Ícone/' + n)).id;
  const kc = await NX.matrix('Kanban/Cartão', { 'Estado': ['Padrão', 'Hover', 'Foco', 'Arrastando', 'Atrasado'] }, async (c) => {
    const e = c.Estado, arr = e === 'Arrastando', atr = e === 'Atrasado';
    const elo = await NX.inst('Elo', { 'Rótulo': 'Site da padaria' }); elo.name = 'Elo';
    const linha = NX.box({ name: 'Contexto', dir: 'H', gap: 8, cross: 'CENTER', grow: { h: 'FILL' }, kids: [elo, NX.box({ name: 'Espaço', dir: 'H', grow: { h: 'FILL' } }), await NX.text('18/11', 'Número/P', 'texto/2', { name: 'Data' })] });
    const kids = [await NX.text('Wireframe da página inicial', 'Corpo forte', 'texto/1', { name: 'Título', fillW: true, lines: 2 }), linha];
    if (atr) kids.push(NX.box({ name: 'Atraso', dir: 'H', gap: 4, cross: 'CENTER', kids: [await NX.icon('relogio', 16, 'estado/perigo'), await NX.text('há 2 dias', 'Corpo pequeno', 'estado/perigo', { name: 'Texto do atraso' })] }));
    const pri = await NX.inst('Prioridade', { 'Nível': 'Média' }); pri.name = 'Prioridade'; kids.push(pri);
    const n = NX.box({ name: 'Cartão', dir: 'V', w: 280, p: 12, gap: 8, radius: arr ? 'md' : null, fill: arr || e === 'Hover' ? 'fundo/superficie-2' : null, stroke: arr ? 'borda/forte' : 'borda/sutil', sides: arr ? null : { b: 1 }, kids });
    if (arr) await NX.fx(n, 'Flutuante');
    if (e === 'Foco') await NX.fx(n, 'Foco');
    return n;
  }, { cols: 'Estado', rows: null, desc: 'Cartão do Kanban: a linha de tarefa sem calha e sem número, com elo e data em mono. Sem caixa e sem sombra: os cartões se separam por fio de 1 px dentro da coluna. Arrastando: sobe com superfície 2, borda forte e sombra Flutuante (sem girar). Atrasado: ícone + texto, a cor só reforça.' });
  kc.children.forEach(v => { const el = v.findOne(n => n.type === 'INSTANCE' && n.name === 'Elo'); if (el) el.isExposedInstance = true; });
  NX.setTextProp(kc, 'Título', 'Título', 'Wireframe da página inicial'); NX.setTextProp(kc, 'Data', 'Data', '18/11'); NX.setBoolProp(kc, 'Mostrar prioridade', 'Prioridade', false);

  const ET = { 'Pendente': ['Próximo', [['Levantar fotos dos produtos', '19/11'], ['Orçamento de hospedagem', '21/11'], ['Wireframe da página inicial', '18/11']]], 'Em andamento': ['Agora', [['Texto da seção Sobre', '15/11', 'Atrasado'], ['Paleta e tipografia', '18/11']]], 'Concluída': ['Feito', [['Briefing com a Ana Paula', '10/11'], ['Contrato assinado', '12/11']]] };
  const col = await NX.matrix('Kanban/Coluna', { 'Etapa': Object.keys(ET) }, async (c) => {
    const et = ET[c.Etapa];
    const no = await NX.inst('Nó', { 'Estado': et[0] }); no.name = 'Nó da etapa';
    const add = await NX.inst('Botão/Ícone', { 'Tipo': 'Texto', 'Estado': 'Padrão' }); add.name = 'Adicionar cartão';
    const cab = NX.box({ name: 'Cabeçalho', dir: 'H', h: 44, pl: 8, gap: 8, cross: 'CENTER', grow: { h: 'FILL' }, kids: [no, await NX.text(c.Etapa, 'Subtítulo', 'texto/1', { name: 'Etapa' }), await NX.text(String(et[1].length), 'Número/P', 'texto/3', { name: 'Contagem' }), NX.box({ name: 'Espaço', dir: 'H', grow: { h: 'FILL' } }), add] });
    const cards = [];
    for (const k of et[1]) { const i = await NX.inst('Kanban/Cartão', { 'Estado': k[2] || 'Padrão', 'Título': k[0], 'Data': k[1] }); NX.sz(i, { h: 'FILL' }); cards.push(i); }
    return NX.box({ name: 'Coluna', dir: 'V', w: 304, p: 4, gap: 4, radius: 'lg', fill: 'fundo/superficie', kids: [cab, NX.box({ name: 'Cartões', dir: 'V', grow: { h: 'FILL' }, kids: cards })] });
  }, { gap: 24, desc: 'Coluna do Kanban: cada coluna é uma etapa e leva o nó da etapa no cabeçalho (vazado = pendente, agora = em andamento, cheio = concluída), com a contagem em mono e o + para adicionar. Superfície com raio lg, sem sombra.' });

  await NX.block(g, 'Kanban', 'Kanban/Cartão (Padrão, Hover, Foco, Arrastando, Atrasado) e as três colunas-etapa.', NX.box({ name: 'Conjuntos', dir: 'V', gap: 32, kids: [kc, col] }));
  return { ok: true, sets: [kc, col].map(NX.brief), aud: NX.audit(g).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
