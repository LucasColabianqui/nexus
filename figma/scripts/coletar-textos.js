// Só leitura: junta os textos visíveis das telas (páginas 02 a 06) para a revisão de pt-BR. Grava em estado/textos.json.
(async () => { try {
  const out = { paginas: {}, total: 0, suspeitos: [] };
  const vis = (n) => { for (let p = n; p && p.type !== 'PAGE'; p = p.parent) if (p.visible === false) return false; return true; };
  const SUS = /^(Rótulo|Título|Texto|Valor|Descrição|Detalhe|Label|Value|Lorem|Placeholder|Nome|Item \d+|Opção \d+)$|lorem|ipsum|  |\s$|^\s/i;
  for (const pre of ['02', '03', '04', '05', '06']) {
    const pg = NX.page(pre); await pg.loadAsync();
    const mapa = {};
    for (const tela of pg.children.filter(n => n.type === 'FRAME' && n.name.includes(' / '))) {
      for (const t of tela.findAll(n => n.type === 'TEXT')) {
        if (!vis(t)) continue; const s = t.characters; if (!s.trim()) continue;
        if (!mapa[s]) mapa[s] = []; if (!mapa[s].includes(tela.name)) mapa[s].push(tela.name);
        if (SUS.test(s)) out.suspeitos.push({ texto: s, tela: tela.name, camada: t.name });
      }
    }
    out.paginas[pg.name] = Object.entries(mapa).map(([texto, telas]) => ({ texto, telas: telas.length > 3 ? telas.slice(0, 3).concat('+' + (telas.length - 3)) : telas }));
    out.total += Object.keys(mapa).length;
  }
  await NX.save('textos', out);
  return { ok: true, total: out.total, porPagina: Object.fromEntries(Object.entries(out.paginas).map(([k, v]) => [k, v.length])), suspeitos: out.suspeitos.slice(0, 40), nSuspeitos: out.suspeitos.length };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 400) }; } })()
