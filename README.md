# Nexus

Organizador pessoal e profissional com assistente de IA. A interface segue a direção visual **Fio do Dia**, desenhada no Figma ("Nexus — Redesenho 2026").

**Stack:** React · TypeScript · Vite · Vitest (789 testes) · assistente com IA via Groq

## Telas

![Hoje: o dia com a tarefa em andamento, a fila do assistente e a agenda](docs/screenshots/01-hoje.png)

| Assistente montando o dia | Finanças |
|---|---|
| ![Assistente propondo mudanças e pedindo decisão](docs/screenshots/07-assistente.png) | ![Finanças com saldo, gráfico do mês, lançamentos e envelopes](docs/screenshots/05-financas.png) |
| **Tarefas (kanban)** | **Agenda da semana** |
| ![Tarefas em kanban](docs/screenshots/02-tarefas.png) | ![Agenda da semana](docs/screenshots/03-agenda.png) |
| **Estudos** | **Jogador** |
| ![Estudos com matérias, revisões e Pomodoro](docs/screenshots/04-estudos.png) | ![Jogador com nível, missões e atributos](docs/screenshots/06-jogador.png) |

## Rodar

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # checa os tipos e gera dist/
```

Requer o Node.js LTS (instalado com `winget install OpenJS.NodeJS.LTS`).

**Assistente com IA (opcional).** Copie `.env.example` para `.env` e preencha `GROQ_API_KEY` com uma chave da Groq (console.groq.com > API Keys). Reinicie o `npm run dev`. O modelo padrão é `openai/gpt-oss-120b` (troque com `GROQ_MODELO`). Sem chave, o assistente funciona no modo simples. O `.env` não vai para o git.

```bash
npm test           # 789 testes (Vitest)
```

## Conferência

**Dados de exemplo** (a Bia, terça 17/11, 14:32):

| Endereço | O que mostra |
|---|---|
| `/?estado=cheio` | O dia cheio (padrão). |
| `/?estado=vazio` | Nada planejado. |
| `/?estado=concluido` | Tudo feito. |
| `/?estado=carregando` | Carregando. |
| `/?estado=erro` | Google Calendar sem resposta e importação de extrato com erro. |

**Demonstração dos fluxos** (só em desenvolvimento; os parâmetros saem da URL depois de usados; com eles, nada é lido nem gravado nos dados guardados):

| Endereço | O que mostra |
|---|---|
| `/?pedido=Monte%20meu%20dia.` | Fluxo A: abre o assistente e envia o pedido. |
| `…&passo=decidir` ou `…&passo=aplicar` | O mesmo pedido, já decidido ou já aplicado. |
| `/?capturar=gastei%2045%20no%20mercado#/hoje` | Fluxo B: o cartão de confirmação do gasto, como fala. Com `&origem=texto`, como texto digitado. |
| `/?digitar=<texto>` | Abre a captura com o texto no campo. |
| `/?buscar=<texto>` | Abre a paleta "Buscar ou capturar". |
| `/?pomodoro=rodando#/estudos` ou `?pomodoro=pausa` | Um Pomodoro já rodando ou na pausa. |
| `/?pomodoro=rapido#/estudos` | Blocos de 10 s, para ver o ciclo inteiro. |

**Módulos:**

| Endereço | O que mostra |
|---|---|
| `#/tarefas/kanban` (`/hoje`, `/calendario`, `/lista`) | Tarefas. Os filtros ficam no endereço: `#/tarefas/kanban?projeto=Site%20da%20padaria&prazo=semana`. |
| `#/agenda/semana/2026-11-16` ou `#/agenda/dia/2026-11-18` | Agenda por semana (computador) ou por dia (celular). |
| `#/estudos` | Matérias, revisões, provas e o Pomodoro (abas Matérias, Revisão, Flashcards e Provas). |
| `#/financas` | Saldo, envelopes, lançamentos, reserva e importação de extrato (OFX ou CSV). |
| `#/jogador` | Nível, trilha, missões da semana, penalidades e atributos. |
| `#/alertas` | Alertas tirados dos dados (fatura, prova, tarefa atrasada, envelope, proposta aplicada), com Marcar todos como lidos. |
| `#/configuracoes/modulos` (`/assistente`, `/tema`, `/dados`) | Configurações: ligar e desligar módulos, privacidade do assistente, tema e Dados e backup (exportar e importar backup, voltar aos dados de exemplo e Sair). |
| `#/mais` | O "Mais" do celular: módulos ligados, Alertas e Configurações. |
| `#/entrar` e `#/onboarding/1` | Entrar com a chave de acesso (exemplo: `7KQ2-9FJD-P4LA`) e o Onboarding de 4 passos, em tela cheia. Com `?acesso=fora` ou `?acesso=onboarding`, o app começa por eles. |

