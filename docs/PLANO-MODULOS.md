# Plano: Tarefas, Agenda, Estudos, Finanças e Jogador

Escrito em 17/11/2026. Segue o formato do `docs/PLANO-ASSISTENTE-CAPTURA.md`:
- **Fase 1:** um agente cria os componentes compartilhados.
- **Fase 2:** cinco agentes, um por módulo, em paralelo.
- **Depois:** cada módulo passa por um revisor adversário e pela correção.
- **Por último:** a sessão principal integra e faz o commit.

O escopo de cada módulo na v1 está em `figma/ESPECIFICACAO-V1.md`, tópico 1. Os estados obrigatórios estão no tópico 2, e as larguras, no tópico 3.

## Encaixes já prontos (sessão principal)

**Telas e vitrines**
- Cada módulo tem um stub da tela em `src/modulos/<modulo>/Tela<Modulo>.tsx`, já ligado em `App.tsx` pela rota `#/<modulo>`. As sub-rotas ficam por conta do módulo (`useRota().caminho[1..]`).
- Cada módulo tem um stub da vitrine em `src/modulos/<modulo>/Vitrine<Modulo>.tsx`, já ligado em `#/vitrine/<modulo>`.
- Os componentes compartilhados têm a vitrine `src/componentes/VitrineComponentes.tsx`, em `#/vitrine/componentes`.

**Fatias de dados**
- Novas, só com stub, já registradas em `loja.tsx` e `acoes.ts`: `src/dados/estudos.ts` e `src/dados/jogador.ts`.
- Mantenha os nomes exportados: `Estado*`, `Acao*`, `reduzir*` e `*DeExemplo`.
- Fatias que já existem e passam a ser do módulo: `tarefas.ts` (Tarefas), `agenda.ts` (Agenda) e `financas.ts` (Finanças).

## Regras para todos os agentes

**Ambiente e verificação**
- PATH no Git Bash: `export PATH="$PATH:/c/Program Files/nodejs"`. No PowerShell: `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`.
- Tipos: `npx tsc --noEmit`. Testes: `npx vitest run`. Não rode `npm run build`.
- Os erros de outros módulos em andamento não são seus. Mesmo assim, **os testes que já existem precisam continuar passando**: Hoje, Assistente, Captura e a fundação.

**Capturas**
- O servidor de desenvolvimento roda em http://localhost:5173. Use o Edge headless:
  `"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --virtual-time-budget=8000 --window-size=1440,900 --screenshot=<arquivo> "<url>"`
