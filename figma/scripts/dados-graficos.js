// Gráfico/Barras, Gráfico/Linha e Gráfico/Donut (tons neutros; cor só para estado).
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Dados e tempo', 'Gráficos, mapa de calor, Kanban, calendário, agenda e timer. Tons neutros; cor só para estado; números em mono; rótulos só onde importam.', 6);
  NX.dropBlock(g, 'Gráficos');
  const area = (w, h) => { const f = figma.createFrame(); f.name = 'Área do gráfico'; f.fills = []; f.resize(w, h); f.clipsContent = false; return f; };
  const put = (p, n, x, y) => { p.appendChild(n); n.x = Math.round(x); n.y = Math.round(y); return n; };
  const txt = async (s, st, cor, name, w, align) => { const t = await NX.text(s, st, cor, { name, w, align }); if (w == null) t.textAutoResize = 'WIDTH_AND_HEIGHT'; return t; };
  const hline = (w, cor, dash, name) => NX.hair({ len: w, color: cor, dash, name: name || 'Linha de grade' });
  const vline = (h, cor, dash, name) => NX.hair({ dir: 'V', len: h, color: cor, dash, name: name || 'Marcador' });
  const dica = async (s) => { const d = NX.box({ name: 'Dica', dir: 'H', px: 8, py: 4, radius: 'sm', fill: 'fundo/superficie-2', stroke: 'borda/forte', kids: [await NX.text(s, 'Legenda', 'texto/1', { name: 'Conteúdo' })] }); await NX.fx(d, 'Flutuante'); return d; };
  const card = async (titulo, folio, kids) => NX.box({ name: 'Gráfico', dir: 'V', w: 520, p: 16, gap: 16, radius: 'lg', fill: 'fundo/superficie', stroke: 'borda/sutil', kids: [NX.box({ name: 'Cabeçalho', dir: 'H', gap: 8, cross: 'BASELINE', grow: { h: 'FILL' }, kids: [await NX.text(titulo, 'Subtítulo', 'texto/1', { name: 'Título', fillW: true }), await NX.text(folio, 'Número/P', 'texto/2', { name: 'Fólio' })] })].concat(kids) });

  // ---- Barras ----
  const DIAS = ['qua', 'qui', 'sex', 'sáb', 'dom', 'seg', 'ter'], DATAS = ['11/11', '12/11', '13/11', '14/11', '15/11', '16/11', '17/11'], H = [3, 2.5, 0.5, 4, 0, 2.5, 1];
  const hfmt = (v) => (Math.floor(v) + 'h' + (v % 1 ? String(Math.round(v % 1 * 60)).padStart(2, '0') : ''));
  const colunas = async (hover) => {
    const W = 488, B = 164, K = 140 / 4.5, cw = 68, off = 6, a = area(W, 196);
    put(a, hline(W, 'borda/sutil', null, 'Linha de base'), 0, B);
    const meta = B - 3 * K; put(a, hline(W, 'borda/forte', [4, 4], 'Meta'), 0, meta); put(a, await txt('meta 3h', 'Legenda', 'texto/3', 'Rótulo da meta'), W - 44, meta - 18);
    for (let i = 0; i < 7; i++) {
      const x = off + i * cw, hoje = i === 6, sel = hover && i === 1;
      if (H[i] > 0) { const h = Math.round(H[i] * K), r = NX.rect(24, h, hoje ? 'texto/1' : sel ? 'texto/2' : 'texto/3', { name: 'Barra ' + DIAS[i] }); ['topLeftRadius', 'topRightRadius'].forEach(f => r.setBoundVariable(f, NX.mv('raio/sm'))); put(a, r, x + 22, B - h); if (hoje || i === 3) put(a, await txt(hfmt(H[i]), 'Número/P', hoje ? 'texto/1' : 'texto/2', 'Valor ' + DIAS[i], cw, 'CENTER'), x, B - h - 22); }
      put(a, await txt(DIAS[i], hoje ? 'Legenda forte' : 'Legenda', hoje ? 'texto/1' : 'texto/3', 'Dia ' + DIAS[i], cw, 'CENTER'), x, B + 8);
    }
    if (hover) { const d = await dica('qui 12/11 · 2h30 · meta 3h'); put(a, d, off + cw + 34 - Math.round(d.width / 2), B - Math.round(2.5 * K) - 34); }
    return card('Horas de estudo', '15h30 em 7 dias', [a]);
  };
  const CAT = [['Moradia', 850], ['Alimentação', 412.3], ['Transporte', 186], ['Saúde', 62.4], ['Lazer', 45]];
  const brl = (v) => 'R$ ' + v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const horizontal = async () => {
    const rows = [];
    for (const c of CAT) { const r = NX.rect(Math.max(4, Math.round(c[1] / 850 * 232)), 12, 'texto/3', { name: 'Barra ' + c[0] }); ['topRightRadius', 'bottomRightRadius'].forEach(f => r.setBoundVariable(f, NX.mv('raio/sm'))); rows.push(NX.box({ name: 'Categoria ' + c[0], dir: 'H', h: 32, gap: 12, cross: 'CENTER', grow: { h: 'FILL' }, kids: [await NX.text(c[0], 'Corpo pequeno', 'texto/2', { name: 'Categoria', w: 104 }), NX.box({ name: 'Trilho', dir: 'H', w: 232, kids: [r] }), await NX.text(brl(c[1]), 'Número/P', 'texto/1', { name: 'Valor', fillW: true, align: 'RIGHT' })] })); }
    return card('Gastos por categoria', 'novembro até 17/11', [NX.box({ name: 'Linhas', dir: 'V', grow: { h: 'FILL' }, kids: rows })]);
  };
  const barras = await NX.matrix('Gráfico/Barras', { 'Tipo': ['Colunas', 'Horizontal'], 'Estado': ['Padrão', 'Hover ou foco'] }, async (c) => c.Tipo === 'Colunas' ? colunas(c.Estado !== 'Padrão') : horizontal(), { skip: c => c.Tipo === 'Horizontal' && c.Estado !== 'Padrão', desc: 'Barras de uma série, em tons neutros, ponta arredondada de 4 px presa à base. Colunas: até 7 períodos, o de hoje em texto 1 e peso 600 no rótulo; só hoje e o maior valor ganham número; meta em linha tracejada. Horizontal: categorias com valor em mono à direita. Hover mostra a Dica com data e valor. Sempre há a opção de ver como tabela.' });

  // ---- Linha ----
  const REAL = [[1, 2380], [3, 1530], [5, 3130], [8, 2650], [12, 1980], [15, 1460], [17, 1240]], PREV = [[17, 1240], [20, 1050], [25, 620], [30, 380]];
  const linha = async (hover) => {
    const W = 488, X0 = 48, PW = W - X0 - 8, Y0 = 8, PH = 160, a = area(W, 196);
    const X = (d) => X0 + (d - 1) / 29 * PW, Y = (v) => Y0 + PH - v / 3500 * PH;
    for (const v of [0, 1000, 2000, 3000]) { put(a, hline(PW, 'borda/sutil', null, v ? 'Linha de grade' : 'Linha de base'), X0, Math.round(Y(v))); put(a, await txt(v ? (v / 1000) + '.000' : '0', 'Número/P', 'texto/3', 'Eixo ' + v, 40, 'RIGHT'), 0, Math.round(Y(v)) - 9); }
    for (const d of [[1, '01/11'], [17, '17/11'], [30, '30/11']]) { const t = await txt(d[1], 'Número/P', d[0] === 17 ? 'texto/1' : 'texto/3', 'Data ' + d[1]); put(a, t, Math.min(W - t.width, Math.max(X0, X(d[0]) - t.width / 2)), Y0 + PH + 10); }
    const path = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(' ');
    for (const s of [['Saldo', REAL, 'texto/1', null], ['Previsão', PREV, 'texto/2', [4, 4]]]) {
      const svg = figma.createNodeFromSvg('<svg width="' + W + '" height="196" viewBox="0 0 ' + W + ' 196" xmlns="http://www.w3.org/2000/svg"><path d="' + path(s[1]) + '" fill="none" stroke="#000" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>');
      svg.name = 'Série ' + s[0]; svg.fills = []; svg.clipsContent = false; put(a, svg, 0, 0);
      svg.findAll(n => n.type === 'VECTOR').forEach(v => { v.name = 'Traço da série'; v.strokes = [NX.paint(s[2])]; v.strokeWeight = 2; v.setBoundVariable('strokeWeight', NX.mv('traco/fio')); if (s[3]) v.dashPattern = s[3]; });
    }
    const hx = X(17); put(a, vline(PH, 'borda/forte', [2, 4], 'Hoje'), Math.round(hx), Y0); put(a, await txt('hoje', 'Legenda', 'texto/3', 'Rótulo de hoje'), Math.round(hx) + 6, Y0);
    const ponto = (d, v, cor) => { const p = NX.dot(8, cor, { name: 'Ponto' }); p.strokes = [NX.paint('fundo/superficie')]; p.strokeWeight = 2; p.strokeAlign = 'OUTSIDE'; NX.bindStroke(p); put(a, p, X(d) - 4, Y(v) - 4); return p; };
    ponto(17, 1240, 'texto/1'); put(a, await txt('R$ 1.240,00', 'Número/P', 'texto/1', 'Valor de hoje'), X(17) + 8, Y(1240) - 24);
    if (hover) { put(a, vline(PH, 'texto/3', null, 'Mira'), Math.round(X(8)), Y0); ponto(8, 2650, 'texto/1'); const d = await dica('08/11 · R$ 2.650,00'); put(a, d, X(8) + 10, Y(2650) - 36); }
    const leg = async (nome, cor, dash) => NX.box({ name: 'Legenda ' + nome, dir: 'H', gap: 8, cross: 'CENTER', kids: [NX.hair({ len: 24, thick: 2, w: 2, color: cor, dash, name: 'Amostra' }), await NX.text(nome, 'Legenda', 'texto/2', { name: 'Rótulo' })] });
    return card('Saldo de novembro', 'previsão R$ 380,00 em 30/11', [a, NX.box({ name: 'Legenda', dir: 'H', gap: 24, kids: [await leg('saldo real', 'texto/1'), await leg('previsão', 'texto/2', [4, 4])] })]);
  };
  const lin = await NX.matrix('Gráfico/Linha', { 'Estado': ['Padrão', 'Hover ou foco'] }, async (c) => linha(c.Estado !== 'Padrão'), { desc: 'Linha de 2 px num eixo só. Realizado em texto 1, contínuo; previsão em texto 2, tracejada (ainda não aconteceu, como no fio). Hoje marcado por linha fina e rótulo; só o ponto de hoje ganha valor (o fim da previsão já está no fólio). Hover: mira vertical, ponto de 8 px com anel da superfície e Dica. Legenda sempre presente com duas séries.' });

  // ---- Donut ----
  const SEG = [['Estágio', 16, 'texto/1'], ['Estudo', 12, 'texto/3'], ['Casa e lazer', 10, 'borda/sutil']], TOT = 38, D = 140, gap = 0.035;
  const don = figma.createFrame(); don.name = 'Rosca'; don.fills = []; don.resize(D, D); don.clipsContent = false;
  let ang = -Math.PI / 2;
  for (const s of SEG) { const e = figma.createEllipse(); e.name = 'Fatia ' + s[0]; e.resize(D, D); const a1 = ang + 2 * Math.PI * s[1] / TOT; e.arcData = { startingAngle: ang + gap, endingAngle: a1 - gap, innerRadius: (D - 24) / D }; NX.fill(e, s[2]); put(don, e, 0, 0); ang = a1; }
  const centro = NX.box({ name: 'Total', dir: 'V', cross: 'CENTER', kids: [await NX.text('38h', 'Número/G', 'texto/1', { name: 'Valor' }), await NX.text('na semana', 'Legenda', 'texto/3', { name: 'Rótulo' })] });
  put(don, centro, (D - centro.width) / 2, (D - centro.height) / 2);
  const legRows = []; for (const s of SEG) legRows.push(NX.box({ name: 'Item ' + s[0], dir: 'H', gap: 8, cross: 'CENTER', kids: [NX.rect(12, 12, s[2], { radius: 'xs', name: 'Amostra' }), await NX.text(s[0], 'Corpo pequeno', 'texto/1', { name: 'Rótulo', w: 104 }), await NX.text(s[1] + 'h · ' + Math.round(s[1] / TOT * 100) + '%', 'Número/P', 'texto/2', { name: 'Valor' })] }));
  const donut = NX.comp(await card('Semana por área', '38h registradas', [NX.box({ name: 'Conteúdo', dir: 'H', gap: 32, cross: 'CENTER', kids: [don, NX.box({ name: 'Legenda', dir: 'V', gap: 12, kids: legRows })] })]), 'Gráfico/Donut', 'Parte de um todo com até 3 fatias em passos neutros bem distantes (texto 1, texto 3 e o trilho para o resto), separadas por 2 px de folga. Total no centro em Número/G e legenda com valor e porcentagem em mono: a cor nunca é a única pista. Mais de 3 partes: use Gráfico/Barras horizontal.');

  await NX.block(g, 'Gráficos', 'Barras (colunas e horizontal), linha com previsão e donut. Tons neutros, eixos discretos, rótulos só onde importam.', NX.box({ name: 'Conjuntos', dir: 'V', gap: 32, kids: [barras, lin, donut] }));
  return { ok: true, sets: [barras, lin, donut].map(NX.brief), aud: NX.audit(g).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
