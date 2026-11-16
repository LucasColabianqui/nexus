

<pasted_content id="a1ee">
Papel e objetivo
Você é um designer de produto sênior. Vai criar do zero, num arquivo novo do Figma, a proposta visual completa do Nexus, um organizador pessoal e profissional com assistente de IA. Ignore qualquer design existente: não leia DESIGN.md, CSS, prints ou capas do projeto, não copie cores, fontes nem layout atuais. Use o projeto só como fonte de conteúdo e funcionalidade.

Skills a usar
[PREENCHER: skills de design que a IA deve usar]

Etapas, nesta ordem
Direção visual: antes de desenhar, proponha 2 ou 3 conceitos curtos (nome, princípio, paleta, tipografia, exemplo de um card). Escolha um e justifique em 3 linhas.
Arquivo: crie o arquivo "Nexus — Redesenho 2026" no Figma.
Design system: monte primeiro as variáveis e os componentes.
Telas: desenhe usando só componentes e variáveis da biblioteca, sem valores soltos.
Textos: revise textos, estados vazios, erros e botões (pt-BR).
Auditoria: revise acessibilidade e faça uma crítica de design; corrija antes de entregar.
O produto
Para quem: estudante universitário sobrecarregado (estuda, trabalha ou estagia e tem responsabilidades em casa). Também profissional autônomo que gerencia clientes e projetos.
Promessa: um só lugar para o dia inteiro — o que fazer hoje, estudo, dinheiro, saúde, trabalho — com uma IA que lê e altera os dados, sempre pedindo confirmação.
Plataformas: web desktop (1440) e celular instalável/PWA (390). Dark mode é o padrão; o tema claro também precisa existir.
Idioma: português do Brasil. Moeda R$, datas DD/MM, semana começa na segunda.
Princípios de design (obrigatórios)
Hoje primeiro: a tela inicial responde "o que eu faço agora?" em menos de 5 segundos.
Calmo, não gamer: densidade de informação alta, mas com hierarquia clara por tipografia, espaço e numeração. Cor só para estado (atraso, concluído, alerta) e para a marca.
IA como colega, não como chat genérico: o assistente propõe ações em cartões revisáveis (antes → depois, Confirmar / Editar / Cancelar). Nunca altera nada sem confirmação visível.
Captura sem atrito: de qualquer tela, registrar algo em 1 toque (botão +, Ctrl+K, voz).
Módulos ligáveis: o menu reflete só os módulos ativos; a interface tem de funcionar bem com 3 ou com 15 módulos.
Acessível: contraste WCAG AA, foco visível, alvos de toque ≥ 44 px, nada comunicado só por cor.
Design system (página "00 · Fundamentos" e "01 · Componentes")
Variáveis: cores semânticas (fundo, superfície, texto 1/2/3, borda, acento, sucesso, alerta, perigo, info) com modos Dark e Light; escala de espaçamento (4 px); raios; sombras/elevação; tipografia (display, título, subtítulo, corpo, legenda, número tabular).
Componentes com variantes e estados (padrão, hover, foco, ativo, desabilitado, carregando): botão, campo de texto, select, checkbox, toggle, chip/tag, badge de prioridade, avatar, barra de progresso, anel de progresso, card de módulo, card de tarefa, linha de lista, abas, segmented control, menu lateral (expandido/recolhido), barra inferior do celular, cabeçalho de página, modal, gaveta lateral, toast, tooltip, estado vazio, skeleton, gráfico de barras/linha/donut, mapa de calor (hábitos), coluna de Kanban, célula de calendário, timer circular, cartão de ação da IA, bolha de mensagem, campo do assistente com anexo e microfone, paleta de comandos.
Marca: o logo é o "Elo" — um N cuja diagonal é interrompida por um nó. Pode redesenhar a cor e o tratamento, mas mantenha o conceito.
Telas a desenhar
Para cada tela: desktop 1440 + celular 390, em dark; faça a versão light só das 4 telas marcadas com ★. Inclua os estados indicados. Use dados realistas em pt-BR (nada de lorem ipsum).

