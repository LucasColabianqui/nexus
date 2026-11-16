// IA/Mensagem e IA/Campo (campo do assistente com anexo e microfone).
(async () => { try {
  await NX.go('01'); NX.warn.length = 0;
  const g = await NX.group('Assistente', '', 4);
  ['Mensagens', 'Campo do assistente'].forEach(t => NX.dropBlock(g, t));
  const id = async (n) => (await NX.find('Ícone/' + n)).id;

  const msg = await NX.matrix('IA/Mensagem', { 'Autor': ['Você', 'Assistente'], 'Tipo': ['Texto', 'Anexo', 'Voz', 'Pensando', 'Erro'] }, async (c) => {
    const t = c.Tipo;
    if (c.Autor === 'Você') {
      const kids = [];
      if (t === 'Anexo') kids.push(NX.box({ name: 'Arquivo', dir: 'H', gap: 8, p: 8, radius: 'md', fill: 'fundo/superficie', stroke: 'borda/sutil', cross: 'CENTER', grow: { h: 'FILL' }, kids: [await NX.icon('anexo', 20, 'texto/2'), NX.box({ name: 'Dados do arquivo', dir: 'V', grow: { h: 'FILL' }, kids: [await NX.text('plano-de-estudos.pdf', 'Corpo forte', 'texto/1', { name: 'Nome do arquivo', fillW: true, lines: 1 }), await NX.text('PDF · 2 páginas · 340 KB', 'Corpo pequeno', 'texto/2', { name: 'Detalhe do arquivo' })] })] }));
      if (t === 'Voz') kids.push(NX.box({ name: 'Áudio', dir: 'H', gap: 8, cross: 'CENTER', kids: [await NX.icon('microfone', 16, 'texto/2'), await NX.text('0:12', 'Número/P', 'texto/2', { name: 'Duração' }), await NX.text('· transcrito no aparelho', 'Corpo pequeno', 'texto/2', { name: 'Origem' })] }));
      kids.push(await NX.text(t === 'Anexo' ? 'Monta um cronograma de estudo com isso até a prova.' : t === 'Voz' ? 'gastei 45 no mercado' : 'Gastei 45 no mercado e marca a prova de Física pra sexta.', 'Corpo', 'texto/1', { name: 'Mensagem', fillW: true }));
      return NX.box({ name: 'Bolha', dir: 'V', w: 400, px: 16, py: 12, gap: 8, radius: 'lg', fill: 'fundo/superficie-2', kids });
    }
    const ic = t === 'Erro' ? await NX.icon('erro', 20, 'estado/perigo') : await NX.icon('assistente', 20, 'texto/2'); ic.name = 'Ícone do autor';
    const body = [await NX.text('Assistente', 'Legenda', 'texto/3', { name: 'Autor' })];
    if (t === 'Pensando') body.push(NX.box({ name: 'Pensando', dir: 'H', gap: 8, cross: 'CENTER', kids: [NX.ring(16, 0.25, { t: 2 }), await NX.text('Lendo sua agenda e suas tarefas…', 'Corpo', 'texto/2', { name: 'Mensagem' })] }));
    else body.push(await NX.text(t === 'Erro' ? 'Não consegui ler o PDF: ele está protegido por senha. Envie uma versão sem senha ou cole o texto aqui.' : 'Encontrei 3 mudanças para a sua terça. Revise antes de confirmar: nada muda até lá.', 'Corpo', 'texto/1', { name: 'Mensagem', fillW: true }));
    if (t === 'Erro') { const b = await NX.inst('Botão', { 'Tipo': 'Texto', 'Estado': 'Padrão', 'Rótulo': 'Tentar de novo' }); b.name = 'Ação'; body.push(b); }
    return NX.box({ name: 'Mensagem do assistente', dir: 'H', w: 560, gap: 12, kids: [ic, NX.box({ name: 'Corpo da mensagem', dir: 'V', gap: 4, grow: { h: 'FILL' }, kids: body })] });
  }, { cols: 'Autor', rows: 'Tipo', skip: c => (c.Autor === 'Você' && (c.Tipo === 'Pensando' || c.Tipo === 'Erro')) || (c.Autor === 'Assistente' && (c.Tipo === 'Anexo' || c.Tipo === 'Voz')), desc: 'Conversa com o assistente. Você: bolha em superfície 2, alinhada à direita, até 400 px; anexo e voz mostram o arquivo ou a duração, e a voz diz onde foi transcrita. Assistente: sem bolha, texto corrido com o ícone do nó; ações que mudam dados nunca vêm na mensagem, vêm no IA/Proposta logo abaixo. Pensando: anel girando (parado com movimento reduzido). Os textos são da variante: edite direto na instância.' });

  const campo = await NX.matrix('IA/Campo', { 'Estado': ['Vazio', 'Foco', 'Digitando', 'Com anexo', 'Gravando', 'Desabilitado'], 'Plataforma': ['Desktop', 'Celular'] }, async (c) => {
    const e = c.Estado, cel = c.Plataforma === 'Celular', dis = e === 'Desabilitado', val = e === 'Digitando' || e === 'Com anexo';
    const ib = async (icon, tipo, est, name) => { const b = await NX.inst('Botão/Ícone', { 'Tipo': tipo, 'Estado': est || 'Padrão', 'Ícone': await id(icon) }); b.name = name; if (cel) { b.resize(48, 48); try { ['width', 'height'].forEach(f => b.setBoundVariable(f, NX.mv('tamanho/linha-celular'))); } catch (x) { NX.warn.push('48 sem variável'); } } return b; };
    const kids = [];
    if (e === 'Com anexo') kids.push(NX.box({ name: 'Anexos', dir: 'H', gap: 8, kids: [NX.box({ name: 'Arquivo', dir: 'H', h: cel ? 48 : 44, pl: 12, gap: 4, cross: 'CENTER', radius: 'md', fill: 'fundo/superficie-2', kids: [await NX.icon('anexo', 16, 'texto/2'), await NX.text('plano-de-estudos.pdf', 'Corpo pequeno', 'texto/1', { name: 'Nome do arquivo' }), await ib('fechar', 'Texto', 'Padrão', 'Remover anexo')] })] }));
    let linha;
    if (e === 'Gravando') {
      linha = [await ib('fechar', 'Texto', 'Padrão', 'Cancelar gravação'), NX.box({ name: 'Gravação', dir: 'V', gap: 2, grow: { h: 'FILL' }, kids: [NX.box({ name: 'Estado da gravação', dir: 'H', gap: 4, cross: 'CENTER', kids: [await NX.icon('microfone', 16, 'estado/perigo'), await NX.text('Gravando', 'Rótulo', 'estado/perigo', { name: 'Rótulo de gravação' }), await NX.text('0:07', 'Número/P', 'texto/2', { name: 'Tempo' })] }), await NX.text('gastei quarenta e cinco no mer…', 'Corpo', 'texto/2', { name: 'Transcrição', fillW: true, lines: 1 })] }), await ib('visto', 'Primário', 'Padrão', 'Concluir gravação')];
    } else {
      const txt = val ? await NX.text(e === 'Com anexo' ? 'Monta um cronograma de estudo com isso até a prova.' : 'Remarca a reunião com a Ana para quarta às 10h', 'Corpo', 'texto/1', { name: 'Valor', fillW: true }) : await NX.text(dis ? 'Sem conexão no momento' : cel ? 'Peça ao assistente' : 'Peça ao assistente ou conte o que aconteceu', 'Corpo', 'texto/3', { name: 'Exemplo', fillW: true, lines: 1 });
      linha = [await ib('anexo', 'Texto', dis ? 'Desabilitado' : 'Padrão', 'Anexar'), txt, await ib('microfone', 'Texto', dis ? 'Desabilitado' : 'Padrão', 'Falar'), await ib('enviar', 'Primário', val ? 'Padrão' : 'Desabilitado', 'Enviar')];
    }
    kids.push(NX.box({ name: 'Linha de entrada', dir: 'H', gap: 4, cross: 'CENTER', grow: { h: 'FILL' }, kids: linha }));
    const n = NX.box({ name: 'Campo do assistente', dir: 'V', w: cel ? 358 : 640, p: 4, gap: 4, radius: 'lg', fill: dis ? 'fundo/superficie-2' : 'fundo/superficie', stroke: dis ? 'borda/sutil' : 'borda/forte', kids });
    if (e === 'Foco' || val) await NX.fx(n, 'Foco');
    return n;
  }, { cols: 'Plataforma', rows: 'Estado', gap: 48, desc: 'Campo do assistente: anexar (PDF, imagem), escrever, falar e enviar. O microfone fica sempre visível: a voz nunca depende só de gesto. Enviar só ativa com texto ou anexo. Gravando: rótulo com ícone + tempo em mono e a transcrição ao vivo; Concluir envia, o x descarta. Botões de 44 no desktop e 48 no celular. Os textos são da variante: edite direto na instância.' });

  await NX.block(g, 'Mensagens', 'Você (bolha) e Assistente (sem bolha). Texto, Anexo, Voz, Pensando, Erro.', msg);
  await NX.block(g, 'Campo do assistente', 'Vazio, Foco, Digitando, Com anexo, Gravando e Desabilitado, em Desktop e Celular.', campo);
  return { ok: true, sets: [msg, campo].map(NX.brief), aud: NX.audit(g).itens, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
