# Nexus — especificação para a v1

Proposta de 16/11/2026, escrita a partir do redesenho no Figma ("Nexus — Redesenho 2026"). **O que está marcado como proposta depende do OK do dono.** Tokens e componentes estão em `figma/codigo/`; as telas, no Figma.

---

## 1. Escopo da v1 (proposta)

Público da v1: **estudante universitário que estuda, estagia e cuida da casa**. O autônomo entra na v1.1, quando Clientes e Projetos ficarem prontos.

| Entra na v1 | Telas no Figma | Fica para depois |
|---|---|---|
| **Acesso** com chave de acesso (passkey) | 02: Entrar (Padrão, Erro, Bloqueio) e Onboarding (4 passos) | Login social |
| **Hoje** | 03: Dia cheio, Dia vazio, Tudo concluído, Carregando; larguras 1024 e 768 | — |
| **Assistente**: propostas com Confirmar, Desfazer e voz | 03: Com decisão, Aplicada, Erro; gaveta sobreposta em 1024 | Anexos (PDF, imagem) na v1.1 |
| **Captura rápida** (+, Ctrl K e voz) | 03: Captura (desktop e celular); 07: fluxo B | — |
| **Busca** (Ctrl K) | 03: Busca | Ações rápidas avançadas |
| **Alertas** | 03: Alertas | Avisos push no celular na v1.1 |
| **Tarefas**: Kanban, lista "Hoje" e Detalhe | 04: Kanban, Detalhe, Sem tarefas; Kanban em 1024 | Calendário do mês, vistas salvas e previsão de entrega na v1.1 |
| **Agenda**: Dia e Semana, só leitura do Google Calendar | 04: Agenda, Sem conexão | Criar evento no Google na v1.1 |
| **Estudos**: matérias, Pomodoro e revisões espaçadas | 05: Visão geral, Pomodoro, Sem matérias; 07: fluxo C | Flashcards, simulado e calendário de provas na v1.1 |
| **Finanças**: mês, lançamentos, envelopes e importação OFX/CSV | 05: Mês, Sem lançamentos (importação falha) | Contas, cartões, metas e 12 meses na v1.1 |
| **Jogador** simples (ver o tópico 5) | 05: Jogador | Atributos completos na v1.1 |
| **Configurações**: Módulos, Assistente, Tema e Dados (exportar) | 06: Assistente, Módulos, Tema | Integrações (Notion, TMDB) e Avisos na v1.1 |

**Fora da v1**
- **v1.1:** Hábitos, Notas, Revisão da semana, Dashboard, Projetos, Clientes, Execução e Organização interna.
- **v2:** Investimentos, Saúde e dieta, Biblioteca, Videoteca e o Construtor.
- Os desenhos dessas telas já existem e não mudam.

**Ajustes que esse corte pede**
- O Hoje esconde o cartão de Hábitos enquanto o módulo não existir. O resto do Hoje não muda.
- No onboarding, o perfil "Profissional autônomo" mostra Clientes e Projetos como "em breve", sem toggle.
- O menu mostra só os módulos da v1. O princípio "funciona com 3 ou 15 módulos" continua valendo.

---

## 2. Estados que toda tela da v1 precisa ter

| Estado | Regra | Exemplo no Figma |
|---|---|---|
| Carregando | Skeleton em superfície 2, sem brilho, só depois de 300 ms. O que já é conhecido (a data, o título) aparece na hora. Com movimento reduzido, fica parado. | Hoje · Carregando |
| Demorou | Passou de 10 s: troca o Skeleton pelo Estado vazio tipo Erro, com "Tentar de novo". | Estado vazio (biblioteca) |
| Vazio | Diz o que é, o próximo passo e uma ação Primária. O fio fica tracejado. | Tarefas · Sem tarefas; Estudos · Sem matérias; Finanças · Sem lançamentos |
| Erro de integração | Aviso no topo da página com o fato, a consequência e a ação. Mostra o que estava salvo e a hora. | Agenda · Sem conexão |
| Erro de arquivo | Aviso Perigo dizendo o que fazer de diferente. | Finanças · importação falha |
| Sem rede (PWA) | Faixa neutra "Sem conexão. O que você fizer agora é salvo e enviado quando a rede voltar." As propostas do assistente ficam desabilitadas, com o motivo escrito. | só a regra; não desenhado |
| Sucesso | Toast com Desfazer quando der: 6 s, ou 10 s com ação. Pausa com ponteiro ou foco. | 07 · fluxos B e C |

