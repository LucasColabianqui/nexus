// Checkbox, Rádio e Toggle.
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Formulário e ações', '', 2);
  NX.dropBlock(g, 'Marcação');
  const EST = ['Padrão', 'Hover', 'Foco', 'Desabilitado'];
  const linha = async (ctl, txt, dis) => NX.box({ name: 'Controle', dir: 'H', minH: 44, gap: 12, cross: 'CENTER', kids: [ctl, await NX.text(txt, 'Corpo', dis ? 'texto/3' : 'texto/1', { name: 'Rótulo' })] });

  const chk = await NX.matrix('Checkbox', { 'Marcado': ['Não', 'Sim', 'Misto'], 'Estado': EST }, async (c) => {
    const on = c.Marcado !== 'Não', dis = c.Estado === 'Desabilitado', hov = c.Estado === 'Hover';
    const kids = [];
    if (on) { const ic = await NX.icon(c.Marcado === 'Sim' ? 'visto' : 'menos', 16, dis ? 'fundo/superficie-2' : 'fundo/app'); NX.iconW(ic, 2); ic.name = 'Marca'; kids.push(ic); }
    const box = NX.box({ name: 'Caixa', dir: 'H', w: 20, h: 20, main: 'CENTER', cross: 'CENTER', radius: 'sm', fill: on ? (dis ? 'borda/forte' : hov ? 'texto/2' : 'texto/1') : (dis ? 'fundo/superficie-2' : null), stroke: on ? null : (dis ? 'borda/sutil' : hov ? 'texto/2' : 'borda/forte'), strokeW: 2, kids });
    if (c.Estado === 'Foco') await NX.fx(box, 'Foco');
    return linha(box, 'Lembrar deste aparelho', dis);
  }, { desc: 'Marcação independente. Caixa de 20 dentro de uma linha de 44 (o rótulo também marca). Marcado = caixa cheia em texto 1 com visto; Misto = traço, para "alguns marcados" em listas. Sem cobre: marcado não é ação principal. Para tarefas, use o Nó da linha de tarefa.' });
  NX.setTextProp(chk, 'Rótulo', 'Rótulo', 'Lembrar deste aparelho'); NX.setBoolProp(chk, 'Mostrar rótulo', 'Rótulo', true);

  const rad = await NX.matrix('Rádio', { 'Selecionado': ['Não', 'Sim'], 'Estado': EST }, async (c) => {
    const on = c.Selecionado === 'Sim', dis = c.Estado === 'Desabilitado', hov = c.Estado === 'Hover';
    const cor = dis ? (on ? 'borda/forte' : 'borda/sutil') : hov ? 'texto/2' : (on ? 'texto/1' : 'borda/forte');
    const ctl = NX.box({ name: 'Círculo', dir: 'H', w: 20, h: 20, main: 'CENTER', cross: 'CENTER', radius: 'total', fill: dis && !on ? 'fundo/superficie-2' : null, stroke: cor, strokeW: 2, kids: on ? [NX.dot(10, cor, { name: 'Ponto' })] : [] });
    if (c.Estado === 'Foco') await NX.fx(ctl, 'Foco');
    return linha(ctl, 'Mover só esta tarefa', dis);
  }, { desc: 'Uma escolha entre opções que se excluem (2 a 5). Círculo de 20 numa linha de 44; selecionado = anel e ponto em texto 1. Usado no bloco "Precisa da sua decisão" da proposta do assistente.' });
  NX.setTextProp(rad, 'Rótulo', 'Rótulo', 'Mover só esta tarefa'); NX.setBoolProp(rad, 'Mostrar rótulo', 'Rótulo', true);

  const tog = await NX.matrix('Toggle', { 'Ligado': ['Não', 'Sim'], 'Estado': EST }, async (c) => {
    const on = c.Ligado === 'Sim', dis = c.Estado === 'Desabilitado', hov = c.Estado === 'Hover';
    const botao = NX.dot(16, on ? (dis ? 'fundo/superficie-2' : 'fundo/app') : (hov ? 'texto/2' : 'borda/forte'), { name: 'Botão' });
    const tr = NX.box({ name: 'Trilho', dir: 'H', w: 40, h: 24, p: 4, main: on ? 'MAX' : 'MIN', cross: 'CENTER', radius: 'total', fill: on ? (dis ? 'borda/forte' : hov ? 'texto/2' : 'texto/1') : (dis ? 'fundo/superficie-2' : null), stroke: on ? null : (dis ? 'borda/sutil' : hov ? 'texto/2' : 'borda/forte'), strokeW: 2, kids: [botao] });
    if (c.Estado === 'Foco') await NX.fx(tr, 'Foco');
    return NX.box({ name: 'Toggle', dir: 'H', w: 320, minH: 44, gap: 12, cross: 'CENTER', kids: [await NX.text('Avisos no celular', 'Corpo', dis ? 'texto/3' : 'texto/1', { name: 'Rótulo', fillW: true }), tr] });
  }, { gap: 64, desc: 'Liga e desliga com efeito imediato (módulos, avisos, tema). Rótulo à esquerda, trilho de 40 × 24 à direita, linha de 44. Ligado = trilho cheio em texto 1 e botão à direita: posição e preenchimento, nunca só cor. Se a mudança precisa de Salvar, use Checkbox.' });
  NX.setTextProp(tog, 'Rótulo', 'Rótulo', 'Avisos no celular'); NX.setBoolProp(tog, 'Mostrar rótulo', 'Rótulo', true);

  await NX.block(g, 'Marcação', 'Checkbox (Não, Sim, Misto), Rádio e Toggle. Colunas: Padrão, Hover, Foco, Desabilitado. Marcado e ligado usam neutro, nunca cobre.', NX.box({ name: 'Conjuntos', dir: 'V', gap: 32, kids: [chk, rad, tog] }));
  return { ok: true, sets: [chk, rad, tog].map(NX.brief), aud: NX.audit(g).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
