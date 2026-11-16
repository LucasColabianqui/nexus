// Modal/Diálogo, Modal/Folha inferior, Modal/Véu, Gaveta e Cartão/Módulo.
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Navegação e contêineres', '', 5);
  ['Modal, folha e véu', 'Gaveta', 'Cartão de módulo'].forEach(t => NX.dropBlock(g, t));
  const id = async (n) => (await NX.find('Ícone/' + n)).id;
  const fechar = async (name) => { const b = await NX.inst('Botão/Ícone', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Ícone': await id('fechar') }); b.name = name || 'Fechar'; return b; };
  const bt = async (r, t, est) => { const b = await NX.inst('Botão', { 'Tipo': t, 'Estado': est || 'Padrão', 'Rótulo': r }); b.name = r; return b; };

  const dlg = NX.comp(NX.box({ name: 'Diálogo', dir: 'V', w: 480, p: 24, gap: 16, radius: 'xl', fill: 'fundo/superficie-2', stroke: 'borda/forte', kids: [NX.box({ name: 'Topo', dir: 'H', gap: 16, cross: 'CENTER', grow: { h: 'FILL' }, kids: [await NX.text('Excluir 3 tarefas?', 'Título', 'texto/1', { name: 'Título', fillW: true }), await fechar()] }), await NX.text('Elas saem do Hoje e vão para a lixeira. Dá para recuperar por 30 dias.', 'Corpo', 'texto/2', { name: 'Descrição', fillW: true }), NX.box({ name: 'Rodapé', dir: 'H', gap: 8, main: 'MAX', grow: { h: 'FILL' }, kids: [await bt('Cancelar', 'Texto'), await bt('Excluir 3 tarefas', 'Perigo')] })] }), 'Modal/Diálogo', 'Diálogo do desktop, 480 px, superfície 2, borda forte, raio xl e sombra Modal, sempre sobre o Véu. Título em pergunta, descrição com a consequência e ações à direita, com a principal por último. Foco preso no diálogo; Esc e o x fecham; o foco volta a quem abriu.');
  await NX.fx(dlg, 'Modal');
  NX.setTextProp(dlg, 'Título', 'Título', 'Excluir 3 tarefas?'); NX.setTextProp(dlg, 'Descrição', 'Descrição', 'Elas saem do Hoje e vão para a lixeira. Dá para recuperar por 30 dias.');

  const chips = []; for (const s of [['Tarefa', 'Sim'], ['Nota', 'Não'], ['Gasto', 'Não'], ['Evento', 'Não'], ['Hábito', 'Não']]) chips.push(await NX.inst('Chip', { 'Selecionado': s[1], 'Estado': 'Padrão', 'Rótulo': s[0] }));
  const campo = await NX.inst('IA/Campo', { 'Estado': 'Foco', 'Plataforma': 'Celular' }); campo.name = 'Campo de captura'; NX.sz(campo, { h: 'FILL' });
  const alca = NX.box({ name: 'Alça', dir: 'H', main: 'CENTER', grow: { h: 'FILL' }, kids: [NX.rect(36, 4, 'borda/forte', { radius: 'total', name: 'Barra da alça' })] });
  const folha = NX.comp(NX.box({ name: 'Folha', dir: 'V', w: 390, pt: 8, px: 16, pb: 32, gap: 16, radius: 'xl', fill: 'fundo/superficie-2', stroke: 'borda/forte', kids: [alca, NX.box({ name: 'Topo', dir: 'H', gap: 8, cross: 'CENTER', grow: { h: 'FILL' }, kids: [await NX.text('Capturar', 'Título', 'texto/1', { name: 'Título', fillW: true }), await fechar()] }), campo, NX.box({ name: 'Tipos', dir: 'H', gap: 8, wrap: true, wrapGap: 0, grow: { h: 'FILL' }, kids: chips }), await NX.text('Fale ou escreva do seu jeito. O assistente transforma em tarefa, gasto ou evento e pede sua confirmação.', 'Corpo pequeno', 'texto/2', { name: 'Ajuda', fillW: true })] }), 'Modal/Folha inferior', 'Folha inferior do celular (aqui, a captura do +): alça, título, campo já em foco com o microfone visível e os tipos em chips. Raio xl só em cima, sombra Modal, sobre o Véu. Arrastar para baixo ou tocar no véu fecha; com texto digitado, pede para descartar.');
  ['bottomLeftRadius', 'bottomRightRadius'].forEach(f => { folha.setBoundVariable(f, null); folha[f] = 0; });
  await NX.fx(folha, 'Modal'); campo.isExposedInstance = true;

  const veu = NX.comp(NX.box({ name: 'Véu', dir: 'V', w: 390, h: 240, fill: 'veu/fundo' }), 'Modal/Véu', 'Véu atrás de modal, folha e gaveta sobreposta: fundo do app a 60% no escuro e tinta a 32% no claro. Estique para cobrir a tela. Tocar no véu fecha, exceto com dados não salvos.');

  const gav = await NX.matrix('Gaveta', { 'Tipo': ['Fixa', 'Sobreposta'] }, async (c) => {
    const sob = c.Tipo === 'Sobreposta';
    const ext = await NX.inst('Botão/Ícone', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Ícone': await id('externo') }); ext.name = 'Abrir em tela cheia';
    const topo = NX.box({ name: 'Cabeçalho', dir: 'H', h: 64, pl: 16, pr: 8, gap: 8, cross: 'CENTER', grow: { h: 'FILL' }, kids: [await NX.icon('assistente', 20, 'texto/2'), await NX.text('Assistente', 'Subtítulo', 'texto/1', { name: 'Título', fillW: true }), ext, await fechar()] });
    const voce = await NX.inst('IA/Mensagem', { 'Autor': 'Você', 'Tipo': 'Texto' }); voce.resize(300, voce.height); NX.sz(voce, { v: 'HUG' });
    const ia = await NX.inst('IA/Mensagem', { 'Autor': 'Assistente', 'Tipo': 'Pensando' }); NX.sz(ia, { h: 'FILL' });
    const conversa = NX.box({ name: 'Conversa', dir: 'V', p: 16, gap: 24, clip: true, grow: { h: 'FILL', v: 'FILL' }, kids: [NX.box({ name: 'Linha de você', dir: 'H', main: 'MAX', grow: { h: 'FILL' }, kids: [voce] }), ia] });
    const campo2 = await NX.inst('IA/Campo', { 'Estado': 'Vazio', 'Plataforma': 'Desktop' }); NX.sz(campo2, { h: 'FILL' });
    const ex = campo2.findOne(n => n.type === 'TEXT' && n.name === 'Exemplo'); if (ex) ex.characters = 'Peça ao assistente';
    const n = NX.box({ name: 'Gaveta', dir: 'V', w: 400, h: 900, fill: sob ? 'fundo/superficie' : 'fundo/app', stroke: sob ? 'borda/forte' : 'borda/sutil', sides: { l: 1 }, kids: [topo, NX.hair({}), conversa, NX.box({ name: 'Rodapé', dir: 'V', p: 12, grow: { h: 'FILL' }, kids: [campo2] })] });
    if (sob) await NX.fx(n, 'Modal');
    return n;
  }, { gap: 48, desc: 'Gaveta lateral do desktop, 400 px (o Assistente). Fixa: empurra o conteúdo, fundo do app e fio à esquerda. Sobreposta: em telas estreitas, superfície, borda forte e sombra Modal sobre o Véu (superfície e não superfície 2, para a bolha de você continuar visível). Cabeçalho com abrir em tela cheia e fechar; campo do assistente fixo embaixo.' });

  const cm = await NX.matrix('Cartão/Módulo', { 'Estado': ['Padrão', 'Hover', 'Foco', 'Desligado', 'Carregando', 'Vazio'] }, async (c) => {
    const e = c.Estado, off = e === 'Desligado';
    const seta = off ? null : await NX.icon('chevron-direita', 20, 'texto/3'); if (seta) seta.name = 'Seta';
    const kids = [NX.box({ name: 'Topo', dir: 'H', gap: 8, cross: 'CENTER', grow: { h: 'FILL' }, kids: [await NX.icon('carteira', 20, off ? 'texto/3' : 'texto/2'), await NX.text('Finanças', 'Subtítulo', off ? 'texto/2' : 'texto/1', { name: 'Título', fillW: true }), off ? null : seta] })];
    if (e === 'Carregando') kids.push(NX.rect(180, 28, 'fundo/superficie-2', { radius: 'xs', name: 'Bloco do valor' }), NX.rect(260, 12, 'fundo/superficie-2', { radius: 'xs', name: 'Bloco do detalhe' }));
    else if (off) kids.push(await NX.text('Módulo desligado. Ligue para ver saldo, gastos e metas aqui.', 'Corpo pequeno', 'texto/2', { name: 'Detalhe', fillW: true }), await bt('Ligar', 'Secundário'));
    else if (e === 'Vazio') kids.push(await NX.text('Nenhum lançamento em novembro.', 'Corpo', 'texto/2', { name: 'Detalhe', fillW: true }), await bt('Importar extrato', 'Texto'));
    else kids.push(await NX.text('R$ 1.240,00', 'Número/G', 'texto/1', { name: 'Valor' }), await NX.text('saldo de novembro · previsão R$ 380,00 em 30/11', 'Corpo pequeno', 'texto/2', { name: 'Detalhe', fillW: true }));
    const n = NX.box({ name: 'Cartão', dir: 'V', w: 340, p: 16, gap: 12, radius: 'lg', fill: off ? null : e === 'Hover' ? 'fundo/superficie-2' : 'fundo/superficie', stroke: off ? 'borda/forte' : 'borda/sutil', dash: off ? [4, 4] : null, kids });
    if (e === 'Foco') await NX.fx(n, 'Foco');
    return n;
  }, { wrap: 1116, desc: 'Cartão de módulo (Dashboard e Configurações): superfície com borda de 1 px, sem sombra, 16 px de respiro. Um número principal em Número/G e uma linha de contexto. O cartão inteiro abre o módulo. Desligado: contorno tracejado (ainda não está em uso) e o convite Ligar. Os textos são da variante: edite direto na instância.' });

  await NX.block(g, 'Modal, folha e véu', 'Diálogo do desktop, folha inferior do celular (a captura do +) e o véu.', NX.box({ name: 'Conjuntos', dir: 'H', gap: 64, kids: [dlg, folha, veu] }));
  await NX.block(g, 'Gaveta', 'Fixa e Sobreposta, com o Assistente.', gav);
  await NX.block(g, 'Cartão de módulo', 'Padrão, Hover, Foco, Desligado, Carregando e Vazio.', cm);
  return { ok: true, sets: [dlg, folha, veu, gav, cm].map(NX.brief), aud: NX.audit(g).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