---

## 3. Larguras

| Largura | Navegação | Conteúdo | Assistente | Exemplo |
|---|---|---|---|---|
| < 768 | Barra inferior: Hoje, Agenda, +, Assistente e Mais | 1 coluna. Acima de 600 px, largura máxima de 640, centrada. | Tela cheia | Telas Celular 390 |
| 768–1023 | Trilho recolhido (64 px), que abre por cima ao clicar | 1 coluna: o principal primeiro, a lateral embaixo | Gaveta sobreposta (400) com véu | Hoje · Tablet 768 |
| 1024–1279 | Trilho recolhido (64 px) | 2 colunas: principal flexível e lateral de 300 | Gaveta sobreposta com véu | Hoje, Assistente e Kanban · Notebook 1024 |
| 1280–1439 | Sidebar expandida (248) | 2 colunas: principal de 648 no máximo e lateral flexível | Gaveta sobreposta com véu | — |
| ≥ 1440 | Sidebar expandida (248) | 2 colunas | Gaveta fixa: empurra o conteúdo, sem véu | Telas Desktop 1440 |

**Kanban.** As colunas encolhem até 240 px. Abaixo disso, a área rola na horizontal e mostra metade da próxima coluna como pista. No celular, uma etapa por vez, com o Segmentado.

**Tabelas** (Finanças). Abaixo de 1024, viram lista de linhas (Lista/Linha) com o valor à direita.

**Densidade compacta** (36 px). Preferência só com mouse (`pointer: fine`). Ver `figma/codigo/README.md`.

---

## 4. Contrato do assistente

O princípio é um só: **o assistente nunca muda dados sem um Confirmar visível**. O resto existe para cumprir isso.

### 4.1 O que ele lê
- Ligado por padrão: agenda, tarefas, notas e estudos.
- **Valores de Finanças e Investimentos ficam desligados por padrão.** Nesse modo, ele vê que um gasto existe e qual é a categoria, nunca o valor. Se a pessoa pedir algo que precisa de valores ("quanto gastei no mercado?"), ele pergunta e libera só para aquela conversa.
- Nunca lê nada fora do Nexus, a não ser a agenda do Google Calendar, só leitura, se estiver conectada.

### 4.2 Como ele escreve
1. Todo pedido que muda dados vira uma **Proposta nº N** (numeração da conta), com:
   - a citação do pedido;
   - a lista de alterações tipadas: Criada `+`, Movida `→`, Alterada `~` ou Removida `−`, cada uma com antes → depois;
   - a frase "Nada muda nos seus dados antes de você confirmar".
2. Se faltar informação, a proposta traz **decisões**: perguntas com opções. **Confirmar fica desabilitado enquanto houver decisão aberta**, e o motivo aparece ao lado ("Falta 1 decisão para confirmar").
3. **Confirmar** aplica tudo numa transação só: ou todas as alterações, ou nenhuma.
4. **Editar** abre cada alteração para ajustar antes de confirmar.
5. **Cancelar** descarta. A proposta fica no histórico como cancelada.
6. Na hora de confirmar, o servidor confere a versão de cada item. Se algo mudou desde a proposta (a pessoa editou em outra aba ou o Google Calendar mudou), **nada é aplicado** e a proposta vai para o estado Erro, com o que mudou e "Refazer a proposta". É a tela Assistente · Erro.
7. Depois de aplicada, cada alteração tem **Desfazer**, e a proposta tem **Desfazer tudo**:
   - vale por 24 h, ou até o item ser mudado de novo, o que vier primeiro;
   - desfazer também é registrado.

### 4.3 O que ele nunca faz (v1)
- Apagar de forma definitiva: Removida manda para a lixeira por 30 dias.
- Criar ou mudar eventos no Google Calendar.
- Enviar mensagens ou e-mails, ou falar com terceiros.
- Mexer em dinheiro real ou em contas bancárias.
- Mudar configurações, privacidade ou a conta.
- Aplicar mais de 20 alterações numa proposta só. Acima disso, divide em partes.

### 4.4 "Monte meu dia"
- A ordem de "Para hoje" é proposta pela IA:
  1. o que está atrasado;
  2. o que vence hoje;
  3. o que cabe entre os compromissos fixos, pela duração;
  4. o resto da semana, se sobrar tempo.
- Nunca passa do tempo livre do dia. O que não cabe fica fora, dito na proposta.
- Cada item mostra o motivo da posição ("Ana esperando", "antes das 19:00").
- A regra fica escrita sob a seção: "Ordem do assistente: prazos primeiro, depois o que cabe entre os compromissos."
- A pessoa pode reordenar à mão. A ordem manual vale até o fim do dia.

