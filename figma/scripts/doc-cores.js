// Página 00 · Cores: paleta semântica em Dark e Light, com contraste calculado, e os primitivos.
(async () => { try {
  await NX.go('00'); NX.warn.length = 0;
  const g = await NX.group('Cores', 'Duas coleções gêmeas, "Cor · Dark" (padrão) e "Cor · Light", com os mesmos 25 nomes; cada variável aponta para um primitivo. O contraste abaixo é calculado no próprio arquivo (WCAG 2.2): texto pede 4,5:1; contorno de controle e foco pedem 3:1.', 0);
  ['Paleta semântica', 'Primitivos'].forEach(t => NX.dropBlock(g, t));
  const fmt = (r) => (Math.round(r * 10) / 10).toFixed(1).replace('.', ',') + ':1';
  const C = (tok, th) => NX.resolve(NX.cv(tok, th));
  const prim = (tok, th) => { const a = NX.val(NX.cv(tok, th)); return a && a.type === 'VARIABLE_ALIAS' ? (NX._key[a.id] || '').split('::')[1] : ''; };
  const hexA = (c) => NX.hex(c) + (c.a != null && c.a < 1 ? ' · ' + Math.round(c.a * 100) + '%' : '');
  const GR = [['Fundo', ['fundo/app', 'fundo/superficie', 'fundo/superficie-2']], ['Texto', ['texto/1', 'texto/2', 'texto/3']], ['Borda', ['borda/sutil', 'borda/forte']], ['Marca', ['marca/acento', 'marca/acento-hover', 'marca/acento-pressionado', 'marca/sobre-acento', 'marca/acento-sutil']], ['Estado', ['estado/sucesso', 'estado/sucesso-sutil', 'estado/alerta', 'estado/alerta-sutil', 'estado/perigo', 'estado/perigo-sutil', 'estado/info', 'estado/info-sutil']], ['Foco, sombra e véu', ['foco/anel', 'sombra/flutuante', 'sombra/modal', 'veu/fundo']]];
  const PAR = { 'texto/1': ['fundo/app', 4.5], 'texto/2': ['fundo/app', 4.5], 'texto/3': ['fundo/app', 4.5], 'borda/forte': ['fundo/app', 3], 'marca/acento': ['fundo/app', 3], 'marca/sobre-acento': ['marca/acento', 4.5], 'marca/acento-hover': ['marca/sobre-acento', 4.5], 'marca/acento-pressionado': ['marca/sobre-acento', 4.5], 'marca/acento-sutil': ['texto/1', 4.5], 'estado/sucesso': ['fundo/app', 4.5], 'estado/alerta': ['fundo/app', 4.5], 'estado/perigo': ['fundo/app', 4.5], 'estado/info': ['fundo/app', 4.5], 'estado/sucesso-sutil': ['estado/sucesso', 4.5], 'estado/alerta-sutil': ['estado/alerta', 4.5], 'estado/perigo-sutil': ['estado/perigo', 4.5], 'estado/info-sutil': ['estado/info', 4.5], 'foco/anel': ['fundo/app', 3] };
  const NOTA = { 'fundo/app': 'fundo da tela e da sidebar', 'fundo/superficie': 'cartão, coluna, campo', 'fundo/superficie-2': 'flutuante, modal, hover', 'borda/sutil': 'decorativa: divisões e cartões', 'sombra/flutuante': 'cor da sombra Flutuante', 'sombra/modal': 'cor da sombra Modal', 'veu/fundo': 'véu atrás de modal e folha' };
  const linha = async (tok, th) => {
    const c = C(tok, th), p = PAR[tok]; let uso = NOTA[tok] || '';
    if (p) { const r = NX.ratio(c, C(p[0], th)); uso = fmt(r) + (p[0] !== 'fundo/app' ? ' com ' + p[0] : ' no fundo') + ' · ' + (r >= p[1] ? (p[1] === 3 ? 'passa 3:1' : 'AA') : 'abaixo do mínimo'); }
    return NX.box({ name: tok, dir: 'H', w: 560, gap: 12, cross: 'CENTER', kids: [NX.rect(40, 40, tok, { radius: 'md', stroke: 'borda/sutil', theme: th, name: 'Amostra' }), NX.box({ name: 'Nome', dir: 'V', gap: 2, grow: { h: 'FILL' }, kids: [await NX.text(tok, 'Rótulo', 'texto/1', { name: 'Variável', theme: th }), await NX.text(hexA(c) + ' · ' + prim(tok, th), 'Número/P', 'texto/3', { name: 'Valor', theme: th })] }), await NX.text(uso, 'Corpo pequeno', 'texto/2', { name: 'Uso', theme: th, w: 220 })] });
  };
  const coluna = async (th, titulo) => {
    const secs = [];
    for (const gr of GR) { const rows = []; for (const t of gr[1]) rows.push(await linha(t, th)); secs.push(NX.box({ name: 'Seção ' + gr[0], dir: 'V', gap: 8, kids: [await NX.text(gr[0], 'Subtítulo', 'texto/1', { theme: th, name: 'Título do grupo' })].concat(rows) })); }
    return NX.box({ name: 'Tema ' + titulo, dir: 'V', gap: 32, p: 32, radius: 'lg', fill: 'fundo/app', stroke: 'borda/sutil', theme: th, kids: [await NX.text(titulo, 'Título', 'texto/1', { theme: th, name: 'Tema' })].concat(secs) });
  };
  await NX.block(g, 'Paleta semântica', 'Use sempre a variável semântica, nunca o primitivo. O cobre (marca/acento) só aparece no nó do agora, no item ativo da navegação, no + de captura e no botão principal do contexto; nunca em estado.', NX.box({ name: 'Temas', dir: 'H', gap: 32, kids: [await coluna('dark', 'Dark · padrão'), await coluna('light', 'Light')] }));

  const items = [];
  for (const k of Object.keys(NX.vars).filter(k => k.startsWith('Primitivos::'))) {
    const v = NX.vars[k], c = NX.resolve(v), r = figma.createRectangle(); r.name = 'Amostra'; r.resize(120, 40);
    r.fills = [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', v)]; NX.radius(r, 'md'); NX.stroke(r, 'borda/sutil', 1);
    items.push(NX.box({ name: k.split('::')[1], dir: 'V', gap: 4, w: 120, kids: [r, await NX.text(k.split('::')[1], 'Legenda', 'texto/2', { name: 'Nome' }), await NX.text(hexA(c), 'Número/P', 'texto/3', { name: 'Valor' })] }));
  }
  await NX.block(g, 'Primitivos', 'Coleção "Primitivos" (49 cores, sem escopo: não aparecem nos seletores). Só as variáveis semânticas apontam para eles.', NX.box({ name: 'Grade de primitivos', dir: 'H', gap: 16, wrap: true, wrapGap: 24, w: 1632, kids: items }));
  return { ok: true, grupo: g.id, aud: NX.audit(g).itens, contraste: { dark: NX.contrast(g, 'dark').falhas }, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
