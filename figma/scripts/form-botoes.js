// Botão/Ícone, Botão/Captura e Tecla.
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Formulário e ações', 'Botões de ícone e de captura, teclas, menus, campos, marcação, chips, etiquetas, avatar, segmentado e abas. Selecionado, ligado e marcado usam neutro; o cobre fica só na ação principal e na captura.', 2);
  ['Botões de ícone e captura', 'Tecla'].forEach(t => NX.dropBlock(g, t));
  const K = { 'Padrão': 0, 'Foco': 0, 'Hover': 1, 'Ativo': 2 };
  const FUNDO = { 'Primário': ['marca/acento', 'marca/acento-hover', 'marca/acento-pressionado'], 'Secundário': [null, 'fundo/superficie-2', 'borda/sutil'], 'Texto': [null, 'fundo/superficie-2', 'borda/sutil'] };
  const mais = await NX.find('Ícone/mais');

  const ib = await NX.matrix('Botão/Ícone', { 'Tipo': ['Primário', 'Secundário', 'Texto'], 'Estado': ['Padrão', 'Hover', 'Foco', 'Ativo', 'Desabilitado'] }, async (c) => {
    const dis = c.Estado === 'Desabilitado', k = K[c.Estado];
    const cor = dis ? 'texto/3' : c.Tipo === 'Primário' ? 'marca/sobre-acento' : c.Tipo === 'Secundário' ? 'texto/1' : (k ? 'texto/1' : 'texto/2');
    const n = NX.box({ name: 'Botão', dir: 'H', w: 44, h: 44, main: 'CENTER', cross: 'CENTER', radius: 'md', fill: dis ? 'fundo/superficie-2' : FUNDO[c.Tipo][k], stroke: !dis && c.Tipo === 'Secundário' ? 'borda/forte' : null, kids: [await NX.icon('mais', 20, cor)] });
    NX.bindSize(n, 'width', 'tamanho/alvo');
    if (c.Estado === 'Foco') await NX.fx(n, 'Foco');
    return n;
  }, { desc: 'Botão só com ícone, 44 × 44. Sempre com nome acessível: dica ao passar o ponteiro e ao focar, e rótulo para leitor de tela. Primário só na ação principal do contexto; Secundário para ações frequentes; Texto em barras de ferramentas e no menu da linha (mais-opções). Troque o ícone pela propriedade Ícone: a cor acompanha a troca.' });
  NX.setSwapProp(ib, 'Ícone', 'Ícone', mais.id);

  const cap = await NX.matrix('Botão/Captura', { 'Plataforma': ['Desktop', 'Celular'], 'Estado': ['Padrão', 'Hover', 'Foco', 'Ativo'] }, async (c) => {
    const cel = c.Plataforma === 'Celular', d = cel ? 56 : 44;
    const ic = await NX.icon('mais', cel ? 24 : 20, 'marca/sobre-acento'); if (cel) NX.iconW(ic, 2);
    const n = NX.box({ name: 'Captura', dir: 'H', w: d, h: d, main: 'CENTER', cross: 'CENTER', radius: cel ? 'total' : 'md', fill: FUNDO['Primário'][K[c.Estado]], kids: [ic] });
    if (!cel) NX.bindSize(n, 'width', 'tamanho/alvo');
    if (cel) await NX.fx(n, 'Flutuante');
    if (c.Estado === 'Foco') await NX.fx(n, 'Foco', null, { ring: cel });
    return n;
  }, { desc: 'O + de captura, em toda tela. Desktop: 44 × 44 ao lado do campo "Buscar ou capturar" (Ctrl K). Celular: círculo de 56 no centro da barra inferior, subindo 8 px sobre o fio, com sombra Flutuante. Toque abre a folha de captura com o campo em foco e o microfone visível; toque longo vai direto para a voz. Rótulo acessível: "Capturar".' });

  const tecla = NX.comp(NX.box({ name: 'Tecla', dir: 'H', h: 20, minW: 20, px: 4, main: 'CENTER', cross: 'CENTER', radius: 'sm', fill: 'fundo/superficie', stroke: 'borda/forte', kids: [await NX.text('Ctrl', 'Número/P', 'texto/2', { name: 'Tecla' })] }), 'Tecla', 'Tecla de atalho em mono, uma por tecla, com 4 px entre elas (Ctrl K). Aparece no campo de busca, em menus, dicas e na paleta de comandos. O atalho nunca é o único caminho para uma ação.');
  NX.setTextProp(tecla, 'Tecla', 'Tecla', 'Ctrl');

  const b1 = await NX.block(g, 'Botões de ícone e captura', 'Botão/Ícone: linhas Primário, Secundário e Texto; colunas Padrão, Hover, Foco, Ativo e Desabilitado. Botão/Captura: o + em Desktop (44) e Celular (56). O cobre só aparece no Primário e no +.', NX.box({ name: 'Conjuntos', dir: 'H', gap: 64, kids: [ib, cap] }));
  const atalhos = [];
  for (const ks of [['Ctrl', 'K'], ['Esc'], ['Enter'], ['Shift', 'N']]) { const kids = []; for (const k of ks) kids.push(await NX.inst('Tecla', { 'Tecla': k })); atalhos.push(NX.box({ name: 'Atalho ' + ks.join(' '), dir: 'H', gap: 4, cross: 'CENTER', kids })); }
  const b2 = await NX.block(g, 'Tecla', 'Uma instância por tecla, 4 px entre elas.', NX.box({ name: 'Exemplos', dir: 'H', gap: 32, cross: 'CENTER', kids: [tecla].concat(atalhos) }));
  return { ok: true, grupo: g.id, sets: [ib, cap, tecla].map(NX.brief), aud: NX.audit(g).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