### 4.5 Captura por voz (entra na v1)
- **Transcrição:** no aparelho, por padrão. Na nuvem, se a pessoa escolher em Configurações > Assistente. O áudio não é guardado, só o texto.
- **Gasto falado** ("gastei 45 no mercado"):
  - sempre abre o **cartão de confirmação** (fluxo B), com valor, descrição, categoria, envelope sugerido e data e hora;
  - nunca salva sozinho;
  - se o valor for ambíguo ("gastei quarenta e poucos"), o campo valor vem vazio e em foco.

### 4.6 Histórico e erros
- As conversas ficam guardadas por 30 dias (dá para mudar), com "Apagar histórico agora".
- Falha de rede ou do modelo: nada é aplicado. A mensagem é do tipo Erro, com "Tentar de novo".

---

## 5. Regras do Jogador (proposta; o dono aprovou o módulo, "o Nó" e o tom)

O Jogador **só soma o que já aconteceu nos outros módulos**. A pessoa nunca registra nada no Jogador.

**XP**

| Ação | XP |
|---|---|
| Tarefa concluída até o prazo | +10 |
| Tarefa concluída sem prazo ou fora do prazo | +5 |
| Bloco de Pomodoro concluído | +5 |
| Revisão espaçada feita no dia | +5 |
| Gasto registrado no mesmo dia | +2 (até 10 por dia) |
| Missão da semana | +10 a +50, conforme a missão |

**Nível.** Passar do nível *n* para o *n+1* custa **800 + 100 × n** XP. Exemplo: do 7 para o 8 são 1.500, como na tela. O nível nunca cai.

**Missões**
- 4 por semana, geradas na segunda a partir das tarefas reais.
- 1 delas é de humor ("Lavar a louça antes que ela crie consciência").
- A manchete da semana segue o mesmo tom ("Semana 47: o Nó segura a terça.").

**Penalidade**
- Tarefa com 2 dias ou mais de atraso: −15 XP, uma vez por tarefa.
- **A penalidade some quando a tarefa é entregue.**
- O XP do nível nunca fica negativo.
- Não há penalidade em dias marcados como descanso, nem em semana de provas.

**Atributos** (a versão completa é da v1.1). Ganham +1 por semana quando a meta da semana é cumprida:
- Foco: horas de estudo ou Pomodoro;
- Constância: sequência de dias com algo feito;
- Finanças: envelopes dentro do limite.

**Nunca**
- avisos de culpa;
- ranking com outras pessoas;
- XP por tempo de tela.

Dá para desligar em Configurações > Módulos.

---

## 6. Decisões (antes pendências do dono)

O dono delegou estas decisões em 22/11/2026 ("o que fizer mais sentido para o usuário e for amplamente usado"). Ficou assim:

1. **Corte da v1: aprovado como foi construído.** O autônomo (Clientes e Projetos) espera a v1.1.
   - **Hábitos no Hoje:** o cartão aparece **só quando há hábitos**. No app vazio ("Começar do zero") ele não aparece, porque ainda não existe a tela para criar hábitos; nos dados de exemplo, aparece. Quando o módulo Hábitos chegar (v1.1), o cartão passa a seguir o liga/desliga do módulo.
2. **Números do Jogador: mantidos** como no tópico 5. São pequenos e previsíveis, no estilo de apps de hábito com XP (ação no prazo vale o dobro da atrasada; penalidade que some na entrega, sem culpa), e o custo crescente do nível segura o ritmo.
3. **Prazos:**
   - **Avisos com Desfazer** (toasts) ficam 10 s na tela (6 s sem ação), pausando com o ponteiro em cima, como Gmail e Todoist.
   - **Propostas do assistente:** Desfazer por **24 h**, por linha ou tudo. É mais longo que um toast de propósito: são mudanças feitas a pedido, em lote, e a rede de segurança precisa durar até a pessoa notar.
   - **Lixeira: 30 dias**, como Gmail, Google Drive e iCloud. Ao abrir o app, as tarefas na lixeira há mais de 30 dias saem de vez.
4. **Bloqueio no Entrar: 5 tentativas erradas bloqueiam por 15 min** (o que a tela já mostrava), com "Pedir nova chave" liberando na hora. É o limite de tentativas recomendado contra adivinhação de chave (OWASP), sem trancar a pessoa por muito tempo.
