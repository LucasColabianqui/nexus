// Menu/Item, Menu/Item perigo, Menu, Campo/Texto e Campo/Select.
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Formulário e ações', '', 2);
  ['Menu', 'Campo de texto', 'Select'].forEach(t => NX.dropBlock(g, t));
  const EST = ['Padrão', 'Hover', 'Foco', 'Desabilitado'];
  const id = async (n) => (await NX.find('Ícone/' + n)).id;

  const item = async (c, perigo) => {
    const dis = c.Estado === 'Desabilitado', sel = c.Estado === 'Selecionado';
    const cor = dis ? 'texto/3' : perigo ? 'estado/perigo' : 'texto/1';
    const kids = [await NX.icon(perigo ? 'lixeira' : 'lapis', 20, dis ? 'texto/3' : perigo ? 'estado/perigo' : 'texto/2'), await NX.text(perigo ? 'Excluir' : 'Editar', sel ? 'Rótulo' : 'Corpo', cor, { name: 'Rótulo', fillW: true, lines: 1 })];
    if (!perigo) kids.push(await NX.text('Ctrl E', 'Número/P', 'texto/3', { name: 'Atalho' }));
    if (sel) { const v = await NX.icon('visto', 20, 'texto/1'); v.name = 'Visto'; kids.push(v); }
    const n = NX.box({ name: 'Item', dir: 'H', w: 232, h: 44, px: 12, gap: 12, cross: 'CENTER', radius: 'sm', fill: c.Estado === 'Hover' ? 'borda/sutil' : null, kids });
    if (c.Estado === 'Foco') await NX.fx(n, 'Foco');
    return n;
  };
  const mi = await NX.matrix('Menu/Item', { 'Estado': ['Padrão', 'Hover', 'Foco', 'Selecionado', 'Desabilitado'] }, c => item(c, false), { cols: null, rows: 'Estado', desc: 'Item de menu, select e menu da linha: 44 px. Selecionado = visto à direita + peso 600, sem cor. Atalho em mono à direita, opcional. Para ações destrutivas use Menu/Item perigo, sempre por último e depois de um separador.' });
  NX.setTextProp(mi, 'Rótulo', 'Rótulo', 'Editar'); NX.setTextProp(mi, 'Atalho', 'Atalho', 'Ctrl E');
  NX.setBoolProp(mi, 'Mostrar ícone', 'Ícone', true); NX.setBoolProp(mi, 'Mostrar atalho', 'Atalho', false);
  NX.setSwapProp(mi, 'Ícone', 'Ícone', await id('lapis'));
  const mp = await NX.matrix('Menu/Item perigo', { 'Estado': EST }, c => item(c, true), { cols: null, rows: 'Estado', desc: 'Ação destrutiva em menu (Excluir, Remover). Cor de perigo + ícone de lixeira; a ação pede confirmação ou oferece Desfazer.' });
  NX.setTextProp(mp, 'Rótulo', 'Rótulo', 'Excluir'); NX.setBoolProp(mp, 'Mostrar ícone', 'Ícone', true); NX.setSwapProp(mp, 'Ícone', 'Ícone', await id('lixeira'));

  const ops = [];
  for (const o of [['Editar', 'lapis'], ['Reagendar', 'calendario'], ['Mover para projeto', 'pasta']]) { const i = await NX.inst('Menu/Item', { 'Estado': 'Padrão', 'Rótulo': o[0], 'Ícone': await id(o[1]) }); NX.sz(i, { h: 'FILL' }); ops.push(i); }
  const sep = NX.box({ name: 'Separador', dir: 'V', py: 4, grow: { h: 'FILL' }, kids: [NX.hair({})] });
  const ex = await NX.inst('Menu/Item perigo', { 'Estado': 'Padrão' }); NX.sz(ex, { h: 'FILL' });
  const menu = NX.comp(NX.box({ name: 'Menu', dir: 'V', w: 240, p: 4, radius: 'md', fill: 'fundo/superficie-2', stroke: 'borda/forte', kids: ops.concat([sep, ex]) }), 'Menu', 'Menu flutuante (menu da linha, mais-opções). Superfície 2, borda forte e sombra Flutuante. Itens de 44 px; a ação destrutiva vai por último, depois de um separador. Fecha com Esc e devolve o foco a quem abriu.');
  await NX.fx(menu, 'Flutuante'); ops.concat([ex]).forEach(i => { i.isExposedInstance = true; });

  const campo = await NX.matrix('Campo/Texto', { 'Estado': ['Padrão', 'Hover', 'Foco', 'Preenchido', 'Erro', 'Desabilitado'], 'Plataforma': ['Desktop', 'Celular'] }, async (c) => {
    const e = c.Estado, cel = c.Plataforma === 'Celular', dis = e === 'Desabilitado', err = e === 'Erro', cheio = e === 'Preenchido' || err;
    const valor = cheio ? await NX.text('ana.souza@email.com', 'Corpo', 'texto/1', { name: 'Valor', fillW: true, lines: 1 }) : await NX.text('voce@exemplo.com', 'Corpo', 'texto/3', { name: 'Exemplo', fillW: true, lines: 1 });
    const caixa = NX.box({ name: 'Caixa', dir: 'H', h: cel ? 48 : 44, px: 12, gap: 8, cross: 'CENTER', radius: 'md', fill: dis ? 'fundo/superficie-2' : 'fundo/superficie', stroke: dis ? 'borda/sutil' : err ? 'estado/perigo' : e === 'Hover' ? 'texto/3' : 'borda/forte', strokeW: err ? 2 : 1, grow: { h: 'FILL' }, kids: [await NX.icon('busca', 20, dis ? 'texto/3' : 'texto/2'), valor] });
    if (e === 'Foco') await NX.fx(caixa, 'Foco');
    const kids = [await NX.text('E-mail', 'Rótulo médio', dis ? 'texto/3' : 'texto/2', { name: 'Rótulo' }), caixa];
    if (err) { const ie = await NX.icon('erro', 16, 'estado/perigo'); ie.name = 'Ícone de erro'; kids.push(NX.box({ name: 'Erro', dir: 'H', gap: 4, cross: 'CENTER', kids: [ie, await NX.text('Confira o formato: nome@dominio.com', 'Corpo pequeno', 'estado/perigo', { name: 'Mensagem de erro' })] })); }
    else kids.push(await NX.text('Usamos só para avisos da conta.', 'Corpo pequeno', dis ? 'texto/3' : 'texto/2', { name: 'Ajuda', fillW: true }));
    return NX.box({ name: 'Campo', dir: 'V', w: cel ? 358 : 320, gap: 8, kids });
  }, { cols: 'Plataforma', rows: 'Estado', desc: 'Campo de texto com rótulo sempre visível acima (nunca só o exemplo). Caixa de 44 px no desktop e 48 no celular, borda forte de 1 px. Erro: borda de 2 px + ícone + mensagem que diz como corrigir; não depende só da cor. Exemplo em texto 3, valor em texto 1.' });
  NX.setTextProp(campo, 'Rótulo', 'Rótulo', 'E-mail'); NX.setTextProp(campo, 'Exemplo', 'Exemplo', 'voce@exemplo.com'); NX.setTextProp(campo, 'Valor', 'Valor', 'ana.souza@email.com');
  NX.setTextProp(campo, 'Ajuda', 'Ajuda', 'Usamos só para avisos da conta.'); NX.setTextProp(campo, 'Mensagem de erro', 'Mensagem de erro', 'Confira o formato: nome@dominio.com');
  NX.setBoolProp(campo, 'Mostrar rótulo', 'Rótulo', true); NX.setBoolProp(campo, 'Mostrar ajuda', 'Ajuda', true); NX.setBoolProp(campo, 'Mostrar ícone', 'Ícone', false);
  NX.setSwapProp(campo, 'Ícone', 'Ícone', await id('busca'));

  const sel = await NX.matrix('Campo/Select', { 'Estado': ['Padrão', 'Hover', 'Foco', 'Aberto', 'Desabilitado'] }, async (c) => {
    const e = c.Estado, dis = e === 'Desabilitado', ab = e === 'Aberto';
    const seta = await NX.icon(ab ? 'chevron-cima' : 'chevron-baixo', 20, dis ? 'texto/3' : 'texto/2'); seta.name = 'Seta';
    const caixa = NX.box({ name: 'Caixa', dir: 'H', h: 44, px: 12, gap: 8, cross: 'CENTER', radius: 'md', fill: dis ? 'fundo/superficie-2' : 'fundo/superficie', stroke: dis ? 'borda/sutil' : e === 'Hover' ? 'texto/3' : 'borda/forte', grow: { h: 'FILL' }, kids: [await NX.text('Cálculo II', 'Corpo', dis ? 'texto/3' : 'texto/1', { name: 'Valor', fillW: true, lines: 1 }), seta] });
    if (e === 'Foco' || ab) await NX.fx(caixa, 'Foco');
    const kids = [await NX.text('Disciplina', 'Rótulo médio', dis ? 'texto/3' : 'texto/2', { name: 'Rótulo' }), caixa];
    if (ab) {
      const its = [];
      for (const o of [['Cálculo II', 'Selecionado'], ['Física II', 'Padrão'], ['Algoritmos', 'Hover'], ['Inglês instrumental', 'Padrão']]) { const i = await NX.inst('Menu/Item', { 'Estado': o[1], 'Rótulo': o[0], 'Mostrar ícone': false }); NX.sz(i, { h: 'FILL' }); its.push(i); }
      const m = NX.box({ name: 'Opções', dir: 'V', p: 4, radius: 'md', fill: 'fundo/superficie-2', stroke: 'borda/forte', grow: { h: 'FILL' }, kids: its }); await NX.fx(m, 'Flutuante'); kids.push(m);
    }
    return NX.box({ name: 'Select', dir: 'V', w: 320, gap: 8, kids });
  }, { cols: null, rows: 'Estado', desc: 'Escolha de uma opção numa lista curta. Aberto: lista flutuante logo abaixo, com a opção atual marcada por visto e peso 600. No celular abre uma folha inferior com linhas de 48 px. Mais de 10 opções: use busca dentro da lista.' });
  NX.setTextProp(sel, 'Rótulo', 'Rótulo', 'Disciplina'); NX.setTextProp(sel, 'Valor', 'Valor', 'Cálculo II'); NX.setBoolProp(sel, 'Mostrar rótulo', 'Rótulo', true);

  await NX.block(g, 'Menu', 'Menu/Item (44 px) e Menu/Item perigo, e o Menu montado com eles.', NX.box({ name: 'Conjuntos', dir: 'H', gap: 64, kids: [mi, mp, menu] }));
  await NX.block(g, 'Campo de texto', 'Linhas: Padrão, Hover, Foco, Preenchido, Erro, Desabilitado. Colunas: Desktop (44) e Celular (48).', campo);
  await NX.block(g, 'Select', 'Mesmo desenho do campo de texto; Aberto mostra a lista flutuante.', sel);
  return { ok: true, sets: [mi, mp, menu, campo, sel].map(NX.brief), aud: NX.audit(g).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
