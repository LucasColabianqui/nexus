// Nav/Item, Nav/Grupo e Nav/Lateral (sidebar do desktop, spec navigation).
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Navegação e contêineres', 'Sidebar do desktop (expandida e recolhida, com 3 e 15 módulos), barra inferior do celular, cabeçalho de página, modal, folha inferior, véu, gaveta e cartão de módulo.', 5);
  ['Item de navegação', 'Sidebar'].forEach(t => NX.dropBlock(g, t));
  const id = async (n) => (await NX.find('Ícone/' + n)).id;
  // Trilho de 12 px com o fio de 2 px em borda sutil; no item ativo, o nó cobre de 8 px sobre o fio.
  const trilho = (ativo) => { const f = figma.createFrame(); f.name = 'Trilho'; f.fills = []; f.resize(12, 44); f.clipsContent = false; const l = NX.rect(2, 44, 'borda/sutil', { name: 'Fio' }); f.appendChild(l); l.x = 5; l.y = 0; l.constraints = { horizontal: 'CENTER', vertical: 'STRETCH' }; if (ativo) { const d = NX.dot(8, 'marca/acento', { name: 'Nó ativo' }); f.appendChild(d); d.x = 2; d.y = 18; d.constraints = { horizontal: 'CENTER', vertical: 'CENTER' }; } NX.sz(f, { v: 'FILL' }); return f; };

  const ni = await NX.matrix('Nav/Item', { 'Estado': ['Padrão', 'Hover', 'Foco', 'Ativo'], 'Modo': ['Expandido', 'Recolhido'] }, async (c) => {
    const at = c.Estado === 'Ativo', exp = c.Modo === 'Expandido', hov = c.Estado === 'Hover', tx = (at || hov) ? 'texto/1' : 'texto/2';
    const kids = [await NX.icon('lista', 20, tx)];
    if (exp) kids.push(await NX.text('Tarefas', at ? 'Rótulo' : 'Rótulo médio', tx, { name: 'Rótulo', fillW: true, lines: 1 }), await NX.text('12', 'Número/P', 'texto/3', { name: 'Contagem' }));
    const cont = NX.box({ name: 'Conteúdo', dir: 'H', h: 44, px: 12, gap: 12, cross: 'CENTER', main: exp ? 'MIN' : 'CENTER', radius: 'md', fill: at ? 'marca/acento-sutil' : hov ? 'fundo/superficie' : null, grow: exp ? { h: 'FILL' } : null, kids });
    if (!exp) { cont.resize(44, 44); cont.primaryAxisSizingMode = 'FIXED'; NX.bindSize(cont, 'width', 'tamanho/alvo'); }
    if (c.Estado === 'Foco') await NX.fx(cont, 'Foco');
    return NX.box({ name: 'Item', dir: 'H', w: exp ? 236 : 60, h: 44, gap: 4, cross: 'CENTER', kids: [trilho(at), cont] });
  }, { cols: 'Modo', rows: 'Estado', desc: 'Item da sidebar: 44 px. O trilho de 12 px leva o fio da navegação; empilhe sem intervalo para o fio correr contínuo. Ativo = nó cobre no fio + fundo de acento sutil + peso 600 (forma, fundo e peso, nunca só cor). Recolhido: só o ícone, com o nome na Dica ao passar o ponteiro e ao focar. Contagem em mono, opcional.' });
  NX.setTextProp(ni, 'Rótulo', 'Rótulo', 'Tarefas'); NX.setTextProp(ni, 'Contagem', 'Contagem', '12'); NX.setBoolProp(ni, 'Mostrar contagem', 'Contagem', false); NX.setSwapProp(ni, 'Ícone', 'Ícone', await id('lista'));

  const ng = await NX.matrix('Nav/Grupo', { 'Aberto': ['Sim', 'Não'], 'Estado': ['Padrão', 'Hover', 'Foco'] }, async (c) => {
    const seta = await NX.icon(c.Aberto === 'Sim' ? 'chevron-baixo' : 'chevron-direita', 16, 'texto/3'); seta.name = 'Seta';
    const cont = NX.box({ name: 'Conteúdo', dir: 'H', h: 44, px: 12, gap: 8, cross: 'CENTER', radius: 'md', fill: c.Estado === 'Hover' ? 'fundo/superficie' : null, grow: { h: 'FILL' }, kids: [await NX.text('Pessoal', 'Rótulo médio', c.Estado === 'Hover' ? 'texto/2' : 'texto/3', { name: 'Rótulo', fillW: true }), await NX.text('9', 'Número/P', 'texto/3', { name: 'Contagem' }), seta] });
    if (c.Estado === 'Foco') await NX.fx(cont, 'Foco');
    return NX.box({ name: 'Grupo', dir: 'H', w: 236, h: 44, gap: 4, cross: 'CENTER', kids: [trilho(false), cont] });
  }, { desc: 'Cabeçalho de grupo da sidebar com 15 módulos (Pessoal, Profissional): rótulo em caixa normal, contagem em mono e seta. Recolhe e expande o grupo; o estado fica salvo por pessoa.' });
  NX.setTextProp(ng, 'Rótulo', 'Rótulo', 'Pessoal'); NX.setTextProp(ng, 'Contagem', 'Contagem', '9');

  const PRO = [['Tarefas', 'lista', 12], ['Agenda', 'calendario'], ['Projetos', 'pasta'], ['Clientes', 'pessoas'], ['Execução', 'tocar'], ['Organização interna', 'repetir']];
  const PES = [['Notas', 'nota'], ['Estudos', 'livro'], ['Hábitos', 'fogo'], ['Finanças', 'carteira'], ['Investimentos', 'grafico'], ['Saúde e dieta', 'coracao'], ['Biblioteca', 'grade'], ['Videoteca', 'filme'], ['Jogador', 'trofeu']];
  const lateral = async (exp, quinze) => {
    const modo = exp ? 'Expandido' : 'Recolhido';
    const item = async (rot, icon, est, cnt) => { const p = { 'Estado': est || 'Padrão', 'Modo': modo, 'Ícone': await id(icon), 'Rótulo': rot }; if (cnt != null) { p['Contagem'] = String(cnt); p['Mostrar contagem'] = true; } const i = await NX.inst('Nav/Item', p); i.name = rot; if (exp) NX.sz(i, { h: 'FILL' }); return i; };
    const sep = () => NX.box({ name: 'Separador', dir: 'H', h: 16, gap: 4, cross: 'CENTER', grow: { h: 'FILL' }, kids: [trilho(false), NX.hair({})] });
    let cabeca;
    if (exp) {
      const cap = await NX.inst('Botão/Captura', { 'Plataforma': 'Desktop', 'Estado': 'Padrão' }); cap.name = 'Capturar';
      const busca = NX.box({ name: 'Buscar ou capturar', dir: 'H', h: 44, pl: 12, pr: 8, gap: 8, cross: 'CENTER', radius: 'md', fill: 'fundo/superficie', stroke: 'borda/forte', grow: { h: 'FILL' }, kids: [await NX.icon('busca', 16, 'texto/2'), await NX.text('Buscar ou capturar', 'Corpo', 'texto/3', { name: 'Exemplo', fillW: true, lines: 1 }), await NX.text('Ctrl K', 'Número/P', 'texto/3', { name: 'Atalho' })] });
      cabeca = NX.box({ name: 'Cabeça', dir: 'V', gap: 8, px: 8, pt: 12, pb: 8, grow: { h: 'FILL' }, kids: [NX.box({ name: 'Marca e captura', dir: 'H', pl: 8, cross: 'CENTER', main: 'SPACE_BETWEEN', grow: { h: 'FILL' }, kids: [await NX.inst('Marca/Assinatura'), cap] }), busca] });
    } else {
      const cap = await NX.inst('Botão/Captura', { 'Plataforma': 'Desktop', 'Estado': 'Padrão' }); cap.name = 'Capturar';
      const bb = await NX.inst('Botão/Ícone', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Ícone': await id('busca') }); bb.name = 'Buscar ou capturar';
      const simb = NX.box({ name: 'Marca', dir: 'H', w: 44, h: 44, main: 'CENTER', cross: 'CENTER', kids: [await NX.inst('Marca/Símbolo', { 'Tipo': 'Padrão' })] });
      cabeca = NX.box({ name: 'Cabeça', dir: 'V', gap: 8, pt: 12, pb: 8, cross: 'CENTER', grow: { h: 'FILL' }, kids: [simb, cap, bb] });
    }
    const fixos = [await item('Hoje', 'casa', 'Ativo'), await item('Assistente', 'assistente')];
    const mods = [];
    if (!quinze) { mods.push(await item('Tarefas', 'lista', 'Padrão', 12), await item('Estudos', 'livro'), await item('Finanças', 'carteira'), await item('Ligar módulos', 'elo')); }
    else {
      for (const grp of [['Profissional', PRO], ['Pessoal', PES]]) {
        if (exp) { const h = await NX.inst('Nav/Grupo', { 'Aberto': 'Sim', 'Estado': 'Padrão', 'Rótulo': grp[0], 'Contagem': String(grp[1].length) }); h.name = 'Grupo ' + grp[0]; NX.sz(h, { h: 'FILL' }); mods.push(h); }
        else mods.push(sep());
        for (const m of grp[1]) mods.push(await item(m[0], m[1], 'Padrão', m[2]));
      }
    }
    mods.push(NX.box({ name: 'Continuação do fio', dir: 'H', grow: { h: 'FILL', v: 'FILL' }, kids: [trilho(false)] }));
    const rod = [await item('Alertas', 'sino', 'Padrão', 3), await item('Configurações', 'engrenagem'), await item(exp ? 'Recolher menu' : 'Expandir menu', exp ? 'chevron-esquerda' : 'chevron-direita')];
    const nav = NX.box({ name: 'Navegação', dir: 'V', pl: 4, pr: exp ? 8 : 0, pb: 8, grow: { h: 'FILL', v: 'FILL' }, kids: [NX.box({ name: 'Fixos', dir: 'V', grow: { h: 'FILL' }, kids: fixos }), sep(), NX.box({ name: 'Miolo', dir: 'V', clip: true, grow: { h: 'FILL', v: 'FILL' }, kids: mods }), sep(), NX.box({ name: 'Rodapé', dir: 'V', grow: { h: 'FILL' }, kids: rod })] });
    return NX.box({ name: 'Sidebar', dir: 'V', w: exp ? 248 : 64, h: 900, fill: 'fundo/app', stroke: 'borda/sutil', sides: { r: 1 }, kids: [cabeca, nav] });
  };
  const comps = [];
  for (const q of [false, true]) for (const exp of [true, false]) comps.push(NX.comp(await lateral(exp, q), 'Módulos=' + (q ? '15' : '3') + ', Modo=' + (exp ? 'Expandido' : 'Recolhido')));
  const lat = NX.variants('Nav/Lateral', comps, { gap: 48, desc: 'Sidebar do desktop, 248 px (64 recolhida), no fundo do app e separada por fio. Topo fixo: marca, + de captura, Buscar ou capturar (Ctrl K), Hoje e Assistente. Miolo rola sozinho entre topo e rodapé fixos. Com 3 módulos: lista única e o convite "Ligar módulos". Com 15: grupos Profissional e Pessoal, recolhíveis, com contagem em mono. Rodapé fixo: Alertas com contador, Configurações e Recolher. O fio corre contínuo pela borda esquerda da navegação; o módulo ativo é o nó cobre.', grid: { cols: ['Módulos', 'Modo'], rows: null, gap: 48 } });

  await NX.block(g, 'Item de navegação', 'Nav/Item (Expandido e Recolhido) e Nav/Grupo.', NX.box({ name: 'Conjuntos', dir: 'H', gap: 64, kids: [ni, ng] }));
  await NX.block(g, 'Sidebar', '3 e 15 módulos, expandida e recolhida, em 900 px de altura.', lat);
  return { ok: true, sets: [ni, ng, lat].map(NX.brief), aud: NX.audit(g).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
