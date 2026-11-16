// Agora/Cartão: Desktop (700) e Celular (358). O único cartão de fato da tela Hoje.
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Ações e tarefa', 'Botão, linha de tarefa, cartão Agora e a amostra do Hoje.', 1);
  NX.dropBlock(g, 'Cartão Agora');
  const mk = async (cel) => {
    const no = await NX.inst('Nó', { 'Estado': 'Agora' }); no.name = 'Nó';
    const cabeca = NX.box({ name: 'Cabeça', dir: 'V', gap: 4, pl: 8, grow: { h: 'FILL' }, kids: [await NX.text('Agora', 'Rótulo', 'texto/2', { name: 'Rótulo' }), await NX.text('Revisar lista 3 de Cálculo II', 'Título', 'texto/1', { name: 'Título', fillW: true, lines: cel ? 3 : 2 })] });
    const elo = await NX.inst('Elo', { 'Rótulo': 'Cálculo II' }); elo.name = 'Elo';
    const sep = async () => await NX.text('·', 'Corpo pequeno', 'texto/3', { name: 'Separador' });
    const motivo = NX.box({ name: 'Detalhe do motivo', dir: 'H', gap: 8, cross: 'CENTER', kids: [await sep(), await NX.text('vence hoje', 'Corpo pequeno', 'texto/2', { name: 'Motivo' })] });
    const sub = NX.box({ name: 'Subtarefas', dir: 'H', gap: 8, cross: 'CENTER', kids: [await sep(), NX.box({ name: 'Anel e fração', dir: 'H', gap: 4, cross: 'CENTER', kids: [NX.ring(16, 0.4), await NX.text('2 de 5', 'Número/P', 'texto/2', { name: 'Fração' })] })] });
    const contexto = NX.box({ name: 'Contexto', dir: 'H', cross: 'CENTER', kids: [elo, NX.box({ name: 'Detalhes', dir: 'H', gap: 8, cross: 'CENTER', kids: [motivo, sub] })] });
    const tempo = await NX.text('24:10', 'Número/G', 'texto/1', { name: 'Tempo' });
    const unidade = await NX.text('restantes', 'Legenda', 'texto/3', { name: 'Unidade' });
    const bt = {};
    for (const b of [['Concluir', 'Primário'], ['Pausar', 'Secundário'], ['Adiar', 'Texto']]) { const i = await NX.inst('Botão', { 'Tipo': b[1], 'Estado': 'Padrão', 'Rótulo': b[0] }); i.name = b[0]; bt[b[0]] = i; }
    let card;
    if (!cel) {
      const texto = NX.box({ name: 'Bloco de texto', dir: 'V', gap: 4, grow: { h: 'FILL' }, kids: [cabeca, contexto] });
      const relogio = NX.box({ name: 'Relógio', dir: 'V', cross: 'MAX', kids: [tempo, unidade] });
      const topo = NX.box({ name: 'Topo', dir: 'H', gap: 16, grow: { h: 'FILL' }, kids: [texto, relogio] });
      const acoes = NX.box({ name: 'Ações', dir: 'H', gap: 8, pl: 8, kids: [bt['Concluir'], bt['Pausar'], bt['Adiar']] });
      const corpo = NX.box({ name: 'Corpo', dir: 'V', gap: 16, pt: 2, grow: { h: 'FILL' }, kids: [topo, acoes] });
      card = NX.box({ component: true, name: 'Plataforma=Desktop', dir: 'H', w: 700, p: 20, gap: 4, fill: 'fundo/superficie', stroke: 'borda/sutil', radius: 'lg', kids: [no, corpo] });
    } else {
      const relogio = NX.box({ name: 'Relógio', dir: 'H', gap: 8, pl: 8, cross: 'BASELINE', kids: [tempo, unidade] });
      const texto = NX.box({ name: 'Bloco de texto', dir: 'V', gap: 4, pt: 2, grow: { h: 'FILL' }, kids: [cabeca, contexto, relogio] });
      const topo = NX.box({ name: 'Topo', dir: 'H', gap: 4, grow: { h: 'FILL' }, kids: [no, texto] });
      for (const k of Object.keys(bt)) { const i = bt[k]; i.resize(i.width, 48); try { i.setBoundVariable('height', NX.mv('tamanho/linha-celular')); } catch (e) { NX.warn.push('altura 48 sem variável em ' + k); } NX.sz(i, { h: 'FILL' }); }
      const par = NX.box({ name: 'Principais', dir: 'H', gap: 8, grow: { h: 'FILL' }, kids: [bt['Concluir'], bt['Pausar']] });
      const acoes = NX.box({ name: 'Ações', dir: 'V', gap: 8, grow: { h: 'FILL' }, kids: [par, bt['Adiar']] });
      card = NX.box({ component: true, name: 'Plataforma=Celular', dir: 'V', w: 358, p: 16, gap: 16, fill: 'fundo/superficie', stroke: 'borda/sutil', radius: 'lg', kids: [topo, acoes] });
    }
    elo.isExposedInstance = true; Object.keys(bt).forEach(k => { bt[k].isExposedInstance = true; });
    return card;
  };
  const set = NX.variants('Agora/Cartão', [await mk(false), await mk(true)], { desc: 'O único cartão de fato da tela Hoje: um por tela. Leva o único nó cobre da tela, o tempo restante em mono e a ação principal (Concluir). Superfície com borda de 1 px, sem sombra. A lista abaixo recua 16 px (12 no celular) para o fio passar pelo centro do nó.', grid: { cols: 'Plataforma' } });
  NX.setTextProp(set, 'Título', 'Título', 'Revisar lista 3 de Cálculo II');
  NX.setTextProp(set, 'Tempo', 'Tempo', '24:10');
  NX.setTextProp(set, 'Motivo', 'Motivo', 'vence hoje');
  NX.setTextProp(set, 'Fração', 'Fração', '2 de 5');
  NX.setBoolProp(set, 'Mostrar subtarefas', 'Subtarefas', true);
  const bloco = await NX.block(g, 'Cartão Agora', 'Desktop (700) e Celular (358). Concluir é o Primário do contexto; Pausar e Adiar ficam em segundo plano.', set);
  return { ok: true, bloco: bloco.id, agora: NX.info(set), tamanhos: set.children.map(c => c.name + ' → ' + Math.round(c.width) + '×' + Math.round(c.height)), auditoria: NX.audit(bloco).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
