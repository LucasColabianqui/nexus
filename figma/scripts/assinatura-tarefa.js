// Tarefa/Linha: 6 estados × 2 plataformas. Também alinha o conjunto Botão em matriz.
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Ações e tarefa', 'Botão, linha de tarefa, cartão Agora e a amostra do Hoje.', 1);
  NX.dropBlock(g, 'Linha de tarefa');
  const botao = await NX.find('Botão'); const gb = NX.grid(botao, { cols: 'Estado', rows: 'Tipo' });
  const NO = { 'Próxima': 'Próximo', 'Agora': 'Agora', 'Feita': 'Feito', 'Atrasada': 'Próximo', 'Hover': 'Próximo', 'Foco': 'Próximo' };
  const comps = [];
  for (const est of ['Próxima', 'Agora', 'Feita', 'Atrasada', 'Hover', 'Foco']) for (const plat of ['Desktop', 'Celular']) {
    const cel = plat === 'Celular', feita = est === 'Feita';
    const calha = await NX.inst('Calha', { 'Fio': 'Contínuo', 'Nó': NO[est] }); calha.name = 'Calha'; NX.sz(calha, { v: 'FILL' });
    const numero = NX.box({ name: 'Coluna do número', dir: 'H', w: 32, pl: 4, cross: 'CENTER', kids: [await NX.text('03', 'Número/P', 'texto/3', { name: 'Número' })] });
    const titulo = await NX.text('Revisar lista 3 de Cálculo II', 'Corpo forte', feita ? 'texto/3' : 'texto/1', { name: 'Título', fillW: true, lines: cel ? 2 : 1, strike: feita });
    const elo = await NX.inst('Elo', { 'Rótulo': 'Cálculo II' }); elo.name = 'Elo';
    const sep = async () => await NX.text('·', 'Corpo pequeno', 'texto/3', { name: 'Separador' });
    const det = [];
    if (est === 'Atrasada') det.push(NX.box({ name: 'Atrasada', dir: 'H', gap: 8, cross: 'CENTER', kids: [await sep(), NX.box({ name: 'Ícone e atraso', dir: 'H', gap: 4, cross: 'CENTER', kids: [await NX.icon('relogio', 16, 'estado/perigo'), await NX.text('há 2 dias', 'Corpo pequeno', 'estado/perigo', { name: 'Atraso' })] })] }));
    else if (!feita) det.push(NX.box({ name: 'Detalhe do motivo', dir: 'H', gap: 8, cross: 'CENTER', kids: [await sep(), await NX.text('vence hoje', 'Corpo pequeno', 'texto/2', { name: 'Motivo' })] }));
    det.push(NX.box({ name: 'Subtarefas', dir: 'H', gap: 8, cross: 'CENTER', kids: [await sep(), NX.box({ name: 'Anel e fração', dir: 'H', gap: 4, cross: 'CENTER', kids: [NX.ring(16, 0.4), await NX.text('2 de 5', 'Número/P', 'texto/2', { name: 'Fração' })] })] }));
    const contexto = NX.box({ name: 'Contexto', dir: 'H', cross: 'CENTER', kids: [elo, NX.box({ name: 'Detalhes', dir: 'H', gap: 8, cross: 'CENTER', kids: det })] });
    const conteudo = NX.box({ name: 'Conteúdo', dir: 'V', py: 4, grow: { h: 'FILL' }, kids: [NX.box({ name: 'Linha do título', dir: 'H', pl: 8, grow: { h: 'FILL' }, kids: [titulo] }), contexto] });
    const dir = [];
    if (est === 'Hover' && !cel) { for (const r of ['Iniciar foco', 'Reagendar']) { const b = await NX.inst('Botão', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Rótulo': r }); b.name = r; dir.push(b); } }
    const hora = await NX.text(feita ? '10:42' : '14:30', 'Número/P', feita ? 'texto/3' : 'texto/2', { name: 'Hora' });
    dir.push(feita ? NX.box({ name: 'Concluída', dir: 'H', gap: 8, cross: 'CENTER', kids: [await NX.text('feita', 'Número/P', 'texto/3', { name: 'Prefixo' }), hora] }) : hora);
    const lado = NX.box({ name: 'Lado direito', dir: 'H', gap: 8, pl: 12, cross: 'CENTER', kids: dir });
    const row = NX.box({ component: true, name: 'Estado=' + est + ', Plataforma=' + plat, dir: 'H', w: cel ? 358 : 700, minH: cel ? 48 : 44, pr: 12, cross: 'CENTER', radius: 'md', fill: est === 'Hover' ? 'fundo/superficie-2' : null, kids: [calha, numero, conteudo, lado] });
    calha.isExposedInstance = true; elo.isExposedInstance = true;
    if (est === 'Foco') await NX.fx(row, 'Foco');
    comps.push(row);
  }
  const set = NX.variants('Tarefa/Linha', comps, { desc: 'Linha de tarefa presa ao fio, sem caixa. O nó é a caixa de marcar (alvo de 44 × 44). Altura: 44 px no desktop e 48 px no celular; 56 px com a linha de contexto. Empilhe com intervalo zero para o fio emendar; na primeira linha do grupo use Calha Fio=Início e na última, Fio=Fim. Atraso vem em ícone + texto, nunca só em cor. No celular as ações ficam no deslizar e no menu da linha; a variante Hover vale como toque.', grid: { cols: 'Plataforma', rows: 'Estado' } });
  NX.setTextProp(set, 'Título', 'Título', 'Revisar lista 3 de Cálculo II');
  NX.setTextProp(set, 'Número', 'Número', '03');
  NX.setTextProp(set, 'Hora', 'Hora', '14:30');
  NX.setTextProp(set, 'Motivo', 'Motivo', 'vence hoje');
  NX.setTextProp(set, 'Atraso', 'Atraso', 'há 2 dias');
  NX.setTextProp(set, 'Fração', 'Fração', '2 de 5');
  NX.setBoolProp(set, 'Mostrar contexto', 'Contexto', true);
  NX.setBoolProp(set, 'Mostrar número', 'Coluna do número', true);
  NX.setBoolProp(set, 'Mostrar subtarefas', 'Subtarefas', false);
  const pilha = [];
  const ex = [['Feita', '01', 'Enviar relatório semanal do estágio', 'Início', true], ['Agora', '02', 'Revisar lista 3 de Cálculo II', 'Contínuo', true], ['Atrasada', '03', 'Entregar resumo de Física II', 'Contínuo', true], ['Próxima', '04', 'Comprar ingredientes do jantar', 'Fim', false]];
  for (const e of ex) { const i = await NX.inst('Tarefa/Linha', { 'Estado': e[0], 'Plataforma': 'Desktop', 'Número': e[1], 'Título': e[2], 'Mostrar contexto': e[4] }); NX.nested(i, 'Calha', { 'Fio': e[3] }); pilha.push(i); }
  const wrap = NX.box({ name: 'Linha de tarefa', dir: 'V', gap: 32, kids: [set, NX.box({ name: 'Empilhadas', dir: 'V', gap: 8, kids: [await NX.text('Empilhadas, intervalo zero (56 px com contexto, 44 px sem)', 'Legenda', 'texto/3'), NX.box({ name: 'Pilha', dir: 'V', kids: pilha })] })] });
  const bloco = await NX.block(g, 'Linha de tarefa', 'Linhas: Próxima, Agora, Feita, Atrasada, Hover, Foco. Colunas: Desktop (700) e Celular (358). O fio faz parte da linha.', wrap);
  const out = { ok: true, grupo: g.id, bloco: bloco.id, botaoMatriz: gb, tarefa: NX.info(set), alturas: set.children.map(c => c.name + ' → ' + Math.round(c.width) + '×' + Math.round(c.height)), pilha: pilha.map(i => Math.round(i.height)), auditoria: NX.audit(bloco).total, warn: NX.warn.slice() };
  return out;
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
