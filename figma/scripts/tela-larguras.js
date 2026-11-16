// Larguras intermediárias: exemplos das regras de 768 e 1024 px, feitos a partir das telas de 1440 e 390.
//   Notebook 1024: sidebar recolhida (64), coluna lateral de 300, gaveta do assistente sobreposta com véu; Kanban rola na horizontal.
//   Tablet 768: trilho recolhido (64) e uma coluna; abaixo de 768 vale o layout do celular, com a barra inferior.
// São cópias: rode de novo depois de refazer Hoje, Assistente ou Tarefas. Depois: aplicar-textos → tela-light → auditoria-telas.
(async () => { try {
  NX.warn.length = 0;
  const pg = () => figma.currentPage;
  const origem = (nome) => { const n = pg().children.find(c => c.name === nome); if (!n) throw new Error('tela não encontrada: ' + nome); return n; };
  const limpar = (nomes, rotulos) => { pg().children.filter(n => nomes.some(nm => n.name === nm || n.name === nm.replace('/ Dark /', '/ Light /'))).forEach(n => n.remove()); pg().children.filter(n => rotulos.some(r => n.name === 'Rótulo · ' + r || n.name === 'Rótulo · ' + r + ' · Light')).forEach(n => n.remove()); };
  const recolher = (tela) => { const s = tela.children.find(c => c.name === 'Sidebar'); const at = s.findAll(n => n.type === 'INSTANCE' && n.mainComponent && n.mainComponent.parent && n.mainComponent.parent.name === 'Nav/Item' && n.componentProperties['Estado'] && n.componentProperties['Estado'].value === 'Ativo').map(n => n.name)[0]; s.setProperties({ 'Modo': 'Recolhido' }); if (at) NX.navAtivo(s, at); return s; };
  const nb = (tela) => { const c = origem(tela).clone(); c.name = tela.replace('/ Desktop /', '/ Notebook 1024 /'); c.resize(1024, 768); recolher(c); return c; };
  const T = {};

  await NX.go('03');
  limpar(['Hoje / Notebook 1024 / Dark / Dia cheio', 'Hoje / Tablet 768 / Dark / Dia cheio', 'Assistente / Notebook 1024 / Dark / Com decisão'], ['Larguras · Hoje em 1024 e 768', 'Larguras · Assistente em 1024']);
  T.h1024 = nb('Hoje / Desktop / Dark / Dia cheio');
  const col = T.h1024.findOne(n => n.name === 'Colunas');
  col.children.find(n => n.name === 'Coluna principal').layoutSizingHorizontal = 'FILL';
  const lat = col.children.find(n => n.name === 'Coluna lateral'); lat.layoutSizingHorizontal = 'FIXED'; lat.resize(300, lat.height);
  // 768: a barra inferior do celular não estica (o + é central e fixo), então de 768 em diante vale o trilho recolhido e uma coluna.
  T.h768 = T.h1024.clone(); T.h768.name = 'Hoje / Tablet 768 / Dark / Dia cheio'; T.h768.resize(768, 1024);
  const col7 = T.h768.findOne(n => n.name === 'Colunas'); col7.layoutMode = 'VERTICAL'; col7.itemSpacing = 24; col7.layoutSizingVertical = 'HUG'; col7.children.forEach(k => { k.layoutSizingHorizontal = 'FILL'; k.layoutSizingVertical = 'HUG'; });
  NX.posicionar(T.h1024, 0, 14500); NX.posicionar(T.h768, 1100, 14500); await NX.rotulo('Larguras · Hoje em 1024 e 768', 0, 14404);

  // Assistente abaixo de 1440: a gaveta passa por cima do conteúdo (Gaveta Sobreposta: superfície, borda forte, sombra Modal, véu).
  T.a1024 = nb('Assistente / Desktop / Dark / Com decisão');
  const gav = T.a1024.children.find(n => n.name === 'Gaveta do assistente');
  T.a1024.children.find(n => n.name === 'Conteúdo').layoutSizingHorizontal = 'FILL';
  const veu = await NX.inst('Modal/Véu'); T.a1024.insertChild(T.a1024.children.indexOf(gav), veu); veu.layoutPositioning = 'ABSOLUTE'; veu.x = 0; veu.y = 0; veu.resize(1024, 768);
  gav.layoutPositioning = 'ABSOLUTE'; gav.resize(400, 768); gav.x = 1024 - 400; gav.y = 0;
  NX.fill(gav, 'fundo/superficie'); NX.stroke(gav, 'borda/forte', 1); NX.fx(gav, 'Modal', 'dark');
  NX.posicionar(T.a1024, 0, 15600); await NX.rotulo('Larguras · Assistente em 1024', 0, 15504);

  await NX.go('04');
  limpar(['Tarefas / Notebook 1024 / Dark / Kanban'], ['Larguras · Kanban em 1024']);
  T.k1024 = nb('Tarefas / Desktop / Dark / Kanban');
  NX.posicionar(T.k1024, 0, 11100); await NX.rotulo('Larguras · Kanban em 1024', 0, 11004);

  let falhas = 0; Object.values(T).forEach(t => { falhas += NX.contrast(t, 'dark').falhas; });
  const caps = {}; for (const k of ['h768']) caps[k] = (await NX.shot(T[k], 'larg-' + k, { scale: 0.5 })).arquivo;
  return { ok: true, contraste: falhas, caps, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
