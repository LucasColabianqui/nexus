// Chip, Tag, Prioridade, Avatar, Segmentado/Item, Segmentado, Abas/Item e Abas.
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Formulário e ações', '', 2);
  ['Chips e etiquetas', 'Avatar', 'Segmentado e abas'].forEach(t => NX.dropBlock(g, t));
  const EST = ['Padrão', 'Hover', 'Foco', 'Desabilitado'];
  const id = async (n) => (await NX.find('Ícone/' + n)).id;

  const chip = await NX.matrix('Chip', { 'Selecionado': ['Não', 'Sim'], 'Estado': EST }, async (c) => {
    const on = c.Selecionado === 'Sim', dis = c.Estado === 'Desabilitado', hov = c.Estado === 'Hover';
    const tx = dis ? 'texto/3' : (on || hov) ? 'texto/1' : 'texto/2';
    const kids = [];
    if (on) { const v = await NX.icon('visto', 16, tx); v.name = 'Visto'; kids.push(v); }
    kids.push(await NX.icon('nota', 16, tx));
    kids.push(await NX.text('Tarefa', on ? 'Rótulo' : 'Rótulo médio', tx, { name: 'Rótulo' }));
    kids.push(await NX.text('12', 'Número/P', dis ? 'texto/3' : 'texto/2', { name: 'Contagem' }));
    const pill = NX.box({ name: 'Pílula', dir: 'H', h: 32, px: 12, gap: 4, cross: 'CENTER', radius: 'total', fill: on ? (hov ? 'borda/sutil' : 'fundo/superficie-2') : (hov ? 'fundo/superficie' : null), stroke: on ? (dis ? null : 'texto/2') : (dis ? 'borda/sutil' : hov ? 'texto/3' : 'borda/forte'), kids });
    if (c.Estado === 'Foco') await NX.fx(pill, 'Foco');
    return NX.box({ name: 'Chip', dir: 'H', h: 44, cross: 'CENTER', kids: [pill] });
  }, { desc: 'Filtro e escolha de tipo (filtros de Tarefas, tipos na captura: tarefa, nota, gasto, evento). Pílula de 32 dentro de alvo de 44. Selecionado = superfície 2, visto e peso 600, sem cor. Contagem em mono, opcional.' });
  NX.setTextProp(chip, 'Rótulo', 'Rótulo', 'Tarefa'); NX.setTextProp(chip, 'Contagem', 'Contagem', '12');
  NX.setBoolProp(chip, 'Mostrar ícone', 'Ícone', false); NX.setBoolProp(chip, 'Mostrar contagem', 'Contagem', false);
  NX.setSwapProp(chip, 'Ícone', 'Ícone', await id('nota'));

  const TOM = { 'Neutro': ['texto/2', 'fundo/superficie-2', 'etiqueta'], 'Sucesso': ['estado/sucesso', 'estado/sucesso-sutil', 'sucesso'], 'Alerta': ['estado/alerta', 'estado/alerta-sutil', 'alerta'], 'Perigo': ['estado/perigo', 'estado/perigo-sutil', 'erro'], 'Info': ['estado/info', 'estado/info-sutil', 'info'] };
  const tag = await NX.matrix('Tag', { 'Tom': Object.keys(TOM) }, async (c) => { const t = TOM[c.Tom]; return NX.box({ name: 'Tag', dir: 'H', h: 24, px: 8, gap: 4, cross: 'CENTER', radius: 'sm', fill: t[1], kids: [await NX.icon(t[2], 16, t[0]), await NX.text('Status', 'Legenda', t[0], { name: 'Rótulo' })] }); }, { desc: 'Etiqueta de estado, não clicável, 24 px. Cada tom tem ícone de forma própria (triângulo = alerta, octógono = perigo, círculo com visto = sucesso, círculo com i = info) e o texto diz o estado. Fundo tingido só aqui e em avisos, nunca em linha de lista.' });
  NX.setTextProp(tag, 'Rótulo', 'Rótulo', 'Status');

  const NIV = { 'Baixa': 1, 'Média': 2, 'Alta': 3, 'Urgente': 3 };
  const pri = await NX.matrix('Prioridade', { 'Nível': Object.keys(NIV) }, async (c) => {
    const urg = c['Nível'] === 'Urgente', cor = urg ? 'estado/perigo' : 'texto/2';
    const kids = urg ? [await NX.icon('alerta', 16, cor)] : [NX.box({ name: 'Barras', dir: 'H', gap: 2, cross: 'MAX', kids: [6, 10, 14].map((h, i) => NX.rect(4, h, i < NIV[c['Nível']] ? 'texto/2' : 'borda/forte', { radius: 'xs', name: 'Barra ' + (i + 1) })) })];
    kids.push(await NX.text(c['Nível'], 'Corpo pequeno', cor, { name: 'Nível' }));
    return NX.box({ name: 'Prioridade', dir: 'H', h: 24, gap: 4, cross: 'CENTER', kids });
  }, { desc: 'Prioridade em barras (1, 2 ou 3 cheias) + o nome do nível. Só Urgente usa cor de perigo, e troca as barras pelo triângulo de alerta. O nome do nível sempre aparece.' });

  const av = await NX.matrix('Avatar', { 'Tipo': ['Iniciais', 'Ícone'], 'Tamanho': ['24', '32', '44'] }, async (c) => {
    const d = +c.Tamanho, kid = c.Tipo === 'Iniciais' ? await NX.text('AP', { 24: 'Legenda', 32: 'Rótulo', 44: 'Subtítulo' }[d], 'texto/1', { name: 'Iniciais' }) : await NX.icon('pessoa', { 24: 16, 32: 20, 44: 24 }[d], 'texto/2');
    return NX.box({ name: 'Avatar', dir: 'H', w: d, h: d, main: 'CENTER', cross: 'CENTER', radius: 'total', fill: 'fundo/superficie-2', stroke: 'borda/sutil', kids: [kid] });
  }, { desc: 'Pessoa ou cliente: iniciais em neutro (sem cor por pessoa) ou ícone quando não há nome. 24 em listas densas, 32 em linhas, 44 em fichas e no cabeçalho. Foto, quando houver, entra como preenchimento de imagem.' });
  NX.setTextProp(av, 'Iniciais', 'Iniciais', 'AP');

  const si = await NX.matrix('Segmentado/Item', { 'Selecionado': ['Não', 'Sim'], 'Estado': EST }, async (c) => {
    const on = c.Selecionado === 'Sim', dis = c.Estado === 'Desabilitado', hov = c.Estado === 'Hover';
    const n = NX.box({ name: 'Item', dir: 'H', h: 40, px: 16, main: 'CENTER', cross: 'CENTER', radius: 'sm', fill: on ? 'fundo/app' : hov ? 'borda/sutil' : null, stroke: on ? 'borda/forte' : null, kids: [await NX.text('Semana', on ? 'Rótulo' : 'Rótulo médio', dis ? 'texto/3' : (on || hov) ? 'texto/1' : 'texto/2', { name: 'Rótulo' })] });
    if (c.Estado === 'Foco') await NX.fx(n, 'Foco');
    return n;
  }, { desc: 'Item do Segmentado. 40 px dentro do contêiner de 44: a área de toque inclui o respiro de 2 px. Selecionado = fundo do app, borda forte e peso 600.' });
  NX.setTextProp(si, 'Rótulo', 'Rótulo', 'Semana');
  const segItems = [];
  for (const s of [['Dia', 'Não'], ['Semana', 'Sim'], ['Mês', 'Não']]) { const i = await NX.inst('Segmentado/Item', { 'Selecionado': s[1], 'Estado': 'Padrão', 'Rótulo': s[0] }); NX.sz(i, { v: 'FILL' }); segItems.push(i); }
  const seg = NX.comp(NX.box({ name: 'Segmentado', dir: 'H', h: 44, p: 2, gap: 2, cross: 'CENTER', radius: 'md', fill: 'fundo/superficie-2', kids: segItems }), 'Segmentado', 'Troca de vista no mesmo conteúdo, 2 a 4 opções (Dia, Semana, Mês). Para trocar de conteúdo, use Abas. Setas do teclado movem a seleção.');
  segItems.forEach(i => { i.isExposedInstance = true; });

  const ai = await NX.matrix('Abas/Item', { 'Selecionada': ['Não', 'Sim'], 'Estado': EST }, async (c) => {
    const on = c.Selecionada === 'Sim', dis = c.Estado === 'Desabilitado', hov = c.Estado === 'Hover';
    const n = NX.box({ name: 'Aba', dir: 'H', h: 44, px: 12, gap: 8, cross: 'CENTER', fill: hov ? 'fundo/superficie' : null, stroke: on ? (dis ? 'texto/3' : 'texto/1') : null, strokeW: 2, sides: on ? { b: 2 } : null, kids: [await NX.text('Kanban', on ? 'Rótulo' : 'Rótulo médio', dis ? 'texto/3' : (on || hov) ? 'texto/1' : 'texto/2', { name: 'Rótulo' }), await NX.text('12', 'Número/P', 'texto/3', { name: 'Contagem' })] });
    if (c.Estado === 'Foco') await NX.fx(n, 'Foco');
    return n;
  }, { desc: 'Aba de 44 px. Selecionada = peso 600 e traço de 2 px em texto 1 embaixo (forma e peso, nunca cobre). Contagem em mono, opcional.' });
  NX.setTextProp(ai, 'Rótulo', 'Rótulo', 'Kanban'); NX.setTextProp(ai, 'Contagem', 'Contagem', '12'); NX.setBoolProp(ai, 'Mostrar contagem', 'Contagem', false);
  const tabs = [];
  for (const s of [['Hoje', 'Sim'], ['Kanban', 'Não'], ['Calendário', 'Não'], ['Lista', 'Não']]) { const i = await NX.inst('Abas/Item', { 'Selecionada': s[1], 'Estado': 'Padrão', 'Rótulo': s[0] }); tabs.push(i); }
  const abas = NX.comp(NX.box({ name: 'Abas', dir: 'V', w: 640, kids: [NX.box({ name: 'Itens', dir: 'H', gap: 4, kids: tabs }), NX.hair({ name: 'Fio' })] }), 'Abas', 'Troca de conteúdo dentro de um módulo (Tarefas: Hoje, Kanban, Calendário, Lista). Fio de 1 px sob a barra; a aba ativa leva o traço de 2 px. Com mais abas que a largura, a barra rola na horizontal.');
  tabs.forEach(i => { i.isExposedInstance = true; });

  const chipsEx = []; for (const s of [['Tarefa', 'Sim'], ['Nota', 'Não'], ['Gasto', 'Não'], ['Evento', 'Não'], ['Hábito', 'Não']]) chipsEx.push(await NX.inst('Chip', { 'Selecionado': s[1], 'Estado': 'Padrão', 'Rótulo': s[0] }));
  const tagsEx = []; for (const s of [['Neutro', 'Rascunho'], ['Sucesso', 'Concluída'], ['Alerta', 'Vence hoje'], ['Perigo', 'Atrasada'], ['Info', 'Sincronizado']]) tagsEx.push(await NX.inst('Tag', { 'Tom': s[0], 'Rótulo': s[1] }));
  const ex = NX.box({ name: 'Em uso', dir: 'V', gap: 16, kids: [await NX.text('Em uso: tipos na captura e estados reais', 'Legenda', 'texto/3'), NX.box({ name: 'Chips', dir: 'H', gap: 8, cross: 'CENTER', kids: chipsEx }), NX.box({ name: 'Tags', dir: 'H', gap: 8, cross: 'CENTER', kids: tagsEx })] });
  await NX.block(g, 'Chips e etiquetas', 'Chip (filtro e tipo, clicável), Tag (estado, não clicável) e Prioridade.', NX.box({ name: 'Conteúdo', dir: 'V', gap: 32, kids: [NX.box({ name: 'Conjuntos', dir: 'H', gap: 64, kids: [chip, tag, pri] }), ex] }));
  await NX.block(g, 'Avatar', 'Iniciais ou ícone, em 24, 32 e 44.', av);
  await NX.block(g, 'Segmentado e abas', 'Segmentado troca a vista do mesmo conteúdo; Abas trocam o conteúdo.', NX.box({ name: 'Conjuntos', dir: 'H', gap: 64, kids: [NX.box({ name: 'Segmentado', dir: 'V', gap: 24, kids: [si, seg] }), NX.box({ name: 'Abas', dir: 'V', gap: 24, kids: [ai, abas] })] }));
  return { ok: true, sets: [chip, tag, pri, av, si, seg, ai, abas].map(NX.brief), aud: NX.audit(g).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
