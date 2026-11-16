// Amostra · Hoje: quadros de exemplo só com instâncias (Desktop Dark, Desktop Light, Celular Dark).
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Ações e tarefa', 'Botão, linha de tarefa, cartão Agora e a amostra do Hoje.', 1);
  NX.dropBlock(g, 'Amostra em contexto');
  // Ajuste aprovado em 16/11: as feitas saem do topo e ficam recolhidas no fim (Tarefa/Feitas); pendentes numeradas a partir de 01.
  const linhas = [
    ['Atrasada', '01', 'Entregar resumo de Física II', 'Física II', 'há 2 dias', '45 min'],
    ['Próxima', '02', 'Reunião de alinhamento com a Ana', 'Estágio', 'Ana esperando', '14:30'],
    ['Próxima', '03', 'Comprar ingredientes do jantar', 'Casa', 'antes das 19:00', '20 min'],
    ['Próxima', '04', 'Ler capítulo 4 de Algoritmos', 'Algoritmos', 'prova em 9 dias', '19:30'],
  ];
  const monta = async (plat) => {
    const cel = plat === 'Celular';
    const cab = NX.box({ name: 'Cabeçalho', dir: 'V', gap: 4, kids: [await NX.text('Terça-feira, 17/11', cel ? 'Título' : 'Display', 'texto/1', { name: 'Data' }), await NX.text('Planejado 5h20 de 6h · 2 de 7 feitas', 'Número/P', 'texto/2', { name: 'Fólio' })] });
    const agora = await NX.inst('Agora/Cartão', { 'Plataforma': plat }); agora.name = 'Agora'; NX.sz(agora, { h: 'FILL' });
    const sec = await NX.inst('Seção/Cabeçalho', { 'Título': 'Para hoje', 'Contagem': '2 de 7' }); sec.name = 'Seção'; NX.sz(sec, { h: 'FILL' });
    const rows = [];
    for (let i = 0; i < linhas.length; i++) {
      const L = linhas[i]; const props = { 'Estado': L[0], 'Plataforma': plat, 'Título': L[2], 'Número': L[1], 'Hora': L[5] };
      if (L[0] === 'Próxima') props['Motivo'] = L[4]; if (L[0] === 'Atrasada') props['Atraso'] = L[4];
      const r = await NX.inst('Tarefa/Linha', props); r.name = 'Tarefa ' + L[1];
      NX.nested(r, 'Elo', { 'Rótulo': L[3] });
      if (i === 0) NX.nested(r, 'Calha', { 'Fio': 'Início' });
      NX.sz(r, { h: 'FILL' }); rows.push(r);
    }
    const feitas = await NX.inst('Tarefa/Feitas', { 'Aberto': 'Não', 'Estado': 'Padrão', 'Plataforma': plat }); feitas.name = 'Feitas recolhidas'; NX.sz(feitas, { h: 'FILL' }); rows.push(feitas);
    const lista = NX.box({ name: 'Lista', dir: 'V', pl: cel ? 12 : 16, grow: { h: 'FILL' }, kids: [sec].concat(rows) });
    return NX.box({ name: 'Amostra · Hoje · ' + plat + ' · Dark', dir: 'V', w: cel ? 390 : 764, p: cel ? 16 : 32, gap: 24, fill: 'fundo/app', kids: [cab, agora, lista] });
  };
  const dark = await monta('Desktop');
  const light = dark.clone(); light.name = 'Amostra · Hoje · Desktop · Light'; const trocas = await NX.applyTheme(light, 'light');
  const cel = await monta('Celular');
  const wrap = NX.box({ name: 'Amostras', dir: 'H', gap: 32, wrap: true, w: 1632, kids: [dark, light, cel] });
  const bloco = await NX.block(g, 'Amostra em contexto', 'A tela Hoje montada só com instâncias da biblioteca: Desktop em Dark e Light, e Celular em Dark. Não é componente.', wrap);
  const cap = { dark: await NX.shot(dark, 'amostra-hoje-dark', { scale: 2 }), light: await NX.shot(light, 'amostra-hoje-light', { scale: 2, bg: '#F5F3EF' }), cel: await NX.shot(cel, 'amostra-hoje-celular', { scale: 2 }) };
  return { ok: true, bloco: bloco.id, ids: { dark: dark.id, light: light.id, cel: cel.id }, trocasTema: trocas, cap, contraste: { dark: NX.contrast(dark, 'dark'), light: NX.contrast(light, 'light'), cel: NX.contrast(cel, 'dark') }, auditoria: NX.audit(bloco).total, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
