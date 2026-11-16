// Página 04 · Agenda (semana no desktop, dia no celular) e Execução (modo foco) — Dark.
(async () => { try {
  await NX.go('04'); NX.warn.length = 0;
  ['Agenda', 'Execução'].forEach(p => NX.limparTelas(p));
  const id = async (n) => (await NX.find('Ícone/' + n)).id;
  const botao = async (rot, tipo, icon) => { const p = { 'Tipo': tipo, 'Estado': 'Padrão', 'Rótulo': rot }; if (icon) { p['Mostrar ícone'] = true; p['Ícone'] = await id(icon); } const b = await NX.inst('Botão', p); b.name = rot; return b; };
  const seg = async (T, sel) => { const s = await NX.inst('Segmentado'); s.findAll(n => n.type === 'INSTANCE' && n.mainComponent && n.mainComponent.parent && n.mainComponent.parent.name === 'Segmentado/Item').forEach((i, k) => { if (k >= T.length) { i.visible = false; return; } const o = {}; Object.keys(i.componentProperties).forEach(x => { if (x.startsWith('Rótulo')) o[x] = T[k]; }); o['Selecionado'] = T[k] === sel ? 'Sim' : 'Não'; i.setProperties(o); }); return s; };
  const setT = (inst, nome, txt) => { const t = inst.findOne(n => n.type === 'TEXT' && n.name === nome); if (t) t.characters = txt; };
  const H0 = 8, PX = 52, NH = 13; // grade das 08:00 às 21:00, 52 px por hora
  const grade = async (dias, larg, eventos, hojeIdx) => {
    const f = figma.createFrame(); f.name = 'Grade de horários'; f.fills = []; f.clipsContent = true; const W = 48 + dias.length * larg; f.resize(W, 40 + NH * PX);
    for (let k = 0; k < dias.length; k++) { const t = await NX.text(dias[k], k === hojeIdx ? 'Legenda forte' : 'Legenda', k === hojeIdx ? 'texto/1' : 'texto/3', { name: 'Dia ' + dias[k], w: larg - 8 }); f.appendChild(t); t.x = 48 + k * larg + 8; t.y = 12; }
    for (let h = 0; h <= NH; h++) { const y = 40 + h * PX; const l = NX.hair({ len: W - 48, color: 'borda/sutil', name: 'Hora ' + (H0 + h) }); f.appendChild(l); l.x = 48; l.y = y; if (h < NH) { const t = await NX.text(String(H0 + h).padStart(2, '0') + ':00', 'Número/P', 'texto/3', { name: 'Rótulo ' + (H0 + h) }); f.appendChild(t); t.x = 0; t.y = y - 9; } }
    for (let k = 1; k < dias.length; k++) { const v = NX.hair({ dir: 'V', len: NH * PX, color: 'borda/sutil', name: 'Divisão' }); f.appendChild(v); v.x = 48 + k * larg; v.y = 40; }
    for (const e of eventos) { const b = await NX.inst('Agenda/Bloco', { 'Tipo': e[3], 'Estado': 'Padrão' }); b.name = e[2]; setT(b, 'Título', e[2]); setT(b, 'Horário', e[5]); if (e[4] <= 1) { const hr = b.findOne(n => n.type === 'TEXT' && n.name === 'Horário'); if (hr) hr.visible = false; } f.appendChild(b); b.resize(larg - 8, e[4] * PX - 4); b.x = 48 + e[0] * larg + 4; b.y = 40 + (e[1] - H0) * PX + 2; }
    if (hojeIdx != null) { const yA = 40 + (14 + 32 / 60 - H0) * PX; const ag = await NX.inst('Agenda/Agora', { 'Hora': '14:32' }); const hr = ag.findOne(n => n.type === 'TEXT' && n.name === 'Hora'); if (hr) hr.visible = false; f.appendChild(ag); ag.resize(larg, ag.height); ag.x = 48 + hojeIdx * larg - 4; ag.y = yA - ag.height / 2; const th = await NX.text('14:32', 'Número/P', 'texto/1', { name: 'Hora de agora' }); f.appendChild(th); th.x = 0; th.y = yA - 9; }
    return f;
  };
  // [dia, hora inicial, título, tipo, duração em h, horário]
  const EV = [[0, 9, 'Aula de Cálculo II', 'Evento', 2, '09:00–11:00'], [0, 14, 'Estágio', 'Evento', 4, '14:00–18:00'], [1, 8, 'Revisar lista 3', 'Tarefa', 1.5, '08:00 · 1h30'], [1, 14.5, 'Reunião com a Ana', 'Evento', 1, '14:30–15:30'], [1, 16, 'Plantão de Cálculo', 'Evento', 1, '16:00–17:00'], [1, 19.5, 'Ler capítulo 4', 'Proposta', 1, '19:30 · 45 min'], [2, 10, 'Reunião com a Ana', 'Evento', 1, '10:00–11:00'], [2, 14, 'Estágio', 'Evento', 4, '14:00–18:00'], [3, 9, 'Aula de Física II', 'Evento', 2, '09:00–11:00'], [3, 15, 'Texto da seção Sobre', 'Tarefa', 2, '15:00 · 2h'], [4, 8, 'Prova de Física II', 'Evento', 2, '08:00–10:00'], [5, 10, 'Feira com a família', 'Evento', 2, '10:00–12:00']];
  const DIAS = ['seg 16', 'ter 17', 'qua 18', 'qui 19', 'sex 20', 'sáb 21', 'dom 22'];
  const cab = async (t, f, acoes) => NX.box({ name: 'Cabeçalho', dir: 'H', gap: 16, cross: 'MAX', grow: { h: 'FILL' }, kids: [NX.box({ name: 'Títulos', dir: 'V', gap: 4, grow: { h: 'FILL' }, kids: [await NX.text(t, 'Display', 'texto/1', { name: 'Título' }), await NX.text(f, 'Número/P', 'texto/2', { name: 'Fólio' })] })].concat(acoes) });
  const T = {};
  T.ad = await NX.desktop('Agenda / Desktop / Dark / Semana', [await cab('Agenda', '16 a 22/11 · 12 compromissos · 3 tarefas com hora', [await seg(['Dia', 'Semana', 'Mês'], 'Semana'), await botao('Novo evento', 'Primário', 'mais')]), await grade(DIAS, 154, EV, 1)], { ativo: 'Hoje', modulos: '15' });
  NX.navAtivo(T.ad.children[0], 'Agenda');
  const evDia = EV.filter(e => e[0] === 1).map(e => [0].concat(e.slice(1)));
  T.ac = await NX.celular('Agenda / Celular / Dark / Dia', [NX.box({ name: 'Cabeçalho', dir: 'H', gap: 8, cross: 'CENTER', grow: { h: 'FILL' }, kids: [NX.box({ name: 'Títulos', dir: 'V', gap: 4, grow: { h: 'FILL' }, kids: [await NX.text('Agenda', 'Título', 'texto/1', { name: 'Título' }), await NX.text('terça, 17/11 · 2 compromissos · 2 tarefas', 'Número/P', 'texto/2', { name: 'Fólio' })] }), await seg(['Dia', 'Semana'], 'Dia')] }), await grade(['ter 17'], 300, evDia, 0)], { ativo: 'Agenda' });

  // Execução (modo foco)
  const foco = async (cel) => {
    const t = await NX.inst('Timer', { 'Estado': 'Rodando', 'Tamanho': 'Grande' });
    const tarefa = NX.box({ name: 'Tarefa atual', dir: 'V', gap: 8, cross: 'CENTER', kids: [await NX.text('Agora', 'Rótulo', 'texto/2', { name: 'Rótulo' }), await NX.text('Revisar lista 3 de Cálculo II', cel ? 'Título' : 'Display', 'texto/1', { name: 'Tarefa', align: 'CENTER' }), await NX.inst('Elo', { 'Rótulo': 'Cálculo II' })] });
    const ctrl = NX.box({ name: 'Controles', dir: 'H', gap: 8, kids: [await botao('Pausar', 'Secundário', 'pausar'), await botao('Concluir tarefa', 'Primário', 'visto')] });
    const musica = NX.box({ name: 'Música', dir: 'H', gap: 12, px: 12, cross: 'CENTER', radius: 'md', fill: 'fundo/superficie', stroke: 'borda/sutil', w: cel ? 358 : 420, kids: [await NX.icon('filme', 20, 'texto/2'), NX.box({ name: 'Faixa', dir: 'V', grow: { h: 'FILL' }, kids: [await NX.text('Lo-fi para estudar', 'Corpo forte', 'texto/1', { name: 'Playlist' }), await NX.text('Spotify · 2h14', 'Corpo pequeno', 'texto/2', { name: 'Origem' })] }), await NX.inst('Botão/Ícone', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Ícone': await id('pausar') })] });
    const fila = NX.box({ name: 'Fila', dir: 'V', w: cel ? 358 : 420, kids: [await NX.secao('Depois', '3'), await NX.linhaLista(cel ? 'Celular' : 'Desktop', 'Pausa curta', '5 min', null, 'pausar'), await NX.linhaLista(cel ? 'Celular' : 'Desktop', 'Entregar resumo de Física II', 'atrasada · 45 min', null, 'lista'), await NX.linhaLista(cel ? 'Celular' : 'Desktop', 'Reunião com a Ana', '14:30 · Google Calendar', null, 'calendario')] });
    const sair = await botao('Sair do modo foco', 'Texto', 'sair');
    const kids = cel ? [NX.box({ name: 'Barra de status', dir: 'H', h: 44, kids: [] }), tarefa, t, ctrl, musica, fila] : [NX.box({ name: 'Topo', dir: 'H', main: 'SPACE_BETWEEN', cross: 'CENTER', grow: { h: 'FILL' }, kids: [await NX.inst('Marca/Assinatura'), sair] }), NX.box({ name: 'Centro', dir: 'H', gap: 64, cross: 'CENTER', grow: { h: 'FILL', v: 'FILL' }, main: 'CENTER', kids: [NX.box({ name: 'Foco', dir: 'V', gap: 32, cross: 'CENTER', kids: [tarefa, t, ctrl] }), NX.box({ name: 'Ao lado', dir: 'V', gap: 24, kids: [musica, fila] })] })];
    return NX.box({ name: 'Execução / ' + (cel ? 'Celular' : 'Desktop') + ' / Dark / Foco', dir: 'V', w: cel ? 390 : 1440, h: cel ? 844 : 900, p: cel ? 16 : 32, gap: 24, cross: 'CENTER', fill: 'fundo/app', clip: true, kids });
  };
  T.ed = await foco(false); T.ec = await foco(true);
  const P = { ad: [0, 3400], ac: [1520, 3400], ed: [0, 4500], ec: [1520, 4500] };
  Object.keys(P).forEach(k => NX.posicionar(T[k], P[k][0], P[k][1]));
  await NX.rotulo('Agenda · semana e dia', 0, 3304); await NX.rotulo('Execução · modo foco', 0, 4404);
  const caps = {}; for (const k of ['ad', 'ac', 'ed']) caps[k] = (await NX.shot(T[k], 'prof2-' + k, { scale: k === 'ac' ? 2 : 1 })).arquivo;
  let falhas = 0; Object.values(T).forEach(t => { falhas += NX.contrast(t, 'dark').falhas; });
  return { ok: true, aud: NX.audit(figma.currentPage).itens, contraste: falhas, caps, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
