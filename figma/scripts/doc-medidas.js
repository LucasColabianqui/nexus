// Página 00 · Tipografia e medidas: estilos de texto, espaço, raios, traços e tamanhos.
(async () => { try {
  await NX.go('00'); NX.warn.length = 0;
  const g = await NX.group('Tipografia e medidas', 'Três famílias Red Hat (Display nos títulos, Text no corpo, Mono nos números). Um único título Display por tela. Espaço em escala de 4 px; raios, traços e tamanhos como variáveis da coleção "Medidas".', 1);
  ['Estilos de texto', 'Espaço', 'Raios, traços e tamanhos'].forEach(t => NX.dropBlock(g, t));
  const ORD = ['Display', 'Título', 'Subtítulo', 'Corpo', 'Corpo forte', 'Corpo forte riscado', 'Corpo pequeno', 'Corpo pequeno riscado', 'Legenda', 'Legenda forte', 'Rótulo', 'Rótulo médio', 'Número/G', 'Número/M', 'Número/P', 'Número/P riscado'];
  const rows = [];
  for (const s of ORD) {
    const st = NX.ts[s]; if (!st) { NX.warn.push('sem estilo ' + s); continue; }
    const amostra = /^Número/.test(s) ? 'R$ 1.240,00 · 14:30 · 4 de 9' : s === 'Display' ? 'Terça-feira, 17/11' : 'Revisar lista 3 de Cálculo II';
    const ls = st.letterSpacing.value; const spec = st.fontName.family + ' ' + st.fontName.style + ' · ' + st.fontSize + '/' + st.lineHeight.value + ' · ' + (ls ? (ls > 0 ? '+' : '−') + String(Math.abs(ls)).replace('.', ',') + '%' : '0%');
    rows.push(NX.box({ name: s, dir: 'H', w: 1632, gap: 32, py: 12, cross: 'CENTER', stroke: 'borda/sutil', sides: { b: 1 }, kids: [await NX.text(s, 'Rótulo', 'texto/2', { name: 'Nome', w: 180 }), await NX.text(amostra, s, 'texto/1', { name: 'Amostra', w: 520 }), await NX.text(spec, 'Número/P', 'texto/3', { name: 'Especificação', w: 360 }), await NX.text(st.description || '', 'Corpo pequeno', 'texto/2', { name: 'Uso', fillW: true })] }));
  }
  await NX.block(g, 'Estilos de texto', 'Nenhum texto abaixo de 12 px. Rótulos em caixa normal, nunca em caixa alta. Números (horas, R$, datas, contagens, numeração 01–07, atalhos) sempre em Número/*.', NX.box({ name: 'Estilos', dir: 'V', kids: rows }));

  const esp = [];
  for (const px of [2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96]) esp.push(NX.box({ name: 'espaco/' + px, dir: 'V', gap: 8, kids: [NX.rect(px, 32, 'texto/3', { name: 'Medida' }), await NX.text(String(px), 'Número/M', 'texto/1', { name: 'Valor' }), await NX.text('espaco/' + px, 'Legenda', 'texto/3', { name: 'Variável' })] }));
  await NX.block(g, 'Espaço', 'Escala de 4 px (com 2 para ajustes finos). Linhas de 44 px sem intervalo dentro do grupo, 24 px entre grupos, 40 px entre blocos da tela. Todo gap e padding está ligado a estas variáveis.', NX.box({ name: 'Escala', dir: 'H', gap: 40, cross: 'MAX', kids: esp }));

  const raios = [];
  for (const r of [['xs', 2], ['sm', 4], ['md', 8], ['lg', 12], ['xl', 16], ['total', 999]]) raios.push(NX.box({ name: 'raio/' + r[0], dir: 'V', gap: 8, kids: [NX.rect(64, 64, 'fundo/superficie-2', { radius: r[0], stroke: 'borda/forte', name: 'Forma' }), await NX.text('raio/' + r[0], 'Rótulo', 'texto/1', { name: 'Variável' }), await NX.text(r[0] === 'total' ? 'pílula e círculo' : r[1] + ' px', 'Número/P', 'texto/3', { name: 'Valor' })] }));
  const tracos = [];
  for (const t of [['traco/fino', 1, 'bordas, divisões, cartões'], ['traco/fio', 2, 'o fio, os nós, foco']]) tracos.push(NX.box({ name: t[0], dir: 'V', gap: 8, kids: [NX.hair({ len: 160, w: t[1], thick: t[1], color: 'texto/2', name: 'Traço' }), await NX.text(t[0] + ' · ' + t[1] + ' px', 'Rótulo', 'texto/1', { name: 'Variável' }), await NX.text(t[2], 'Corpo pequeno', 'texto/2', { name: 'Uso' })] }));
  const caixa = (w, h, nome) => NX.rect(w, h, null, { stroke: 'borda/forte', name: nome });
  const tam = [];
  const add = async (vis, nome, uso) => tam.push(NX.box({ name: nome, dir: 'V', gap: 8, kids: [vis, await NX.text(nome, 'Rótulo', 'texto/1', { name: 'Variável' }), await NX.text(uso, 'Corpo pequeno', 'texto/2', { name: 'Uso', w: 180 })] }));
  await add(await NX.inst('Botão/Ícone', { 'Tipo': 'Secundário', 'Estado': 'Padrão' }), 'tamanho/alvo · 44', 'menor alvo de toque e clique');
  await add(caixa(180, 44, 'Altura da linha'), 'tamanho/linha · 44', 'linha interativa no desktop');
  await add(caixa(180, 48, 'Altura da linha'), 'tamanho/linha-celular · 48', 'linha interativa no celular');
  await add(caixa(180, 32, 'Altura da linha'), 'tamanho/linha-tabela · 32', 'linha de tabela só de leitura');
  await add(await NX.inst('Nó', { 'Estado': 'Próximo' }), 'tamanho/no · 20', 'nó que carrega estado');
  await add(await NX.inst('Nó', { 'Estado': 'Agora' }), 'tamanho/no-agora · 24', 'o nó do agora');
  await add(await NX.inst('Calha', { 'Fio': 'Contínuo', 'Nó': 'Próximo' }), 'tamanho/calha · 32', 'calha do fio na linha');
  await add(await NX.icon('relogio', 20, 'texto/2'), 'tamanho/icone · 20', 'ícone padrão');
  await add(await NX.icon('relogio', 16, 'texto/2'), 'tamanho/icone-p · 16', 'ícone em linha de texto');
  await NX.block(g, 'Raios, traços e tamanhos', 'Raio lg nos cartões, md em botões e campos, xl em modal e folha. Traço de 1 px nas bordas e 2 px no fio. Tamanhos garantem alvo de 44 px (48 no celular).', NX.box({ name: 'Medidas', dir: 'V', gap: 40, kids: [NX.box({ name: 'Raios', dir: 'H', gap: 40, kids: raios }), NX.box({ name: 'Traços', dir: 'H', gap: 64, kids: tracos }), NX.box({ name: 'Tamanhos', dir: 'H', gap: 32, wrap: true, wrapGap: 32, w: 1632, kids: tam })] }));
  return { ok: true, grupo: g.id, aud: NX.audit(g).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