- Larguras menores: `/larguras.html?rota=<rota>&tema=dark&estado=cheio`. O Edge headless não fica mais estreito que uns 500 px.
- Grave as capturas em `C:\Users\lukyt\AppData\Local\Temp\nexus-capturas\<modulo>\`.

**Arquivos que cada um pode mexer**
- Só a pasta do módulo e a fatia de dados dele. Nunca mexa nos outros.
- Se precisar mudar algo fora disso, descreva a mudança exata no relatório final.

**Dados de exemplo**
- Datas: semana de 16 a 22/11/2026, hoje é terça, 17/11, 14:32. **Sexta é 20/11** (no Figma às vezes aparece "sex 21/11", que está errado; a fonte de verdade é a agenda).
- Os ids e os itens que já existem não mudam: o Hoje, o Assistente e os testes dependem deles.
- Itens novos não podem mudar o "Monte meu dia" do Assistente. Para tarefas, isso quer dizer: nada novo para hoje nem atrasado, e nada que ocupe horário na terça ou na quarta. Rode `src/assistente/simulador.test.ts` para conferir.

**Design**
- Use os componentes de `src/componentes/` e só variáveis de `src/design/tokens.css`.
- Um Primário por contexto; cobre só nos 4 lugares.
- Estado sempre com ícone + texto.
- Alvo de 44 px (48 no celular).
- Formatos de `src/dados/formato.ts`.
- Estados vazio, erro e carregando: tópico 2 da especificação, com as telas de `figma/scripts/tela-estados.js`.

**Referências do Figma**
- Scripts com os textos e a estrutura exatos: `figma/scripts/tela-*.js`.
- Capturas: `figma/capturas/*.png` (liste a pasta e abra com Read).
- Componentes: `figma/codigo/COMPONENTES.md`.

## Fase 1: Componentes compartilhados (`src/componentes/**`)

**Componentes a criar**, cada um com o CSS e na vitrine `#/vitrine/componentes`:
- `Abas` (role tablist, setas do teclado, aba ativa com traço de 2 px). Atualize `src/telas/Configuracoes.tsx` para usá-la.
- `Segmentado`.
- `ProgressoBarra`, com fração em mono e estados Normal, Perto do limite e Acima do limite (ícone + mensagem).
- `ProgressoAnel`.
- `Aviso`, com os tons Info, Sucesso, Alerta e Perigo, título, descrição e uma ação em texto.
- `Tag`.
- `Prioridade`.
- `CampoTexto` e `CampoSelect`, com rótulo, ajuda, erro, desabilitado e plataforma.
- `CartaoNumero`: rótulo, número em Número/G e detalhe.
- `CabecalhoPagina`: título, fólio e as ações; no desktop em Display, no celular em Título.

**Regras da fase 1**
- Não mexa em `src/captura/` nem em `src/assistente/`.
- Teste de componente para Abas e Segmentado, que têm teclado.

## Fase 2: os módulos

### Tarefas (`src/modulos/tarefas/**`, `src/dados/tarefas.ts`)

**Telas, conforme `tela-tarefas.js`:**
- Abas Hoje, Kanban, Calendário e Lista. O Calendário é da v1.1: deixe a aba com "chega na v1.1".
- **Kanban:** Pendente, Andamento e Concluída.
  - Mover entre colunas por arraste (pointer) **e** pelo menu "Mover para", acessível pelo teclado.
  - No celular, uma etapa por vez, com o Segmentado.
  - Em 1024, as colunas encolhem; abaixo de 240 px, rolam na horizontal.
- **Detalhe da tarefa** (`#/tarefas/<id>`): passos (subtarefas), "quando e onde", previsão de entrega ("provável 18/11, pode ir até 22/11") e as ações. "Iniciar foco" é da v1.1.
- **Filtros** em chips (projeto, status, prioridade, área, prazo).
- **Sem tarefas:** o estado vazio.

**Dados:** acrescente as tarefas do projeto "Site da padaria" do Figma, respeitando as regras de dados de exemplo.

**Testes:** mover entre etapas, filtros e previsão.

**Capturas do Figma:** `tarefas-kd`, `tarefas-kc`, `tarefas-dd`, `tarefas-dc`, `larg-k1024` e `estados-*`.

### Agenda (`src/modulos/agenda/**`, `src/dados/agenda.ts`)

**Telas, conforme `tela-prof2.js`:**
- **Semana** (desktop) e **Dia** (celular): grade das 08 às 21h a 52 px/h, com Segmentado Dia/Semana.
- Eventos do Google, só leitura, ao lado das tarefas com hora. As propostas aparecem tracejadas.
- O marcador de agora (hora em mono, nó cobre e linha), com a hora na coluna de horas.
- Blocos de até 1 h escondem o horário.
- Uma tarefa de 15 min não pode ficar com menos de 44 px de alvo.
- **Novo evento:** cria só no Nexus, com origem 'nexus'.
- **Sem conexão** (`?estado=erro`): aviso "Google Calendar sem resposta desde 13:10", com Tentar de novo e Reconectar.

**Testes:** posicionamento dos blocos e sobreposição lado a lado.

**Capturas do Figma:** `prof2-ad`, `prof2-ac` e `estados-ad`.

### Estudos (`src/modulos/estudos/**`, `src/dados/estudos.ts`)

**Telas, conforme `tela-estudos.js` e o fluxo C em `figma/scripts/fluxos.js`:**
- **Visão geral:**
  - matérias com a meta de horas (Progresso/Barra): Cálculo II 4h de 6h, Física II 5h30 de 6h, Algoritmos 2h de 5h, Inglês instrumental 1h de 3h;
  - revisões de hoje (1, 7 e 30 dias);
  - próxima prova: Prova de Física II, sexta 20/11, 08:00, sala C3, com a contagem regressiva;
  - "Iniciar Pomodoro" como Primário no celular.
- **Pomodoro, com timer de verdade (fluxo C):**
  - foco de 25 min e pausa de 5 min;
  - Pausar e Retomar, Concluir bloco e Pular para a pausa;
  - fim do bloco, depois a pausa com sugestão ("Levante, beba água…") e "Próximo bloco" ou "Encerrar sessão";
  - a sessão fica registrada (as horas da matéria sobem) e aparece um toast;
  - o componente Timer circular fica na pasta do módulo;
  - demonstração: `?pomodoro=rapido` (só em DEV), com blocos de 10 s.
- **Sem matérias:** o estado vazio.
- **Fica para a v1.1:** Flashcards e simulado.

**Testes:** o reducer do Pomodoro (com relógio fixo) e o registro da sessão.

**Capturas do Figma:** liste `figma/capturas` para as de Estudos, mais `fluxo-c3` e `estados-*`.

### Finanças (`src/modulos/financas/**`, `src/dados/financas.ts`)

**Telas, conforme `tela-pes1.js`:**
- **Resumo do mês:** Saldo, Receitas, Despesas e Previsão em 30/11.
- **Lançamentos:** tabela no desktop e lista no celular.
- **Envelopes,** com limite (Normal, Perto e Acima).
- **Reserva de emergência:** meses de cobertura.
- **Importar extrato:** `<input type=file>` que lê OFX e CSV no navegador (parser testado). Arquivo ruim mostra o aviso Perigo "Extrato não importado" com "Importar de novo".
- **Sem lançamentos:** o estado vazio.

**Dados:** concilie os números de exemplo, para que o resumo e os envelopes saiam da soma dos lançamentos (o Figma tem números que não batem).
- O "Mercado Bom Preço − R$ 45,00 17/11" **não** entra nos dados de exemplo: ele vem do fluxo B, pela captura.
- Mantenha os ids `env-mercado`, `env-transporte` e `env-lazer`.

**Testes:** o parser de OFX e CSV, os totais e os envelopes.

**Capturas do Figma:** `pes1-fd`, `fin-cel-revisao`, `light-financas` e `estados-fc`.

### Jogador (`src/modulos/jogador/**`, `src/dados/jogador.ts`)

**Telas, conforme `tela-pes4.js` (o personagem "o Nó" é um SVG):**
- ficha com o nível e o XP;
- trilha de nível no fio;
- missões da semana numeradas;
- penalidades;
- atributos (Foco, Constância, Saúde e Finanças).

**Regras:** as da ESPECIFICACAO-V1, tópico 5.
- XP:
  - tarefa no prazo +10, ou +5 fora do prazo;
  - bloco de Pomodoro +5;
  - revisão +5;
  - gasto registrado no dia +2, até 10 por dia;
  - missões.
- O nível *n* para *n+1* custa 800 + 100·*n*.
- A penalidade é de −15 com 2 dias ou mais de atraso e some quando a tarefa é entregue.
- O nível nunca cai.

**Como o reducer funciona:**
- Ouve as ações dos outros módulos: `tarefas/concluir`, `financas/lancar` e as ações de Estudos (combine os nomes com o agente de Estudos pelo relatório, ou ouça as que estiverem em `src/dados/estudos.ts`).
- **O XP também precisa voltar quando a ação é desfeita** (`tarefas/restaurarRetrato`, `financas/excluir`, `tarefas/reabrir`).

**Dados de exemplo:** nível 7 com 1.240 de 1.500 XP.

**Testes:** as regras de XP e penalidade, mais o desfazer.

**Capturas do Figma:** `pes4-jd`.
