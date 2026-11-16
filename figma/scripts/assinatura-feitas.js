// Tarefa/Feitas: as concluídas recolhidas numa linha no fim de "Para hoje" (ajuste aprovado pelo dono em 16/11/2026).
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Ações e tarefa', '', 1);
  NX.dropBlock(g, 'Feitas recolhidas');
  const FEITAS = [['Enviar relatório semanal do estágio', '08:40'], ['Pagar boleto da faculdade', '09:15']];
  const set = await NX.matrix('Tarefa/Feitas', { 'Aberto': ['Não', 'Sim'], 'Estado': ['Padrão', 'Hover', 'Foco'], 'Plataforma': ['Desktop', 'Celular'] }, async (c) => {
    const ab = c.Aberto === 'Sim', cel = c.Plataforma === 'Celular', w = cel ? 358 : 700;
    const calha = await NX.inst('Calha', { 'Fio': ab ? 'Contínuo' : 'Fim', 'Nó': ab ? 'Sem nó' : 'Feito' }); calha.name = 'Calha'; NX.sz(calha, { v: 'FILL' });
    const seta = await NX.icon(ab ? 'chevron-baixo' : 'chevron-direita', 16, 'texto/2'); seta.name = 'Seta';
    const resumo = NX.box({ name: 'Resumo', dir: 'H', gap: 8, pl: 8, cross: 'CENTER', grow: { h: 'FILL' }, kids: [seta, await NX.text('2 feitas', 'Rótulo médio', c.Estado === 'Hover' ? 'texto/1' : 'texto/2', { name: 'Rótulo' }), await NX.text(ab ? '· recolher' : '· mostrar', 'Corpo pequeno', 'texto/3', { name: 'Ação' })] });
    const cab = NX.box({ name: 'Cabeçalho', dir: 'H', w, minH: cel ? 48 : 44, pr: 12, cross: 'CENTER', radius: 'md', fill: c.Estado === 'Hover' ? 'fundo/superficie-2' : null, kids: [calha, NX.box({ name: 'Coluna do número', dir: 'H', w: 32 }), resumo] });
    if (c.Estado === 'Foco') await NX.fx(cab, 'Foco');
    if (!ab) return cab;
    const rows = [cab];
    for (let i = 0; i < FEITAS.length; i++) { const r = await NX.inst('Tarefa/Linha', { 'Estado': 'Feita', 'Plataforma': c.Plataforma, 'Título': FEITAS[i][0], 'Hora': FEITAS[i][1], 'Número': ' ', 'Mostrar contexto': false }); r.name = 'Feita ' + (i + 1); NX.nested(r, 'Calha', { 'Fio': i === FEITAS.length - 1 ? 'Fim' : 'Contínuo' }); NX.sz(r, { h: 'FILL' }); rows.push(r); }
    return NX.box({ name: 'Feitas', dir: 'V', w, kids: rows });
  }, { desc: 'As tarefas concluídas do dia, recolhidas numa linha no fim de "Para hoje", para o próximo item pendente ficar logo abaixo do cartão Agora. Recolhida: presa ao fio com o nó feito (Fio=Fim), 44 px no desktop e 48 no celular; a linha inteira é o botão de expandir (aria-expanded), com seta e texto. Aberta: as feitas riscadas, sem número, com "feita 08:40" à direita, e o fio termina na última. As pendentes acima são numeradas a partir de 01.' });
  NX.setTextProp(set, 'Rótulo', 'Rótulo', '2 feitas');
  set.children.forEach(v => { const k = v.findOne(n => n.type === 'INSTANCE' && n.name === 'Calha'); if (k) k.isExposedInstance = true; });
  const b = await NX.block(g, 'Feitas recolhidas', 'Tarefa/Feitas: recolhida e aberta, em Padrão, Hover e Foco, Desktop e Celular. Ajuste aprovado pelo dono em 16/11.', set);
  const lt = g.children.find(n => n.name === 'Bloco · Linha de tarefa'); if (lt && g.children.indexOf(b) !== g.children.indexOf(lt) + 1) g.insertChild(g.children.indexOf(lt) + 1, b);
  return { ok: true, set: NX.brief(set), alturas: set.children.map(v => v.name + ' ' + Math.round(v.width) + '×' + Math.round(v.height)), aud: NX.audit(b).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
