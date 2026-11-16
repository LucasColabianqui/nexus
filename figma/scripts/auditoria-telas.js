// Só leitura: auditoria final das telas (páginas 02 a 07). Grava em estado/telas.json.
(async () => { try {
  const vis = (n, raiz) => { for (let p = n; p && p !== raiz.parent; p = p.parent) if (p.visible === false) return false; return true; };
  const comp = (n) => n.mainComponent ? (n.mainComponent.parent && n.mainComponent.parent.type === 'COMPONENT_SET' ? n.mainComponent.parent.name : n.mainComponent.name) : '';
  const prop = (n, nome) => { const e = Object.entries(n.componentProperties || {}).find(([k]) => k.split('#')[0] === nome); return e ? e[1].value : null; };
  const out = { paginas: {}, telas: 0, problemas: [] };
  for (const pre of ['02', '03', '04', '05', '06', '07']) {
    const pg = NX.page(pre); await pg.loadAsync();
    const telas = pg.children.filter(n => n.type === 'FRAME' && n.name.includes(' / '));
    const aud = NX.audit(pg).itens; const nAud = Object.values(aud).reduce((s, v) => s + (Array.isArray(v) ? v.length : 1), 0);
    let contraste = 0;
    for (const t of telas) {
      const tema = t.name.includes('/ Light /') ? 'light' : 'dark';
      contraste += NX.contrast(t, tema).falhas;
      const inst = t.findAll(n => n.type === 'INSTANCE' && vis(n, t));
      // Com véu de modal, o que fica embaixo dele está inerte: só conta o Primário do modal.
      const veu = t.children.findIndex(n => n.visible && n.type === 'INSTANCE' && comp(n) === 'Modal/Véu');
      const topo = (n) => { let p = n; while (p.parent !== t) p = p.parent; return t.children.indexOf(p); };
      const prim = inst.filter(n => comp(n) === 'Botão' && prop(n, 'Tipo') === 'Primário' && (veu < 0 || topo(n) > veu)).length;
      const agora = inst.filter(n => comp(n) === 'Nó' && prop(n, 'Estado') === 'Agora').length;
      const pequenos = t.findAll(n => n.type === 'TEXT' && vis(n, t) && typeof n.fontSize === 'number' && n.fontSize < 12).map(n => n.characters.slice(0, 20));
      if (prim > 1) out.problemas.push(t.name + ': ' + prim + ' botões Primário');
      if (agora > 1) out.problemas.push(t.name + ': ' + agora + ' nós Agora');
      if (pequenos.length) out.problemas.push(t.name + ': texto < 12 px em ' + pequenos.slice(0, 3).join(' | '));
    }
    out.paginas[pg.name] = { telas: telas.length, auditoria: nAud, contraste };
    out.telas += telas.length;
  }
  await NX.save('telas', out);
  return out;
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 400) }; } })()
