// Comando/Item e Comando/Paleta (Ctrl K).
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Assistente', '', 4);
  NX.dropBlock(g, 'Paleta de comandos');

  const ci = await NX.matrix('Comando/Item', { 'Tipo': ['Resultado', 'Ação'], 'Estado': ['Padrão', 'Ativo'] }, async (c) => {
    const res = c.Tipo === 'Resultado', at = c.Estado === 'Ativo';
    const kids = [await NX.icon(res ? 'lista' : 'mais', 20, 'texto/2'), NX.box({ name: 'Textos', dir: 'H', gap: 8, cross: 'CENTER', grow: { h: 'FILL' }, kids: [await NX.text(res ? 'Entregar resumo de Física II' : 'Criar tarefa', at ? 'Rótulo' : 'Corpo', 'texto/1', { name: 'Título', lines: 1 }), res ? await NX.text('Tarefas · atrasada há 2 dias', 'Corpo pequeno', 'texto/2', { name: 'Contexto', lines: 1 }) : null] })];
    if (at) kids.push(NX.box({ name: 'Atalho', dir: 'H', gap: 4, cross: 'CENTER', kids: [await NX.inst('Tecla', { 'Tecla': 'Enter' })] }));
    else if (!res) kids.push(NX.box({ name: 'Atalho', dir: 'H', gap: 4, cross: 'CENTER', kids: [await NX.inst('Tecla', { 'Tecla': 'N' })] }));
    return NX.box({ name: 'Item', dir: 'H', w: 632, h: 44, px: 12, gap: 12, cross: 'CENTER', radius: 'sm', fill: at ? 'borda/sutil' : null, kids });
  }, { desc: 'Linha da paleta de comandos: 44 px. Resultado: ícone do módulo, título e contexto. Ação: verbo no infinitivo e atalho, se houver. Ativo (setas do teclado ou ponteiro) = fundo + peso 600 + Enter à direita. Título e contexto são texto da variante: edite direto na instância.' });

  const item = async (tipo, titulo, ctx, icon, ativo, tecla) => {
    const i = await NX.inst('Comando/Item', { 'Tipo': tipo, 'Estado': ativo ? 'Ativo' : 'Padrão' }); NX.sz(i, { h: 'FILL' });
    i.findOne(n => n.type === 'TEXT' && n.name === 'Título').characters = titulo;
    const cx = i.findOne(n => n.type === 'TEXT' && n.name === 'Contexto'); if (cx) cx.characters = ctx || '';
    const ic = i.findOne(n => n.type === 'INSTANCE' && n.name === 'Ícone'); if (ic && icon) ic.swapComponent(await NX.find('Ícone/' + icon));
    const at = i.findOne(n => n.name === 'Atalho'); if (at && !ativo) { if (tecla) { const t = at.findOne(n => n.type === 'TEXT'); if (t) t.characters = tecla; } else at.visible = false; }
    return i;
  };
  const grupo = async (rot, n) => NX.box({ name: 'Grupo ' + rot, dir: 'H', gap: 8, px: 12, pt: 12, pb: 4, cross: 'CENTER', grow: { h: 'FILL' }, kids: [await NX.text(rot, 'Legenda', 'texto/3', { name: 'Rótulo do grupo' }), n != null ? await NX.text(String(n), 'Número/P', 'texto/3', { name: 'Contagem' }) : null] });
  const dica = async (teclas, txt) => { const ks = []; for (const k of teclas) ks.push(await NX.inst('Tecla', { 'Tecla': k })); return NX.box({ name: 'Dica ' + txt, dir: 'H', gap: 4, cross: 'CENTER', kids: ks.concat([await NX.text(txt, 'Legenda', 'texto/3', { name: 'Texto da dica' })]) }); };

  const pal = await NX.matrix('Comando/Paleta', { 'Estado': ['Sugestões', 'Resultados', 'Sem resultados'] }, async (c) => {
    const e = c.Estado, q = e === 'Resultados' ? 'física' : e === 'Sem resultados' ? 'fisica quantica' : null;
    const busca = NX.box({ name: 'Busca', dir: 'H', h: 48, px: 16, gap: 12, cross: 'CENTER', grow: { h: 'FILL' }, kids: [await NX.icon('busca', 20, 'texto/2'), await NX.text(q || 'Buscar ou capturar', 'Corpo', q ? 'texto/1' : 'texto/3', { name: q ? 'Valor' : 'Exemplo', fillW: true, lines: 1 }), await NX.inst('Tecla', { 'Tecla': 'Esc' })] });
    const lista = [];
    if (e === 'Sugestões') {
      lista.push(await grupo('Ações rápidas'), await item('Ação', 'Criar tarefa', null, 'mais', true), await item('Ação', 'Registrar gasto', null, 'carteira', false, null), await item('Ação', 'Iniciar foco', null, 'relogio', false, null), await item('Ação', 'Perguntar ao assistente', null, 'assistente', false, null));
      lista.push(await grupo('Recentes'), await item('Resultado', 'Revisar lista 3 de Cálculo II', 'Tarefas · vence hoje', 'lista'), await item('Resultado', 'Ana Paula Ribeiro', 'Clientes · 3 projetos ativos', 'pessoa'), await item('Resultado', 'Resumo: leis de Newton', 'Notas · editada ontem', 'nota'));
    } else if (e === 'Resultados') {
      lista.push(await grupo('Tarefas', 2), await item('Resultado', 'Entregar resumo de Física II', 'atrasada há 2 dias', 'lista', true), await item('Resultado', 'Revisar Física II para a prova', 'sex 21/11', 'lista'));
      lista.push(await grupo('Estudos', 1), await item('Resultado', 'Prova de Física II', 'sex 21/11 · faltam 4 dias', 'livro'));
      lista.push(await grupo('Notas', 1), await item('Resultado', 'Resumo: leis de Newton', 'editada ontem', 'nota'));
      lista.push(await grupo('Ações'), await item('Ação', 'Perguntar ao assistente sobre “física”', null, 'assistente', false, null));
    } else {
      lista.push(NX.box({ name: 'Sem resultados', dir: 'H', px: 12, py: 12, grow: { h: 'FILL' }, kids: [await NX.text('Nada encontrado para “fisica quantica”.', 'Corpo', 'texto/2', { name: 'Mensagem', fillW: true })] }));
      lista.push(await grupo('Ações'), await item('Ação', 'Criar tarefa “fisica quantica”', null, 'mais', true), await item('Ação', 'Perguntar ao assistente', null, 'assistente', false, null));
    }
    const rodape = NX.box({ name: 'Rodapé', dir: 'H', gap: 24, px: 16, py: 12, cross: 'CENTER', stroke: 'borda/sutil', sides: { t: 1 }, grow: { h: 'FILL' }, kids: [await dica(['↑', '↓'], 'navegar'), await dica(['Enter'], 'abrir'), await dica(['Esc'], 'fechar')] });
    const n = NX.box({ name: 'Paleta', dir: 'V', w: 640, radius: 'lg', fill: 'fundo/superficie-2', stroke: 'borda/forte', clip: true, kids: [busca, NX.hair({}), NX.box({ name: 'Lista', dir: 'V', px: 4, pb: 8, grow: { h: 'FILL' }, kids: lista }), rodape] });
    await NX.fx(n, 'Flutuante'); return n;
  }, { cols: null, rows: 'Estado', gap: 48, desc: 'Paleta Ctrl K: busca em todos os módulos ativos e captura sem sair da tela. Sem texto: ações rápidas e recentes. Com texto: resultados agrupados por módulo, com a contagem em mono, e por último perguntar ao assistente. Sem resultados: oferece criar com o próprio texto. Setas movem, Enter abre, Esc fecha e devolve o foco. No celular é a busca no topo da folha Mais.' });

  await NX.block(g, 'Paleta de comandos', 'Comando/Item (Resultado e Ação, Padrão e Ativo) e a paleta em Sugestões, Resultados e Sem resultados.', NX.box({ name: 'Conjuntos', dir: 'V', gap: 32, kids: [ci, pal] }));
  return { ok: true, sets: [ci, pal].map(NX.brief), aud: NX.audit(g).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
