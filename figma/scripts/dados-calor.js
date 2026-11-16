// Calor/Célula e Mapa de calor (Hábitos): escala de um matiz, neutra, legenda em texto.
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Dados e tempo', '', 6);
  NX.dropBlock(g, 'Mapa de calor');
  const FUNDO = [null, 'fundo/superficie-2', 'texto/3', 'texto/1'], TEXTO = ['texto/3', 'texto/2', 'fundo/app', 'fundo/app'];
  const cel = await NX.matrix('Calor/Célula', { 'Nível': ['0', '1', '2', '3'], 'Tamanho': ['Com número', 'Compacta'] }, async (c) => {
    const n = +c['Nível'], num = c.Tamanho === 'Com número', d = num ? 28 : 12;
    const f = NX.box({ name: 'Célula', dir: 'H', w: d, main: 'CENTER', cross: 'CENTER', radius: num ? 'sm' : 'xs', fill: FUNDO[n], stroke: n ? null : 'borda/sutil', kids: num ? [await NX.text('17', 'Número/P', TEXTO[n], { name: 'Dia' })] : [] });
    f.resize(d, d); f.counterAxisSizingMode = 'FIXED';
    let hoje;
    if (num) { hoje = NX.dot(6, 'marca/acento', { name: 'Hoje' }); f.appendChild(hoje); hoje.layoutPositioning = 'ABSOLUTE'; hoje.x = 20; hoje.y = 2; }
    else { hoje = figma.createFrame(); hoje.name = 'Hoje'; hoje.fills = []; f.appendChild(hoje); hoje.layoutPositioning = 'ABSOLUTE'; hoje.x = -2; hoje.y = -2; hoje.resize(16, 16); NX.stroke(hoje, 'marca/acento', 2); NX.radius(hoje, 'sm'); }
    hoje.constraints = { horizontal: 'MAX', vertical: 'MIN' };
    return f;
  }, { desc: 'Célula do mapa de calor de Hábitos. Nível 0 não fez (só contorno), 1 versão mínima, 2 feito, 3 além da meta: um matiz só, do claro ao escuro, sempre com legenda em texto. Com número (28 px) traz o dia do mês; Compacta (12 px) serve para 6 meses e 1 ano. Hoje = nó cobre de 6 px (ou anel cobre na compacta).' });
  NX.setTextProp(cel, 'Dia', 'Dia', '17'); NX.setBoolProp(cel, 'Hoje', 'Hoje', false);

  // dados determinísticos: hábito "Ler 20 min", terminando em ter 17/11/2026
  let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const nivel = (dt) => { const fds = dt.getDay() === 0 || dt.getDay() === 6, r = rnd(); if (r < (fds ? 0.35 : 0.15)) return 0; if (r < (fds ? 0.6 : 0.35)) return 1; if (r < 0.88) return 2; return 3; };
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const hoje = new Date(2026, 10, 17);
  const mapa = async (semanas, num) => {
    const d = num ? 28 : 12, gap = num ? 4 : 2, start = new Date(2026, 10, 16 - 7 * (semanas - 1));
    const cols = [], meses = [];
    for (let w = 0; w < semanas; w++) {
      const cells = [];
      for (let k = 0; k < 7; k++) {
        const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + k);
        if (dt > hoje) { const v = figma.createFrame(); v.name = 'Futuro'; v.fills = []; v.resize(d, d); cells.push(v); continue; }
        const isH = dt.getTime() === hoje.getTime();
        const p = { 'Nível': String(isH ? 2 : nivel(dt)), 'Tamanho': num ? 'Com número' : 'Compacta', 'Hoje': isH }; if (num) p['Dia'] = String(dt.getDate());
        const i = await NX.inst('Calor/Célula', p); i.name = String(dt.getDate()).padStart(2, '0') + '/' + String(dt.getMonth() + 1).padStart(2, '0'); cells.push(i);
        if (dt.getDate() === 1) meses.push([w, MES[dt.getMonth()]]);
      }
      cols.push(NX.box({ name: 'Semana ' + (w + 1), dir: 'V', gap, kids: cells }));
    }
    const topo = figma.createFrame(); topo.name = 'Meses'; topo.fills = []; topo.resize(semanas * (d + gap), 16); topo.clipsContent = false;
    for (const m of meses) { const t = await NX.text(m[1], 'Legenda', 'texto/3', { name: 'Mês ' + m[1] }); t.textAutoResize = 'WIDTH_AND_HEIGHT'; topo.appendChild(t); t.x = m[0] * (d + gap); t.y = 0; }
    const dias = NX.box({ name: 'Dias da semana', dir: 'V', gap, w: 28, kids: await Promise.all(['seg', '', 'qua', '', 'sex', '', ''].map(async (s, i) => { const b = NX.box({ name: 'Fileira ' + (i + 1), dir: 'H', h: d, cross: 'CENTER', kids: s ? [await NX.text(s, 'Legenda', 'texto/3', { name: 'Dia ' + s })] : [] }); return b; })) });
    const grade = NX.box({ name: 'Grade', dir: 'H', gap, kids: cols });
    const leg = [];
    for (const l of [['0', 'não fez'], ['1', 'versão mínima'], ['2', 'feito'], ['3', 'além da meta']]) leg.push(NX.box({ name: 'Item ' + l[1], dir: 'H', gap: 4, cross: 'CENTER', kids: [await NX.inst('Calor/Célula', { 'Nível': l[0], 'Tamanho': 'Compacta' }), await NX.text(l[1], 'Legenda', 'texto/2', { name: 'Rótulo' })] }));
    const resumo = await NX.text('sequência atual 6 dias · melhor 21 · constância 30 dias 73%', 'Número/P', 'texto/2', { name: 'Resumo' });
    return NX.box({ name: 'Mapa', dir: 'V', gap: 8, kids: [NX.box({ name: 'Cabeça', dir: 'H', gap: 4, kids: [NX.box({ name: 'Recuo', dir: 'H', w: 28 }), topo] }), NX.box({ name: 'Corpo', dir: 'H', gap: 4, kids: [dias, grade] }), NX.box({ name: 'Legenda', dir: 'H', gap: 16, pt: 8, kids: leg }), resumo] });
  };
  const comps = [NX.comp(await mapa(13, true), 'Período=3 meses'), NX.comp(await mapa(26, false), 'Período=6 meses')];
  const mc = NX.variants('Mapa de calor', comps, { desc: 'Mapa de calor de um hábito, semana começando na segunda. 3 meses com o número do dia em cada célula; 6 meses compacto (1 ano usa o mesmo desenho com 52 semanas). Legenda sempre em texto e resumo em mono: sequência atual, melhor e constância. Dias futuros ficam vazios.', grid: { cols: null, rows: 'Período', gap: 32 } });

  await NX.block(g, 'Mapa de calor', 'Calor/Célula (níveis 0 a 3, com número e compacta) e o mapa de 3 e 6 meses.', NX.box({ name: 'Conjuntos', dir: 'H', gap: 64, kids: [cel, mc] }));
  return { ok: true, sets: [cel, mc].map(NX.brief), aud: NX.audit(g).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
