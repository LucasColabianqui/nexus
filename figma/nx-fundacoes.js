(async () => { const __f = (async () => {
if (typeof figma === 'undefined') return { error: 'sem objeto figma na página (login?)', title: document.title, path: location.pathname };
const F = figma;
const NX = window.NX = { v: 3, base: 'http://127.0.0.1:8765', warn: [], _f: {}, _sz: new Map(), _comp: {}, COL: { prim: 'Primitivos', dark: 'Cor · Dark', light: 'Cor · Light', med: 'Medidas' }, cols: {}, vars: {}, ts: {}, es: {} };
NX.rgb = (h, a) => { h = h.replace('#', ''); const c = { r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255 }; if (a != null) c.a = a; return c; };
NX.page = (prefix) => F.root.children.find(p => p.name.startsWith(prefix));
NX.go = async (prefix) => { const p = NX.page(prefix); if (!p) throw new Error('página não encontrada: ' + prefix); await F.setCurrentPageAsync(p); NX._snap = { page: p, ids: new Set(p.children.map(n => n.id)) }; return p; };
// Depois de um script com erro: remove só o que ele deixou solto no topo da página (nada que já existia antes do NX.go).
NX.undoLoose = () => { const s = NX._snap; if (!s || s.page.removed) return []; const extra = s.page.children.filter(n => !s.ids.has(n.id)); const names = extra.map(n => n.name); extra.forEach(n => n.remove()); NX._comp = {}; return names; };
NX.font = async (family, style) => { const k = family + '|' + style; if (!NX._f[k]) { await F.loadFontAsync({ family, style }); NX._f[k] = true; } return { family, style }; };
NX.styleFor = async (family, weight) => {
  if (!NX._avail) { NX._avail = {}; (await F.listAvailableFontsAsync()).forEach(f => { (NX._avail[f.fontName.family] = NX._avail[f.fontName.family] || []).push(f.fontName.style); }); }
  const styles = NX._avail[family]; if (!styles) throw new Error('família indisponível: ' + family);
  const W = { thin: 100, extralight: 200, ultralight: 200, light: 300, regular: 400, normal: 400, book: 400, medium: 500, semibold: 600, demibold: 600, bold: 700, extrabold: 800, ultrabold: 800, black: 900, heavy: 900 };
  let best = null, bd = 1e9;
  for (const s of styles) { const key = s.toLowerCase().replace(/[\s-]/g, ''); const w = W[key]; if (w == null) continue; const d = Math.abs(w - weight); if (d < bd) { bd = d; best = s; } }
  if (!best) throw new Error('sem estilo para ' + family + ' ' + weight + ' em ' + styles.join(', '));
  return best;
};
NX.reload = async () => {
  const cols = await F.variables.getLocalVariableCollectionsAsync(); const vars = await F.variables.getLocalVariablesAsync();
  NX.cols = {}; cols.forEach(c => { NX.cols[c.name] = c; });
  NX.vars = {}; NX._byId = {}; NX._key = {}; vars.forEach(v => { const c = cols.find(c => c.id === v.variableCollectionId); if (c) { NX.vars[c.name + '::' + v.name] = v; NX._byId[v.id] = v; NX._key[v.id] = c.name + '::' + v.name; } });
  NX.ts = {}; (await F.getLocalTextStylesAsync()).forEach(s => { NX.ts[s.name] = s; });
  NX.es = {}; (await F.getLocalEffectStylesAsync()).forEach(s => { NX.es[s.name] = s; });
  return { cols: Object.keys(NX.cols), vars: vars.length, textStyles: Object.keys(NX.ts), effectStyles: Object.keys(NX.es) };
};
NX.ensureCol = (name, modeName) => { let c = NX.cols[name]; if (!c) { c = F.variables.createVariableCollection(name); c.renameMode(c.modes[0].modeId, modeName); NX.cols[name] = c; } return c; };
NX.setVar = (col, name, type, value, scopes, web) => { const k = col.name + '::' + name; let v = NX.vars[k]; if (!v) { v = F.variables.createVariable(name, col, type); NX.vars[k] = v; } v.setValueForMode(col.modes[0].modeId, value); if (scopes) v.scopes = scopes; if (web) v.setVariableCodeSyntax('WEB', web); return v; };
NX.cv = (name, theme) => { const v = NX.vars[(theme === 'light' ? NX.COL.light : NX.COL.dark) + '::' + name]; if (!v) throw new Error('variável de cor não encontrada: ' + name); return v; };
NX.mv = (name) => { const v = NX.vars[NX.COL.med + '::' + name]; if (!v) throw new Error('variável de medida não encontrada: ' + name); return v; };
NX.val = (v) => v.valuesByMode[Object.keys(v.valuesByMode)[0]];
NX.paint = (name, theme, opacity) => F.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 }, opacity: opacity == null ? 1 : opacity }, 'color', NX.cv(name, theme));
NX.fill = (n, name, theme, opacity) => { n.fills = name ? [NX.paint(name, theme, opacity)] : []; return n; };
NX.stroke = (n, name, w, theme, noBind) => { n.strokes = name ? [NX.paint(name, theme)] : []; n.strokeWeight = w == null ? 1 : w; n.strokeAlign = 'INSIDE'; if (name && !noBind) NX.bindStroke(n); return n; };
NX.bindStroke = (n) => { try { if (!('strokes' in n) || !n.strokes.length) return 0; const T = { 1: NX.mv('traco/fino'), 2: NX.mv('traco/fio') }; let c = 0; if (n.strokeWeight === F.mixed) { ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'].forEach(f => { const v = T[n[f]]; if (v) { n.setBoundVariable(f, v); c++; } }); } else { const v = T[n.strokeWeight]; if (v) { n.setBoundVariable('strokeWeight', v); c++; } } return c; } catch (e) { return 0; } };
NX.bindSize = (n, field, token) => { const v = NX.mv(token); n.setBoundVariable(field, v); return n; };
NX.bindNum = (n, field, px) => { n[field] = px; if (!px) return; const v = NX.vars[NX.COL.med + '::espaco/' + px]; if (v) n.setBoundVariable(field, v); else NX.warn.push('espaço solto ' + px + ' em "' + n.name + '" (' + field + ')'); };
NX.radius = (n, token) => { const v = NX.mv('raio/' + token); n.cornerRadius = NX.val(v); ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'].forEach(f => n.setBoundVariable(f, v)); return n; };
NX.sz = (n, s) => { NX._sz.set(n.id, s); return n; };
NX.add = (parent, kids) => { (kids || []).forEach(k => { if (!k) return; parent.appendChild(k); const s = NX._sz.get(k.id); if (s) { if (s.h) k.layoutSizingHorizontal = s.h; if (s.v) k.layoutSizingVertical = s.v; NX._sz.delete(k.id); } }); return parent; };
NX.box = (o) => {
  o = o || {};
  const n = o.component ? F.createComponent() : F.createFrame();
  n.name = o.name || 'Sem nome';
  n.layoutMode = o.dir === 'H' ? 'HORIZONTAL' : 'VERTICAL';
  n.primaryAxisSizingMode = 'AUTO'; n.counterAxisSizingMode = 'AUTO';
  n.fills = []; n.clipsContent = !!o.clip;
  if (o.fill) NX.fill(n, o.fill, o.theme);
  if (o.stroke) NX.stroke(n, o.stroke, o.strokeW, o.theme, !!o.sides);
  if (o.sides) { n.strokeTopWeight = o.sides.t || 0; n.strokeRightWeight = o.sides.r || 0; n.strokeBottomWeight = o.sides.b || 0; n.strokeLeftWeight = o.sides.l || 0; NX.bindStroke(n); }
  if (o.dash) n.dashPattern = o.dash;
  if (o.radius) NX.radius(n, o.radius);
  NX.bindNum(n, 'itemSpacing', o.gap || 0);
  const p = o.p == null ? 0 : o.p, px = o.px == null ? p : o.px, py = o.py == null ? p : o.py;
  NX.bindNum(n, 'paddingLeft', o.pl == null ? px : o.pl); NX.bindNum(n, 'paddingRight', o.pr == null ? px : o.pr);
  NX.bindNum(n, 'paddingTop', o.pt == null ? py : o.pt); NX.bindNum(n, 'paddingBottom', o.pb == null ? py : o.pb);
  n.primaryAxisAlignItems = o.main || 'MIN'; n.counterAxisAlignItems = o.cross || 'MIN';
  if (o.wrap) { n.layoutWrap = 'WRAP'; NX.bindNum(n, 'counterAxisSpacing', o.wrapGap == null ? (o.gap || 0) : o.wrapGap); }
  const H = n.layoutMode === 'HORIZONTAL';
  if (o.w != null) { n.resize(o.w, n.height); if (H) n.primaryAxisSizingMode = 'FIXED'; else n.counterAxisSizingMode = 'FIXED'; }
  if (o.h != null) { n.resize(n.width, o.h); if (H) n.counterAxisSizingMode = 'FIXED'; else n.primaryAxisSizingMode = 'FIXED'; }
  if (o.minH != null) n.minHeight = o.minH;
  if (o.minW != null) n.minWidth = o.minW;
  const TOK = { 44: 'tamanho/alvo', 48: 'tamanho/linha-celular' };
  try { if (o.h != null && TOK[o.h]) n.setBoundVariable('height', NX.mv(TOK[o.h])); if (o.minH != null && TOK[o.minH]) n.setBoundVariable('minHeight', NX.mv(TOK[o.minH])); } catch (e) {}
  if (o.opacity != null) n.opacity = o.opacity;
  if (o.grow) NX.sz(n, o.grow);
  // Caixa vazia com abraço fica com 100 px no Figma: nasce com 1 px no eixo sem medida (FILL, se houver, vale depois).
  if (!(o.kids || []).some(Boolean)) { if (o.w == null) { n.resize(1, n.height); if (H) n.primaryAxisSizingMode = 'FIXED'; else n.counterAxisSizingMode = 'FIXED'; } if (o.h == null && o.minH == null) { n.resize(n.width, 1); if (H) n.counterAxisSizingMode = 'FIXED'; else n.primaryAxisSizingMode = 'FIXED'; } }
  NX.add(n, o.kids);
  return n;
};
NX.text = async (chars, style, color, o) => {
  o = o || {};
  const st = NX.ts[o.strike && NX.ts[style + ' riscado'] ? style + ' riscado' : style]; if (!st) throw new Error('estilo de texto não encontrado: ' + style);
  await NX.font(st.fontName.family, st.fontName.style);
  const t = F.createText(); t.fontName = st.fontName; await t.setTextStyleIdAsync(st.id);
  t.characters = String(chars); NX.fill(t, color || 'texto/1', o.theme);
  t.name = o.name || String(chars).slice(0, 40);
  if (o.w != null) { t.textAutoResize = 'HEIGHT'; t.resize(o.w, t.height); }
  if (o.fillW) { t.textAutoResize = 'HEIGHT'; NX.sz(t, { h: 'FILL' }); }
  if (o.align) t.textAlignHorizontal = o.align;
  if (o.lines) { t.textTruncation = 'ENDING'; t.maxLines = o.lines; }
  if (o.strike && !NX.ts[style + ' riscado']) NX.warn.push('riscado sem estilo próprio: ' + style);
  return t;
};
NX.rect = (w, h, fill, o) => { o = o || {}; const r = F.createRectangle(); r.resize(w, h); r.name = o.name || 'Retângulo'; if (fill) NX.fill(r, fill, o.theme, o.opacity); else r.fills = []; if (o.stroke) NX.stroke(r, o.stroke, o.strokeW, o.theme); if (o.radius) NX.radius(r, o.radius); if (o.grow) NX.sz(r, o.grow); return r; };
NX.dot = (d, fill, o) => { o = o || {}; const e = F.createEllipse(); e.resize(d, d); e.name = o.name || 'Ponto'; if (fill) NX.fill(e, fill, o.theme); else e.fills = []; if (o.stroke) NX.stroke(e, o.stroke, o.strokeW == null ? 2 : o.strokeW, o.theme); if (o.dash) e.dashPattern = o.dash; return e; };
NX.fx = async (n, kind, theme, o) => {
  const s = NX.es['Efeito/' + (theme === 'light' ? 'Light' : 'Dark') + '/' + kind]; if (!s) throw new Error('estilo de efeito não encontrado: ' + kind);
  if (kind === 'Foco') {
    // Sombra com spread só renderiza em quadro com preenchimento e recorte. Sem preenchimento (ou com { ring: true }): anel como filho absoluto.
    const filled = !(o && o.ring) && 'fills' in n && n.fills !== F.mixed && n.fills.some(p => p.visible !== false);
    if (!filled && 'appendChild' in n) {
      const R = { 0: 'sm', 2: 'sm', 4: 'md', 8: 'lg', 12: 'xl', 16: 'xl' }; const cr = typeof n.cornerRadius === 'number' ? n.cornerRadius : 0;
      n.findChildren(c => c.name === 'Anel de foco').forEach(c => c.remove());
      const r = F.createFrame(); r.name = 'Anel de foco'; r.fills = []; n.appendChild(r);
      try { r.layoutPositioning = 'ABSOLUTE'; } catch (e) {}
      r.x = -4; r.y = -4; r.resize(n.width + 8, n.height + 8); r.constraints = { horizontal: 'STRETCH', vertical: 'STRETCH' };
      NX.stroke(r, 'foco/anel', 2, theme); NX.radius(r, cr >= 100 ? 'total' : (R[cr] || 'lg')); n.clipsContent = false; return n;
    }
    if ('clipsContent' in n) n.clipsContent = true;
  }
  await n.setEffectStyleIdAsync(s.id); return n;
};
// Camadas próprias do componente: não desce em instâncias aninhadas (subcamada de instância não aceita referência de propriedade).
NX._own = (root, pred) => { const out = []; const walk = (n) => { if ('children' in n) n.children.forEach(k => { if (pred(k)) out.push(k); if (k.type !== 'INSTANCE') walk(k); }); }; walk(root); return out; };
NX.setTextProp = (set, prop, layer, def) => { const key = set.addComponentProperty(prop, 'TEXT', def); const kids = set.type === 'COMPONENT_SET' ? set.children : [set]; kids.forEach(c => { NX._own(c, n => n.type === 'TEXT' && n.name === layer).forEach(t => { t.componentPropertyReferences = Object.assign({}, t.componentPropertyReferences || {}, { characters: key }); }); }); return key; };
NX.setBoolProp = (set, prop, layer, def) => { const key = set.addComponentProperty(prop, 'BOOLEAN', def); const kids = set.type === 'COMPONENT_SET' ? set.children : [set]; kids.forEach(c => { NX._own(c, n => n.name === layer).forEach(t => { t.componentPropertyReferences = Object.assign({}, t.componentPropertyReferences || {}, { visible: key }); }); }); return key; };
NX.setSwapProp = (set, prop, layer, defComponentId) => { const key = set.addComponentProperty(prop, 'INSTANCE_SWAP', defComponentId); const kids = set.type === 'COMPONENT_SET' ? set.children : [set]; kids.forEach(c => { NX._own(c, n => n.type === 'INSTANCE' && n.name === layer).forEach(t => { t.componentPropertyReferences = Object.assign({}, t.componentPropertyReferences || {}, { mainComponent: key }); }); }); return key; };
NX.variants = (name, comps, o) => { o = o || {}; const set = F.combineAsVariants(comps, o.parent || F.currentPage); set.name = name; set.layoutMode = 'HORIZONTAL'; set.layoutWrap = 'WRAP'; set.itemSpacing = o.gap || 24; set.counterAxisSpacing = o.gap || 24; set.paddingLeft = set.paddingRight = set.paddingTop = set.paddingBottom = 24; set.primaryAxisSizingMode = 'FIXED'; set.counterAxisSizingMode = 'AUTO'; set.resize(o.w || 960, set.height); if (o.desc) set.description = o.desc; if (o.grid) NX.grid(set, o.grid); return set; };
// Matriz de variantes: colunas e linhas pelas propriedades (nome ou lista de nomes), sem quebra automática.
NX.grid = (set, o) => { o = o || {}; const gap = o.gap || 24, pad = o.pad == null ? 24 : o.pad; const val = (c, p) => (p ? [].concat(p).map(q => { const m = c.name.split(',').map(s => s.trim().split('=')).find(a => a[0] === q); return m ? m[1] : ''; }).join(' · ') : ''); const kids = set.children.slice(); const cols = [], rows = []; kids.forEach(c => { const cv = val(c, o.cols), rv = val(c, o.rows); if (!cols.includes(cv)) cols.push(cv); if (!rows.includes(rv)) rows.push(rv); }); const cw = cols.map(cv => Math.max.apply(null, kids.filter(c => val(c, o.cols) === cv).map(c => c.width))); const rh = rows.map(rv => Math.max.apply(null, kids.filter(c => val(c, o.rows) === rv).map(c => c.height))); const off = (arr, i) => arr.slice(0, i).reduce((a, b) => a + b + gap, 0); set.layoutMode = 'NONE'; kids.forEach(c => { c.x = pad + off(cw, cols.indexOf(val(c, o.cols))); c.y = pad + off(rh, rows.indexOf(val(c, o.rows))); }); set.resizeWithoutConstraints(pad * 2 + off(cw, cols.length) - gap, pad * 2 + off(rh, rows.length) - gap); return { cols, rows }; };
NX.find = async (name) => { if (NX._comp[name]) { const c = await F.getNodeByIdAsync(NX._comp[name]); if (c && !c.removed) return c; } await F.loadAllPagesAsync(); const n = F.root.findOne(x => (x.type === 'COMPONENT_SET' || (x.type === 'COMPONENT' && (!x.parent || x.parent.type !== 'COMPONENT_SET'))) && x.name === name); if (!n) throw new Error('componente não encontrado: ' + name); NX._comp[name] = n.id; return n; };
NX.inst = async (name, props) => { const c = await NX.find(name); const base = c.type === 'COMPONENT_SET' ? c.defaultVariant : c; const i = base.createInstance(); if (props) { const defs = c.componentPropertyDefinitions; const out = {}; Object.keys(props).forEach(k => { const key = Object.keys(defs).find(d => d === k || d.split('#')[0] === k); if (!key) { NX.warn.push('propriedade inexistente "' + k + '" em ' + name); return; } if (defs[key].type === 'INSTANCE_SWAP' && i.componentProperties[key] && i.componentProperties[key].value === props[k]) return; out[key] = props[k]; }); i.setProperties(out); } return i; };
// Atenção: trocar um INSTANCE_SWAP pelo mesmo componente recria a instância aninhada e perde a cor sobrescrita; por isso a troca igual é ignorada acima.
NX.icon = async (name, size, color, theme) => { const i = await NX.inst('Ícone/' + name); if (size && size !== i.width) i.resize(size, size); if (color) i.findAll(n => 'strokes' in n && n.type !== 'FRAME' && n.type !== 'INSTANCE').forEach(v => { if (v.strokes && v.strokes.length) v.strokes = [NX.paint(color, theme)]; if (v.fills && v.fills !== F.mixed && v.fills.length) v.fills = [NX.paint(color, theme)]; }); i.name = 'Ícone'; return i; };
NX.applyTheme = async (root, theme) => {
  const from = theme === 'light' ? NX.COL.dark : NX.COL.light, to = theme === 'light' ? NX.COL.light : NX.COL.dark;
  const byId = {}; Object.keys(NX.vars).forEach(k => { byId[NX.vars[k].id] = k; });
  const swap = (paints) => { let ch = false; const out = paints.map(p => { const a = p.boundVariables && p.boundVariables.color; if (!a) return p; const k = byId[a.id]; if (!k || k.indexOf(from + '::') !== 0) return p; const tv = NX.vars[to + '::' + k.split('::')[1]]; if (!tv) return p; ch = true; return F.variables.setBoundVariableForPaint(p, 'color', tv); }); return ch ? out : null; };
  const nodes = [root].concat(root.findAll ? root.findAll(() => true) : []); let count = 0;
  for (const n of nodes) { try {
    if ('fills' in n && n.fills !== F.mixed && n.fills.length) { const r = swap(n.fills); if (r) { n.fills = r; count++; } }
    if ('strokes' in n && n.strokes.length) { const r = swap(n.strokes); if (r) { n.strokes = r; count++; } }
    if ('effectStyleId' in n && n.effectStyleId) { const st = Object.keys(NX.es).find(k => NX.es[k].id === n.effectStyleId); if (st) { const other = theme === 'light' ? st.replace('/Dark/', '/Light/') : st.replace('/Light/', '/Dark/'); if (other !== st && NX.es[other]) { await n.setEffectStyleIdAsync(NX.es[other].id); count++; } } }
  } catch (e) { NX.warn.push('tema: ' + n.name + ': ' + (e.message || e)); } }
  return count;
};
NX.group = async (title, desc, index, w) => { const name = 'Grupo · ' + title; let g = F.currentPage.children.find(n => n.name === name); if (!g) { g = NX.box({ name, dir: 'V', gap: 64, p: 64, fill: 'fundo/app', w: w || 1760 }); g.primaryAxisSizingMode = 'AUTO'; g.x = (index || 0) * 2000; g.y = 0; g.appendChild(NX.box({ name: 'Cabeçalho', dir: 'V', gap: 8, kids: [await NX.text(title, 'Display', 'texto/1'), await NX.text(desc || '', 'Corpo', 'texto/2', { w: 900 })] })); } return g; };
// Remover um componente transforma as instâncias dele em quadros soltos: apague o bloco antigo ANTES de recriar e refaça depois quem dependia dele.
NX.dropBlock = (group, title) => { const old = group.children.filter(n => n.name === 'Bloco · ' + title); if (old.length && !group.children.some(n => n.name === 'Lugar · ' + title)) { const ph = F.createFrame(); ph.name = 'Lugar · ' + title; ph.fills = []; ph.resize(1, 1); group.insertChild(group.children.indexOf(old[0]), ph); } old.forEach(n => n.remove()); NX._comp = {}; return old.length; };
NX.block = async (group, title, desc, node) => { const name = 'Bloco · ' + title; NX.dropBlock(group, title); const b = NX.box({ name, dir: 'V', gap: 16, kids: [await NX.text(title, 'Subtítulo', 'texto/1'), desc ? await NX.text(desc, 'Corpo pequeno', 'texto/2', { w: 900 }) : null, node] }); const ph = group.children.find(n => n.name === 'Lugar · ' + title); if (ph) { group.insertChild(group.children.indexOf(ph), b); ph.remove(); } else group.appendChild(b); return b; };
// ---------- TELAS ----------
// Telas são quadros de topo (o protótipo precisa disso), nomeados Tela / Plataforma / Tema / Estado.
NX.limparTelas = (prefixo) => { const ns = F.currentPage.children.filter(n => n.name.startsWith(prefixo + ' /') || n.name.startsWith('Rótulo · ' + prefixo)); ns.forEach(n => n.remove()); NX._comp = {}; return ns.length; };
NX.rotulo = async (texto, x, y) => { const t = await NX.text(texto, 'Display', 'texto/1', { name: 'Rótulo · ' + texto }); t.x = x; t.y = y; return t; };
NX.navAtivo = (side, nome) => { side.findAll(n => n.type === 'INSTANCE' && n.mainComponent && n.mainComponent.parent && n.mainComponent.parent.name === 'Nav/Item').forEach(i => { const at = i.name === nome; const cur = i.componentProperties['Estado'] && i.componentProperties['Estado'].value; if (at && cur !== 'Ativo') i.setProperties({ 'Estado': 'Ativo' }); if (!at && cur === 'Ativo') i.setProperties({ 'Estado': 'Padrão' }); }); return side; };
NX.desktop = async (nome, kids, o) => { o = o || {}; const side = await NX.inst('Nav/Lateral', { 'Módulos': o.modulos || '15', 'Modo': 'Expandido' }); side.name = 'Sidebar'; if (o.ativo && o.ativo !== 'Hoje') NX.navAtivo(side, o.ativo); const area = NX.box({ name: 'Conteúdo', dir: 'V', px: 32, pt: 32, pb: 32, gap: 24, clip: true, grow: { h: 'FILL', v: 'FILL' }, kids }); return NX.box({ name: nome, dir: 'H', w: 1440, h: 900, fill: 'fundo/app', clip: true, kids: [side, area] }); };
NX.celular = async (nome, kids, o) => { o = o || {}; const status = NX.box({ name: 'Barra de status', dir: 'H', h: 44, px: 24, cross: 'CENTER', grow: { h: 'FILL' }, kids: [await NX.text('9:41', 'Rótulo', 'texto/1', { name: 'Hora do aparelho' })] }); const area = NX.box({ name: 'Conteúdo', dir: 'V', px: 16, pt: 8, pb: 24, gap: 24, clip: true, grow: { h: 'FILL', v: 'FILL' }, kids }); const bar = await NX.inst('Nav/Barra inferior', { 'Ativo': o.ativo || 'Hoje' }); bar.name = 'Barra inferior'; NX.sz(bar, { h: 'FILL' }); return NX.box({ name: nome, dir: 'V', w: 390, h: 844, fill: 'fundo/app', clip: true, kids: [status, area, bar] }); };
NX.secao = async (titulo, cont) => { const s = await NX.inst('Seção/Cabeçalho', cont == null ? { 'Título': titulo, 'Mostrar contagem': false } : { 'Título': titulo, 'Contagem': String(cont) }); s.name = 'Seção ' + titulo; NX.sz(s, { h: 'FILL' }); return s; };
NX.linhaLista = async (plat, titulo, desc, valor, icon, seta) => { const p = { 'Estado': 'Padrão', 'Plataforma': plat, 'Título': titulo, 'Mostrar seta': !!seta }; if (desc) p['Descrição'] = desc; else p['Mostrar descrição'] = false; if (valor) p['Valor'] = valor; else p['Mostrar valor'] = false; if (icon && icon !== 'pessoa') p['Ícone'] = (await NX.find('Ícone/' + icon)).id; const i = await NX.inst('Lista/Linha', p); i.name = titulo; NX.sz(i, { h: 'FILL' }); return i; };
NX.posicionar = (n, x, y) => { n.x = x; n.y = y; return n; };
// ---------- MATRIZ DE VARIANTES E ATALHOS ----------
NX.fonts = async () => { for (const k of Object.keys(NX.ts)) { const f = NX.ts[k].fontName; await NX.font(f.family, f.style); } return true; };
NX.combos = (axes) => Object.keys(axes).reduce((acc, k) => { const out = []; acc.forEach(c => axes[k].forEach(v => { const o = Object.assign({}, c); o[k] = v; out.push(o); })); return out; }, [{}]);
NX.comp = (n, name, desc) => { const c = n.type === 'COMPONENT' ? n : F.createComponentFromNode(n); if (name) c.name = name; if (desc) c.description = desc; return c; };
// build(c) devolve um quadro (vira componente aqui). o: { desc, cols, rows, skip(c), gap }. cols padrão = último eixo; null = uma coluna.
NX.matrix = async (name, axes, build, o) => { o = o || {}; const keys = Object.keys(axes), comps = []; for (const c of NX.combos(axes)) { if (o.skip && o.skip(c)) continue; comps.push(NX.comp(await build(c), keys.map(k => k + '=' + c[k]).join(', '))); } const cols = o.cols !== undefined ? o.cols : keys[keys.length - 1]; const rows = o.rows !== undefined ? o.rows : (keys.length > 1 ? keys.filter(k => k !== cols) : null); return NX.variants(name, comps, { desc: o.desc, gap: o.gap, w: o.wrap, grid: o.wrap ? null : { cols, rows, gap: o.gap } }); };
NX.iconW = (i, px) => { i.findAll(n => n.type === 'VECTOR').forEach(v => { v.strokeWeight = px; const t = { 1: 'traco/fino', 2: 'traco/fio' }[px]; if (t) { try { v.setBoundVariable('strokeWeight', NX.mv(t)); } catch (e) { NX.warn.push('traço do ícone sem variável: ' + e.message); } } }); return i; };
NX.brief = (c) => c.name + ' · ' + (c.type === 'COMPONENT_SET' ? c.children.length + ' var.' : 'único') + ' · ' + Math.round(c.width) + '×' + Math.round(c.height) + ' · [' + Object.keys(c.componentPropertyDefinitions || {}).map(k => k.split('#')[0]).join(', ') + ']' + (c.description ? '' : ' · SEM DESCRIÇÃO') + ' · ' + c.id;

NX.preview = async (node, maxW) => { const bytes = await node.exportAsync({ format: 'PNG', constraint: { type: 'WIDTH', value: Math.min(maxW || 1400, Math.round(node.width * 2)) } }); const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' })); let el = document.getElementById('nx-preview'); if (!el) { el = document.createElement('img'); el.id = 'nx-preview'; el.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#0b0c0f;z-index:2147483647'; document.body.appendChild(el); } el.src = url; await new Promise(r => { el.onload = r; el.onerror = r; }); return { w: Math.round(node.width), h: Math.round(node.height) }; };
NX.unpreview = () => { const el = document.getElementById('nx-preview'); if (el) el.remove(); return true; };
// ---------- SERVIDOR LOCAL: scripts, capturas e evidências ----------
NX.run = async (name) => { try { await NX.fonts(); NX._snap = null; const r = await fetch(NX.base + '/scripts/' + String(name).replace(/\.js$/, '') + '.js', { cache: 'no-store' }); if (!r.ok) throw new Error('script não encontrado: ' + name + ' (' + r.status + ')'); const res = await (0, eval)(await r.text()); if (res && res.error) res.limpeza = NX.undoLoose(); return res; } catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), script: name }; } };
NX.node = async (x) => (typeof x === 'string' ? await F.getNodeByIdAsync(x) : x);
NX.shot = async (x, name, o) => {
  o = o || {}; const n = await NX.node(x); if (!n) throw new Error('nó não encontrado: ' + x);
  const bytes = await n.exportAsync({ format: 'PNG', constraint: o.w ? { type: 'WIDTH', value: o.w } : { type: 'SCALE', value: o.scale || 2 } });
  let blob = new Blob([bytes], { type: 'image/png' });
  if (o.bg !== false) { const bmp = await createImageBitmap(blob); const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height; const cx = cv.getContext('2d'); cx.fillStyle = o.bg || '#14171C'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(bmp, 0, 0); blob = await new Promise(r => cv.toBlob(r, 'image/png')); }
  const r = await fetch(NX.base + '/capturas/' + name + '.png', { method: 'POST', body: blob });
  return { arquivo: 'figma/capturas/' + name + '.png', ok: r.ok, kB: Math.round(blob.size / 1024), w: Math.round(n.width), h: Math.round(n.height) };
};
// Uma exportação, vários recortes (coordenadas do nó): para revisar grupos altos sem perder legibilidade.
NX.shotParts = async (x, name, parts, o) => {
  o = o || {}; const n = await NX.node(x); const s = o.scale || 1;
  const bmp = await createImageBitmap(new Blob([await n.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: s } })], { type: 'image/png' }));
  const out = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i], cv = document.createElement('canvas'); cv.width = Math.round((p.w || n.width) * s); cv.height = Math.round(p.h * s);
    const cx = cv.getContext('2d'); cx.fillStyle = o.bg || '#14171C'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(bmp, -Math.round((p.x || 0) * s), -Math.round(p.y * s));
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    const r = await fetch(NX.base + '/capturas/' + name + '-' + (i + 1) + '.png', { method: 'POST', body: blob });
    out.push({ arquivo: 'figma/capturas/' + name + '-' + (i + 1) + '.png', ok: r.ok, y: Math.round(p.y), h: Math.round(p.h), blocos: p.blocos });
  }
  return out;
};
// Junta blocos consecutivos de um grupo em recortes de até maxH px. o: { maxH, only: [títulos], scale, w }.
NX.shotGroup = async (g, name, o) => {
  o = o || {}; const maxH = o.maxH || 1500; const blocks = g.children.filter(b => /^Bloco · /.test(b.name) && (!o.only || o.only.some(t => b.name === 'Bloco · ' + t)));
  const parts = []; let cur = null;
  blocks.forEach(b => { const y = Math.max(0, b.y - 24), end = b.y + b.height + 24; const t = b.name.slice(8); if (cur && end - cur.y <= maxH) { cur.h = end - cur.y; cur.blocos.push(t); } else { cur = { y, h: end - y, blocos: [t], w: o.w }; parts.push(cur); } });
  return NX.shotParts(g, name, parts, o);
};
NX.save = async (name, obj) => { const r = await fetch(NX.base + '/estado/' + name + '.json', { method: 'POST', body: new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }) }); return r.ok; };
// ---------- PEÇAS AUXILIARES ----------
NX.hair = (o) => { o = o || {}; const H = o.dir !== 'V', w = o.w || 1, th = o.thick || w; const n = F.createFrame(); n.name = o.name || 'Fio'; n.fills = []; n.resize(H ? (o.len || 100) : th, H ? th : (o.len || 100)); n.strokes = [NX.paint(o.color || 'borda/sutil', o.theme)]; n.strokeAlign = 'INSIDE'; n.strokeTopWeight = H ? w : 0; n.strokeLeftWeight = H ? 0 : w; n.strokeRightWeight = 0; n.strokeBottomWeight = 0; if (o.dash) n.dashPattern = o.dash; NX.bindStroke(n); if (o.len == null) NX.sz(n, H ? { h: 'FILL' } : { v: 'FILL' }); return n; };
NX.ring = (d, pct, o) => { o = o || {}; const t = o.t || 2; const g = F.createFrame(); g.name = o.name || 'Anel'; g.fills = []; g.resize(d, d); g.clipsContent = false; const mk = (name, color, a0, a1) => { const e = F.createEllipse(); e.name = name; e.resize(d, d); e.arcData = { startingAngle: a0, endingAngle: a1, innerRadius: (d - 2 * t) / d }; NX.fill(e, color, o.theme); g.appendChild(e); e.x = 0; e.y = 0; e.constraints = { horizontal: 'SCALE', vertical: 'SCALE' }; return e; }; mk('Trilho', o.track || 'borda/sutil', 0, 2 * Math.PI); if (pct > 0) mk('Progresso', o.color || 'texto/1', -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * Math.min(1, pct)); return g; };
NX.nested = (inst, layer, props) => { const t = inst.findOne(n => n.type === 'INSTANCE' && n.name === layer); if (!t) { NX.warn.push('instância aninhada não encontrada: ' + layer); return null; } const defs = t.componentProperties, out = {}; Object.keys(props).forEach(k => { const key = Object.keys(defs).find(d => d === k || d.split('#')[0] === k); if (!key) { NX.warn.push('propriedade inexistente "' + k + '" em ' + layer); return; } out[key] = props[k]; }); t.setProperties(out); return t; };
NX.info = (c) => ({ nome: c.name, id: c.id, variantes: c.type === 'COMPONENT_SET' ? c.children.length : 1, props: Object.keys(c.componentPropertyDefinitions || {}).map(k => k.split('#')[0] + ' (' + c.componentPropertyDefinitions[k].type.toLowerCase() + ')'), w: Math.round(c.width), h: Math.round(c.height), desc: !!c.description });
// ---------- AUDITORIAS ----------
NX.audit = (root, o) => {
  o = o || {}; const lim = o.lim || 25; const R = { nos: 0, instancias: 0, total: {}, itens: {} };
  const hit = (k, n, extra) => { R.total[k] = (R.total[k] || 0) + 1; R.itens[k] = R.itens[k] || []; if (R.itens[k].length < lim) R.itens[k].push(n.name + ' [' + n.id + ']' + (extra ? ' ' + extra : '')); };
  const paints = (n, prop) => { const ps = n[prop]; if (ps === F.mixed) return hit('coresSoltas', n, prop + ' misto'); (ps || []).forEach(p => { if (p.visible === false) return; if (p.type !== 'SOLID') return hit('coresSoltas', n, prop + ' ' + p.type); if (!(p.boundVariables && p.boundVariables.color)) hit('coresSoltas', n, prop); }); };
  const names = {};
  const walk = (n, inInst) => {
    R.nos++; if (n.type === 'INSTANCE') R.instancias++;
    if ((!inInst || o.dentroDeInstancias) && n.type !== 'COMPONENT_SET') {
      const bv = n.boundVariables || {};
      if ('fills' in n) paints(n, 'fills');
      if ('strokes' in n) paints(n, 'strokes');
      if (n.type === 'TEXT') { if (!n.textStyleId || n.textStyleId === F.mixed) hit('textosSemEstilo', n); const fs = n.fontSize; if (fs !== F.mixed && fs < 12) hit('textoMenorQue12', n, fs + ' px'); }
      if ('layoutMode' in n && n.layoutMode !== 'NONE') ['itemSpacing', 'paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'counterAxisSpacing'].forEach(f => { const v = n[f]; if (!v || bv[f]) return; if (f === 'itemSpacing' && n.primaryAxisAlignItems === 'SPACE_BETWEEN') return; if (f === 'counterAxisSpacing' && n.layoutWrap !== 'WRAP') return; hit('espacosSoltos', n, f + '=' + v); });
      if (['FRAME', 'COMPONENT', 'RECTANGLE', 'INSTANCE'].includes(n.type)) { const cr = n.cornerRadius; if ((cr === F.mixed || cr > 0) && !(bv.topLeftRadius || bv.topRightRadius || bv.bottomLeftRadius || bv.bottomRightRadius)) hit('raiosSoltos', n, 'raio=' + String(cr === F.mixed ? 'misto' : cr)); }
      if ('effects' in n && n.effects.length && !n.effectStyleId) hit('efeitosSemEstilo', n);
      if ('strokes' in n && n.strokes.length && ['FRAME', 'COMPONENT', 'RECTANGLE', 'ELLIPSE'].includes(n.type)) { const w = n.strokeWeight; const any = bv.strokeWeight || bv.strokeTopWeight || bv.strokeRightWeight || bv.strokeBottomWeight || bv.strokeLeftWeight; if (!any && (w === F.mixed || w === 1 || w === 2)) hit('tracosSoltos', n, 'traço=' + String(w === F.mixed ? 'misto' : w)); }
      if (/^(Frame|Rectangle|Ellipse|Group|Vector|Line|Text|Component|Instance|Quadro|Retângulo|Elipse|Grupo|Vetor|Linha|Texto|Sem nome)( \d+)?$/.test(n.name)) hit('nomesPadrao', n);
    }
    if (n.type === 'COMPONENT_SET' || (n.type === 'COMPONENT' && (!n.parent || n.parent.type !== 'COMPONENT_SET'))) { if (!n.description) hit('semDescricao', n); names[n.name] = (names[n.name] || 0) + 1; }
    if ('children' in n) n.children.forEach(c => walk(c, inInst || n.type === 'INSTANCE'));
  };
  walk(root, false);
  Object.keys(names).forEach(k => { if (names[k] > 1) { R.total.nomesDuplicados = (R.total.nomesDuplicados || 0) + 1; (R.itens.nomesDuplicados = R.itens.nomesDuplicados || []).push(k + ' ×' + names[k]); } });
  R.componentes = Object.keys(names).length;
  return R;
};
NX.hex = (c) => '#' + [c.r, c.g, c.b].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
NX.resolve = (v) => { let val = NX.val(v), d = 0; while (val && val.type === 'VARIABLE_ALIAS' && d++ < 6) { const t = NX._byId[val.id]; if (!t) return null; val = NX.val(t); } return val; };
NX.lum = (c) => { const f = (x) => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)); return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
NX.ratio = (a, b) => { const la = NX.lum(a), lb = NX.lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };
NX.colorOf = (paint, theme) => { const po = paint.opacity == null ? 1 : paint.opacity; const a = paint.boundVariables && paint.boundVariables.color; if (!a) return { c: paint.color, o: po }; let v = NX._byId[a.id]; const k = NX._key[a.id]; if (k && theme) { const p = k.split('::'); if (p[0] === NX.COL.dark || p[0] === NX.COL.light) v = NX.vars[(theme === 'light' ? NX.COL.light : NX.COL.dark) + '::' + p[1]] || v; } const val = v ? NX.resolve(v) : null; return val ? { c: val, o: po * (val.a == null ? 1 : val.a), nome: k ? k.split('::')[1] : null } : { c: paint.color, o: po }; };
// Contraste WCAG de todo texto visível da subárvore, simulando o tema pedido pelos nomes das variáveis (não altera nada).
NX.contrast = (root, theme, o) => {
  o = o || {}; const lim = o.lim || 30; const R = { tema: theme || 'dark', textos: 0, falhas: 0, desabilitados: 0, semCor: 0, min: null, itens: [] };
  const solid = (n) => { if (!('fills' in n) || n.fills === F.mixed) return null; const ps = n.fills.filter(p => p.visible !== false && p.type === 'SOLID'); return ps.length ? NX.colorOf(ps[ps.length - 1], theme) : null; };
  const app = NX.resolve(NX.cv('fundo/app', theme));
  const texts = (root.type === 'TEXT' ? [root] : []).concat(root.findAll ? root.findAll(n => n.type === 'TEXT') : []);
  for (const t of texts) {
    let vis = true, dis = false, bg = null, p = t, where = '';
    while (p && p.type !== 'PAGE' && p.type !== 'DOCUMENT') { if (p.visible === false || ('opacity' in p && p.opacity < 0.05)) { vis = false; break; } if (p !== t && !bg && p.type !== 'COMPONENT_SET') { const s = solid(p); if (s && s.o >= 0.99) bg = s; } if (p.type === 'COMPONENT' && !where) { where = (p.parent && p.parent.type === 'COMPONENT_SET' ? p.parent.name + ' · ' : '') + p.name; if (/Desabilitad/.test(p.name)) dis = true; } p = p.parent; }
    if (!vis) continue; R.textos++;
    const fg = solid(t); if (!fg) { R.semCor++; continue; }
    const ratio = NX.ratio(fg.c, bg ? bg.c : app), need = (t.fontSize !== F.mixed && t.fontSize >= 24) ? 3 : 4.5;
    if (R.min == null || ratio < R.min) R.min = Math.round(ratio * 100) / 100;
    if (ratio < need) { if (dis) { R.desabilitados++; continue; } R.falhas++; if (R.itens.length < lim) R.itens.push({ texto: t.characters.slice(0, 30), id: t.id, razao: Math.round(ratio * 100) / 100, pede: need, cor: (fg.nome || NX.hex(fg.c)), fundo: bg ? (bg.nome || NX.hex(bg.c)) : 'fundo/app', onde: where }); }
  }
  return R;
};
// ---------- FUNDAÇÕES ----------
const out = { steps: [] };
try {
  await NX.go('00'); await NX.reload(); await NX.font('Inter', 'Regular');
  const prim = NX.ensureCol(NX.COL.prim, 'Valor'), dark = NX.ensureCol(NX.COL.dark, 'Dark'), light = NX.ensureCol(NX.COL.light, 'Light'), med = NX.ensureCol(NX.COL.med, 'Padrão');
  const P = { 'grafite/950': '#14171C', 'grafite/900': '#1B1F26', 'grafite/850': '#242932', 'grafite/800': '#2B313B', 'grafite/500': '#6B7482', 'grafite/400': '#8F98A5', 'grafite/300': '#B4BBC6', 'grafite/100': '#E9ECF0', 'areia/50': '#FCFBF9', 'areia/100': '#F5F3EF', 'areia/200': '#ECE9E3', 'areia/300': '#DDD9D1', 'tinta/500': '#7C828C', 'tinta/600': '#5E6672', 'tinta/700': '#414853', 'tinta/900': '#171A1F', 'cobre/50': '#FFF9F4', 'cobre/100': '#F6E3D5', 'cobre/300': '#FFB48A', 'cobre/400': '#F0884A', 'cobre/500': '#D9773C', 'cobre/600': '#C2571A', 'cobre/700': '#A9480F', 'cobre/800': '#8F3B0A', 'cobre/850': '#7A3208', 'cobre/900': '#33261D', 'cobre/950': '#1B1208', 'verde/100': '#DFF0E4', 'verde/300': '#6BD699', 'verde/700': '#1A6B42', 'verde/950': '#1A2E24', 'ambar/100': '#FCF3D9', 'ambar/300': '#F2D666', 'ambar/700': '#956200', 'ambar/950': '#332B17', 'rosa/100': '#FAE1E4', 'rosa/400': '#F26D7E', 'rosa/700': '#9C1832', 'rosa/950': '#331C21', 'azul/100': '#E0E8F8', 'azul/300': '#86B1F7', 'azul/800': '#1B3A85', 'azul/950': '#1C2A40' };
  const pv = {}; Object.keys(P).forEach(k => { pv[k] = NX.setVar(prim, k, 'COLOR', NX.rgb(P[k], 1), [], 'var(--nx-prim-' + k.replace('/', '-') + ')'); });
  const PA = { 'preto/a08': ['#000000', 0.08], 'preto/a12': ['#000000', 0.12], 'preto/a20': ['#000000', 0.2], 'preto/a28': ['#000000', 0.28], 'grafite/950-a60': ['#14171C', 0.6], 'tinta/900-a32': ['#171A1F', 0.32] };
  Object.keys(PA).forEach(k => { pv[k] = NX.setVar(prim, k, 'COLOR', NX.rgb(PA[k][0], PA[k][1]), [], 'var(--nx-prim-' + k.replace('/', '-') + ')'); });
  out.steps.push('primitivos: ' + Object.keys(pv).length);
  const BG = ['FRAME_FILL', 'SHAPE_FILL'], TX = ['TEXT_FILL', 'SHAPE_FILL', 'STROKE_COLOR'], BD = ['STROKE_COLOR', 'SHAPE_FILL', 'FRAME_FILL'], AC = ['FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL', 'STROKE_COLOR'];
  const S = [['fundo/app', 'grafite/950', 'areia/100', BG.concat(['EFFECT_COLOR'])], ['fundo/superficie', 'grafite/900', 'areia/50', BG], ['fundo/superficie-2', 'grafite/850', 'areia/200', BG], ['texto/1', 'grafite/100', 'tinta/900', TX], ['texto/2', 'grafite/300', 'tinta/700', TX], ['texto/3', 'grafite/400', 'tinta/600', TX], ['borda/sutil', 'grafite/800', 'areia/300', BD], ['borda/forte', 'grafite/500', 'tinta/500', BD], ['marca/acento', 'cobre/400', 'cobre/700', AC], ['marca/acento-hover', 'cobre/300', 'cobre/800', AC], ['marca/acento-pressionado', 'cobre/500', 'cobre/850', AC], ['marca/sobre-acento', 'cobre/950', 'cobre/50', TX], ['marca/acento-sutil', 'cobre/900', 'cobre/100', BG], ['estado/sucesso', 'verde/300', 'verde/700', AC], ['estado/sucesso-sutil', 'verde/950', 'verde/100', BG], ['estado/alerta', 'ambar/300', 'ambar/700', AC], ['estado/alerta-sutil', 'ambar/950', 'ambar/100', BG], ['estado/perigo', 'rosa/400', 'rosa/700', AC], ['estado/perigo-sutil', 'rosa/950', 'rosa/100', BG], ['estado/info', 'azul/300', 'azul/800', AC], ['estado/info-sutil', 'azul/950', 'azul/100', BG], ['foco/anel', 'cobre/300', 'cobre/600', ['STROKE_COLOR', 'EFFECT_COLOR']], ['sombra/flutuante', 'preto/a20', 'preto/a08', ['EFFECT_COLOR']], ['sombra/modal', 'preto/a28', 'preto/a12', ['EFFECT_COLOR']], ['veu/fundo', 'grafite/950-a60', 'tinta/900-a32', BG]];
  S.forEach(r => { const web = 'var(--nx-' + r[0].replace('/', '-') + ')'; NX.setVar(dark, r[0], 'COLOR', F.variables.createVariableAlias(pv[r[1]]), r[3], web); NX.setVar(light, r[0], 'COLOR', F.variables.createVariableAlias(pv[r[2]]), r[3], web); });
  out.steps.push('semânticas: ' + S.length + ' em cada tema');
  [2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96].forEach(px => NX.setVar(med, 'espaco/' + px, 'FLOAT', px, ['GAP'], 'var(--nx-espaco-' + px + ')'));
  [['xs', 2], ['sm', 4], ['md', 8], ['lg', 12], ['xl', 16], ['total', 999]].forEach(r => NX.setVar(med, 'raio/' + r[0], 'FLOAT', r[1], ['CORNER_RADIUS'], 'var(--nx-raio-' + r[0] + ')'));
  [['traco/fino', 1], ['traco/fio', 2]].forEach(r => NX.setVar(med, r[0], 'FLOAT', r[1], ['STROKE_FLOAT'], 'var(--nx-' + r[0].replace('/', '-') + ')'));
  [['tamanho/alvo', 44], ['tamanho/linha', 44], ['tamanho/linha-celular', 48], ['tamanho/linha-tabela', 32], ['tamanho/no', 20], ['tamanho/no-agora', 24], ['tamanho/calha', 32], ['tamanho/icone', 20], ['tamanho/icone-p', 16]].forEach(r => NX.setVar(med, r[0], 'FLOAT', r[1], ['WIDTH_HEIGHT'], 'var(--nx-' + r[0].replace('/', '-') + ')'));
  out.steps.push('medidas ok');
  const T = [['Display', 'Red Hat Display', 600, 28, 32, -1, 'O único título da tela no desktop.'], ['Título', 'Red Hat Display', 600, 22, 28, -0.5, 'Item do cartão Agora, título de tela no celular, modal.'], ['Subtítulo', 'Red Hat Text', 600, 18, 24, 0, 'Cabeçalho de painel, cartão de proposta, coluna de Kanban.'], ['Corpo', 'Red Hat Text', 400, 15, 22, 0, 'Texto corrido, descrições, campos.'], ['Corpo forte', 'Red Hat Text', 500, 15, 22, 0, 'Título de item de lista.'], ['Corpo pequeno', 'Red Hat Text', 400, 13, 18, 0, 'Segunda linha do item, ajuda de campo, elo.'], ['Legenda', 'Red Hat Text', 500, 12, 16, 1, 'Menor texto do sistema. Nunca abaixo de 12 px.'], ['Legenda forte', 'Red Hat Text', 600, 12, 16, 1, 'Rótulo do destino ativo na barra inferior do celular (com o nó e o ícone mais forte).'], ['Rótulo', 'Red Hat Text', 600, 14, 20, 0, 'Botões, chips, abas, rótulo de seção, item ativo. Nunca em caixa alta.'], ['Rótulo médio', 'Red Hat Text', 500, 14, 20, 0, 'Item inativo de navegação.'], ['Número/G', 'Red Hat Mono', 500, 28, 32, -1, 'Leituras grandes: tempo restante, cronômetro, saldo.'], ['Número/M', 'Red Hat Mono', 500, 15, 22, 0, 'Totais de tabela, XP, fração principal.'], ['Número/P', 'Red Hat Mono', 400, 13, 18, 0, 'Horas, datas DD/MM, R$, contadores, numeração 01–07.'], ['Corpo forte riscado', 'Red Hat Text', 500, 15, 22, 0, 'Título de tarefa concluída.', 'STRIKETHROUGH'], ['Corpo pequeno riscado', 'Red Hat Text', 400, 13, 18, 0, 'Valor antigo em texto no antes → depois da proposta do assistente.', 'STRIKETHROUGH'], ['Número/P riscado', 'Red Hat Mono', 400, 13, 18, 0, 'Valor antigo em número no antes → depois da proposta do assistente.', 'STRIKETHROUGH']];
  out.fontStyles = {};
  for (const r of T) { const style = await NX.styleFor(r[1], r[2]); await NX.font(r[1], style); const s = NX.ts[r[0]] || F.createTextStyle(); s.name = r[0]; s.fontName = { family: r[1], style }; s.fontSize = r[3]; s.lineHeight = { value: r[4], unit: 'PIXELS' }; s.letterSpacing = { value: r[5], unit: 'PERCENT' }; s.textDecoration = r[7] || 'NONE'; s.description = r[6]; NX.ts[r[0]] = s; out.fontStyles[r[0]] = r[1] + ' ' + style; }
  out.steps.push('estilos de texto: ' + T.length);
  const sh = (y, blur, spread, v) => { let e = { type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.2 }, offset: { x: 0, y }, radius: blur, spread, visible: true, blendMode: 'NORMAL' }; try { e = Object.assign({}, F.variables.setBoundVariableForEffect(e, 'color', v), { spread }); } catch (err) { out.fxBindErr = String(err.message || err); } return e; };
  for (const th of [['Dark', 'dark'], ['Light', 'light']]) {
    const defs = [['Flutuante', [sh(4, 16, 0, NX.cv('sombra/flutuante', th[1]))]], ['Modal', [sh(8, 32, 0, NX.cv('sombra/modal', th[1]))]], ['Foco', [sh(0, 0, 4, NX.cv('foco/anel', th[1])), sh(0, 0, 2, NX.cv('fundo/app', th[1]))]]];
    for (const d of defs) { const name = 'Efeito/' + th[0] + '/' + d[0]; const s = NX.es[name] || F.createEffectStyle(); s.name = name; s.effects = d[1]; NX.es[name] = s; }
  }
  out.steps.push('estilos de efeito: ' + Object.keys(NX.es).length);
  const r = await NX.reload(); out.cols = r.cols; out.vars = r.vars; out.textStyles = r.textStyles.length; out.effectStyles = r.effectStyles;
  out.warn = NX.warn.slice();
} catch (e) { out.error = String(e && e.message || e); out.stack = String(e && e.stack || '').slice(0, 500); }
out.file = F.root.name; out.page = F.currentPage.name;
return out;
}); try { localStorage.setItem('NX_SRC', '(' + __f.toString() + ')()'); } catch (e) {} return await __f(); })()