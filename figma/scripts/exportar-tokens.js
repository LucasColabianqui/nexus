// Só leitura: exporta variáveis, estilos de texto e de efeito para estado/tokens-figma.json.
// Depois: python -I figma/ferramentas/gerar-codigo.py (gera figma/codigo/tokens.json e tokens.css).
(async () => { try {
  const hex = (c) => '#' + [c.r, c.g, c.b].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('') + (c.a !== undefined && c.a < 1 ? Math.round(c.a * 255).toString(16).padStart(2, '0') : '');
  const cache = {};
  const nomeVar = async (id) => { if (!(id in cache)) { const v = await figma.variables.getVariableByIdAsync(id); const col = v ? await figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId) : null; cache[id] = v ? { nome: v.name, colecao: col ? col.name : null } : null; } return cache[id]; };
  const valor = async (v) => (v && v.type === 'VARIABLE_ALIAS') ? { alias: await nomeVar(v.id) } : (v && typeof v === 'object' && 'r' in v) ? { cor: hex(v) } : { valor: v };
  const out = { colecoes: [], texto: [], efeito: [] };
  for (const c of await figma.variables.getLocalVariableCollectionsAsync()) {
    const vars = [];
    for (const id of c.variableIds) { const v = await figma.variables.getVariableByIdAsync(id); vars.push({ nome: v.name, tipo: v.resolvedType, descricao: v.description || '', escopos: v.scopes, ...(await valor(v.valuesByMode[c.modes[0].modeId])) }); }
    out.colecoes.push({ nome: c.name, variaveis: vars });
  }
  for (const s of await figma.getLocalTextStylesAsync()) out.texto.push({ nome: s.name, descricao: s.description || '', familia: s.fontName.family, estilo: s.fontName.style, tamanho: s.fontSize, alturaLinha: s.lineHeight, espacamento: s.letterSpacing, decoracao: s.textDecoration, caixa: s.textCase, recursos: s.fontFeatureSettings || null });
  for (const s of await figma.getLocalEffectStylesAsync()) {
    const efs = [];
    for (const e of s.effects) { const cv = e.boundVariables && e.boundVariables.color ? await nomeVar(e.boundVariables.color.id) : null; efs.push({ tipo: e.type, cor: e.color ? hex(e.color) : null, corVar: cv, x: e.offset ? e.offset.x : 0, y: e.offset ? e.offset.y : 0, raio: e.radius, spread: e.spread || 0, visivel: e.visible }); }
    out.efeito.push({ nome: s.name, descricao: s.description || '', efeitos: efs });
  }
  await NX.save('tokens-figma', out);
  return { ok: true, colecoes: out.colecoes.map(c => c.nome + ' ' + c.variaveis.length), texto: out.texto.length, efeito: out.efeito.length, exemploTexto: out.texto[0], exemploEfeito: out.efeito[2] };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 400) }; } })()
