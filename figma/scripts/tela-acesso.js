// Página 02 · Acesso: Entrar (Padrão, Erro, Bloqueio) e Onboarding em 4 passos, Desktop e Celular (Dark).
(async () => { try {
  await NX.go('02'); NX.warn.length = 0;
  NX.limparTelas('Entrar'); NX.limparTelas('Onboarding');
  const id = async (n) => (await NX.find('Ícone/' + n)).id;
  const botao = async (rot, tipo, est, icon) => { const p = { 'Tipo': tipo, 'Estado': est || 'Padrão', 'Rótulo': rot }; if (icon) { p['Mostrar ícone'] = true; p['Ícone'] = await id(icon); } const b = await NX.inst('Botão', p); b.name = rot; return b; };
  const fill = (n) => { NX.sz(n, { h: 'FILL' }); return n; };
  const tela = (nome, plat, coluna) => { const cel = plat === 'Celular'; const kids = cel ? [NX.box({ name: 'Barra de status', dir: 'H', h: 44, px: 24, cross: 'CENTER', grow: { h: 'FILL' }, kids: [] }), NX.box({ name: 'Conteúdo', dir: 'V', px: 16, pt: 24, pb: 32, gap: 24, grow: { h: 'FILL', v: 'FILL' }, kids: coluna })] : [NX.box({ name: 'Coluna', dir: 'V', w: 560, gap: 24, kids: coluna })]; return NX.box({ name: nome, dir: 'V', w: cel ? 390 : 1440, h: cel ? 844 : 900, fill: 'fundo/app', clip: true, main: cel ? 'MIN' : 'CENTER', cross: 'CENTER', kids }); };
  const marca = async () => NX.inst('Marca/Assinatura');

  // Entrar
  const entrar = async (est, plat) => {
    const cel = plat === 'Celular', erro = est === 'Erro', bloq = est === 'Bloqueio';
    const campo = await NX.inst('Campo/Texto', { 'Estado': bloq ? 'Desabilitado' : erro ? 'Erro' : 'Padrão', 'Plataforma': plat, 'Rótulo': 'Chave de acesso', 'Exemplo': 'ex.: 7KQ2-9FJD-P4LA', 'Valor': '7KQ2-9FJD-P4LB', 'Ajuda': 'Está no e-mail de boas-vindas do Nexus.', 'Mensagem de erro': 'Chave não encontrada. Confira letras e números: restam 2 tentativas.', 'Mostrar ícone': true, 'Ícone': await id('cadeado') }); fill(campo);
    const kids = [await marca(), NX.box({ name: 'Textos', dir: 'V', gap: 8, grow: { h: 'FILL' }, kids: [await NX.text('Entrar no Nexus', cel ? 'Título' : 'Display', 'texto/1', { name: 'Título' }), await NX.text('Use a chave de acesso que enviamos para o seu e-mail. Não precisa de senha.', 'Corpo', 'texto/2', { name: 'Descrição', fillW: true })] })];
    if (bloq) { const av = await NX.inst('Aviso', { 'Tom': 'Perigo' }); const t = av.findOne(n => n.type === 'TEXT' && n.name === 'Título'), d = av.findOne(n => n.type === 'TEXT' && n.name === 'Descrição'); if (t) t.characters = 'Entrada bloqueada por 15 min'; if (d) d.characters = 'Depois de 5 tentativas, a entrada fica bloqueada para proteger sua conta. Tente de novo às 15:02 ou peça uma nova chave.'; const ac = av.findOne(n => n.name === 'Ação'); if (ac) ac.visible = false; const fe = av.findOne(n => n.name === 'Fechar'); if (fe) fe.visible = false; kids.push(fill(av)); }
    kids.push(campo, fill(await botao('Entrar', bloq ? 'Secundário' : 'Primário', bloq ? 'Desabilitado' : 'Padrão')));
    kids.push(bloq ? fill(await botao('Pedir nova chave', 'Primário')) : NX.box({ name: 'Ajuda', dir: 'H', main: 'CENTER', grow: { h: 'FILL' }, kids: [await botao('Não recebi a chave', 'Texto')] }));
    return tela('Entrar / ' + plat + ' / Dark / ' + est, plat, cel ? kids : [NX.box({ name: 'Cartão de entrada', dir: 'V', gap: 24, p: 40, radius: 'lg', fill: 'fundo/superficie', stroke: 'borda/sutil', grow: { h: 'FILL' }, kids })]);
  };

  // Onboarding
  const PASSOS = ['Perfil', 'Módulos', 'Agenda', 'Assistente'];
  const fio = async (k) => { const kids = []; for (let i = 0; i < 4; i++) { if (i) kids.push(NX.hair({ thick: 2, w: 2, color: 'borda/forte', dash: i > k ? [4, 4] : null, name: 'Fio' })); kids.push(await NX.inst('Nó', { 'Estado': i < k ? 'Feito' : i === k ? 'Agora' : 'Próximo' })); } return NX.box({ name: 'Progresso', dir: 'V', gap: 8, grow: { h: 'FILL' }, kids: [NX.box({ name: 'Fio do onboarding', dir: 'H', cross: 'CENTER', grow: { h: 'FILL' }, kids }), await NX.text('Passo ' + (k + 1) + ' de 4 · ' + PASSOS[k], 'Número/P', 'texto/2', { name: 'Passo' })] }); };
  const passo = async (k, plat) => {
    const cel = plat === 'Celular'; let titulo, desc, corpo = [];
    if (k === 0) { titulo = 'Como você vai usar o Nexus?'; desc = 'Isso só define os módulos sugeridos; dá para mudar depois.'; for (const o of [['Estudante', 'faculdade, estágio e casa', 'livro', 'Selecionada'], ['Profissional autônomo', 'clientes, projetos e finanças', 'pasta', 'Padrão'], ['Os dois', 'estudo e trabalho no mesmo lugar', 'grade', 'Padrão']]) corpo.push(fill(await NX.inst('Lista/Linha', { 'Estado': o[3], 'Plataforma': plat, 'Título': o[0], 'Descrição': o[1], 'Mostrar valor': false, 'Mostrar seta': false, 'Ícone': await id(o[2]) }))); }
    if (k === 1) { titulo = 'Ligue o que faz sentido agora'; desc = 'Para estudante, sugerimos 4 módulos e o Jogador. O menu mostra só o que estiver ligado.'; for (const m of [['Tarefas', 'Sim'], ['Agenda', 'Sim'], ['Estudos', 'Sim'], ['Finanças', 'Sim'], ['Jogador', 'Sim'], ['Hábitos', 'Não']]) corpo.push(fill(await NX.inst('Toggle', { 'Ligado': m[1], 'Estado': 'Padrão', 'Rótulo': m[0] }))); }
    if (k === 2) { titulo = 'Conectar o Google Calendar?'; desc = 'Seus eventos aparecem no Hoje e na Agenda, misturados com as tarefas. O Nexus só lê a agenda; nada é criado lá sem você pedir.'; corpo.push(await botao('Conectar Google Calendar', 'Secundário', 'Padrão', 'calendario'), await NX.text('Opcional. Dá para conectar depois em Configurações > Integrações.', 'Corpo pequeno', 'texto/2', { name: 'Nota', fillW: true })); }
    if (k === 3) { titulo = 'Conheça o assistente'; desc = 'Peça em palavras normais. Ele mostra o que vai mudar e só aplica depois de você confirmar.'; const ex = []; for (const a of [['Movida', {}], ['Criada', { 'Título': 'Ler capítulo 4 de Algoritmos' }]]) { const r = await NX.inst('IA/Alteração', Object.assign({ 'Tipo': a[0], 'Estado': 'Proposta', 'Fio acima': a[0] === 'Criada', 'Fio abaixo': a[0] === 'Movida' }, a[1])); fill(r); ex.push(r); } corpo.push(fill(await NX.inst('IA/Mensagem', { 'Autor': 'Assistente', 'Tipo': 'Texto' })), NX.box({ name: 'Exemplo de proposta', dir: 'V', p: 16, radius: 'lg', fill: 'fundo/superficie', stroke: 'borda/forte', grow: { h: 'FILL' }, kids: ex })); }
    const rod = NX.box({ name: 'Rodapé', dir: 'H', gap: 8, cross: 'CENTER', main: 'SPACE_BETWEEN', grow: { h: 'FILL' }, kids: [k ? await botao('Voltar', 'Texto') : await botao('Pular', 'Texto'), await botao(k === 3 ? 'Começar' : k === 2 ? 'Agora não' : 'Continuar', k === 2 ? 'Secundário' : 'Primário')] });
    const kids = [await marca(), await fio(k), NX.box({ name: 'Textos', dir: 'V', gap: 8, grow: { h: 'FILL' }, kids: [await NX.text(titulo, cel ? 'Título' : 'Display', 'texto/1', { name: 'Título', fillW: true }), await NX.text(desc, 'Corpo', 'texto/2', { name: 'Descrição', fillW: true })] }), NX.box({ name: 'Escolhas', dir: 'V', gap: 8, grow: { h: 'FILL' }, kids: corpo })];
    if (cel) kids.push(NX.box({ name: 'Espaço', dir: 'V', grow: { h: 'FILL', v: 'FILL' } }));
    kids.push(rod);
    return tela('Onboarding / ' + plat + ' / Dark / ' + (k + 1) + ' ' + PASSOS[k], plat, kids);
  };

  const T = [];
  const EST = ['Padrão', 'Erro', 'Bloqueio'];
  for (let i = 0; i < 3; i++) { T.push(NX.posicionar(await entrar(EST[i], 'Desktop'), i * 1560, 0)); T.push(NX.posicionar(await entrar(EST[i], 'Celular'), i * 1560 + 1460, 0)); }
  for (let k = 0; k < 4; k++) { T.push(NX.posicionar(await passo(k, 'Desktop'), (k % 2) * 1960, 1100 + Math.floor(k / 2) * 1100)); T.push(NX.posicionar(await passo(k, 'Celular'), (k % 2) * 1960 + 1460, 1100 + Math.floor(k / 2) * 1100)); }
  await NX.rotulo('Entrar · Padrão, Erro e Bloqueio', 0, -96); await NX.rotulo('Onboarding · 4 passos', 0, 1004);
  const caps = {}; for (const i of [0, 3, 5, 6, 8, 13]) caps[T[i].name] = (await NX.shot(T[i], 'acesso-' + i, { scale: T[i].width < 400 ? 2 : 1 })).arquivo;
  let falhas = 0; T.forEach(t => { falhas += NX.contrast(t, 'dark').falhas; });
  return { ok: true, telas: T.length, aud: NX.audit(figma.currentPage).itens, contraste: falhas, caps, warn: NX.warn.slice() };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600), warn: NX.warn.slice() }; } })()
