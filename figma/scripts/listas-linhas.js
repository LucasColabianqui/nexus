// Lista/Linha, Tabela/Cabeçalho, Tabela/Linha, Tabela/Total, Progresso/Barra e Progresso/Anel.
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Listas, progresso e retorno', 'Linhas de lista e de tabela, progresso, carregamento, estados vazios, avisos, toasts e dicas. Estado sempre com ícone de forma própria + texto; a cor só reforça.', 3);
  ['Linha de lista', 'Tabela', 'Progresso'].forEach(t => NX.dropBlock(g, t));
  const id = async (n) => (await NX.find('Ícone/' + n)).id;

  const ll = await NX.matrix('Lista/Linha', { 'Estado': ['Padrão', 'Hover', 'Foco', 'Selecionada', 'Desabilitada'], 'Plataforma': ['Desktop', 'Celular'] }, async (c) => {
    const e = c.Estado, cel = c.Plataforma === 'Celular', dis = e === 'Desabilitada', sel = e === 'Selecionada';
    const t1 = dis ? 'texto/3' : 'texto/1', t2 = dis ? 'texto/3' : 'texto/2';
    const seta = await NX.icon('chevron-direita', 20, 'texto/3'); seta.name = 'Seta';
    const n = NX.box({ name: 'Linha', dir: 'H', w: cel ? 358 : 700, minH: cel ? 48 : 44, px: 12, py: 8, gap: 12, cross: 'CENTER', radius: 'md', fill: sel ? 'fundo/superficie-2' : e === 'Hover' ? 'fundo/superficie' : null, stroke: sel ? 'borda/forte' : null, kids: [
      await NX.icon('pessoa', 20, t2),
      NX.box({ name: 'Conteúdo', dir: 'V', grow: { h: 'FILL' }, kids: [await NX.text('Ana Paula Ribeiro', 'Corpo forte', t1, { name: 'Título', fillW: true, lines: 1 }), await NX.text('Cliente · 3 projetos ativos', 'Corpo pequeno', t2, { name: 'Descrição', fillW: true, lines: 1 })] }),
      await NX.text('R$ 1.240,00', 'Número/P', t2, { name: 'Valor' }), seta] });
    if (e === 'Foco') await NX.fx(n, 'Foco');
    return n;
  }, { cols: 'Plataforma', rows: 'Estado', desc: 'Linha de lista sem sequência (Clientes, Notas, Configurações, folha Mais). 44 px no desktop e 48 no celular; 56 com descrição. Selecionada (lista e detalhe lado a lado) = superfície 2 + contorno em borda forte. Valor em mono à direita. Listas com ordem ou horário usam Tarefa/Linha, com o fio.' });
  NX.setTextProp(ll, 'Título', 'Título', 'Ana Paula Ribeiro'); NX.setTextProp(ll, 'Descrição', 'Descrição', 'Cliente · 3 projetos ativos'); NX.setTextProp(ll, 'Valor', 'Valor', 'R$ 1.240,00');
  NX.setBoolProp(ll, 'Mostrar ícone', 'Ícone', true); NX.setBoolProp(ll, 'Mostrar descrição', 'Descrição', true); NX.setBoolProp(ll, 'Mostrar valor', 'Valor', true); NX.setBoolProp(ll, 'Mostrar seta', 'Seta', true);
  NX.setSwapProp(ll, 'Ícone', 'Ícone', await id('pessoa'));

  const cel = async (txt, st, cor, w, name, right) => NX.text(txt, st, cor, { name, w: w || undefined, fillW: !w, align: right ? 'RIGHT' : undefined, lines: 1 });
  const cab = NX.comp(NX.box({ name: 'Cabeçalho', dir: 'H', w: 700, h: 32, px: 12, gap: 16, cross: 'CENTER', stroke: 'borda/sutil', sides: { b: 1 }, kids: [await cel('Data', 'Legenda', 'texto/3', 56, 'Data'), await cel('Descrição', 'Legenda', 'texto/3', 0, 'Descrição'), await cel('Categoria', 'Legenda', 'texto/3', 160, 'Categoria'), await cel('Valor', 'Legenda', 'texto/3', 128, 'Valor', true)] }), 'Tabela/Cabeçalho', 'Cabeçalho de tabela: Legenda em texto 3, sem caixa alta; números alinhados à direita como as células. Edite os títulos direto na instância.');
  NX.bindSize(cab, 'height', 'tamanho/linha-tabela');
  const tl = await NX.matrix('Tabela/Linha', { 'Tipo': ['Leitura', 'Clicável'], 'Estado': ['Padrão', 'Hover', 'Foco'] }, async (c) => {
    const click = c.Tipo === 'Clicável';
    const n = NX.box({ name: 'Linha', dir: 'H', w: 700, h: click ? 44 : 32, px: 12, gap: 16, cross: 'CENTER', fill: c.Estado === 'Hover' ? 'fundo/superficie' : null, stroke: 'borda/sutil', sides: { b: 1 }, kids: [await cel('17/11', 'Número/P', 'texto/2', 56, 'Data'), await cel('Mercado Bom Preço', 'Corpo', 'texto/1', 0, 'Descrição'), await cel('Alimentação', 'Corpo pequeno', 'texto/2', 160, 'Categoria'), await cel('− R$ 45,00', 'Número/P', 'texto/1', 128, 'Valor', true)] });
    if (!click) NX.bindSize(n, 'height', 'tamanho/linha-tabela');
    if (c.Estado === 'Foco') await NX.fx(n, 'Foco');
    return n;
  }, { cols: null, rows: ['Tipo', 'Estado'], skip: c => c.Tipo === 'Leitura' && c.Estado !== 'Padrão', desc: 'Linha de tabela (Finanças, Investimentos, CRM). Leitura: 32 px. Clicável: 44 px, com Hover e Foco. Números e datas em mono, valores à direita; sinal escrito (− R$ 45,00, + R$ 2.300,00), sem cor para entrada ou saída.' });
  NX.setTextProp(tl, 'Data', 'Data', '17/11'); NX.setTextProp(tl, 'Descrição', 'Descrição', 'Mercado Bom Preço'); NX.setTextProp(tl, 'Categoria', 'Categoria', 'Alimentação'); NX.setTextProp(tl, 'Valor', 'Valor', '− R$ 45,00');
  const tot = NX.comp(NX.box({ name: 'Total', dir: 'H', w: 700, h: 44, px: 12, gap: 16, cross: 'CENTER', stroke: 'borda/forte', sides: { t: 1 }, kids: [await cel('Total do mês', 'Rótulo', 'texto/1', 0, 'Rótulo'), await cel('− R$ 1.240,00', 'Número/M', 'texto/1', 160, 'Valor', true)] }), 'Tabela/Total', 'Linha de total: fio de 1 px em borda forte em cima, rótulo em peso 600 e valor em Número/M à direita.');
  NX.setTextProp(tot, 'Rótulo', 'Rótulo', 'Total do mês'); NX.setTextProp(tot, 'Valor', 'Valor', '− R$ 1.240,00');
  const linhas = [];
  for (const r of [['03/11', 'Aluguel', 'Moradia', '− R$ 850,00'], ['05/11', 'Estágio · bolsa', 'Renda', '+ R$ 1.600,00'], ['12/11', 'Farmácia São João', 'Saúde', '− R$ 62,40'], ['17/11', 'Mercado Bom Preço', 'Alimentação', '− R$ 45,00']]) { const i = await NX.inst('Tabela/Linha', { 'Tipo': 'Leitura', 'Estado': 'Padrão', 'Data': r[0], 'Descrição': r[1], 'Categoria': r[2], 'Valor': r[3] }); linhas.push(i); }
  const totI = await NX.inst('Tabela/Total', { 'Valor': '+ R$ 642,60' });
  const exemplo = NX.box({ name: 'Exemplo · Lançamentos', dir: 'V', kids: [cab.createInstance()].concat(linhas, [totI]) });

  const PB = [['Normal', 0], ['Normal', 25], ['Normal', 50], ['Normal', 75], ['Normal', 100], ['Perto do limite', 90], ['Acima do limite', 100]];
  const COR = { 'Normal': 'texto/1', 'Perto do limite': 'estado/alerta', 'Acima do limite': 'estado/perigo' };
  const comps = [];
  for (const p of PB) {
    const v = p[1], gasto = p[0] === 'Acima do limite' ? 530 : v * 5;
    const trilho = NX.box({ name: 'Trilho', dir: 'H', h: 4, radius: 'total', fill: 'borda/sutil', clip: true, grow: { h: 'FILL' }, kids: v ? [NX.rect(Math.round(320 * v / 100), 4, COR[p[0]], { radius: 'total', name: 'Preenchimento' })] : [] });
    const kids = [NX.box({ name: 'Topo', dir: 'H', gap: 8, cross: 'CENTER', grow: { h: 'FILL' }, kids: [await NX.text('Mercado', 'Corpo pequeno', 'texto/2', { name: 'Rótulo', fillW: true }), await NX.text('R$ ' + gasto + ' de R$ 500', 'Número/P', 'texto/1', { name: 'Fração' })] }), trilho];
    if (p[0] !== 'Normal') { const al = p[0] === 'Perto do limite'; kids.push(NX.box({ name: 'Estado', dir: 'H', gap: 4, cross: 'CENTER', kids: [await NX.icon(al ? 'alerta' : 'erro', 16, COR[p[0]]), await NX.text(al ? 'Perto do limite: faltam R$ 50,00' : 'Acima do limite em R$ 30,00', 'Corpo pequeno', COR[p[0]], { name: 'Mensagem' })] })); }
    const barraF = NX.box({ name: 'Barra', dir: 'V', w: 320, gap: 8, kids });
    // O preenchimento acompanha a largura da instância: trilho sem auto layout e retângulo com restrição SCALE (aplicado já no tamanho final).
    trilho.layoutMode = 'NONE'; trilho.children.forEach(r => { r.x = 0; r.y = 0; r.constraints = { horizontal: 'SCALE', vertical: 'STRETCH' }; });
    comps.push(NX.comp(barraF, 'Estado=' + p[0] + ', Valor=' + v));
  }
  const pb = NX.variants('Progresso/Barra', comps, { desc: 'Progresso com meta (envelope de gastos, horas de estudo). A fração em mono vem sempre escrita acima do trilho de 4 px. Perto do limite e Acima do limite somam ícone + mensagem; a cor só reforça. Fração e mensagem são texto da variante: edite direto na instância.', grid: { cols: null, rows: ['Estado', 'Valor'] } });
  NX.setTextProp(pb, 'Rótulo', 'Rótulo', 'Mercado');

  const pa = await NX.matrix('Progresso/Anel', { 'Tamanho': ['16', '24'], 'Valor': ['0', '25', '50', '75', '100'] }, async (c) => {
    const d = +c.Tamanho, v = +c.Valor;
    return NX.box({ name: 'Anel e fração', dir: 'H', gap: 8, cross: 'CENTER', kids: [NX.ring(d, v / 100, { t: 2 }), await NX.text((v / 25) + ' de 4', d === 16 ? 'Número/P' : 'Número/M', 'texto/2', { name: 'Fração' })] });
  }, { desc: 'Progresso sem meta de valor (subtarefas, etapas): anel ao lado da fração em mono, sempre escrita. 16 px em linhas, 24 em cartões. A fração é texto da variante: edite direto na instância.' });
  NX.setBoolProp(pa, 'Mostrar fração', 'Fração', true);

  await NX.block(g, 'Linha de lista', 'Linhas: Padrão, Hover, Foco, Selecionada, Desabilitada. Colunas: Desktop e Celular.', ll);
  await NX.block(g, 'Tabela', 'Cabeçalho, linha (Leitura 32 / Clicável 44) e total, e um extrato montado com eles.', NX.box({ name: 'Conteúdo', dir: 'H', gap: 64, kids: [NX.box({ name: 'Peças', dir: 'V', gap: 24, kids: [cab, tl, tot] }), exemplo] }));
  await NX.block(g, 'Progresso', 'Barra com meta e anel com fração. Fração sempre escrita.', NX.box({ name: 'Conjuntos', dir: 'H', gap: 64, kids: [pb, pa] }));
  return { ok: true, sets: [ll, cab, tl, tot, pb, pa].map(NX.brief), aud: NX.audit(g).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
