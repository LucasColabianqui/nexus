// Página 04 · Tarefas: Kanban (Desktop, Celular, + Light), Calendário do mês (Desktop) e Detalhe (Desktop e Celular).
(async () => { try {
  await NX.go('04'); NX.warn.length = 0;
  NX.limparTelas('Tarefas');
  const id = async (n) => (await NX.find('Ícone/' + n)).id;
  const prop = (i, nome) => { const e = Object.entries(i.componentProperties).find(([k]) => k.split('#')[0] === nome); return e ? e[1].value : null; };
  const filhos = (inst, set) => inst.findAll(n => n.type === 'INSTANCE' && n.mainComponent && n.mainComponent.parent && n.mainComponent.parent.name === set);
  const botao = async (rot, tipo, icon) => { const p = { 'Tipo': tipo, 'Estado': 'Padrão', 'Rótulo': rot }; if (icon) { p['Mostrar ícone'] = true; p['Ícone'] = await id(icon); } const b = await NX.inst('Botão', p); b.name = rot; return b; };
  // No Detalhe, a ação principal é a da tarefa aberta (Iniciar foco); Nova tarefa desce para Secundário.
  const cab = async (folio, tipoNova = 'Primário') => NX.box({ name: 'Cabeçalho', dir: 'H', gap: 16, cross: 'MAX', grow: { h: 'FILL' }, kids: [NX.box({ name: 'Títulos', dir: 'V', gap: 4, grow: { h: 'FILL' }, kids: [await NX.text('Tarefas', 'Display', 'texto/1', { name: 'Título' }), await NX.text(folio, 'Número/P', 'texto/2', { name: 'Fólio' })] }), NX.box({ name: 'Ações', dir: 'H', gap: 8, kids: [await botao('Vistas salvas', 'Secundário', 'chevron-baixo'), await botao('Nova tarefa', tipoNova, 'mais')] })] });
  const abas = async (sel) => { const a = await NX.inst('Abas'); filhos(a, 'Abas/Item').forEach(i => { const w = prop(i, 'Rótulo') === sel ? 'Sim' : 'Não'; if (prop(i, 'Selecionada') !== w) i.setProperties({ 'Selecionada': w }); }); NX.sz(a, { h: 'FILL' }); return a; };
  const filtros = async () => { const kids = []; for (const c of [['Projeto: Site da padaria', 'Sim'], ['Status', 'Não'], ['Prioridade', 'Não'], ['Área', 'Não'], ['Prazo: esta semana', 'Sim']]) kids.push(await NX.inst('Chip', { 'Selecionado': c[1], 'Estado': 'Padrão', 'Rótulo': c[0] })); kids.push(await botao('Limpar filtros', 'Texto')); return NX.box({ name: 'Filtros', dir: 'H', gap: 8, cross: 'CENTER', kids }); };
  const FOLIO = '12 abertas · 3 vencem hoje · 1 atrasada';

  // Kanban
  const kanbanD = async () => { const cols = []; for (const e of ['Pendente', 'Em andamento', 'Concluída']) cols.push(await NX.inst('Kanban/Coluna', { 'Etapa': e })); return NX.desktop('Tarefas / Desktop / Dark / Kanban', [await cab(FOLIO), await abas('Kanban'), await filtros(), NX.box({ name: 'Quadro Kanban', dir: 'H', gap: 16, kids: cols })], { ativo: 'Tarefas' }); };
  const kanbanC = async () => {
    const seg = await NX.inst('Segmentado'); const its = filhos(seg, 'Segmentado/Item'); ['Pendente', 'Em andamento', 'Concluída'].forEach((t, k) => { if (its[k]) its[k].setProperties(Object.assign({ 'Selecionado': k === 1 ? 'Sim' : 'Não' }, Object.fromEntries(Object.keys(its[k].componentProperties).filter(x => x.startsWith('Rótulo')).map(x => [x, t])))); its[k] && NX.sz(its[k], { h: 'FILL' }); }); NX.sz(seg, { h: 'FILL' });
    its.forEach(i => { i.layoutSizingHorizontal = 'FILL'; });
    const col = await NX.inst('Kanban/Coluna', { 'Etapa': 'Em andamento' }); NX.sz(col, { h: 'FILL' });
    const busca = await NX.inst('Botão/Ícone', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Ícone': await id('busca') }); busca.name = 'Buscar';
    const head = NX.box({ name: 'Cabeçalho', dir: 'H', gap: 8, cross: 'CENTER', grow: { h: 'FILL' }, kids: [NX.box({ name: 'Títulos', dir: 'V', gap: 4, grow: { h: 'FILL' }, kids: [await NX.text('Tarefas', 'Título', 'texto/1', { name: 'Título' }), await NX.text(FOLIO, 'Número/P', 'texto/2', { name: 'Fólio' })] }), busca] });
    return NX.celular('Tarefas / Celular / Dark / Kanban', [head, seg, col], { ativo: 'Mais' });
  };

  // Calendário do mês (novembro de 2026, semana começando na segunda)
  const EVS = { 3: [['09:00', 'Entrega do wireframe']], 10: [['10:00', 'Briefing com a Ana Paula']], 12: [['14:00', 'Assinar contrato']], 17: [['14:30', 'Reunião com a Ana'], ['16:00', 'Plantão de Cálculo']], 18: [['09:00', 'Texto da seção Sobre']], 19: [['18:00', 'Fotos dos produtos']], 21: [['08:00', 'Prova de Física II']], 25: [['15:00', 'Apresentar layout'], ['19:00', 'Grupo de estudos']], 27: [['10:00', 'Publicar o site']] };
  const calendario = async () => {
    const semanas = []; const ini = new Date(2026, 9, 26);
    for (let w = 0; w < 6; w++) { const dias = []; for (let k = 0; k < 7; k++) { const d = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() + w * 7 + k), fora = d.getMonth() !== 10, n = d.getDate(); const est = fora ? 'Fora do mês' : n === 17 ? 'Hoje' : n === 18 ? 'Selecionada' : 'Padrão'; const c = await NX.inst('Calendário/Célula', { 'Estado': est, 'Plataforma': 'Desktop' }); c.name = String(n).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'); const dia = c.findOne(x => x.type === 'TEXT' && x.name === 'Dia'); if (dia) dia.characters = String(n); if (!fora) { const ev = EVS[n] || [], fs = c.findAll(x => x.name === 'Evento'); fs.forEach((f, j) => { if (j < ev.length) { const h = f.findOne(x => x.name === 'Hora'), t = f.findOne(x => x.name === 'Título'); if (h) h.characters = ev[j][0]; if (t) t.characters = ev[j][1]; } else f.visible = false; }); const m = c.findOne(x => x.name === 'Mais'); if (m) m.visible = false; } dias.push(c); } semanas.push(NX.box({ name: 'Semana ' + (w + 1), dir: 'H', kids: dias })); }
    const cabSem = NX.box({ name: 'Dias da semana', dir: 'H', kids: await Promise.all(['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map(async s => NX.box({ name: s, dir: 'H', w: 160, pl: 8, pb: 8, kids: [await NX.text(s, 'Legenda', 'texto/3', { name: 'Dia da semana' })] }))) });
    const mes = NX.box({ name: 'Mês', dir: 'H', gap: 8, cross: 'CENTER', kids: [await NX.inst('Botão/Ícone', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Ícone': await id('chevron-esquerda') }), await NX.text('novembro de 2026', 'Subtítulo', 'texto/1', { name: 'Mês atual' }), await NX.inst('Botão/Ícone', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Ícone': await id('chevron-direita') }), await botao('Hoje', 'Secundário')] });
    return NX.desktop('Tarefas / Desktop / Dark / Calendário', [await cab(FOLIO), await abas('Calendário'), mes, NX.box({ name: 'Grade do mês', dir: 'V', stroke: 'borda/sutil', sides: { t: 1, l: 1 }, kids: [cabSem].concat(semanas) })], { ativo: 'Tarefas' });
  };

  // Detalhe da tarefa
  const detalhe = async (plat) => {
    const cel = plat === 'Celular';
    const passos = [await NX.secao('Passos', '2 de 4')]; for (const p of [['Ler o briefing da Ana Paula', 'Sim'], ['Rascunhar 3 parágrafos', 'Sim'], ['Revisar o tom com a Ana', 'Não'], ['Publicar no site', 'Não']]) passos.push(await NX.inst('Checkbox', { 'Marcado': p[1], 'Estado': 'Padrão', 'Rótulo': p[0] }));
    const quando = [await NX.secao('Quando e onde'), await NX.linhaLista(plat, 'Qua 18/11 · 09:00–10:30', 'bloco de foco na Agenda', null, 'calendario', true), await NX.linhaLista(plat, 'Café da biblioteca central', 'onde você rende melhor pela manhã', null, 'alvo', true)];
    const prev = NX.box({ name: 'Previsão de entrega', dir: 'V', gap: 4, p: 16, radius: 'lg', fill: 'fundo/superficie', stroke: 'borda/sutil', grow: { h: 'FILL' }, kids: [await NX.text('Previsão de entrega', 'Rótulo', 'texto/2', { name: 'Rótulo' }), await NX.text('provável 18/11 · pode ir até 22/11', 'Número/M', 'texto/1', { name: 'Previsão' }), await NX.text('Com base em 3 tarefas parecidas e no seu ritmo das últimas 2 semanas.', 'Corpo pequeno', 'texto/2', { name: 'Explicação', fillW: true })] });
    const atraso = await NX.inst('Tag', { 'Tom': 'Perigo', 'Rótulo': 'atrasada há 2 dias' }), pri = await NX.inst('Prioridade', { 'Nível': 'Alta' }), elo = await NX.inst('Elo', { 'Rótulo': 'Site da padaria' });
    const topo = NX.box({ name: 'Topo do detalhe', dir: 'V', gap: 8, grow: { h: 'FILL' }, kids: [await NX.text('Texto da seção Sobre', 'Título', 'texto/1', { name: 'Título da tarefa', fillW: true }), NX.box({ name: 'Metadados', dir: 'H', gap: 12, cross: 'CENTER', wrap: true, wrapGap: 8, grow: { h: 'FILL' }, kids: [elo, atraso, pri] })] });
    const acoes = NX.box({ name: 'Ações', dir: 'H', gap: 8, cross: 'CENTER', kids: [await botao('Iniciar foco', 'Primário', 'tocar'), await botao('Reagendar', 'Secundário', 'calendario')] });
    const corpo = [topo, acoes, prev, NX.box({ name: 'Passos', dir: 'V', grow: { h: 'FILL' }, kids: passos }), NX.box({ name: 'Quando e onde', dir: 'V', grow: { h: 'FILL' }, kids: quando })];
    if (cel) { const voltar = await NX.inst('Botão/Ícone', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Ícone': await id('chevron-esquerda') }); voltar.name = 'Voltar'; const mais = await NX.inst('Botão/Ícone', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Ícone': await id('mais-opcoes') }); mais.name = 'Mais opções'; return NX.celular('Tarefas / Celular / Dark / Detalhe', [NX.box({ name: 'Barra da página', dir: 'H', main: 'SPACE_BETWEEN', cross: 'CENTER', grow: { h: 'FILL' }, kids: [voltar, mais] })].concat(corpo), { ativo: 'Mais' }); }
    const lista = [await NX.secao('Site da padaria', '5')]; for (const t of [['Texto da seção Sobre', 'atrasada · 15/11', 'Selecionada'], ['Paleta e tipografia', 'em andamento · 18/11', 'Padrão'], ['Levantar fotos dos produtos', 'pendente · 19/11', 'Padrão'], ['Orçamento de hospedagem', 'pendente · 21/11', 'Padrão'], ['Wireframe da página inicial', 'pendente · 18/11', 'Padrão']]) { const l = await NX.inst('Lista/Linha', { 'Estado': t[2], 'Plataforma': 'Desktop', 'Título': t[0], 'Descrição': t[1], 'Mostrar valor': false, 'Ícone': await id('lista') }); NX.sz(l, { h: 'FILL' }); lista.push(l); }
    return NX.desktop('Tarefas / Desktop / Dark / Detalhe', [await cab(FOLIO, 'Secundário'), NX.box({ name: 'Lista e detalhe', dir: 'H', gap: 32, grow: { h: 'FILL', v: 'FILL' }, kids: [NX.box({ name: 'Lista', dir: 'V', w: 456, kids: lista }), NX.box({ name: 'Detalhe', dir: 'V', gap: 24, p: 24, radius: 'lg', fill: 'fundo/superficie', stroke: 'borda/sutil', grow: { h: 'FILL' }, kids: corpo })] })], { ativo: 'Tarefas' });
  };

  const T = {};
  T.kd = NX.posicionar(await kanbanD(), 0, 0); T.kc = NX.posicionar(await kanbanC(), 1520, 0);
  T.kdl = T.kd.clone(); T.kdl.name = 'Tarefas / Desktop / Light / Kanban'; await NX.applyTheme(T.kdl, 'light'); NX.posicionar(T.kdl, 2040, 0);
  T.kcl = T.kc.clone(); T.kcl.name = 'Tarefas / Celular / Light / Kanban'; await NX.applyTheme(T.kcl, 'light'); NX.posicionar(T.kcl, 3560, 0);
  T.cal = NX.posicionar(await calendario(), 0, 1100);
  T.dd = NX.posicionar(await detalhe('Desktop'), 0, 2200); T.dc = NX.posicionar(await detalhe('Celular'), 1520, 2200);
  await NX.rotulo('Tarefas · Kanban', 0, -96); await NX.rotulo('Tarefas · Light', 2040, -96); await NX.rotulo('Tarefas · Calendário do mês', 0, 1004); await NX.rotulo('Tarefas · Detalhe', 0, 2104);
  const caps = {}; for (const k of ['kd', 'kc', 'cal', 'dd', 'dc']) caps[k] = (await NX.shot(T[k], 'tarefas-' + k, { scale: k.endsWith('c') ? 2 : 1 })).arquivo;
  return { ok: true, telas: Object.keys(T).length, aud: NX.audit(figma.currentPage).total, contraste: { kd: NX.contrast(T.kd, 'dark').falhas, kdl: NX.contrast(T.kdl, 'light').falhas, cal: NX.contrast(T.cal, 'dark').falhas, dd: NX.contrast(T.dd, 'dark').falhas, dc: NX.contrast(T.dc, 'dark').falhas }, caps, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