02 · Acesso e primeiro uso
Entrar — login por chave de acesso (campo único, erro, bloqueio por tentativas).
Onboarding (3–4 passos) — escolher perfil (estudante / profissional / ambos), ligar módulos, conectar Google Calendar (opcional), apresentar o assistente.
03 · Núcleo
★ Hoje — saudação, clima, checklist do dia com progresso, próximos compromissos da agenda, rotinas do dia, hábitos a marcar, próxima prova, resumo da IA, botão "Monte meu dia". Estados: dia cheio, dia vazio, tudo concluído.
Dashboard — visão geral em duas áreas (Pessoal e Profissional) com números reais de cada módulo e atalhos.
★ Assistente de IA — gaveta lateral (desktop) / tela cheia (celular): conversa, anexo de arquivo (PDF, imagem), entrada por voz, cartões de ação para confirmar ("Criar 3 tarefas?"), ação executada, erro, resumo do dia.
Busca global / paleta de comandos (Ctrl+K) — resultados agrupados por módulo + ações rápidas.
Captura rápida — sheet/modal para criar tarefa, evento, nota, gasto ou hábito.
Notas e listas — lista de notas, editor Markdown com prévia, vínculos com tarefas/projetos.
Alertas / notificações — central de avisos.
Revisão da semana — o que foi feito, o que atrasou, hábitos, horas de estudo, próximos passos.
04 · Área profissional
★ Tarefas — checklist "Hoje", Kanban (pendente / andamento / concluída), calendário do mês, filtros (status, prioridade, área, projeto, prazo) e vistas salvas; detalhe da tarefa com passos, "quando e onde", e previsão de entrega ("provável 18/11, pode ir até 22/11").
Agenda — semana e dia com blocos de tempo, eventos do Google Calendar misturados com tarefas.
Projetos — galeria e Kanban; detalhe com progresso, tarefas e Gantt simples.
Clientes — lista/CRM e ficha do cliente (contato, projetos, histórico).
Execução — modo foco: tarefa atual, timer Pomodoro, música, fila do que vem depois.
Organização interna — processos e rotinas da empresa/pessoa (checklists recorrentes).
05 · Área pessoal
★ Estudos — matérias (disciplina, curso, livro) com meta de horas; Pomodoro; revisão espaçada (1, 7, 30 dias); sessão de flashcards (Leitner); perguntas abertas; simulado cronometrado; calendário de provas com contagem regressiva.
Hábitos — check-in do dia, grade da semana, mapa de calor (3m/6m/1a), sequência atual e melhor, constância 30/90 dias, "versão mínima" do hábito.
Finanças — visão do mês (saldo, receitas, despesas, previsão do saldo), lançamentos com importação de extrato (OFX/CSV), contas e cartões, envelopes por categoria, metas, reserva de emergência (meses de cobertura), relatórios de 12 meses.
Investimentos e Patrimônio — carteira, evolução patrimonial, bens e dívidas.
Saúde física e Dieta — treinos, cardio, medidas corporais, sono e água, refeições do plano.
Biblioteca — estante com capas, status (lendo/lido/quero ler), progresso de leitura.
Videoteca — filmes/séries/cursos em vídeo por tema e status.
Jogador — gamificação: personagem com nível, XP, atributos, missões e penalidades ligadas ao que foi cumprido nos outros módulos. Deve ser divertido sem destoar do resto do app.
06 · Personalizado e ajustes
Construtor — editor de painéis em grade de 12 colunas (arrastar e redimensionar), painel de propriedades, galeria de 6 modelos (CRM, financeiro, estudos, projetos, pessoal, empresarial), modos Editar e Visualizar.
Configurações — abas: Módulos (liga/desliga), Assistente (privacidade financeira), Integrações (Google, Notion, TMDB…), Avisos no celular, Tema, Dados e backup.
07 · Fluxos (protótipo clicável)
Conecte no modo Prototype:

A. Hoje → "Monte meu dia" → IA propõe plano → confirmar → Hoje atualizado.
B. Celular: botão + → "gastei 45 no mercado" por voz → cartão de confirmação → Finanças.
C. Estudos → iniciar Pomodoro → fim do bloco → pausa com sugestão → sessão registrada.
Organização do arquivo Figma
Páginas: 00 · Fundamentos, 01 · Componentes, 02 · Acesso, 03 · Núcleo, 04 · Profissional, 05 · Pessoal, 06 · Personalizado, 07 · Fluxos, 08 · Notas de design. Frames nomeados Tela / Plataforma / Tema / Estado (ex.: Tarefas / Desktop / Dark / Kanban). Auto Layout em tudo; desktop e celular lado a lado.

Como trabalhar
Comece pela direção visual e pelo design system; me mostre e espere meu OK antes de desenhar as telas.
Depois desenhe na ordem: Hoje → Assistente → Tarefas → Estudos → restante. Mostre uma captura a cada bloco de páginas.
Na página 08 · Notas de design, registre: decisões tomadas, alternativas descartadas, dúvidas em aberto e o resultado das auditorias de acessibilidade e crítica.
Entrega
Link do arquivo Figma + resumo curto com a direção escolhida, a lista de telas feitas e o que ficou pendente.
</pasted_content id="a1ee">
