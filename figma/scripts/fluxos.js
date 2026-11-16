// Página 07 · Fluxos clicáveis A, B e C. Cópias das telas das páginas 03 e 05 (o Figma só liga quadros da mesma página),
// estados novos montados sobre as cópias e áreas clicáveis transparentes por cima dos alvos. Rode depois de aplicar-textos.
(async () => { try {
  await NX.go('07'); NX.warn.length = 0;
  const pg = figma.currentPage;
  pg.children.filter(n => /^(Hoje|Assistente|Captura|Finanças|Estudos) \/ |^Rótulo · Fluxo|^Passo · /.test(n.name)).forEach(n => n.remove());
  const P3 = NX.page('03'), P5 = NX.page('05'); await P3.loadAsync(); await P5.loadAsync();
  const id = async (n) => (await NX.find('Ícone/' + n)).id;
  const botao = async (rot, tipo, icon) => { const p = { 'Tipo': tipo, 'Estado': 'Padrão', 'Rótulo': rot }; if (icon) { p['Mostrar ícone'] = true; p['Ícone'] = await id(icon); } return NX.inst('Botão', p); };
  const comp = (n) => n.mainComponent ? (n.mainComponent.parent && n.mainComponent.parent.type === 'COMPONENT_SET' ? n.mainComponent.parent.name : n.mainComponent.name) : '';
  const clonar = (p, nome, novo, x, y) => { const o = p.children.find(n => n.name === nome); if (!o) throw new Error('tela não encontrada: ' + nome); const c = o.clone(); pg.appendChild(c); c.x = x; c.y = y; if (novo) c.name = novo; return c; };
  const achar = (raiz, pred, desc) => { const n = raiz.findOne(pred); if (!n) throw new Error('não achei ' + desc + ' em ' + raiz.name); return n; };
  const inst = (raiz, nome) => achar(raiz, n => n.type === 'INSTANCE' && n.name === nome, 'instância "' + nome + '"');
  const txt = async (t, s) => { for (const f of t.getRangeAllFontNames(0, t.characters.length)) await figma.loadFontAsync(f); t.characters = s; };
  const txtNome = async (raiz, nome, s) => txt(achar(raiz, n => n.type === 'TEXT' && n.name === nome, 'texto "' + nome + '"'), s);
  const trocar = async (raiz, de, para) => { for (const t of raiz.findAll(n => n.type === 'TEXT' && n.characters.includes(de))) await txt(t, t.characters.split(de).join(para)); };
  const props = (i, o) => { const m = {}; Object.keys(i.componentProperties).forEach(k => { const b = k.split('#')[0]; if (b in o) m[k] = o[b]; }); i.setProperties(m); };
  const toastSet = NX.page('01').findOne(n => n.type === 'COMPONENT_SET' && n.name === 'Toast');
  const esquerda = /canto inferior esquerdo/i.test(toastSet ? toastSet.description : '');
  const toast = async (tela, msg, celular) => { const t = await NX.inst('Toast', { 'Tom': 'Sucesso' }); t.name = 'Toast'; tela.appendChild(t); t.layoutPositioning = 'ABSOLUTE'; await txtNome(t, 'Mensagem', msg); if (celular) { t.resize(tela.width - 32, t.height); const barra = tela.children.find(n => n.name === 'Barra inferior'); t.x = 16; t.y = (barra ? barra.y : tela.height) - 12 - t.height; } else { t.x = esquerda ? 248 + 32 : tela.width - 24 - t.width; t.y = tela.height - 24 - t.height; } return t; };
  const ligacoes = [];
  const ligar = async (tela, alvo, destino, nome) => { const b = alvo.absoluteBoundingBox, t = tela.absoluteBoundingBox; const h = figma.createFrame(); h.name = 'Área clicável · ' + nome; h.fills = []; tela.appendChild(h); h.layoutPositioning = 'ABSOLUTE'; h.x = b.x - t.x; h.y = b.y - t.y; h.resize(Math.max(1, b.width), Math.max(1, b.height)); await h.setReactionsAsync([{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', destinationId: destino.id, navigation: 'NAVIGATE', transition: { type: 'DISSOLVE', easing: { type: 'EASE_OUT' }, duration: 0.25 }, preserveScrollPosition: false }] }]); ligacoes.push(tela.name.split(' / ').pop() + ' → ' + destino.name.split(' / ').pop() + ' (' + nome + ')'); };
  const passo = async (rot, x, y) => { const t = await NX.text(rot, 'Subtítulo', 'texto/2', { name: 'Passo · ' + rot.split(' · ')[0] }); t.x = x; t.y = y; return t; };

  // Fluxo A · desktop: Hoje → Monte meu dia → proposta com decisão → decisão respondida → aplicada → Hoje atualizado
  const PED = ['Monte meu dia. A reunião', 'Monte meu dia. A reunião'];
  const YA = 0, DXA = 1600;
  const A1 = clonar(P3, 'Hoje / Desktop / Dark / Dia cheio', null, 0, YA);
  const A2 = clonar(P3, 'Assistente / Desktop / Dark / Com decisão', null, DXA, YA); await trocar(A2, ...PED);
  const A3 = clonar(P3, 'Assistente / Desktop / Dark / Com decisão', 'Assistente / Desktop / Dark / Decisão respondida', DXA * 2, YA); await trocar(A3, ...PED);
  const pr3 = inst(A3, 'Proposta nº 14');
  const radio3 = achar(pr3, n => n.type === 'INSTANCE' && comp(n) === 'Rádio', 'Rádio'); props(radio3, { 'Selecionado': 'Sim' });
  props(inst(pr3, 'Confirmar'), { 'Estado': 'Padrão' });
  await txtNome(pr3, 'Motivo', 'Decisão respondida. Pode confirmar.');
  await trocar(pr3, '3 alterações · 1 decisão · nada aplicado ainda', '3 alterações · decisão respondida · nada aplicado ainda');
  const A4 = clonar(P3, 'Assistente / Desktop / Dark / Aplicada', null, DXA * 3, YA); await trocar(A4, ...PED);
  const A5 = clonar(P3, 'Assistente / Desktop / Dark / Aplicada', 'Hoje / Desktop / Dark / Atualizado', DXA * 4, YA);
  A5.children.find(n => n.name === 'Gaveta do assistente').remove();
  A5.children.find(n => n.name === 'Conteúdo').layoutSizingHorizontal = 'FILL';
  NX.navAtivo(A5.children.find(n => n.name === 'Sidebar'), 'Hoje');
  await toast(A5, 'Seu dia foi atualizado: 3 mudanças.', false);

  // Fluxo B · celular: Hoje → + → voz → cartão de confirmação → Finanças
  const YB = 1300, DXC = 550;
  const B1 = clonar(P3, 'Hoje / Celular / Dark / Dia cheio', null, 0, YB);
  const B2 = clonar(P3, 'Captura / Celular / Dark / Folha aberta', null, DXC, YB);
  const B3 = clonar(P3, 'Captura / Celular / Dark / Folha aberta', 'Captura / Celular / Dark / Confirmação', DXC * 2, YB);
  const folha = B3.children.find(n => n.name === 'Modal/Folha inferior').detachInstance(); folha.name = 'Folha de confirmação';
  ['Campo de captura', 'Tipos', 'Ajuda'].forEach(nm => { const n = folha.children.find(c => c.name === nm); if (n) n.remove(); });
  await txtNome(folha, 'Título', 'Confirmar gasto');
  const fala = await NX.text('Você disse: “gastei 45 no mercado”', 'Corpo pequeno', 'texto/2', { name: 'Fala', fillW: true });
  const r1 = await NX.linhaLista('Celular', 'Mercado', 'Alimentação · envelope Mercado', '− R$ 45,00', 'carteira');
  const r2 = await NX.linhaLista('Celular', 'Hoje, 14:32', 'terça, 17/11', null, 'relogio');
  const cartao = NX.box({ name: 'Gasto proposto', dir: 'V', p: 4, radius: 'lg', stroke: 'borda/forte', grow: { h: 'FILL' }, kids: [r1, r2] });
  const garantia = await NX.text('Nada é salvo antes de você confirmar.', 'Corpo pequeno', 'texto/2', { name: 'Garantia', fillW: true });
  const confB = await botao('Confirmar', 'Primário', 'visto'), editB = await botao('Editar', 'Secundário');
  const acoesB = NX.box({ name: 'Ações', dir: 'H', gap: 8, grow: { h: 'FILL' }, kids: [confB, editB] });
  for (const n of [fala, cartao, garantia, acoesB]) { folha.appendChild(n); n.layoutSizingHorizontal = 'FILL'; }
  [r1, r2, confB, editB].forEach(n => { n.layoutSizingHorizontal = 'FILL'; });
  folha.primaryAxisSizingMode = 'AUTO'; folha.y = B3.height - folha.height;
  const B4 = clonar(P5, 'Finanças / Celular / Dark / Mês', 'Finanças / Celular / Dark / Gasto registrado', DXC * 3, YB);
  await trocar(B4, 'Mercado Bom Preço', 'Mercado');
  await toast(B4, 'Gasto registrado: − R$ 45,00 em Mercado.', true);

  // Fluxo C · celular: Estudos → Iniciar Pomodoro → fim do bloco → pausa com sugestão → sessão registrada
  const YC = 2450;
  const C1 = clonar(P5, 'Estudos / Celular / Dark / Visão geral', null, 0, YC);
  const C2 = clonar(P5, 'Estudos / Celular / Dark / Pomodoro', null, DXC, YC);
  const C3 = clonar(P5, 'Estudos / Celular / Dark / Pomodoro', 'Estudos / Celular / Dark / Pausa', DXC * 2, YC);
  const timer = inst(C3, 'Timer'); props(timer, { 'Estado': 'Pausa' }); await txtNome(timer, 'Tempo', '03:10'); await txtNome(timer, 'Rótulo', 'pausa · depois, bloco 3 de 4');
  const mat = achar(C3, n => n.name === 'Matéria do bloco', 'Matéria do bloco'); await txtNome(mat, 'Rótulo', 'Pausa curta'); await txtNome(mat, 'Matéria', 'Bloco 2 de 4 concluído');
  const enc = inst(C3, 'Pausar'); props(enc, { 'Rótulo': 'Encerrar sessão', 'Mostrar ícone': false }); enc.name = 'Encerrar sessão';
  const prox = inst(C3, 'Concluir bloco'); props(prox, { 'Rótulo': 'Próximo bloco', 'Mostrar ícone': false }); prox.name = 'Próximo bloco';
  inst(C3, 'Pular para a pausa').visible = false;
  const sug = await NX.inst('Aviso', { 'Tom': 'Info' }); sug.name = 'Sugestão da pausa'; await txtNome(sug, 'Título', 'Sugestão para a pausa'); await txtNome(sug, 'Descrição', 'Levante, beba água e olhe para longe por 5 min. Na volta: revisar leis de Newton.'); const fe = sug.findOne(n => n.name === 'Fechar'); if (fe) fe.visible = false;
  const boxP = timer.parent; boxP.insertChild(boxP.children.indexOf(timer) + 1, sug); sug.layoutSizingHorizontal = 'FILL';
  const pc = C3.findOne(n => n.type === 'INSTANCE' && n.name === 'Pausa curta' && comp(n) === 'Lista/Linha'); if (pc) pc.visible = false;
  const C4 = clonar(P5, 'Estudos / Celular / Dark / Visão geral', 'Estudos / Celular / Dark / Sessão registrada', DXC * 3, YC);
  await trocar(C4, '12h30 de 20h', '13h20 de 20h'); await trocar(C4, '4h de 6h', '4h50 de 6h');
  await toast(C4, 'Sessão registrada: 50 min de Cálculo II.', true);

  // O protótipo mostra o tema padrão, que é o claro (resposta do dono, 16/11).
  for (const t of [A1, A2, A3, A4, A5, B1, B2, B3, B4, C1, C2, C3, C4]) { await NX.applyTheme(t, 'light'); t.name = t.name.replace('/ Dark /', '/ Light /'); }

  // Ligações (depois de todas as mudanças, para as áreas caírem em cima dos alvos já no lugar final)
  await ligar(A1, inst(A1, 'Monte meu dia'), A2, 'Monte meu dia');
  await ligar(A2, achar(inst(A2, 'Proposta nº 14'), n => n.type === 'INSTANCE' && comp(n) === 'Rádio', 'Rádio'), A3, 'Mover o estudo para 16:00');
  await ligar(A3, inst(pr3, 'Confirmar'), A4, 'Confirmar');
  await ligar(A4, inst(A4.children.find(n => n.name === 'Gaveta do assistente'), 'Fechar'), A5, 'Fechar a gaveta');
  await ligar(B1, achar(B1, n => n.type === 'INSTANCE' && comp(n) === 'Botão/Captura', 'Botão/Captura'), B2, '+');
  await ligar(B2, inst(B2, 'Concluir gravação'), B3, 'Concluir gravação');
  await ligar(B3, confB, B4, 'Confirmar');
  await ligar(C1, inst(C1, 'Iniciar Pomodoro'), C2, 'Iniciar Pomodoro');
  await ligar(C2, inst(C2, 'Concluir bloco'), C3, 'Concluir bloco');
  await ligar(C2, inst(C2, 'Pular para a pausa'), C3, 'Pular para a pausa');
  await ligar(C3, enc, C4, 'Encerrar sessão');
  await ligar(C3, prox, C2, 'Próximo bloco');
  pg.flowStartingPoints = [{ nodeId: A1.id, name: 'A · Montar o dia com o assistente' }, { nodeId: B1.id, name: 'B · Gasto por voz no celular' }, { nodeId: C1.id, name: 'C · Pomodoro e sessão registrada' }];

  // Rótulos dos fluxos e dos passos
  await NX.rotulo('Fluxo A · Montar o dia com o assistente', 0, YA - 176);
  const PA = ['A1 · Hoje: clicar em Monte meu dia', 'A2 · O assistente propõe e pede 1 decisão', 'A3 · Decisão respondida: Confirmar fica ativo', 'A4 · Mudanças aplicadas, com Desfazer', 'A5 · Hoje atualizado'];
  for (let i = 0; i < PA.length; i++) await passo(PA[i], DXA * i, YA - 56);
  await NX.rotulo('Fluxo B · Gasto por voz no celular', 0, YB - 176);
  const PB = ['B1 · Hoje: tocar no +', 'B2 · Falar “gastei 45 no mercado”', 'B3 · Cartão de confirmação', 'B4 · Gasto registrado em Finanças'];
  for (let i = 0; i < PB.length; i++) await passo(PB[i], DXC * i, YB - 56);
  await NX.rotulo('Fluxo C · Pomodoro e sessão registrada', 0, YC - 176);
  const PC = ['C1 · Estudos: Iniciar Pomodoro', 'C2 · Bloco de foco rodando', 'C3 · Fim do bloco: pausa com sugestão', 'C4 · Sessão registrada'];
  for (let i = 0; i < PC.length; i++) await passo(PC[i], DXC * i, YC - 56);

  const telas = [A1, A2, A3, A4, A5, B1, B2, B3, B4, C1, C2, C3, C4];
  let falhas = 0; telas.forEach(t => { falhas += NX.contrast(t, 'light').falhas; });
  const caps = {}; for (const [k, t] of [['b3', B3]]) caps[k] = (await NX.shot(t, 'fluxo-' + k, { scale: 1 })).arquivo;
  return { ok: true, ligacoes, aud: NX.audit(pg).itens, contraste: falhas, caps, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