**Ferramentas:**

| Endereço | O que mostra |
|---|---|
| `#/vitrine/assistente` | O cartão de proposta em todos os estados e a conversa. |
| `#/vitrine/captura` | Paleta, captura, confirmação, edição e todos os tipos. |
| `#/vitrine/componentes` | Abas, Segmentado, progresso, avisos, etiquetas, campos e cartões de número. |
| `#/vitrine/tarefas` (`agenda`, `estudos`, `financas`, `jogador`, `alertas`, `acesso`) | Os componentes de cada módulo em todos os estados do Figma. |
| `/larguras.html?rota=hoje&tema=dark&estado=cheio` | O app em 390, 768 e 1024 lado a lado. |

O tema (claro é o padrão, escuro ou seguir o sistema) e a densidade (36 px, só com mouse) ficam em **Configurações**, no menu.

## Onde está cada coisa

| Caminho | O que é |
|---|---|
| `src/design/` | Tokens, tipografia e ícones **gerados do Figma**. Não edite: atualize com `npm run design`. |
| `src/componentes/` | O fio e o nó, Botão, linha de tarefa, cartão Agora, navegação, estados, painéis, toasts, modal e folha, rádio, toggle, chip, o campo do assistente com voz, e os compartilhados dos módulos: Abas, Segmentado, progresso, Aviso, etiquetas, campos, cartão de número e cabeçalho de página. |
| `src/modulos/` | Uma pasta por módulo (Tarefas, Agenda, Estudos, Finanças, Jogador, Alertas): tela, partes, leituras dos dados, vitrine e testes. |
| `src/acesso/` | Entrar (chave de acesso, tentativas e bloqueio) e o Onboarding. |
| `src/telas/` | A moldura (navegação por largura), o Hoje e Configurações (Assistente e Tema). |
| `src/dados/` | A loja única (`loja.tsx`), uma fatia por módulo, a transação do assistente (`transacao.ts`) e os dados de exemplo. Ficam assim até existir o backend. |
| `src/assistente/` | Gaveta e tela do assistente, conversa, cartão de proposta e o simulador que monta as propostas a partir dos dados. |
| `src/captura/` | "Buscar ou capturar": paleta (Ctrl K), captura pelo + e pela voz, cartão de confirmação e o interpretador de texto em pt-BR. |
| `src/voz.ts` | Voz pelo navegador (Web Speech). |
| `docs/` | Plano e notas da implementação. |
| `figma/` | O redesenho: briefing, especificação da v1, roteiro de teste, passagem e os scripts que geram o arquivo do Figma. |

## Regras que o código segue

As regras completas estão em `figma/codigo/COMPONENTES.md` e em `figma/ESPECIFICACAO-V1.md`. As principais:

**Cobre e Primário**
- O cobre só aparece no nó do agora, no item ativo da navegação, no + de captura e no botão Primário.
- Um único Primário por tela.

**Estados e acessibilidade**
- Estado nunca é comunicado só por cor: sempre ícone + texto.
- O foco é sempre visível (`--anel-foco`).
- O alvo mínimo é de 44 px (48 px no celular).

**Larguras**

| Largura | Layout |
|---|---|
| Abaixo de 768 | Barra inferior. |
| 768 a 1023 | Trilho recolhido e uma coluna. |
| 1024 a 1279 | Trilho recolhido e duas colunas. |
| A partir de 1280 | Sidebar expandida. |

**Assistente:** nunca muda dados sem um Confirmar visível.

## O contrato do assistente (em código e testado)

