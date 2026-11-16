// Página 03 · Dashboard, Busca (Ctrl K) e Captura rápida — Desktop e Celular (Dark).
(async () => { try {
  await NX.go('03'); NX.warn.length = 0;
  ['Dashboard', 'Busca', 'Captura'].forEach(p => NX.limparTelas(p));
  const id = async (n) => (await NX.find('Ícone/' + n)).id;
  const setT = (inst, nome, txt) => { const t = inst.findOne(n => n.type === 'TEXT' && n.name === nome); if (t) t.characters = txt; return inst; };
  const cartao = async (estado, titulo, icon, valor, detalhe) => { const c = await NX.inst('Cartão/Módulo', { 'Estado': estado }); c.name = titulo; setT(c, 'Título', titulo); if (valor) setT(c, 'Valor', valor); if (detalhe) setT(c, 'Detalhe', detalhe); const ic = c.findOne(n => n.type === 'INSTANCE' && n.name === 'Ícone'); if (ic && icon !== 'carteira') ic.swapComponent(await NX.find('Ícone/' + icon)); NX.sz(c, { h: 'FILL' }); return c; };
  const PES = [['Padrão', 'Estudos', 'livro', '12h30', 'de 20h na semana · prova em 4 dias'], ['Padrão', 'Finanças', 'carteira', 'R$ 1.240,00', 'saldo de novembro · previsão R$ 380,00 em 30/11'], ['Padrão', 'Hábitos', 'fogo', '1 de 3', 'hoje · água com 6 dias seguidos']];
  const PRO = [['Padrão', 'Tarefas', 'lista', '12', 'abertas · 3 vencem hoje · 1 atrasada'], ['Padrão', 'Projetos', 'pasta', '60%', 'Site da padaria · entrega em 27/11'], ['Padrão', 'Clientes', 'pessoas', 'R$ 3.200,00', 'a receber em novembro · 4 clientes ativos']];
  const linhaCartoes = async (L) => { const kids = []; for (const x of L) kids.push(await cartao(x[0], x[1], x[2], x[3], x[4])); return kids; };
  const cabD = async (t, f, acao) => NX.box({ name: 'Cabeçalho', dir: 'H', gap: 16, cross: 'MAX', grow: { h: 'FILL' }, kids: [NX.box({ name: 'Títulos', dir: 'V', gap: 4, grow: { h: 'FILL' }, kids: [await NX.text(t, 'Display', 'texto/1', { name: 'Título' }), await NX.text(f, 'Número/P', 'texto/2', { name: 'Fólio' })] }), acao] });
  const botao = async (rot, tipo, icon) => { const p = { 'Tipo': tipo, 'Estado': 'Padrão', 'Rótulo': rot }; if (icon) { p['Mostrar ícone'] = true; p['Ícone'] = await id(icon); } return NX.inst('Botão', p); };
  const area = async (nome, cont, cards, dir) => NX.box({ name: nome, dir: 'V', gap: 8, grow: { h: 'FILL' }, kids: [await NX.secao(nome, cont), NX.box({ name: 'Cartões ' + nome, dir: dir || 'H', gap: 16, grow: { h: 'FILL' }, kids: cards })] });

  const T = {};
  // Dashboard
  const g1 = await NX.inst('Gráfico/Barras', { 'Tipo': 'Colunas', 'Estado': 'Padrão' }), g2 = await NX.inst('Gráfico/Linha', { 'Estado': 'Padrão' }); [g1, g2].forEach(g => NX.sz(g, { h: 'FILL' }));
  T.dd = await NX.desktop('Dashboard / Desktop / Dark / Visão geral', [await cabD('Dashboard', 'terça, 17/11 · 6 módulos no painel', await botao('Personalizar painel', 'Secundário', 'grade')), await area('Pessoal', '3', await linhaCartoes(PES)), await area('Profissional', '3', await linhaCartoes(PRO)), NX.box({ name: 'Gráficos', dir: 'H', gap: 16, grow: { h: 'FILL' }, kids: [g1, g2] })], { ativo: 'Hoje' });
  T.dc = await NX.celular('Dashboard / Celular / Dark / Visão geral', [NX.box({ name: 'Cabeçalho', dir: 'V', gap: 4, kids: [await NX.text('Dashboard', 'Título', 'texto/1', { name: 'Título' }), await NX.text('6 módulos no painel', 'Número/P', 'texto/2', { name: 'Fólio' })] }), await area('Pessoal', '3', await linhaCartoes(PES), 'V'), await area('Profissional', '3', await linhaCartoes(PRO), 'V')], { ativo: 'Mais' });

  // Busca (Ctrl K) sobre o Hoje
  const fundoHoje = async () => { const a = await NX.inst('Agora/Cartão', { 'Plataforma': 'Desktop' }); NX.sz(a, { h: 'FILL' }); return [await cabD('Terça-feira, 17/11', 'Planejado 5h20 de 6h · 2 de 7 feitas', await botao('Monte meu dia', 'Secundário', 'assistente')), a]; };
  const sobre = async (f, painel, x, y) => { const v = await NX.inst('Modal/Véu'); f.appendChild(v); v.layoutPositioning = 'ABSOLUTE'; v.x = 0; v.y = 0; v.resize(f.width, f.height); f.appendChild(painel); painel.layoutPositioning = 'ABSOLUTE'; painel.x = x; painel.y = y; return f; };
  T.bd = await NX.desktop('Busca / Desktop / Dark / Resultados', await fundoHoje(), { ativo: 'Hoje' });
  await sobre(T.bd, await NX.inst('Comando/Paleta', { 'Estado': 'Resultados' }), 400, 96);
  const pal = await NX.inst('Comando/Paleta', { 'Estado': 'Resultados' }); NX.sz(pal, { h: 'FILL' });
  T.bc = await NX.celular('Busca / Celular / Dark / Resultados', [NX.box({ name: 'Cabeçalho', dir: 'V', gap: 4, kids: [await NX.text('Mais', 'Título', 'texto/1', { name: 'Título' }), await NX.text('busca em todos os módulos ligados', 'Corpo pequeno', 'texto/2', { name: 'Fólio' })] }), pal], { ativo: 'Mais' });

  // Captura rápida
  const chips = async () => { const k = []; for (const s of [['Tarefa', 'Não'], ['Nota', 'Não'], ['Gasto', 'Sim'], ['Evento', 'Não'], ['Hábito', 'Não']]) k.push(await NX.inst('Chip', { 'Selecionado': s[1], 'Estado': 'Padrão', 'Rótulo': s[0] })); return NX.box({ name: 'Tipos', dir: 'H', gap: 8, wrap: true, wrapGap: 0, grow: { h: 'FILL' }, kids: k }); };
  const campoCap = async (plat) => { const c = await NX.inst('IA/Campo', { 'Estado': 'Digitando', 'Plataforma': plat }); setT(c, 'Valor', 'gastei 45 no mercado'); NX.sz(c, { h: 'FILL' }); return c; };
  const fech = await NX.inst('Botão/Ícone', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Ícone': await id('fechar') });
  const modal = NX.box({ name: 'Captura rápida', dir: 'V', w: 560, p: 24, gap: 16, radius: 'xl', fill: 'fundo/superficie-2', stroke: 'borda/forte', kids: [NX.box({ name: 'Topo', dir: 'H', gap: 8, cross: 'CENTER', grow: { h: 'FILL' }, kids: [await NX.text('Capturar', 'Título', 'texto/1', { name: 'Título', fillW: true }), fech] }), await campoCap('Desktop'), await chips(), await NX.text('Fale ou escreva do seu jeito. O assistente transforma em tarefa, gasto ou evento e pede sua confirmação.', 'Corpo pequeno', 'texto/2', { name: 'Ajuda', fillW: true })] });
  await NX.fx(modal, 'Modal');
  T.cd = await NX.desktop('Captura / Desktop / Dark / Digitando', await fundoHoje(), { ativo: 'Hoje' });
  await sobre(T.cd, modal, 440, 160);
  const agC = await NX.inst('Agora/Cartão', { 'Plataforma': 'Celular' }); NX.sz(agC, { h: 'FILL' });
  T.cc = await NX.celular('Captura / Celular / Dark / Folha aberta', [NX.box({ name: 'Cabeçalho', dir: 'V', gap: 4, kids: [await NX.text('Terça, 17/11', 'Título', 'texto/1', { name: 'Título' }), await NX.text('5h20 de 6h · 2 de 7 feitas', 'Número/P', 'texto/2', { name: 'Fólio' })] }), agC], { ativo: 'Hoje' });
  const folha = await NX.inst('Modal/Folha inferior'); const cf = folha.findOne(n => n.type === 'INSTANCE' && n.name === 'Campo de captura'); if (cf) { cf.setProperties({ 'Estado': 'Gravando' }); }
  folha.findAll(n => n.type === 'INSTANCE' && n.mainComponent && n.mainComponent.parent && n.mainComponent.parent.name === 'Chip').forEach(ch => { const r = Object.entries(ch.componentProperties).find(([k]) => k.startsWith('Rótulo')); const want = r && r[1].value === 'Gasto' ? 'Sim' : 'Não'; if (ch.componentProperties['Selecionado'].value !== want) ch.setProperties({ 'Selecionado': want }); });
  await sobre(T.cc, folha, 0, 844 - folha.height);

  const P = { dd: [0, 6800], dc: [1520, 6800], bd: [0, 7900], bc: [1520, 7900], cd: [0, 9000], cc: [1520, 9000] };
  Object.keys(P).forEach(k => NX.posicionar(T[k], P[k][0], P[k][1]));
  await NX.rotulo('Dashboard', 0, 6704); await NX.rotulo('Busca · Ctrl K', 0, 7804); await NX.rotulo('Captura rápida', 0, 8904);
  const caps = {}; for (const k of Object.keys(T)) if (['dd', 'bd', 'cc'].includes(k)) caps[k] = (await NX.shot(T[k], 'nucleo2-' + k, { scale: k.endsWith('c') ? 2 : 1 })).arquivo;
  let falhas = 0; Object.values(T).forEach(t => { falhas += NX.contrast(t, 'dark').falhas; });
  return { ok: true, telas: Object.keys(T).length, aud: NX.audit(figma.currentPage).itens, contraste: falhas, caps, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
