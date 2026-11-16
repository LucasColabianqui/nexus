// IA/Alteração e IA/Proposta: o diff revisável do assistente (spec aiCard).
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Assistente', 'Proposta revisável (antes → depois), mensagens, campo com anexo e voz, e a paleta de comandos. O assistente nunca altera nada sem Confirmar.', 4);
  ['Alteração proposta', 'Cartão de proposta'].forEach(t => NX.dropBlock(g, t));
  const GL = { 'Criada': '+', 'Movida': '→', 'Alterada': '~', 'Removida': '−' };
  const seg = (pos, dashed) => NX.box({ name: 'Segmento de ' + pos, dir: 'V', w: 2, grow: { v: 'FILL' }, kids: [NX.box({ name: 'Traço de ' + pos, dir: 'V', w: 2, stroke: 'borda/forte', strokeW: 2, sides: { l: 2 }, dash: dashed ? [4, 4] : null, grow: { v: 'FILL' } })] });
  const noProposta = async (tipo) => {
    const f = figma.createFrame(); f.name = 'Nó'; f.fills = []; f.resize(24, 24); f.clipsContent = false;
    const n = await NX.inst('Nó', { 'Estado': 'Pendente' }); f.appendChild(n); n.x = 0; n.y = 0;
    const t = await NX.text(GL[tipo], 'Número/P', 'texto/1', { name: 'Glifo' }); f.appendChild(t); t.textAutoResize = 'NONE'; t.resize(24, 24); t.textAlignHorizontal = 'CENTER'; t.textAlignVertical = 'CENTER'; t.x = 0; t.y = 0;
    return f;
  };
  const sep = async () => NX.text('·', 'Corpo pequeno', 'texto/3', { name: 'Separador' });

  const alt = await NX.matrix('IA/Alteração', { 'Tipo': ['Criada', 'Movida', 'Alterada', 'Removida'], 'Estado': ['Proposta', 'Aplicada'] }, async (c) => {
    const apl = c.Estado === 'Aplicada', rem = c.Tipo === 'Removida';
    const no = apl ? await NX.inst('Nó', { 'Estado': 'Feito' }) : await noProposta(c.Tipo); no.name = 'Nó';
    const calha = NX.box({ name: 'Calha', dir: 'V', w: 32, cross: 'CENTER', grow: { v: 'FILL' }, kids: [seg('cima', !apl), no, seg('baixo', !apl)] });
    const det = [await NX.text(c.Tipo, 'Corpo pequeno', 'texto/2', { name: 'Tipo' }), await sep()];
    if (c.Tipo === 'Criada') det.push(await NX.text('Ter 19:30 · 45 min', 'Número/P', 'texto/1', { name: 'Depois' }));
    if (c.Tipo === 'Movida') det.push(await NX.text('Ter 14:30', 'Número/P', 'texto/3', { name: 'Antes', strike: true }), await NX.text('→', 'Número/P', 'texto/3', { name: 'Seta' }), await NX.text('Qua 10:00', 'Número/P', 'texto/1', { name: 'Depois' }));
    if (c.Tipo === 'Alterada') det.push(await NX.text('duração', 'Corpo pequeno', 'texto/2', { name: 'Campo' }), await NX.text('60 min', 'Número/P', 'texto/3', { name: 'Antes', strike: true }), await NX.text('→', 'Número/P', 'texto/3', { name: 'Seta' }), await NX.text('45 min', 'Número/P', 'texto/1', { name: 'Depois' }));
    if (rem) det.push(await NX.text('cancelada pela Ana', 'Corpo pequeno', 'texto/2', { name: 'Motivo' }));
    const conteudo = NX.box({ name: 'Conteúdo', dir: 'V', gap: 2, py: 8, pl: 8, grow: { h: 'FILL' }, kids: [await NX.text('Reunião de alinhamento com a Ana', 'Corpo forte', rem ? 'texto/3' : 'texto/1', { name: 'Título', fillW: true, strike: rem }), NX.box({ name: 'Detalhe', dir: 'H', gap: 8, wrap: true, wrapGap: 2, cross: 'CENTER', grow: { h: 'FILL' }, kids: det })] });
    const kids = [calha, conteudo];
    if (apl) { const b = await NX.inst('Botão', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Rótulo': 'Desfazer' }); b.name = 'Desfazer'; kids.push(b); }
    return NX.box({ name: 'Alteração', dir: 'H', w: 600, minH: 44, cross: 'CENTER', kids });
  }, { desc: 'Uma linha do diff da proposta, presa ao fio. Proposta: fio e nó tracejados (ainda não aconteceu), com o glifo do tipo em mono (+ criada, → movida, ~ alterada, − removida); o antes vem riscado em texto 3 e o depois em texto 1, valores em mono. Aplicada: fio contínuo, nó feito e Desfazer. Desligue Fio acima na primeira linha e Fio abaixo na última. O detalhe é texto da variante: edite direto na instância.' });
  NX.setTextProp(alt, 'Título', 'Título', 'Reunião de alinhamento com a Ana');
  NX.setBoolProp(alt, 'Fio acima', 'Traço de cima', true); NX.setBoolProp(alt, 'Fio abaixo', 'Traço de baixo', true);

  const prop = await NX.matrix('IA/Proposta', { 'Estado': ['Pendente', 'Com decisão', 'Aplicada', 'Erro'], 'Plataforma': ['Desktop', 'Celular'] }, async (c) => {
    const cel = c.Plataforma === 'Celular', e = c.Estado, apl = e === 'Aplicada', dec = e === 'Com decisão', err = e === 'Erro';
    const kids = [];
    const titulo = apl ? 'Proposta nº 14 · aplicada às 14:32' : 'Proposta do assistente · nº 14';
    const resumo = apl ? '3 alterações aplicadas' : dec ? '3 alterações · 1 decisão · nada aplicado ainda' : err ? '3 alterações · nada aplicado' : '3 alterações · nada aplicado ainda';
    kids.push(NX.box({ name: 'Cabeçalho', dir: 'H', gap: 12, grow: { h: 'FILL' }, kids: [NX.box({ name: 'Moldura do ícone', dir: 'H', h: 24, cross: 'CENTER', kids: [await NX.icon('assistente', 20, 'texto/2')] }), NX.box({ name: 'Títulos', dir: 'V', gap: 2, grow: { h: 'FILL' }, kids: [await NX.text(titulo, 'Subtítulo', 'texto/1', { name: 'Título', fillW: true }), await NX.text(resumo, 'Número/P', 'texto/2', { name: 'Resumo', fillW: true })] })] }));
    kids.push(NX.box({ name: 'Pedido', dir: 'V', gap: 4, grow: { h: 'FILL' }, kids: [await NX.text('Você pediu', 'Legenda', 'texto/3', { name: 'Rótulo do pedido' }), await NX.text('“Monte meu dia. A reunião com a Ana passou para quarta às 10h.”', 'Corpo', 'texto/2', { name: 'Pedido citado', fillW: true }), await NX.text('3 mudanças na sua terça', 'Corpo forte', 'texto/1', { name: 'Frase de resumo', fillW: true })] }));
    const alts = [['Movida', {}, null], ['Criada', { 'Título': 'Ler capítulo 4 de Algoritmos' }, 'Ter 19:30 · 45 min'], ['Alterada', { 'Título': 'Entregar resumo de Física II' }, null]];
    const rows = [];
    for (let i = 0; i < alts.length; i++) { const a = alts[i]; const r = await NX.inst('IA/Alteração', Object.assign({ 'Tipo': a[0], 'Estado': apl ? 'Aplicada' : 'Proposta', 'Fio acima': i > 0, 'Fio abaixo': i < alts.length - 1 }, a[1])); if (a[2]) { const d = r.findOne(n => n.type === 'TEXT' && n.name === 'Depois'); if (d) d.characters = a[2]; } NX.sz(r, { h: 'FILL' }); rows.push(r); }
    kids.push(NX.box({ name: 'Alterações', dir: 'V', grow: { h: 'FILL' }, kids: rows }));
    if (dec) {
      const ops = []; for (const o of ['Mover o estudo para 16:00', 'Encurtar o estudo para 30 min']) ops.push(await NX.inst('Rádio', { 'Selecionado': 'Não', 'Estado': 'Padrão', 'Rótulo': o }));
      kids.push(NX.hair({}));
      kids.push(NX.box({ name: 'Decisão', dir: 'V', gap: 8, grow: { h: 'FILL' }, kids: [NX.box({ name: 'Título da decisão', dir: 'H', gap: 8, cross: 'CENTER', kids: [await NX.icon('pergunta', 20, 'texto/1'), await NX.text('Precisa da sua decisão', 'Rótulo', 'texto/1', { name: 'Rótulo' })] }), await NX.text('Na quarta, a reunião ocupa o horário do estudo de Algoritmos.', 'Corpo', 'texto/2', { name: 'Pergunta', fillW: true }), NX.box({ name: 'Opções', dir: 'V', kids: ops })] }));
    }
    if (err) { const ie = await NX.icon('erro', 20, 'estado/perigo'); ie.name = 'Ícone de erro'; kids.push(NX.box({ name: 'Erro', dir: 'H', gap: 8, p: 12, radius: 'md', fill: 'estado/perigo-sutil', grow: { h: 'FILL' }, kids: [ie, await NX.text('Não deu para aplicar: a reunião com a Ana foi apagada no Google Calendar. Nada foi alterado.', 'Corpo pequeno', 'texto/1', { name: 'Mensagem de erro', fillW: true })] })); }
    if (!apl) kids.push(await NX.text('Nada muda nos seus dados antes de você confirmar.', 'Corpo pequeno', 'texto/2', { name: 'Garantia', fillW: true }));
    const bt = async (r, t, est) => { const b = await NX.inst('Botão', { 'Tipo': t, 'Estado': est || 'Padrão', 'Rótulo': r }); b.name = r; return b; };
    if (apl) kids.push(NX.box({ name: 'Rodapé', dir: 'H', gap: 12, cross: 'CENTER', grow: { h: 'FILL' }, kids: [await bt('Desfazer tudo', 'Secundário'), await NX.text('Ou desfaça uma linha só.', 'Corpo pequeno', 'texto/2', { name: 'Nota', fillW: true })] }));
    else {
      const conf = await bt(err ? 'Tentar de novo' : 'Confirmar', 'Primário', dec ? 'Desabilitado' : 'Padrão'), edit = await bt('Editar', 'Secundário'), canc = await bt('Cancelar', 'Texto');
      const motivo = dec ? await NX.text('Falta 1 decisão para confirmar.', 'Corpo pequeno', 'texto/2', { name: 'Motivo', fillW: true }) : null;
      if (!cel) kids.push(NX.box({ name: 'Rodapé', dir: 'H', gap: 8, cross: 'CENTER', grow: { h: 'FILL' }, kids: [conf, edit, canc, motivo] }));
      else {
        [conf, edit].forEach(b => { b.resize(b.width, 48); try { b.setBoundVariable('height', NX.mv('tamanho/linha-celular')); } catch (x) { NX.warn.push('48 sem variável'); } NX.sz(b, { h: 'FILL' }); });
        NX.sz(canc, { h: 'FILL' });
        kids.push(NX.box({ name: 'Rodapé', dir: 'V', gap: 8, grow: { h: 'FILL' }, kids: [motivo, NX.box({ name: 'Principais', dir: 'H', gap: 8, grow: { h: 'FILL' }, kids: [conf, edit] }), canc] }));
      }
    }
    return NX.box({ name: 'Proposta', dir: 'V', w: cel ? 358 : 640, p: cel ? 16 : 20, gap: 16, radius: 'lg', fill: 'fundo/superficie', stroke: apl ? 'borda/sutil' : 'borda/forte', kids });
  }, { cols: 'Plataforma', rows: 'Estado', gap: 48, desc: 'Cartão de proposta do assistente: documento, não bolha. Único contêiner com contorno inteiro em borda forte, para "pendente de você" se reconhecer de longe; depois de aplicada, a borda cai para sutil. Ordem: cabeçalho com número e resumo em mono, pedido citado, frase de resumo, o diff no fio tracejado, decisão (se houver), a garantia escrita e o rodapé. Com decisão aberta, Confirmar fica desabilitado com o motivo ao lado. Celular: Confirmar e Editar lado a lado em 48 px, Cancelar abaixo. Os textos são da variante: edite direto na instância.' });

  await NX.block(g, 'Alteração proposta', 'Tipos Criada, Movida, Alterada e Removida, como proposta (tracejado) e aplicada (contínuo).', alt);
  await NX.block(g, 'Cartão de proposta', 'Pendente, Com decisão, Aplicada e Erro, em Desktop (640) e Celular (358).', prop);
  return { ok: true, sets: [alt, prop].map(NX.brief), aud: NX.audit(g).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
