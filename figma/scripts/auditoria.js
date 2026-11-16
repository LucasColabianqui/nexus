// Auditoria final da página 01 (somente leitura). Guarda o resultado em window.NX_AUD e em figma/estado/biblioteca.json.
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const pg = figma.currentPage;
  const aud = NX.audit(pg, { lim: 15 });
  const dark = NX.contrast(pg, 'dark', { lim: 10 }), light = NX.contrast(pg, 'light', { lim: 10 });
  const sets = pg.findAll(n => n.type === 'COMPONENT_SET' || (n.type === 'COMPONENT' && n.parent.type !== 'COMPONENT_SET'));
  const porGrupo = {}; let variantes = 0;
  sets.forEach(s => { let p = s.parent; while (p && !/^Grupo · /.test(p.name)) p = p.parent; const gname = p ? p.name.replace('Grupo · ', '') : 'fora de grupo'; const nv = s.type === 'COMPONENT_SET' ? s.children.length : 1; variantes += nv; (porGrupo[gname] = porGrupo[gname] || []).push(s.name + (nv > 1 ? ' (' + nv + ')' : '')); });
  const conj = sets.filter(s => s.type === 'COMPONENT_SET');
  const eixoEstado = (s) => { const d = s.componentPropertyDefinitions; const k = Object.keys(d).find(k => d[k].type === 'VARIANT' && k.split('#')[0] === 'Estado'); return k ? d[k].variantOptions : null; };
  const semFoco = conj.filter(s => { const v = eixoEstado(s); return v && v.includes('Hover') && !v.includes('Foco'); }).map(s => s.name);
  const comFoco = conj.filter(s => { const v = eixoEstado(s); return v && v.includes('Foco'); });
  const alvo = []; comFoco.forEach(s => s.children.filter(v => /Estado=Foco/.test(v.name)).forEach(v => { const h = Math.round(v.height), w = Math.round(v.width); if (h < 44 || w < 44) alvo.push(s.name + ' · ' + v.name + ' · ' + w + '×' + h); }));
  const maisDe30 = conj.filter(s => s.children.length > 30).map(s => s.name + ' ' + s.children.length);
  const vazios100 = pg.findAll(n => n.type === 'FRAME' && n.children.length === 0 && Math.round(n.height) === 100).length;
  const soltosTopo = pg.children.filter(n => !/^Grupo · /.test(n.name)).map(n => n.name);
  const icones = sets.filter(s => /^Ícone\//.test(s.name)).length;
  const R = { etapa: 'biblioteca', data: '16/11/2026', pagina: pg.name, componentes: sets.length, icones, componentesSemIcones: sets.length - icones, variantes, porGrupo,
    auditoria: { nos: aud.nos, instancias: aud.instancias, totais: aud.total, itens: aud.itens },
    contraste: { dark: { textos: dark.textos, falhas: dark.falhas, minimo: dark.min, itens: dark.itens }, light: { textos: light.textos, falhas: light.falhas, minimo: light.min, itens: light.itens } },
    foco: { conjuntosComFoco: comFoco.length, interativosSemFoco: semFoco }, alvoAbaixoDe44: alvo, conjuntosComMaisDe30: maisDe30, quadrosVaziosDe100: vazios100, soltosNoTopo: soltosTopo };
  window.NX_AUD = R; R.salvo = await NX.save('biblioteca', R);
  return Object.assign({}, R, { porGrupo: Object.fromEntries(Object.entries(porGrupo).map(([k, v]) => [k, v.length])) });
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600) }; } })()