- Toda mudança vira uma **proposta numerada**. Decisão aberta bloqueia o Confirmar, com o motivo escrito.
- **Confirmar aplica tudo ou nada.** Se um item mudou ou sumiu enquanto a pessoa revisava, nada é aplicado e a proposta mostra o erro.
- **Desfazer** vale por 24 h, por linha ou tudo, e só se o item não mudou depois.
- O Google Calendar é **só leitura**.
- Os valores de Finanças ficam **fechados por padrão**. A pessoa pode liberar só para a conversa.
- Com a chave da Groq no `.env`, uma **IA de verdade** entende o pedido em palavras livres e escolhe uma ferramenta (montar o dia, mover tarefa, registrar lançamento, consultar valores, pedido de evento) ou responde a partir de um resumo dos dados. Quem monta a proposta continua sendo o planejador (`src/assistente/simulador.ts`), com o mesmo contrato. A chave fica só no servidor local do Vite (`src/assistente/ia/servidor.ts`, rotas `/api/assistente`), que só aceita pedidos do próprio app.
- O resumo que vai para a IA respeita Configurações > Assistente (inclusive no histórico da conversa). Sem chave, ou se a Groq falhar, o assistente responde no **modo simples** e avisa quando foi falha.

## Estado atual

**Pronto**
- Base visual: tokens, temas e densidade.
- **Hoje**, com os 4 estados e as 4 larguras.
- **Assistente:** gaveta fixa a partir de 1440, sobreposta abaixo disso e tela cheia no celular.
- **Captura:** Ctrl K, o +, a voz e o cartão de confirmação.
- **Configurações:** abas Assistente e Tema.
- **Tarefas:** Kanban com arrastar (e teclado), Hoje, Calendário e Lista; filtros no endereço; detalhe, reagendar e lixeira.
- **Agenda:** Semana e Dia, eventos do Nexus e do Google Calendar (só leitura) e as tarefas com hora.
- **Estudos:** matérias com meta semanal, revisão espaçada, próxima prova e o Pomodoro, que continua contando fora da tela.
- **Finanças:** saldo e previsão, envelopes com limite, lançamentos, reserva de emergência e importação de extrato OFX ou CSV com Desfazer.
- **Jogador:** o XP é calculado a partir dos dados (tarefas no prazo, gastos lançados no dia, blocos de Pomodoro, revisões e missões); a penalidade some quando a tarefa é entregue, e o nível nunca cai.

- **Alertas:** calculados dos dados, com ids estáveis e destino ao tocar; o número do sino é o de não lidos.
- **Acesso:** Entrar com a chave de acesso (validada no próprio app, contra a de exemplo, enquanto não há servidor), 5 tentativas e bloqueio de 15 min, e o Onboarding de 4 passos.
- **Configurações:** abas Módulos, Assistente, Tema e Dados e backup. Desligar um módulo só tira ele do menu.
- **Mais (celular):** os módulos ligados, Alertas e Configurações.

- **Começar do zero:** no Onboarding ("Começar vazio") ou em Configurações > Dados e backup. O app fica vazio, com o seu nome, e passa para o relógio real; os dados de exemplo ficam para a demonstração e para "Voltar aos dados de exemplo".
- **Google Calendar de verdade** (só leitura, credenciais no `.env`): escolha as agendas em Configurações > Dados e backup; eventos de dia inteiro aparecem numa faixa no topo do dia. O token fica fora do projeto, em `~/.nexus/google.json`. Com o Google conectado, o app usa o relógio real.
- **Dados salvos neste navegador** (`localStorage`, chave `nexus.dados`): conferidos item a item ao abrir, com cópia à parte do que não der para ler; o relógio de demonstração continua de onde parou; duas abas ficam em sincronia. A sessão de acesso é de cada aba. `?estado=` e os parâmetros de demonstração não leem nem gravam nada.

**Ainda não construído:** Flashcards e o simulado cronometrado (v1.1); vistas salvas de Tarefas; Integrações e Avisos no celular (v1.1); backend, conta de verdade e Google Calendar real.

**Voz:** a transcrição é feita no aparelho por padrão. Se o navegador não consegue, a voz fica indisponível com o motivo escrito, e dá para escolher "na nuvem" em Configurações > Assistente.
