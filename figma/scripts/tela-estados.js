// Estados dos módulos da v1 que faltavam: Hoje carregando (03), Tarefas sem tarefas e Agenda sem conexão (04),
// Estudos sem matérias e Finanças sem lançamentos com importação falha (05). Desktop e Celular, Dark (o claro vem do tela-light).
// Idempotente: remove só os próprios quadros e rótulos. Rode depois: aplicar-textos → tela-light → auditoria-telas.
(async () => { try {
  NX.warn.length = 0;
  const id = async (n) => (await NX.find('Ícone/' + n)).id;
  const botao = async (rot, tipo, icon) => { const p = { 'Tipo': tipo, 'Estado': 'Padrão', 'Rótulo': rot }; if (icon) { p['Mostrar ícone'] = true; p['Ícone'] = await id(icon); } return NX.inst('Botão', p); };
  const setT = (inst, nome, txt) => { const t = inst.findOne(n => n.type === 'TEXT' && n.name === nome); if (t) t.characters = txt; return inst; };
  const cabD = async (t, f, acoes) => NX.box({ name: 'Cabeçalho', dir: 'H', gap: 16, cross: 'MAX', grow: { h: 'FILL' }, kids: [NX.box({ name: 'Títulos', dir: 'V', gap: 4, grow: { h: 'FILL' }, kids: [await NX.text(t, 'Display', 'texto/1', { name: 'Título' }), await NX.text(f, 'Número/P', 'texto/2', { name: 'Fólio' })] }), NX.box({ name: 'Ações', dir: 'H', gap: 8, cross: 'CENTER', kids: acoes || [] })] });
  const cabC = async (t, f) => NX.box({ name: 'Cabeçalho', dir: 'V', gap: 4, grow: { h: 'FILL' }, kids: [await NX.text(t, 'Título', 'texto/1', { name: 'Título' }), await NX.text(f, 'Número/P', 'texto/2', { name: 'Fólio' })] });
  const vazio = async (tipo, titulo, desc, acao) => { const e = await NX.inst('Estado vazio', { 'Tipo': tipo }); setT(e, 'Título', titulo); setT(e, 'Descrição', desc); if (acao) setT(e, 'Rótulo', acao); return NX.box({ name: 'Área do estado', dir: 'V', cross: 'CENTER', pt: 32, grow: { h: 'FILL' }, kids: [e] }); };
  // O Aviso já traz uma ação de texto (Rótulo); acoes extras ficam numa linha abaixo.
  const aviso = async (tom, titulo, desc, acoes, acaoTexto) => { const a = await NX.inst('Aviso', { 'Tom': tom }); setT(a, 'Título', titulo); setT(a, 'Descrição', desc); if (acaoTexto) setT(a, 'Rótulo', acaoTexto); const fe = a.findOne(n => n.name === 'Fechar'); if (fe) fe.visible = false; NX.sz(a, { h: 'FILL' }); return acoes ? NX.box({ name: 'Aviso e ações', dir: 'V', gap: 12, grow: { h: 'FILL' }, kids: [a, NX.box({ name: 'Ações do aviso', dir: 'H', gap: 8, kids: acoes })] }) : a; };
  const sk = async (tipo, n) => { const k = []; for (let i = 0; i < n; i++) { const s = await NX.inst('Skeleton', { 'Tipo': tipo }); NX.sz(s, { h: 'FILL' }); k.push(s); } return k; };
  const limpar = (nomes, rotulos) => { const pg = figma.currentPage; pg.children.filter(n => nomes.some(nm => n.name === nm || n.name === nm.replace('/ Dark /', '/ Light /'))).forEach(n => n.remove()); pg.children.filter(n => rotulos.some(r => n.name === 'Rótulo · ' + r || n.name === 'Rótulo · ' + r + ' · Light')).forEach(n => n.remove()); };
  const T = {};

  // 03 · Hoje carregando: o que é local (data) aparece na hora; o resto em Skeleton, sem brilho.
  await NX.go('03');
  limpar(['Hoje / Desktop / Dark / Carregando', 'Hoje / Celular / Dark / Carregando'], ['Hoje · Carregando']);
  T.hd = await NX.desktop('Hoje / Desktop / Dark / Carregando', [await cabD('Terça-feira, 17/11', 'carregando o seu dia…', []), NX.box({ name: 'Colunas', dir: 'H', gap: 24, grow: { h: 'FILL' }, kids: [NX.box({ name: 'Coluna principal', dir: 'V', gap: 16, w: 648, kids: (await sk('Cartão', 1)).concat(await sk('Linha de tarefa', 5)) }), NX.box({ name: 'Coluna lateral', dir: 'V', gap: 16, grow: { h: 'FILL' }, kids: (await sk('Cartão', 2)).concat(await sk('Texto', 2)) })] })], { ativo: 'Hoje' });
  T.hc = await NX.celular('Hoje / Celular / Dark / Carregando', [await cabC('Terça, 17/11', 'carregando o seu dia…'), NX.box({ name: 'Esqueleto', dir: 'V', gap: 12, grow: { h: 'FILL' }, kids: (await sk('Cartão', 1)).concat(await sk('Linha de tarefa', 4)) })], { ativo: 'Hoje' });
  NX.posicionar(T.hd, 0, 13400); NX.posicionar(T.hc, 1520, 13400); await NX.rotulo('Hoje · Carregando', 0, 13304);

  // 04 · Tarefas sem tarefas e Agenda sem conexão com o Google Calendar
  await NX.go('04');
  limpar(['Tarefas / Desktop / Dark / Sem tarefas', 'Tarefas / Celular / Dark / Sem tarefas', 'Agenda / Desktop / Dark / Sem conexão', 'Agenda / Celular / Dark / Sem conexão'], ['Tarefas · Sem tarefas', 'Agenda · Sem conexão']);
  const VT = ['Vazio', 'Nenhuma tarefa aberta', 'Tudo o que você capturar com + ou Ctrl K aparece aqui. Também dá para pedir ao assistente: “cria as tarefas do trabalho de Física”.', 'Capturar tarefa'];
  T.td = await NX.desktop('Tarefas / Desktop / Dark / Sem tarefas', [await cabD('Tarefas', '0 abertas · 23 concluídas em novembro', [await botao('Vistas salvas', 'Secundário', 'chevron-baixo')]), await vazio(...VT)], { ativo: 'Tarefas' });
  T.tc = await NX.celular('Tarefas / Celular / Dark / Sem tarefas', [await cabC('Tarefas', '0 abertas'), await vazio(...VT)], { ativo: 'Mais' });
  const AV = ['Alerta', 'Google Calendar sem resposta desde 13:10', 'Mostrando o que estava salvo até lá. Eventos criados ou mudados depois disso podem não aparecer.'];
  const evs = async (plat) => NX.box({ name: 'Lista do dia', dir: 'V', grow: { h: 'FILL' }, kids: [await NX.secao('Terça, 17/11 · salvo às 13:10', '4'), await NX.linhaLista(plat, 'Revisar lista 3', 'tarefa · Cálculo II', '08:00', 'lista'), await NX.linhaLista(plat, 'Reunião com a Ana', 'Google Calendar · 1h', '14:30', 'calendario'), await NX.linhaLista(plat, 'Plantão de dúvidas de Cálculo', 'Google Calendar · 1h', '16:00', 'calendario'), await NX.linhaLista(plat, 'Ler capítulo 4 de Algoritmos', 'tarefa · 45 min', '19:30', 'lista')] });
  T.ad = await NX.desktop('Agenda / Desktop / Dark / Sem conexão', [await cabD('Agenda', 'terça, 17/11 · 2 compromissos · 2 tarefas', [await botao('Novo evento', 'Secundário', 'mais')]), await aviso(...AV, [await botao('Tentar de novo', 'Primário', 'repetir')], 'Reconectar'), await evs('Desktop')], { ativo: 'Agenda' });
  T.ac = await NX.celular('Agenda / Celular / Dark / Sem conexão', [await cabC('Agenda', 'terça, 17/11'), await aviso(...AV, [await botao('Tentar de novo', 'Primário', 'repetir')], 'Reconectar'), await evs('Celular')], { ativo: 'Agenda' });
  NX.posicionar(T.td, 0, 8900); NX.posicionar(T.tc, 1520, 8900); await NX.rotulo('Tarefas · Sem tarefas', 0, 8804);
  NX.posicionar(T.ad, 0, 10000); NX.posicionar(T.ac, 1520, 10000); await NX.rotulo('Agenda · Sem conexão', 0, 9904);

  // 05 · Estudos sem matérias e Finanças sem lançamentos, com a importação que falhou
  await NX.go('05');
  limpar(['Estudos / Desktop / Dark / Sem matérias', 'Estudos / Celular / Dark / Sem matérias', 'Finanças / Desktop / Dark / Sem lançamentos', 'Finanças / Celular / Dark / Sem lançamentos'], ['Estudos · Sem matérias', 'Finanças · Sem lançamentos']);
  const VE = ['Vazio', 'Nenhuma matéria ainda', 'Cadastre uma disciplina, curso ou livro com a meta de horas da semana. O Pomodoro, as revisões e as provas se organizam a partir dela.', 'Adicionar matéria'];
  T.ed = await NX.desktop('Estudos / Desktop / Dark / Sem matérias', [await cabD('Estudos', '0h na semana · nenhuma prova marcada', []), await vazio(...VE)], { ativo: 'Estudos' });
  T.ec = await NX.celular('Estudos / Celular / Dark / Sem matérias', [await cabC('Estudos', '0h na semana'), await vazio(...VE)], { ativo: 'Mais' });
  const AF = ['Perigo', 'Extrato não importado', 'O arquivo extrato-outubro.ofx não tem lançamentos legíveis. Exporte de novo no app do banco, em OFX ou CSV, e tente outra vez.'];
  const VF = ['Vazio', 'Nenhum lançamento em novembro', 'Registre um gasto com o + ou pela voz (“gastei 45 no mercado”), ou importe o extrato do banco.', 'Registrar gasto'];
  T.fd = await NX.desktop('Finanças / Desktop / Dark / Sem lançamentos', [await cabD('Finanças', 'novembro · nenhum lançamento', [await botao('Importar extrato', 'Secundário', 'anexo')]), await aviso(...AF, null, 'Importar de novo'), await vazio(...VF)], { ativo: 'Finanças' });
  T.fc = await NX.celular('Finanças / Celular / Dark / Sem lançamentos', [await cabC('Finanças', 'novembro'), await aviso(...AF, null, 'Importar de novo'), await vazio(...VF)], { ativo: 'Mais' });
  NX.posicionar(T.ed, 0, 10000); NX.posicionar(T.ec, 1520, 10000); await NX.rotulo('Estudos · Sem matérias', 0, 9904);
  NX.posicionar(T.fd, 0, 11100); NX.posicionar(T.fc, 1520, 11100); await NX.rotulo('Finanças · Sem lançamentos', 0, 11004);

  let falhas = 0; Object.values(T).forEach(t => { falhas += NX.contrast(t, 'dark').falhas; });
  const caps = {}; for (const k of ['ad', 'fc']) caps[k] = (await NX.shot(T[k], 'estados-' + k, { scale: 1 })).arquivo;
  return { ok: true, telas: Object.keys(T).length, contraste: falhas, caps, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
