// Calendário/Célula, Agenda/Agora, Agenda/Bloco e Timer.
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Dados e tempo', '', 6);
  ['Calendário e agenda', 'Timer'].forEach(t => NX.dropBlock(g, t));

  const cc = await NX.matrix('Calendário/Célula', { 'Estado': ['Padrão', 'Hoje', 'Selecionada', 'Fora do mês', 'Foco'], 'Plataforma': ['Desktop', 'Celular'] }, async (c) => {
    const e = c.Estado, cel = c.Plataforma === 'Celular', hoje = e === 'Hoje', fora = e === 'Fora do mês', sel = e === 'Selecionada';
    const num = await NX.text(fora ? '30' : '17', hoje ? 'Número/M' : 'Número/P', fora ? 'texto/3' : hoje ? 'texto/1' : 'texto/2', { name: 'Dia' });
    const cab = NX.box({ name: 'Número', dir: 'H', gap: 4, cross: 'CENTER', kids: (hoje ? [NX.dot(cel ? 6 : 8, 'marca/acento', { name: 'Nó de hoje' })] : []).concat([num]) });
    let n;
    if (!cel) {
      const ev = [];
      if (!fora) {
        for (const x of [['14:30', 'Reunião com a Ana'], ['19:30', 'Ler capítulo 4']]) ev.push(NX.box({ name: 'Evento', dir: 'H', gap: 4, cross: 'CENTER', grow: { h: 'FILL' }, kids: [await NX.text(x[0], 'Número/P', 'texto/2', { name: 'Hora' }), await NX.text(x[1], 'Corpo pequeno', 'texto/1', { name: 'Título', fillW: true, lines: 1 })] }));
        ev.push(await NX.text('+1 mais', 'Legenda', 'texto/3', { name: 'Mais' }));
      }
      n = NX.box({ name: 'Célula', dir: 'V', w: 160, h: 112, p: 8, gap: 4, fill: sel ? 'fundo/superficie-2' : 'fundo/app', stroke: sel ? 'borda/forte' : 'borda/sutil', sides: sel ? null : { r: 1, b: 1 }, kids: [cab].concat(ev) });
    } else {
      const pts = fora ? [] : [await NX.inst('Nó/Marcador'), await NX.inst('Nó/Marcador')];
      n = NX.box({ name: 'Célula', dir: 'V', w: 48, h: 48, gap: 4, main: 'CENTER', cross: 'CENTER', radius: 'md', fill: sel ? 'fundo/superficie-2' : null, kids: [cab, NX.box({ name: 'Compromissos', dir: 'H', gap: 4, kids: pts })] });
    }
    if (e === 'Foco') await NX.fx(n, 'Foco', null, cel ? null : { ring: false });
    return n;
  }, { cols: 'Estado', rows: 'Plataforma', desc: 'Célula do calendário do mês. Desktop: fundo do app com fio de 1 px, número em mono e até 2 compromissos (hora em mono) + "mais". Celular: 48 × 48, número e até 3 marcadores de 6 px. Hoje = nó cobre + número em Número/M. Selecionada = superfície 2 e contorno forte. A semana começa na segunda.' });

  const ag = NX.comp(NX.box({ name: 'Agora', dir: 'H', w: 600, gap: 4, cross: 'CENTER', kids: [await NX.text('14:32', 'Número/P', 'texto/1', { name: 'Hora', w: 44, align: 'RIGHT' }), NX.dot(8, 'marca/acento', { name: 'Nó de agora' }), NX.hair({ color: 'texto/2', name: 'Linha de agora' })] }), 'Agenda/Agora', 'Marcador de agora na Agenda (dia e semana): hora em mono, o nó cobre e uma linha fina por toda a largura da coluna de hoje. É a mesma peça do fio, deitada.');
  NX.setTextProp(ag, 'Hora', 'Hora', '14:32');

  const BL = { 'Evento': ['14:30–15:30', 'Reunião com a Ana', 'Google Calendar', 'calendario'], 'Tarefa': ['16:00 · 45 min', 'Entregar resumo de Física II', 'Tarefas', 'lista'], 'Proposta': ['19:30 · 45 min', 'Ler capítulo 4 de Algoritmos', 'Assistente', 'assistente'] };
  const bl = await NX.matrix('Agenda/Bloco', { 'Tipo': Object.keys(BL), 'Estado': ['Padrão', 'Hover', 'Foco'] }, async (c) => {
    const t = BL[c.Tipo], prop = c.Tipo === 'Proposta', tar = c.Tipo === 'Tarefa', hov = c.Estado === 'Hover';
    const tit = await NX.text(t[1], 'Rótulo', 'texto/1', { name: 'Título', fillW: true, lines: 2 });
    const kids = [await NX.text(t[0], 'Número/P', 'texto/2', { name: 'Horário' }), tar ? NX.box({ name: 'Título com nó', dir: 'H', gap: 4, grow: { h: 'FILL' }, kids: [await NX.inst('Nó', { 'Estado': 'Próximo' }), tit] }) : tit, NX.box({ name: 'Origem', dir: 'H', gap: 4, cross: 'CENTER', kids: [await NX.icon(t[3], 16, 'texto/3'), await NX.text(t[2], 'Legenda', 'texto/3', { name: 'Fonte' })] })];
    const n = NX.box({ name: 'Bloco', dir: 'V', w: 160, h: 112, p: 8, gap: 4, radius: 'sm', fill: hov ? 'fundo/superficie-2' : prop ? null : tar ? 'fundo/app' : 'fundo/superficie', stroke: prop || tar ? 'borda/forte' : 'borda/sutil', dash: prop ? [4, 4] : null, clip: true, kids });
    if (c.Estado === 'Foco') await NX.fx(n, 'Foco', null, { ring: true });
    return n;
  }, { desc: 'Bloco de tempo na Agenda. Evento (Google Calendar): superfície e borda sutil. Tarefa do Nexus: fundo do app, borda forte e o nó da tarefa. Proposta do assistente ainda não confirmada: contorno tracejado, sem fundo. A origem vem escrita, com ícone. A altura acompanha a duração (48 px por hora na semana).' });

  const ESTT = { 'Parado': [0, null, '25:00', 'foco · pronto para começar', 'texto/1'], 'Rodando': [0.25, 'Agora', '18:45', 'foco · bloco 2 de 4', 'texto/1'], 'Pausado': [0.25, 'Próximo', '18:45', 'pausado', 'texto/1'], 'Pausa': [0.4, 'Pendente', '03:00', 'pausa curta', 'texto/3'], 'Concluído': [1, 'Feito', '25:00', 'bloco concluído', 'texto/1'] };
  const tm = await NX.matrix('Timer', { 'Estado': Object.keys(ESTT), 'Tamanho': ['Grande', 'Compacto'] }, async (c) => {
    const s = ESTT[c.Estado], big = c.Tamanho === 'Grande', D = big ? 240 : 64;
    const f = figma.createFrame(); f.name = 'Timer'; f.fills = []; f.resize(D, D); f.clipsContent = false;
    const ring = NX.ring(D, s[0], { t: 2, color: s[4], track: 'borda/sutil' }); f.appendChild(ring); ring.x = 0; ring.y = 0;
    const centro = NX.box({ name: 'Leitura', dir: 'V', gap: 4, cross: 'CENTER', kids: [await NX.text(s[2], big ? 'Número/G' : 'Número/P', 'texto/1', { name: 'Tempo' })].concat(big ? [await NX.text(s[3], 'Legenda', 'texto/3', { name: 'Rótulo' })] : []) });
    f.appendChild(centro); centro.x = Math.round((D - centro.width) / 2); centro.y = Math.round((D - centro.height) / 2);
    if (big && s[1]) { const no = await NX.inst('Nó', { 'Estado': s[1] }); no.name = 'Nó na ponta'; const th = -Math.PI / 2 + 2 * Math.PI * s[0], r = (D - 2) / 2; f.appendChild(no); no.x = Math.round(D / 2 + r * Math.cos(th) - 12); no.y = Math.round(D / 2 + r * Math.sin(th) - 12); }
    return f;
  }, { cols: 'Estado', rows: 'Tamanho', desc: 'Timer circular (Pomodoro, Execução): anel de 2 px que avança a partir do topo, com o nó do estado na ponta (agora cobre rodando, vazado pausado, tracejado na pausa, cheio concluído). Tempo em Número/G e rótulo do bloco. Compacto (64 px) só com o tempo, para cabeçalhos e o modo foco no celular. Os controles ficam fora, em Botões.' });

  await NX.block(g, 'Calendário e agenda', 'Calendário/Célula (Desktop e Celular), Agenda/Agora e Agenda/Bloco.', NX.box({ name: 'Conjuntos', dir: 'V', gap: 32, kids: [cc, NX.box({ name: 'Agenda', dir: 'H', gap: 64, kids: [ag, bl] })] }));
  await NX.block(g, 'Timer', 'Parado, Rodando, Pausado, Pausa e Concluído, em Grande (240) e Compacto (64).', tm);
  return { ok: true, sets: [cc, ag, bl, tm].map(NX.brief), aud: NX.audit(g).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
