// Versão clara de todas as telas (resposta do dono, 16/11: os dois temas, claro como padrão).
// Para cada quadro "/ Dark /" sem gêmeo protegido, clona, troca as variáveis para Cor · Light e põe à direita do bloco escuro da página.
// Idempotente: refaz os gêmeos que ele mesmo gerou. Páginas em window.NX_PAGINAS (padrão: 02 a 06).
// Rode depois de qualquer script de tela e de aplicar-textos.
(async () => { try {
  const PROTEGIDAS = new Set(['Hoje / Desktop / Light / Dia cheio', 'Hoje / Celular / Light / Dia cheio', 'Assistente / Desktop / Light / Com decisão', 'Assistente / Celular / Light / Com decisão', 'Tarefas / Desktop / Light / Kanban', 'Tarefas / Celular / Light / Kanban', 'Estudos / Desktop / Light / Visão geral', 'Estudos / Celular / Light / Visão geral', 'Configurações / Desktop / Light / Tema']);
  const ROT_PROTEGIDOS = new Set(['Rótulo · Hoje · Light', 'Rótulo · Assistente · Light', 'Rótulo · Tarefas · Light', 'Rótulo · Estudos · Light']);
  const paginas = window.NX_PAGINAS || ['02', '03', '04', '05', '06'];
  const out = {};
  for (const pre of paginas) {
    await NX.go(pre); const pg = figma.currentPage;
    const darks = pg.children.filter(n => n.type === 'FRAME' && n.name.includes('/ Dark /'));
    const maxR = Math.max(...darks.map(n => n.x + n.width));
    const off = Math.max(2040, Math.ceil((maxR + 130) / 10) * 10);
    // limpa o que foi gerado antes
    pg.children.filter(n => n.type === 'FRAME' && n.name.includes('/ Light /') && !PROTEGIDAS.has(n.name)).forEach(n => n.remove());
    pg.children.filter(n => n.type === 'TEXT' && n.name.startsWith('Rótulo · ') && n.name.endsWith(' · Light') && !ROT_PROTEGIDOS.has(n.name)).forEach(n => n.remove());
    const nomes = new Set(pg.children.map(n => n.name));
    const gerados = []; let falhas = 0;
    for (const d of darks) {
      const nome = d.name.replace('/ Dark /', '/ Light /'); if (nomes.has(nome)) continue;
      const l = d.clone(); l.name = nome; l.x = d.x + off; l.y = d.y; await NX.applyTheme(l, 'light');
      falhas += NX.contrast(l, 'light').falhas; gerados.push(l);
    }
    const rots = pg.children.filter(n => n.type === 'TEXT' && n.name.startsWith('Rótulo · ') && Math.abs(n.x) < 1);
    for (const r of rots) {
      if (!gerados.some(g => Math.abs(g.y - (r.y + 96)) < 2)) continue;
      await NX.rotulo(r.name.slice('Rótulo · '.length) + ' · Light', off, r.y);
    }
    out[pg.name] = { gerados: gerados.length, deslocamento: off, contraste: falhas, aud: NX.audit(pg).itens };
  }
  return { ok: true, out, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
