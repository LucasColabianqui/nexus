// Página 03 · Hoje: dia cheio, dia vazio e tudo concluído (Desktop 1440 e Celular 390, Dark) + dia cheio em Light.
(async () => { try {
  await NX.go('03'); NX.warn.length = 0;
  NX.limparTelas('Hoje');
  const id = async (n) => (await NX.find('Ícone/' + n)).id;
  const PEND = [['Atrasada', '01', 'Entregar resumo de Física II', 'Física II', 'há 2 dias', '45 min'], ['Próxima', '02', 'Reunião de alinhamento com a Ana', 'Estágio', 'Ana esperando', '14:30'], ['Próxima', '03', 'Comprar ingredientes do jantar', 'Casa', 'antes das 19:00', '20 min'], ['Próxima', '04', 'Ler capítulo 4 de Algoritmos', 'Algoritmos', 'prova em 4 dias', '19:30']];
  const saud = async (txt) => NX.box({ name: 'Saudação', dir: 'H', gap: 8, cross: 'CENTER', kids: [await NX.icon('sol', 16, 'texto/2'), await NX.text(txt, 'Corpo pequeno', 'texto/2', { name: 'Saudação e clima' })] });
  const SAUD = 'Boa tarde, Bia · 26° e sol em Recife';
  const botao = async (rot, tipo, icon) => { const b = await NX.inst('Botão', { 'Tipo': tipo, 'Estado': 'Padrão', 'Rótulo': rot, 'Mostrar ícone': true, 'Ícone': await id(icon) }); b.name = rot; return b; };
  const cabD = async (folio, acao) => NX.box({ name: 'Cabeçalho', dir: 'H', gap: 16, cross: 'MAX', grow: { h: 'FILL' }, kids: [NX.box({ name: 'Títulos', dir: 'V', gap: 4, grow: { h: 'FILL' }, kids: [await saud(SAUD), await NX.text('Terça-feira, 17/11', 'Display', 'texto/1', { name: 'Título' }), await NX.text(folio, 'Número/P', 'texto/2', { name: 'Fólio' })] }), acao] });
  const cabC = async (folio) => { const al = NX.box({ name: 'Alertas', dir: 'H', h: 48, px: 12, gap: 4, cross: 'CENTER', radius: 'md', kids: [await NX.icon('sino', 20, 'texto/1'), await NX.text('3', 'Número/P', 'texto/1', { name: 'Contador' })] }); return NX.box({ name: 'Cabeçalho', dir: 'H', gap: 8, cross: 'MIN', grow: { h: 'FILL' }, kids: [NX.box({ name: 'Títulos', dir: 'V', gap: 4, grow: { h: 'FILL' }, kids: [await saud('Boa tarde, Bia · 26° e sol'), await NX.text('Terça, 17/11', 'Título', 'texto/1', { name: 'Título' }), await NX.text(folio, 'Número/P', 'texto/2', { name: 'Fólio' })] }), al] }); };
  const lista = async (plat) => {
    // Ordem proposta pela IA (resposta do dono, 16/11): a regra fica escrita logo abaixo da seção.
    const rows = [await NX.secao('Para hoje', '2 de 7'), await NX.text('Ordem do assistente: prazos primeiro, depois o que cabe entre os compromissos.', 'Corpo pequeno', 'texto/2', { name: 'Ordem do assistente', fillW: true })];
    for (let i = 0; i < PEND.length; i++) { const L = PEND[i], p = { 'Estado': L[0], 'Plataforma': plat, 'Título': L[2], 'Número': L[1], 'Hora': L[5] }; if (L[0] === 'Atrasada') p['Atraso'] = L[4]; else p['Motivo'] = L[4]; const r = await NX.inst('Tarefa/Linha', p); r.name = 'Tarefa ' + L[1]; NX.nested(r, 'Elo', { 'Rótulo': L[3] }); if (i === 0) NX.nested(r, 'Calha', { 'Fio': 'Início' }); NX.sz(r, { h: 'FILL' }); rows.push(r); }
    const f = await NX.inst('Tarefa/Feitas', { 'Aberto': 'Não', 'Estado': 'Padrão', 'Plataforma': plat }); f.name = 'Feitas recolhidas'; NX.sz(f, { h: 'FILL' }); rows.push(f);
    return NX.box({ name: 'Para hoje', dir: 'V', pl: plat === 'Celular' ? 12 : 16, grow: { h: 'FILL' }, kids: rows });
  };
  const agora = async (plat) => { const a = await NX.inst('Agora/Cartão', { 'Plataforma': plat }); a.name = 'Agora'; NX.sz(a, { h: 'FILL' }); return a; };
  const resumo = async (txt) => NX.box({ name: 'Resumo do assistente', dir: 'V', p: 16, gap: 8, radius: 'lg', fill: 'fundo/superficie', stroke: 'borda/sutil', grow: { h: 'FILL' }, kids: [NX.box({ name: 'Título do resumo', dir: 'H', gap: 8, cross: 'CENTER', kids: [await NX.icon('assistente', 20, 'texto/2'), await NX.text('Resumo do assistente', 'Rótulo', 'texto/1', { name: 'Título' })] }), await NX.text(txt, 'Corpo', 'texto/2', { name: 'Resumo', fillW: true }), await NX.inst('Botão', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Rótulo': 'Abrir no assistente' })] });
  const agenda = async (plat, eventos, marcador) => { const kids = [await NX.secao('Agenda', eventos.length + (marcador ? ' a seguir' : ' hoje'))]; for (let i = 0; i < eventos.length; i++) { const e = eventos[i]; kids.push(await NX.linhaLista(plat, e[1], e[2], e[0], e[3])); if (marcador && i === 0) { const ag = await NX.inst('Agenda/Agora', { 'Hora': '14:32' }); NX.sz(ag, { h: 'FILL' }); kids.push(ag); } } return NX.box({ name: 'Agenda', dir: 'V', grow: { h: 'FILL' }, kids }); };
  const EVT = [['14:30', 'Reunião com a Ana', 'Google Calendar · 1h', 'calendario'], ['16:00', 'Plantão de dúvidas de Cálculo', 'Sala B12 · 1h', 'calendario'], ['19:30', 'Ler capítulo 4 de Algoritmos', 'tarefa · 45 min', 'lista']];
  const habitos = async (marc) => { const H = [['Beber 2 L de água', 'sequência 6'], ['Ler 20 min', 'sequência 2'], ['Alongar 5 min', 'sequência 0']]; const kids = [await NX.secao('Hábitos', marc + ' de 3')]; for (let i = 0; i < H.length; i++) { const c = await NX.inst('Checkbox', { 'Marcado': i < marc ? 'Sim' : 'Não', 'Estado': 'Padrão', 'Rótulo': H[i][0] }); kids.push(NX.box({ name: 'Hábito ' + (i + 1), dir: 'H', main: 'SPACE_BETWEEN', cross: 'CENTER', grow: { h: 'FILL' }, kids: [c, await NX.text(H[i][1], 'Número/P', 'texto/3', { name: 'Sequência' })] })); } return NX.box({ name: 'Hábitos', dir: 'V', grow: { h: 'FILL' }, kids }); };
  const proximos = async (plat) => NX.box({ name: 'Próximos', dir: 'V', grow: { h: 'FILL' }, kids: [await NX.secao('Próximos'), await NX.linhaLista(plat, 'Prova de Física II', 'sex 21/11', 'faltam 4 dias', 'livro', true), await NX.linhaLista(plat, 'Rotina da noite', '4 passos', '21:00', 'repetir', true)] });
  const colunas = (esq, dir) => NX.box({ name: 'Colunas', dir: 'H', gap: 24, grow: { h: 'FILL', v: 'FILL' }, kids: [NX.box({ name: 'Coluna principal', dir: 'V', gap: 24, w: 648, kids: esq }), NX.box({ name: 'Coluna lateral', dir: 'V', gap: 24, grow: { h: 'FILL' }, kids: dir })] });
  const vazioEst = async (tipo) => { const v = await NX.inst('Estado vazio', { 'Tipo': tipo }); v.name = 'Estado ' + tipo; NX.sz(v, { h: 'FILL' }); return v; };

  const telas = {};
  // Dia cheio
  telas.cheioD = await NX.desktop('Hoje / Desktop / Dark / Dia cheio', [await cabD('Planejado 5h20 de 6h · 2 de 7 feitas', await botao('Monte meu dia', 'Secundário', 'assistente')), colunas([await agora('Desktop'), await lista('Desktop')], [await resumo('Dia apertado: 5h20 planejadas para 6h livres. O resumo de Física está 2 dias atrasado; dá para encaixar antes da reunião das 14:30.'), await agenda('Desktop', EVT, true), await habitos(1)])]);
  telas.cheioC = await NX.celular('Hoje / Celular / Dark / Dia cheio', [await cabC('5h20 de 6h · 2 de 7 feitas'), await agora('Celular'), await lista('Celular'), await agenda('Celular', EVT, true)]);
  // Dia vazio
  const vazioTxt = 'Nada planejado ainda. Você tem 2 compromissos e cerca de 6h livres; posso montar o dia com as tarefas da semana.';
  telas.vazioD = await NX.desktop('Hoje / Desktop / Dark / Dia vazio', [await cabD('Nada planejado · 6h livres', await botao('Capturar tarefa', 'Secundário', 'mais')), colunas([await NX.secao('Para hoje', '0'), await vazioEst('Vazio')], [await resumo(vazioTxt), await agenda('Desktop', EVT.slice(0, 2), false), await habitos(0)])]);
  telas.vazioC = await NX.celular('Hoje / Celular / Dark / Dia vazio', [await cabC('nada planejado · 6h livres'), await NX.secao('Para hoje', '0'), await vazioEst('Vazio'), await agenda('Celular', EVT.slice(0, 2), false)]);
  // Tudo concluído
  const feitas7 = async (plat) => { const f = await NX.inst('Tarefa/Feitas', { 'Aberto': 'Não', 'Estado': 'Padrão', 'Plataforma': plat, 'Rótulo': '7 feitas' }); f.name = 'Feitas recolhidas'; NX.sz(f, { h: 'FILL' }); return NX.box({ name: 'Para hoje', dir: 'V', pl: plat === 'Celular' ? 12 : 16, grow: { h: 'FILL' }, kids: [await NX.secao('Para hoje', '7 de 7'), f] }); };
  telas.fimD = await NX.desktop('Hoje / Desktop / Dark / Tudo concluído', [await cabD('Planejado 5h20 de 6h · 7 de 7 feitas', await botao('Planejar amanhã', 'Secundário', 'calendario')), colunas([await vazioEst('Tudo concluído'), await feitas7('Desktop')], [await resumo('Você fechou as 7 tarefas e os 3 hábitos. Amanhã começa com 4 tarefas; a primeira é revisar Física II às 08:00.'), await habitos(3), await proximos('Desktop')])]);
  telas.fimC = await NX.celular('Hoje / Celular / Dark / Tudo concluído', [await cabC('5h20 de 6h · 7 de 7 feitas'), await vazioEst('Tudo concluído'), await feitas7('Celular'), await habitos(3)]);
  // Light (dia cheio)
  telas.cheioDL = telas.cheioD.clone(); telas.cheioDL.name = 'Hoje / Desktop / Light / Dia cheio'; await NX.applyTheme(telas.cheioDL, 'light');
  telas.cheioCL = telas.cheioC.clone(); telas.cheioCL.name = 'Hoje / Celular / Light / Dia cheio'; await NX.applyTheme(telas.cheioCL, 'light');
  // Posições: desktop e celular lado a lado; Light à direita
  const P = { cheioD: [0, 0], cheioC: [1520, 0], cheioDL: [2040, 0], cheioCL: [3560, 0], vazioD: [0, 1100], vazioC: [1520, 1100], fimD: [0, 2200], fimC: [1520, 2200] };
  Object.keys(P).forEach(k => NX.posicionar(telas[k], P[k][0], P[k][1]));
  await NX.rotulo('Hoje · Dia cheio', 0, -96); await NX.rotulo('Hoje · Dia vazio', 0, 1004); await NX.rotulo('Hoje · Tudo concluído', 0, 2104); await NX.rotulo('Hoje · Light', 2040, -96);
  const caps = {}; for (const k of ['cheioD', 'cheioC', 'cheioDL', 'vazioD', 'fimD', 'fimC']) caps[k] = (await NX.shot(telas[k], 'hoje-' + k, { scale: k.endsWith('C') ? 2 : 1, bg: k.endsWith('L') ? '#F5F3EF' : undefined })).arquivo;
  const pg = figma.currentPage;
  return { ok: true, telas: Object.keys(telas).map(k => telas[k].name + ' ' + telas[k].id), aud: NX.audit(pg).total, contraste: { dark: NX.contrast(telas.cheioD, 'dark').falhas, light: NX.contrast(telas.cheioDL, 'light').falhas, cel: NX.contrast(telas.cheioC, 'dark').falhas }, caps, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
