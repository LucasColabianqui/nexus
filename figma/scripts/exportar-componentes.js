// Só leitura no arquivo (cria e apaga uma instância temporária da marca para exportar o claro).
// Exporta a especificação dos componentes da página 01, os ícones e a marca em SVG para estado/componentes-figma.json.
// Depois: python -I figma/ferramentas/gerar-codigo.py
(async () => { try {
  const p1 = NX.page('01'); await p1.loadAsync();
  const cacheVar = {}, cacheEst = {};
  const nomeVar = async (id) => { if (!(id in cacheVar)) { const v = await figma.variables.getVariableByIdAsync(id); cacheVar[id] = v ? v.name : null; } return cacheVar[id]; };
  const nomeEst = async (id) => { if (!id || typeof id !== 'string') return null; if (!(id in cacheEst)) { const s = await figma.getStyleByIdAsync(id); cacheEst[id] = s ? s.name : null; } return cacheEst[id]; };
  const ids = (bv, acc) => { if (!bv) return; for (const v of Object.values(bv)) { if (Array.isArray(v)) v.forEach(x => x && x.id && acc.add(x.id)); else if (v && v.id) acc.add(v.id); } };
  const coletar = async (raiz) => {
    const vs = new Set(), tx = new Set(), fx = new Set();
    const nos = [raiz].concat(raiz.findAll ? raiz.findAll(() => true) : []);
    for (const n of nos) {
      ids(n.boundVariables, vs);
      for (const k of ['fills', 'strokes']) if (Array.isArray(n[k])) n[k].forEach(p => ids(p.boundVariables, vs));
      if (Array.isArray(n.effects)) n.effects.forEach(e => ids(e.boundVariables, vs));
      if (n.type === 'TEXT') { const s = await nomeEst(n.textStyleId); if (s) tx.add(s); }
      const e = await nomeEst(n.effectStyleId); if (e) fx.add(e);
    }
    const nomes = new Set(); for (const id of vs) { const nm = await nomeVar(id); if (nm) nomes.add(nm); }
    return { variaveis: [...nomes].sort(), estilosTexto: [...tx].sort(), estilosEfeito: [...fx].sort() };
  };
  const out = { grupos: [], icones: {}, marca: {} };
  for (const g of p1.children.filter(n => n.name.startsWith('Grupo · '))) {
    const comps = g.findAll(n => n.type === 'COMPONENT_SET' || (n.type === 'COMPONENT' && n.parent.type !== 'COMPONENT_SET'));
    const lista = [];
    for (const c of comps) {
      const padrao = c.type === 'COMPONENT_SET' ? (c.defaultVariant || c.children[0]) : c;
      const props = [];
      for (const [k, d] of Object.entries(c.componentPropertyDefinitions || {})) {
        const p = { nome: k.split('#')[0], tipo: d.type };
        if (d.variantOptions) p.opcoes = d.variantOptions;
        if (d.type === 'INSTANCE_SWAP') { const m = await figma.getNodeByIdAsync(d.defaultValue); p.padrao = m ? m.name : ''; if (d.preferredValues) { const pv = []; for (const x of d.preferredValues) { const m2 = await figma.getNodeByIdAsync(x.key) || null; if (m2) pv.push(m2.name); } p.preferidos = pv; } }
        else p.padrao = String(d.defaultValue);
        props.push(p);
      }
      const uso = c.name.startsWith('Ícone/') ? { variaveis: [], estilosTexto: [], estilosEfeito: [] } : await coletar(c);
      lista.push({ nome: c.name, tipo: c.type === 'COMPONENT_SET' ? 'conjunto' : 'componente', descricao: c.description || '', variantes: c.type === 'COMPONENT_SET' ? c.children.length : 1, largura: Math.round(padrao.width), altura: Math.round(padrao.height), props, ...uso });
      if (c.name.startsWith('Ícone/')) out.icones[c.name] = await c.exportAsync({ format: 'SVG_STRING' });
      if (c.name.startsWith('Marca/')) {
        const vars = c.type === 'COMPONENT_SET' ? c.children : [c];
        for (const v of vars) {
          const base = c.name + (c.type === 'COMPONENT_SET' ? ' ' + v.name.replace(/[=,]/g, ' ') : '');
          out.marca[base + ' escuro'] = await v.exportAsync({ format: 'SVG_STRING' });
          const tmp = v.createInstance(); p1.appendChild(tmp); tmp.x = -5000; tmp.y = -5000;
          try { await NX.applyTheme(tmp, 'light'); out.marca[base + ' claro'] = await tmp.exportAsync({ format: 'SVG_STRING' }); } finally { tmp.remove(); }
        }
      }
    }
    out.grupos.push({ nome: g.name.replace('Grupo · ', ''), componentes: lista });
  }
  await NX.save('componentes-figma', out);
  return { ok: true, grupos: out.grupos.map(g => g.nome + ' ' + g.componentes.length), icones: Object.keys(out.icones).length, marca: Object.keys(out.marca), exemplo: out.grupos[1].componentes.find(c => c.nome === 'Botão') };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 500) }; } })()
