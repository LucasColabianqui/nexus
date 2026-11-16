// Página 08 · Notas de design: decisões, descartes, auditoria, crítica, dúvidas e próximos passos.
(async () => { try {
  const A = window.NX_AUD; if (!A) return { error: 'rode a auditoria antes (window.NX_AUD vazio)' };
  await NX.go('08'); NX.warn.length = 0;
  const g = await NX.group('Notas de design', 'Registro da proposta visual do Nexus, atualizado em 16/11/2026: o que foi decidido, o que ficou de fora, o resultado das auditorias e o que depende do dono.', 0);
  ['Direção escolhida', 'Alternativas descartadas', 'Decisões da biblioteca', 'Auditoria de acessibilidade', 'Crítica de design', 'Telas, textos e protótipo', 'Dúvidas em aberto', 'Respostas do dono', 'Próximos passos'].forEach(t => NX.dropBlock(g, t));
  const lista = async (itens) => { const rows = []; for (let i = 0; i < itens.length; i++) rows.push(NX.box({ name: 'Item ' + (i + 1), dir: 'H', gap: 16, cross: 'BASELINE', kids: [await NX.text(String(i + 1).padStart(2, '0'), 'Número/P', 'texto/3', { name: 'Número' }), await NX.text(itens[i], 'Corpo', 'texto/1', { name: 'Enunciado', w: 1240 })] })); return NX.box({ name: 'Lista', dir: 'V', gap: 12, kids: rows }); };
  const par = async (t) => NX.text(t, 'Corpo', 'texto/2', { name: 'Parágrafo', w: 1240 });

  await NX.block(g, 'Direção escolhida', 'Fio do Dia, aprovada pelo dono em 15/11/2026.', NX.box({ name: 'Conteúdo', dir: 'V', gap: 12, kids: [await par('Tudo o que acontece no dia passa por um único fio, e cada coisa é um nó: feito, agora ou próximo. O logo Elo vira sistema: fio vertical de 2 px com nós, estado pela forma do nó, cobre só no nó do agora, no item ativo da navegação, no + de captura e na ação principal. Fontes Red Hat Display, Text e Mono; grafite azulado com cobre.'), await lista(['Hoje primeiro por estrutura: um único cartão Agora, um único nó cobre e ordem 01–07 explicável respondem "o que eu faço agora?" em 5 s.', 'O Elo vira sistema: fio e nó dão estado por forma, confirmação da IA (tracejado vira contínuo) e captura, sem cor extra.', 'Ficou um pouco abaixo da maior média do júri (7,67 contra 7,83) porque as falhas eram de medida e foram corrigidas: 44 px, nó de 20 px, fio como borda da linha.'])] }));

  await NX.block(g, 'Alternativas descartadas', 'Quatro direções foram geradas e julgadas por três lentes (marca, acessibilidade, produto). Médias: Edição do Dia 7,83 · Fio do Dia 7,67 · Margem Calma 7,00 · Régua e Agulha 6,83.', await lista([
    'Edição do Dia (7,83): a melhor hierarquia tipográfica e o melhor cartão de IA, mas o conceito central é o jornal, não o Elo; o cabeçalho de data de 56 px disputa com o cartão Agora, sobretudo em 390 px, e a serifa clara no escuro abaixo de 20 px é frágil. Entraram como enxerto: contorno exclusivo e número da proposta, linha de fólio em mono e humor de manchete no Jogador.',
    'Margem Calma (7,00): a mais acessível e acolhedora, mas a mais datável (raio 24, pílulas, pêssego), com caixas aninhadas como hierarquia e pouca densidade para Finanças, Kanban e calendário. Entraram: alvos de 44/48 px, rótulos em caixa normal, citação do pedido no cartão da IA e o logo de uma cor com nó vazado.',
    'Régua e Agulha (6,83): enxuta e densa, mas com cara de ferramenta de desenvolvedor (mono em caixa alta, laranja sobre grafite), intimida o estudante e tinha paleta quase gêmea do Fio do Dia. Entraram: linha de tabela de 32 px, colunas mono retas, o motivo da posição na legenda e o "nada aplicado ainda".'])) ;

  await NX.block(g, 'Decisões da biblioteca', 'Tomadas ao construir os componentes, dentro da direção aprovada.', await lista([
    'Amostra · Hoje aprovada pelo dono em 16/11, com um ajuste ("Aprovar e recolher feitas"): as tarefas feitas saem do topo de "Para hoje" e ficam recolhidas numa linha no fim da lista (componente Tarefa/Feitas), presa ao fio com o nó feito, 44 px no desktop e 48 no celular, com seta + texto e foco visível. Aberta, mostra as feitas riscadas, sem número, com "feita 08:40" à direita. As pendentes são numeradas a partir de 01, e o próximo item fica logo abaixo do cartão Agora.',
    'Selecionado, marcado e ligado usam neutro (texto 1, superfície 2, peso 600, visto). O cobre fica nos quatro lugares da direção e nunca marca estado.',
    'O cartão de proposta do assistente é o único contêiner com contorno inteiro em borda forte; o diff usa o fio tracejado (não aplicado) e vira contínuo depois de Confirmar. "Nada muda nos seus dados antes de você confirmar" fica escrito no cartão. Com decisão aberta, Confirmar fica desabilitado com o motivo ao lado.',
    'Sidebar de 248 px: o + de captura foi para a linha da marca e a busca usa ícone de 16 com "Ctrl K" em mono, para "Buscar ou capturar" caber sem corte. O fio da navegação corre contínuo pela borda esquerda.',
    'Barra inferior: Hoje, um destino fixável (Agenda por padrão), o + central que interrompe o fio, Assistente e Mais. Como os ícones são de traço, o destino ativo usa traço mais forte, rótulo em peso 600 e o nó cobre; foi criado o estilo Legenda forte (12/16, 600).',
    'Gráficos em tons neutros, eixo único, rótulos só em hoje e no maior valor, previsão tracejada. O donut aceita no máximo 3 partes, em passos neutros distantes, sempre com valor e porcentagem escritos; mais partes viram barras.',
    'Mapa de calor de Hábitos com 4 níveis de um matiz só (não fez, versão mínima, feito, além da meta), legenda em texto e número do dia dentro da célula. Fundos escolhidos para o número passar em AA.',
    'Cartões sem sombra (superfície + borda de 1 px). Sombra só em flutuante e modal, com a mesma geometria nos dois temas. A gaveta sobreposta usa superfície, não superfície 2, para a bolha de mensagem continuar visível.',
    'Texto que muda por variante (mensagens de estado, frações, datas de exemplo) fica sem propriedade de texto, porque no Figma o valor padrão é um só para o conjunto; edita-se direto na instância, e a descrição de cada componente avisa.',
    'Foram criados 4 estilos de texto além dos 12 da direção: Legenda forte e as versões riscadas de Corpo forte, Corpo pequeno e Número/P (tarefa concluída e o antes do diff).']));

  const g01 = Object.entries(A.porGrupo).map(([k, v]) => k + ' (' + v.length + ')').join(', ');
  await NX.block(g, 'Auditoria de acessibilidade', 'Feita por script na página 01 inteira em 16/11/2026; o resultado completo está em figma/estado/biblioteca.json.', await lista([
    A.componentes + ' componentes (' + A.icones + ' ícones e ' + A.componentesSemIcones + ' peças) e ' + A.variantes + ' variantes, em 7 grupos: ' + g01 + '.',
    'Valores soltos: nenhum. Toda cor está ligada a variável, todo texto a estilo, todo espaço, raio e traço a variável de medida.',
    'Contraste: ' + A.contraste.dark.textos + ' textos visíveis conferidos em cada tema, nenhuma falha. Menor razão: ' + String(A.contraste.dark.minimo).replace('.', ',') + ':1 no escuro e ' + String(A.contraste.light.minimo).replace('.', ',') + ':1 no claro (mínimo 4,5:1). Textos de estado desabilitado ficam fora da regra, como prevê a WCAG.',
    'Foco: ' + A.foco.conjuntosComFoco + ' conjuntos interativos têm a variante de foco; nenhum ficou sem. Os gráficos usam a variante "Hover ou foco".',
    'Alvo de toque: todos os controles têm 44 px (48 no celular), com duas exceções registradas: o Elo (26 px de altura), que é link dentro de uma linha maior (exceção de alvo em linha da WCAG 2.5.8; no celular a linha inteira abre o item), e o item do Segmentado (40 px), cuja área de toque inclui o respiro do contêiner de 44.',
    'Nenhum texto abaixo de 12 px, nenhum rótulo em caixa alta, nenhum estado comunicado só por cor (ícone de forma própria + texto), nenhum conjunto com mais de 30 variantes, nenhum nome genérico de camada e nenhuma sobra solta na página.']));

  await NX.block(g, 'Crítica de design', 'O que está forte e o que merece atenção nas telas.', await lista([
    'Forte: o fio dá identidade sem depender de cor e organiza o Hoje, o diff da IA, a navegação e o Kanban com a mesma regra. A amostra do Hoje responde o "o que faço agora" pelo cartão Agora acima da dobra, com o próximo pendente logo abaixo (feitas recolhidas no fim).',
    'Forte: hierarquia por tipografia, numeração em mono e espaço; quase nada usa caixa. O cartão de proposta deixa claro o que muda, o que precisa de decisão e que nada foi aplicado.',
    'Atenção: no escuro, hover em superfície sobre o fundo do app é sutil (cerca de 1,2:1). Não carrega informação, mas nas telas o foco por teclado precisa estar sempre visível, e está.',
    'Atenção: texto 2 e texto 3 ficam próximos no escuro; nas telas, reservar texto 3 para metadado e nunca para o que precisa ser lido.',
    'Atenção: a lista do Hoje com contexto tem 56 px por linha; 7 itens cabem no desktop de 900 px junto do cartão Agora, mas no celular só cabem 3 ou 4 na primeira dobra. O título de 22 px no celular foi pensado para isso.',
    'Atenção: cartões do Kanban sem caixa podem esconder que são arrastáveis; nas telas, mostrar a alça (ícone arrastar) no hover e no foco, e oferecer "Mover para" no menu do cartão.',
    'Atenção: o cobre fica perto do alerta e do atraso, sobretudo no tema claro. Isso é controlado por ícone + texto em todo estado, e o dono decidiu manter o cobre.']));

  // As 9 dúvidas foram respondidas pelo dono em 16/11: o bloco vira "Respostas do dono", no mesmo lugar.
  const resp = await NX.block(g, 'Respostas do dono', 'Dadas em 16/11/2026 e já aplicadas nas telas.', await lista([
    'Cor da marca: fica o cobre, com ícone + texto em todo estado de alerta e atraso.',
    'Barra do celular: fica Agenda como destino fixável, ao lado do Assistente.',
    'Captura por voz entra na primeira versão, e a transcrição pode sair do aparelho. Em Configurações > Assistente, o padrão segue no aparelho (mais privado) e a nuvem é opção.',
    'Densidade: o modo compacto de 36 px entra como preferência do computador, em Configurações > Tema. O padrão segue confortável (44 px) e o celular fica sempre com 48 px. No código, tamanho/alvo e tamanho/linha ganham o valor 36 no modo compacto (no Figma Starter cada coleção tem um modo só).',
    'Ordem de "Para hoje": proposta pela IA. A regra fica escrita sob a seção (prazos primeiro, depois o que cabe entre os compromissos), e cada tarefa mostra o seu motivo.',
    'Jogador vem ligado para perfis novos; o nome "o Nó" e o tom das manchetes estão aprovados.',
    'Módulos do primeiro acesso (decisão de design, a pedido do dono): Hoje e Assistente sempre. Estudante: Tarefas, Agenda, Estudos, Finanças e Jogador. Profissional autônomo: Tarefas, Agenda, Clientes, Projetos, Finanças e Jogador. Os dois: Tarefas, Agenda, Estudos, Clientes, Finanças e Jogador. O resto fica desligado, e o assistente sugere ligar quando o uso pedir (por exemplo, Hábitos depois de 3 rotinas repetidas). Profissional reúne Tarefas, Agenda, Projetos, Clientes, Execução e Organização interna; o resto é Pessoal.',
    'Tema: os dois temas em todas as telas, com o claro como padrão no primeiro acesso; Escuro e Seguir o sistema ficam em Configurações > Tema. O protótipo da página 07 está no claro.',
    'Logo: o redesenho do Elo e a assinatura em Red Hat Display estão aprovados.']));
  const phD = g.children.find(n => n.name === 'Lugar · Dúvidas em aberto'); if (phD) { g.insertChild(g.children.indexOf(phD), resp); phD.remove(); }

  const telas = await NX.block(g, 'Telas, textos e protótipo', 'Resultado das telas e da auditoria final, rodada por script em todas as páginas de telas em 16/11/2026; o detalhe está em figma/estado/telas.json e figma/estado/revisao-textos.json.', await lista([
    'Todas as telas nos dois temas: 179 quadros nas páginas 02 a 06 (desktop 1440 e celular 390; o claro fica à direita do escuro em cada página), mais 13 quadros de protótipo, no claro, na página 07. Tudo montado com os componentes da página 01 e ligado a variáveis e estilos.',
    'Estados dos módulos da v1: Hoje carregando (Skeleton), Tarefas sem tarefas, Agenda sem conexão com o Google Calendar, Estudos sem matérias e Finanças sem lançamentos com importação falha.',
    'Larguras intermediárias: abaixo de 768, layout do celular; de 768 a 1023, trilho recolhido e uma coluna; de 1024 a 1279, trilho e duas colunas (lateral de 300); a partir de 1280, sidebar expandida. A gaveta do assistente passa por cima, com véu, abaixo de 1440. Exemplos: Hoje em 1024 e 768, Assistente e Kanban em 1024.',
    'Auditoria final: nenhum nome padrão do Figma, nenhuma cor solta, nenhuma falha de contraste (dark e light), nenhum texto abaixo de 12 px, um só nó Agora e um só Primário por tela. Sob véu de modal, conta só o Primário do modal.',
    'Para manter um Primário por tela: com a gaveta do assistente pedindo ação, o Concluir do cartão Agora vira Secundário; no Detalhe de Tarefas, Nova tarefa vira Secundário; no celular, Estudos ganhou Iniciar Pomodoro como ação principal.',
    'Revisão de textos: 1.109 textos únicos lidos e 20 trocas aplicadas (concordância, prazos que não batiam com terça 17/11, durações no formato 2h14, centavos em todo valor em R$, aspas curvas). Ficaram de fora as sugestões que contrariam termos do briefing (Monte meu dia, Dashboard, Avisos no celular) ou a voz do fio (amarrou, solta).',
    'Com centavos, R$ 1.240,00 não cabia em meio cartão no celular: Finanças passou a um cartão de saldo só, com a previsão no detalhe.',
    'Protótipo com 3 pontos de partida. A (desktop): Hoje → Monte meu dia → proposta com 1 decisão → Confirmar → mudanças aplicadas, com Desfazer → Hoje atualizado. B (celular): + → voz “gastei 45 no mercado” → cartão de confirmação → Finanças com o gasto. C (celular): Estudos → Iniciar Pomodoro → fim do bloco → pausa com sugestão → sessão registrada (ou Próximo bloco, que volta ao foco).',
    'As telas do protótipo são cópias, porque o Figma só liga quadros da mesma página: mudou uma tela de origem, rode figma/scripts/fluxos.js de novo. As áreas clicáveis são quadros transparentes sobre os botões.',
    'Fora desta rodada: as abas Integrações, Avisos no celular, Tema e Dados e backup (foram desenhadas Assistente, Módulos e Tema); arrastar e redimensionar no Construtor aparecem como estado parado (seleção com alças e lugar livre), não como protótipo.']));
  const dv = g.children.find(n => n.name === 'Bloco · Dúvidas em aberto'); if (dv) g.insertChild(g.children.indexOf(dv), telas);

  await NX.block(g, 'Próximos passos', 'Antes e durante a implementação.', await lista([
    'Aprovar a especificação da v1 (figma/ESPECIFICACAO-V1.md): corte de módulos, estados obrigatórios, larguras, contrato do assistente e números do Jogador.',
    'Comparar o desenho com o código atual do Nexus e começar pela base: tokens e componentes de figma/codigo/.',
    'Depois da v1: abas restantes de Configurações, telas da v1.1 e uma amostra da densidade compacta (36 px) no Kanban e na tabela de Finanças.',
    'Testar o protótipo com 3 a 5 estudantes seguindo figma/ROTEIRO-TESTE.md (teste de 5 segundos no Hoje e fluxos A, B e C) e trazer os resultados para a Crítica de design.']));
  return { ok: true, grupo: g.id, aud: NX.audit(g).itens, contraste: NX.contrast(g, 'dark').falhas, warn: NX.warn.slice(), cap: (await NX.shotGroup(g, 'notas', { maxH: 3000 })).map(c => c.arquivo) };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 600) }; } })()
