// Skeleton, Estado vazio, Aviso, Toast e Dica.
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Listas, progresso e retorno', '', 3);
  ['Carregamento', 'Estado vazio', 'Avisos e toasts', 'Dica'].forEach(t => NX.dropBlock(g, t));
  const id = async (n) => (await NX.find('Ícone/' + n)).id;
  const R = (w, h, name) => NX.rect(w, h, 'fundo/superficie-2', { radius: 'xs', name: name || 'Bloco' });

  const sk = await NX.matrix('Skeleton', { 'Tipo': ['Linha de tarefa', 'Texto', 'Cartão'] }, async (c) => {
    if (c.Tipo === 'Linha de tarefa') return NX.box({ name: 'Linha', dir: 'H', w: 700, h: 56, gap: 8, cross: 'CENTER', kids: [NX.box({ name: 'Calha', dir: 'H', w: 32, main: 'CENTER', kids: [NX.dot(20, 'fundo/superficie-2', { name: 'Nó' })] }), R(24, 12, 'Número'), NX.box({ name: 'Conteúdo', dir: 'V', gap: 8, pl: 8, grow: { h: 'FILL' }, kids: [R(320, 12, 'Título'), R(160, 10, 'Contexto')] }), R(40, 12, 'Hora')] });
    if (c.Tipo === 'Texto') return NX.box({ name: 'Texto', dir: 'V', w: 480, gap: 8, kids: [R(480, 12), R(440, 12), R(300, 12)] });
    return NX.box({ name: 'Cartão', dir: 'V', w: 340, p: 16, gap: 12, radius: 'lg', fill: 'fundo/superficie', stroke: 'borda/sutil', kids: [R(120, 12, 'Rótulo'), R(200, 28, 'Número'), R(300, 10, 'Legenda')] });
  }, { cols: null, rows: 'Tipo', desc: 'Carregando: formas em superfície 2, sem brilho, sem gradiente. Só aparece depois de 300 ms; com movimento reduzido fica parado. O leitor de tela anuncia "Carregando". Passou de 10 s: mostre o Estado vazio de erro.' });

  const EV = {
    'Vazio': ['Nada para hoje ainda', 'Capture o que está na cabeça ou peça ao assistente para montar o seu dia.', 'Monte meu dia', 'Primário'],
    'Sem resultados': ['Nada encontrado para “prova de física”', 'Confira a grafia ou tente outro termo. A busca olha tarefas, notas, eventos e lançamentos.', 'Limpar busca', 'Secundário'],
    'Erro': ['Não deu para carregar suas tarefas', 'Pode ser a conexão. Nada se perdeu: o que você marcou fica salvo neste aparelho.', 'Tentar de novo', 'Secundário'],
    'Tudo concluído': ['Tudo feito por hoje', '7 de 7 feitas. Amanhã começa com 4 tarefas.', 'Ver amanhã', 'Texto'],
  };
  const ev = await NX.matrix('Estado vazio', { 'Tipo': Object.keys(EV) }, async (c) => {
    const t = EV[c.Tipo];
    let simb;
    if (c.Tipo === 'Vazio' || c.Tipo === 'Tudo concluído') { simb = await NX.inst('Calha', c.Tipo === 'Vazio' ? { 'Fio': 'Tracejado', 'Nó': 'Pendente' } : { 'Fio': 'Contínuo', 'Nó': 'Feito' }); simb.name = 'Símbolo'; }
    else { simb = await NX.icon(c.Tipo === 'Erro' ? 'erro' : 'busca', 24, c.Tipo === 'Erro' ? 'estado/perigo' : 'texto/2'); simb.name = 'Símbolo'; }
    const bt = await NX.inst('Botão', { 'Tipo': t[3], 'Estado': 'Padrão', 'Rótulo': t[2] }); bt.name = 'Ação';
    const mol = NX.box({ name: 'Moldura', dir: 'H', w: 48, main: 'CENTER', cross: 'CENTER', kids: [simb] }); mol.resize(48, 48); mol.counterAxisSizingMode = 'FIXED';
    return NX.box({ name: 'Estado vazio', dir: 'V', w: 480, py: 32, gap: 16, cross: 'CENTER', kids: [mol, NX.box({ name: 'Textos', dir: 'V', gap: 8, cross: 'CENTER', kids: [await NX.text(t[0], 'Subtítulo', 'texto/1', { name: 'Título', w: 400, align: 'CENTER' }), await NX.text(t[1], 'Corpo', 'texto/2', { name: 'Descrição', w: 400, align: 'CENTER' })] }), bt] });
  }, { cols: null, rows: 'Tipo', gap: 32, desc: 'Tela ou área sem conteúdo. Sempre diz o que aconteceu e o próximo passo, com uma ação. Vazio usa o fio tracejado (ainda não aconteceu); Tudo concluído, o nó feito. Os textos são da variante: edite direto na instância.' });

  const AV = {
    'Info': ['estado/info', 'estado/info-sutil', 'info', 'Importação em andamento', '128 de 340 lançamentos do extrato de outubro já foram lidos. Você pode continuar usando o app.', null],
    'Sucesso': ['estado/sucesso', 'estado/sucesso-sutil', 'sucesso', 'Google Calendar conectado', 'Seus eventos aparecem na Agenda e no Hoje a partir de agora.', null],
    'Alerta': ['estado/alerta', 'estado/alerta-sutil', 'alerta', 'Google Calendar desconectado', 'Eventos novos não aparecem na Agenda até você reconectar.', 'Reconectar'],
    'Perigo': ['estado/perigo', 'estado/perigo-sutil', 'erro', 'O backup falhou', 'O último backup completo é de 12/11. Confira o espaço livre no Google Drive.', 'Ver detalhes'],
  };
  const fechar = await id('fechar');
  const aviso = await NX.matrix('Aviso', { 'Tom': Object.keys(AV) }, async (c) => {
    const t = AV[c.Tom];
    const kids = [await NX.icon(t[2], 20, t[0]), NX.box({ name: 'Textos', dir: 'V', gap: 4, pt: 12, pb: 12, grow: { h: 'FILL' }, kids: [await NX.text(t[3], 'Rótulo', 'texto/1', { name: 'Título', fillW: true }), await NX.text(t[4], 'Corpo pequeno', 'texto/2', { name: 'Descrição', fillW: true })] })];
    if (t[5]) { const b = await NX.inst('Botão', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Rótulo': t[5] }); b.name = 'Ação'; kids.push(b); }
    const f = await NX.inst('Botão/Ícone', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Ícone': fechar }); f.name = 'Fechar'; kids.push(f);
    kids[0].name = 'Ícone de estado';
    return NX.box({ name: 'Aviso', dir: 'H', w: 700, pl: 16, pr: 4, py: 4, gap: 12, cross: 'MIN', radius: 'md', fill: t[1], kids: [NX.box({ name: 'Moldura do ícone', dir: 'H', h: 44, cross: 'CENTER', kids: [kids[0]] })].concat(kids.slice(1)) });
  }, { cols: null, rows: 'Tom', desc: 'Faixa de aviso dentro da página (integração caiu, importação, backup). Único lugar, com a Tag, onde o fundo tingido de estado aparece. Ícone de forma própria + título que diz o fato + texto com a consequência. Os textos são da variante: edite direto na instância.' });

  const TO = {
    'Neutro': ['texto/2', 'info', 'Tarefa movida para amanhã.', 'Desfazer'],
    'Sucesso': ['estado/sucesso', 'sucesso', 'Proposta nº 14 aplicada às 14:32.', 'Desfazer'],
    'Alerta': ['estado/alerta', 'alerta', 'Sem conexão. O que você fizer fica salvo neste aparelho.', null],
    'Perigo': ['estado/perigo', 'erro', 'Não deu para salvar o lançamento.', 'Tentar de novo'],
  };
  const toast = await NX.matrix('Toast', { 'Tom': Object.keys(TO) }, async (c) => {
    const t = TO[c.Tom]; const ic = await NX.icon(t[1], 20, t[0]); ic.name = 'Ícone de estado';
    const kids = [ic, await NX.text(t[2], 'Corpo', 'texto/1', { name: 'Mensagem', fillW: true })];
    if (t[3]) { const b = await NX.inst('Botão', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Rótulo': t[3] }); b.name = 'Ação'; kids.push(b); }
    const f = await NX.inst('Botão/Ícone', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Ícone': fechar }); f.name = 'Fechar'; kids.push(f);
    const n = NX.box({ name: 'Toast', dir: 'H', w: 440, pl: 16, pr: 4, py: 4, gap: 8, cross: 'CENTER', radius: 'md', fill: 'fundo/superficie-2', stroke: 'borda/forte', kids });
    await NX.fx(n, 'Flutuante'); return n;
  }, { cols: null, rows: 'Tom', desc: 'Confirmação curta de algo que já aconteceu, com Desfazer quando der. Fica 6 s (10 s com ação) e pausa com ponteiro ou foco; nunca some com erro. Desktop: canto inferior esquerdo; celular: acima da barra inferior, largura total. Mensagem é texto da variante: edite direto na instância.' });

  const dica = await NX.matrix('Dica', { 'Atalho': ['Não', 'Sim'] }, async (c) => {
    const kids = [await NX.text('Capturar', 'Legenda', 'texto/1', { name: 'Conteúdo' })];
    if (c.Atalho === 'Sim') { const ks = []; for (const k of ['Ctrl', 'K']) ks.push(await NX.inst('Tecla', { 'Tecla': k })); kids.push(NX.box({ name: 'Atalho', dir: 'H', gap: 4, cross: 'CENTER', kids: ks })); }
    const n = NX.box({ name: 'Dica', dir: 'H', px: 8, py: 4, gap: 8, cross: 'CENTER', radius: 'sm', fill: 'fundo/superficie-2', stroke: 'borda/forte', kids });
    await NX.fx(n, 'Flutuante'); return n;
  }, { desc: 'Nome de botões só com ícone e da sidebar recolhida. Aparece ao passar o ponteiro (500 ms) e ao focar; some com Esc. Nunca guarda informação que não esteja em outro lugar.' });
  NX.setTextProp(dica, 'Texto', 'Conteúdo', 'Capturar');

  await NX.block(g, 'Carregamento', 'Skeleton: linha de tarefa, texto e cartão.', sk);
  await NX.block(g, 'Estado vazio', 'Vazio, Sem resultados, Erro e Tudo concluído.', ev);
  await NX.block(g, 'Avisos e toasts', 'Aviso: faixa na página, fundo tingido. Toast: flutuante, some sozinho.', NX.box({ name: 'Conjuntos', dir: 'H', gap: 64, kids: [aviso, toast] }));
  await NX.block(g, 'Dica', 'Sem e com atalho.', dica);
  return { ok: true, sets: [sk, ev, aviso, toast, dica].map(NX.brief), aud: NX.audit(g).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
