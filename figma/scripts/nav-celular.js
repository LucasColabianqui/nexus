// Nav/Destino, Nav/Barra inferior (celular) e Cabeçalho/Página.
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Navegação e contêineres', '', 5);
  ['Barra inferior', 'Cabeçalho de página'].forEach(t => NX.dropBlock(g, t));
  const id = async (n) => (await NX.find('Ícone/' + n)).id;

  const nd = await NX.matrix('Nav/Destino', { 'Estado': ['Padrão', 'Ativo', 'Foco'] }, async (c) => {
    const at = c.Estado === 'Ativo';
    const ic = await NX.icon('casa', 24, at ? 'texto/1' : 'texto/2'); if (at) NX.iconW(ic, 2);
    const n = NX.box({ name: 'Destino', dir: 'V', w: 78, h: 64, pt: 12, gap: 4, cross: 'CENTER', kids: [ic, await NX.text('Hoje', at ? 'Legenda forte' : 'Legenda', at ? 'texto/1' : 'texto/2', { name: 'Rótulo' })] });
    if (at) { const d = NX.dot(6, 'marca/acento', { name: 'Nó ativo' }); n.appendChild(d); d.layoutPositioning = 'ABSOLUTE'; d.x = 36; d.y = -3; d.constraints = { horizontal: 'CENTER', vertical: 'MIN' }; }
    if (c.Estado === 'Foco') await NX.fx(n, 'Foco');
    return n;
  }, { desc: 'Destino da barra inferior: coluna de 78 × 64 com rótulo sempre visível em 12 px. Ativo = nó cobre de 6 px sobre o fio da barra, ícone com traço mais forte e rótulo em peso 600.' });
  NX.setTextProp(nd, 'Rótulo', 'Rótulo', 'Hoje'); NX.setSwapProp(nd, 'Ícone', 'Ícone', await id('casa'));

  const DEST = [['Hoje', 'casa'], ['Agenda', 'calendario'], null, ['Assistente', 'assistente'], ['Mais', 'grade']];
  const nb = await NX.matrix('Nav/Barra inferior', { 'Ativo': ['Hoje', 'Agenda', 'Assistente', 'Mais'] }, async (c) => {
    const cols = [];
    for (const d of DEST) {
      if (!d) { cols.push(NX.box({ name: 'Vão do +', dir: 'V', w: 78, h: 64 })); continue; }
      const i = await NX.inst('Nav/Destino', { 'Estado': c.Ativo === d[0] ? 'Ativo' : 'Padrão', 'Rótulo': d[0], 'Ícone': await id(d[1]) }); i.name = d[0]; cols.push(i);
    }
    const bar = NX.box({ name: 'Barra', dir: 'V', w: 390, fill: 'fundo/app', kids: [NX.box({ name: 'Destinos', dir: 'H', h: 64, stroke: 'borda/forte', sides: { t: 1 }, grow: { h: 'FILL' }, kids: cols }), NX.box({ name: 'Área segura', dir: 'V', h: 34, grow: { h: 'FILL' } })] });
    const cap = await NX.inst('Botão/Captura', { 'Plataforma': 'Celular', 'Estado': 'Padrão' }); cap.name = 'Capturar';
    const corte = NX.box({ name: 'Nó do +', dir: 'H', w: 64, h: 64, main: 'CENTER', cross: 'CENTER', radius: 'total', fill: 'fundo/app', kids: [cap] });
    bar.appendChild(corte); corte.layoutPositioning = 'ABSOLUTE'; corte.x = 163; corte.y = -12; corte.constraints = { horizontal: 'CENTER', vertical: 'MIN' }; bar.clipsContent = false;
    return bar;
  }, { cols: null, rows: 'Ativo', gap: 48, desc: 'Barra inferior do celular: 64 px + área segura, cinco colunas de 78 px: Hoje, um destino fixável (padrão: Agenda), o + central, Assistente e Mais. A borda de cima é o fio; o + é o nó que o interrompe: círculo cobre de 56 que sobe 8 px, com 4 px de folga no fundo do app. Toque no + abre a folha de captura; toque longo vai para a voz.' });

  const ib = async (icon, name, cel) => { const b = await NX.inst('Botão/Ícone', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Ícone': await id(icon) }); b.name = name; if (cel) { b.resize(48, 48); try { ['width', 'height'].forEach(f => b.setBoundVariable(f, NX.mv('tamanho/linha-celular'))); } catch (x) { NX.warn.push('48 sem variável'); } } return b; };
  const bt = async (r, t, icon) => { const p = { 'Tipo': t, 'Estado': 'Padrão', 'Rótulo': r }; if (icon) { p['Mostrar ícone'] = true; p['Ícone'] = await id(icon); } const b = await NX.inst('Botão', p); b.name = r; return b; };
  const cab = await NX.matrix('Cabeçalho/Página', { 'Plataforma': ['Desktop', 'Celular'], 'Tipo': ['Raiz', 'Interna'] }, async (c) => {
    const cel = c.Plataforma === 'Celular', raiz = c.Tipo === 'Raiz';
    if (!cel) {
      const tit = NX.box({ name: 'Títulos', dir: 'V', gap: 4, grow: { h: 'FILL' }, kids: raiz ? [await NX.text('Tarefas', 'Display', 'texto/1', { name: 'Título' }), await NX.text('12 abertas · 3 vencem hoje', 'Número/P', 'texto/2', { name: 'Fólio' })] : [await NX.text('Projetos', 'Corpo pequeno', 'texto/2', { name: 'Caminho' }), await NX.text('Site da padaria', 'Display', 'texto/1', { name: 'Título' })] });
      const acoes = raiz ? [await bt('Filtros', 'Secundário', 'filtro'), await bt('Nova tarefa', 'Primário', 'mais')] : [await bt('Editar', 'Secundário', 'lapis'), await ib('mais-opcoes', 'Mais opções')];
      const kids = raiz ? [tit] : [await ib('chevron-esquerda', 'Voltar'), tit];
      return NX.box({ name: 'Cabeçalho', dir: 'H', w: 1192, px: 32, py: 24, gap: 16, cross: 'CENTER', kids: kids.concat([NX.box({ name: 'Ações', dir: 'H', gap: 8, cross: 'CENTER', kids: acoes })]) });
    }
    if (raiz) {
      const alertas = NX.box({ name: 'Alertas', dir: 'H', h: 48, px: 12, gap: 4, cross: 'CENTER', radius: 'md', kids: [await NX.icon('sino', 20, 'texto/1'), await NX.text('3', 'Número/P', 'texto/1', { name: 'Contador' })] });
      return NX.box({ name: 'Cabeçalho', dir: 'H', w: 390, h: 56, pl: 16, pr: 4, gap: 4, cross: 'CENTER', kids: [await NX.text('Tarefas', 'Título', 'texto/1', { name: 'Título', fillW: true, lines: 1 }), await ib('busca', 'Buscar', true), alertas] });
    }
    return NX.box({ name: 'Cabeçalho', dir: 'H', w: 390, h: 56, px: 4, gap: 4, cross: 'CENTER', kids: [await ib('chevron-esquerda', 'Voltar', true), await NX.text('Site da padaria', 'Título', 'texto/1', { name: 'Título', fillW: true, lines: 1 }), await ib('mais-opcoes', 'Mais opções', true)] });
  }, { cols: null, rows: ['Plataforma', 'Tipo'], gap: 32, desc: 'Cabeçalho de página. Desktop raiz: o único título Display da tela + fólio em mono, e as ações do contexto à direita (um Primário no máximo). Interna: Voltar, caminho e título. Celular: título em 22 px; na raiz, busca e o sino de Alertas com contador em mono. Os textos são da variante: edite direto na instância.' });

  await NX.block(g, 'Barra inferior', 'Nav/Destino e a barra com cada destino ativo.', NX.box({ name: 'Conjuntos', dir: 'H', gap: 64, kids: [nd, nb] }));
  await NX.block(g, 'Cabeçalho de página', 'Raiz e Interna, em Desktop (1192, ao lado da sidebar) e Celular (390).', cab);
  return { ok: true, sets: [nd, nb, cab].map(NX.brief), aud: NX.audit(g).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
