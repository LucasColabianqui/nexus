# Plano: Assistente e Captura (fluxos A e B)

> **Concluído em 17/11/2026.** Cada módulo foi implementado por um agente, revisado por um revisor adversário (14 achados em cada) e corrigido. Resultado: 238 testes passando, build ok, e os fluxos A e B conferidos em 390, 768, 1024 e 1440, nos dois temas. Próximo passo: os módulos Tarefas, Agenda, Estudos, Finanças e Jogador, depois da renovação do limite semanal.

Escrito em 16/11/2026. A fundação está pronta (ver o fim deste arquivo). Falta construir os dois módulos, cada um com um agente que implementa, um que revisa de forma adversária e um que corrige. Os dois trabalham em paralelo, em arquivos separados.

Para começar: confira o uso (`get_usage`). Depois rode o Workflow com os dois pipelines **implementar → revisar → corrigir**.

---

## Regras para os dois agentes

**Arquivos**
- Cada agente só edita os arquivos da sua pasta. O Assistente também pode mexer em `src/dados/assistente.ts`, desde que não mude nem remova nomes do contrato já usados por `src/dados/transacao.ts` e pelos testes.
- Se algo fora da pasta precisar mudar, o agente descreve a mudança no relatório final, e quem integra aplica.

**Ambiente**
- Antes de cada comando, atualize o PATH:
  `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`

**Verificação**
- Tipos: `npx.cmd tsc --noEmit`. Corrija só os erros dos seus arquivos; erros na pasta do outro agente são trabalho em andamento dele.
- Testes: `npx.cmd vitest run src/<pasta>`.
- Não rode `npm run build`: dois builds ao mesmo tempo disputam a pasta `dist/`.

**Capturas para revisão visual**
- O servidor de desenvolvimento já roda em http://localhost:5173.
- Use o Edge headless:
  `& "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --virtual-time-budget=5000 --window-size=1440,900 --screenshot=<arquivo.png> "<url>"`
- Larguras menores: `/larguras.html?rota=<rota>&tema=dark&estado=vazio` mostra 390, 768 e 1024 lado a lado.
- Estados prontos para conferência: `#/vitrine/<modulo>`, que cada módulo implementa no seu `Vitrine.tsx`.

**Referência de design**
- Capturas do Figma: `figma/capturas/`. Abra-as com Read para comparar.
- Scripts que geraram as telas: `figma/scripts/tela-*.js`. Têm os textos exatos e a estrutura.
- Componentes: `figma/codigo/COMPONENTES.md`.
- Contrato: `figma/ESPECIFICACAO-V1.md`, tópico 4.

**O que já existe**
- Loja: `src/dados/loja.tsx`, com `useLoja()` devolvendo `{ estado, despachar }`.
- Ações: `src/dados/acoes.ts`.
- Transação: `src/dados/transacao.ts`.
- Fábrica de alterações: `src/dados/alteracoes.ts`.
- Formatos e relógio: `src/dados/formato.ts` e `useAgora` em `src/dados/relogio.ts`.
- Rotas: `useRota` e `irPara` em `src/rotas.ts`.
- Componentes:
  - `Botao`, `BotaoIcone`, `Sobreposicao` (modal e folha com `<dialog>`), `Radio`, `Toggle`, `Chip`;
  - `CampoIA` (texto, voz e enviar), `Toasts` (pela ação `ui/toast`), `EstadoVazio`, `Secao`, `LinhaLista`;
  - o fio (`Calha`, `No`) e `Icone`.
- Tokens: `src/design/` (gerado; não edite).

**Regras do Fio do Dia**
- O cobre aparece só em quatro lugares: o nó do agora, o item ativo da navegação, o + e o botão Primário.
- Um Primário por contexto.
- Estado sempre com ícone + texto.
- Foco visível, alvo de 44 px (48 no celular) e texto mínimo de 12 px.
- Nada de cor solta: só variáveis.
- Texto em pt-BR, com os formatos de `formato.ts`.

---

## Agente 1: Assistente (`src/assistente/**` e `src/dados/assistente.ts`)

1. **AreaAssistente.** Fica sempre montada na Moldura, depois do `<main>`.
   - **Celular:** não mostra nada, mas roda o respondedor.
   - **Computador, quando `ui.assistenteAberto` está ligado:**
     - A partir de 1440 px: gaveta fixa de 400 px que empurra o conteúdo (é um item flex da Moldura), com o fio à esquerda.
     - Abaixo de 1440 px: gaveta sobreposta com véu, superfície, borda forte e sombra Modal. O foco fica preso nela, Esc fecha e o foco volta a quem abriu.
   - **Cabeçalho da gaveta:** ícone, "Assistente", "Abrir em tela cheia" (estado expandido local) e Fechar.
2. **Conversa.**
   - Bolha "você" e mensagem do assistente.
   - As propostas aparecem como cartões na própria conversa.
   - Indicador "Lendo sua agenda e suas tarefas…" enquanto o assistente pensa.
   - A conversa fica alinhada embaixo e rola até a última mensagem.
   - Respostas novas são anunciadas com `aria-live`.
3. **Campo.** `CampoIA` fixo embaixo. Enviar despacha `assistente/enviar`.
4. **Respondedor** (hook).
   - Quando `assistente.pensando` está ligado e a última mensagem é de "você", espera uns 700 ms e chama `responder(estado, texto, agora)` de `simulador.ts`.
   - Depois despacha `assistente/responder`.
   - Precisa aguentar os efeitos duplos do StrictMode: use um guard pelo id da mensagem.
5. **Simulador** (`simulador.ts`, puro e testado). Lê o estado e propõe com base nos dados, nunca com texto fixo.
   - **"Monte meu dia" com o dia cheio** (Proposta nº 14):
     - **Movida:** "Reunião de alinhamento com a Ana", Ter 14:30 → Qua 10:00, porque existe o evento do Google "Reunião com a Ana" na quarta às 10:00, ou porque o pedido diz isso.
     - **Criada:** um bloco de estudo que caiba no tempo livre (se "Ler capítulo 4" já existir, não duplique).
     - **Alterada:** encaixar o atrasado (Física II), com a duração ou a ordem.
     - **Decisão:** o conflito de quarta 10:00 com "Estudar Algoritmos" (`t-estudo-qua`).
       - As opções devem ser coerentes com a agenda. Calcule um horário livre de verdade: na quarta há Estágio das 14 às 18.
       - Cada opção traz as próprias alterações.
     - Use `src/dados/alteracoes.ts`.
   - **"Monte meu dia" com o dia vazio:** proponha a partir das tarefas da semana.
   - **"Monte meu dia de amanhã".**
   - **Gasto falado ao assistente** ("gastei 45 no mercado"):
     - Proposta com uma alteração "criada" de lançamento: `financas/lancar`, com inversa `financas/excluir` e alvo `{ colecao: 'lancamentos' }`.
     - Monte essas alterações dentro da pasta do assistente.
   - **Privacidade:** com `config.assistente.lerValoresFinancas` desligado, perguntas que pedem valores ("quanto gastei no mercado?") recebem uma pergunta de volta, com a opção de liberar só nesta conversa (estado na fatia do assistente).
   - **Pedido para criar evento no Google:** explique que a v1 só lê o Google Calendar e ofereça criar uma tarefa no Nexus.
   - **Pedido desconhecido:** resposta útil, sem nunca dizer que mudou algo.
6. **CartaoProposta** (IA/Proposta e IA/Alteração; comparar com `figma/capturas/assist-d0.png`, `assist-d1.png`, `assist-c0.png`, `assist-dl.png` e `fluxo-a5.png`).
   - **Cabeçalho:** "Proposta do assistente · nº 14" e o resumo ("3 alterações · 1 decisão · nada aplicado ainda").
   - **Pedido:** "Você pediu", com o pedido citado e a frase de resumo.
   - **Alterações:** cada uma na calha, com fio e nó tracejados enquanto é proposta e contínuos depois de aplicada.
     - Glifo em mono: `+` criada, `→` movida, `~` alterada, `−` removida.
     - Tipo, mais o antes riscado → depois.
   - **Decisão:** "Precisa da sua decisão", a pergunta e as opções em Rádios.
   - **Garantia:** "Nada muda nos seus dados antes de você confirmar."
   - **Rodapé:**
     - Motivo: "Falta 1 decisão para confirmar."
     - Confirmar (Primário, desabilitado enquanto houver decisão aberta), Editar e Cancelar.
     - Editar deixa tirar alterações da proposta.
   - **Aplicada:** "3 mudanças aplicadas às 14:32", Desfazer em cada alteração e "Desfazer tudo". Também um toast com Desfazer tudo.
   - **Erro:** aviso de perigo com `proposta.erro` e "Refazer a proposta", que reenvia o pedido.
   - **Cancelada e desfeita:** estados discretos.
   - **Contorno:** só a proposta pendente tem contorno inteiro em borda forte.
7. **TelaAssistente** (celular, `#/assistente`): cabeçalho "Assistente", a conversa e o campo acima da barra inferior.
8. **Vitrine** (`#/vitrine/assistente`): o cartão nos estados pendente com decisão, decisão respondida, aplicada, desfeita em parte, erro e cancelada, mais a conversa pensando.
9. **Testes:**
   - `simulador.test.ts`: conteúdo e coerência das propostas, lançamento e privacidade.
   - Teste de componente com jsdom (`// @vitest-environment jsdom`): Confirmar desabilitado até a decisão; Confirmar aplica; Desfazer.

## Agente 2: Captura (`src/captura/**`)

1. **Ctrl+K e Cmd+K:** abrem a paleta "Buscar ou capturar" (Comando/Paleta).
   - Combobox ARIA com `aria-activedescendant`; setas, Enter e Esc.
   - **Sem texto:** ações rápidas (Nova tarefa, Registrar gasto, Nova nota, Falar).
   - **Com texto:**
     - resultados agrupados por módulo, com a contagem em mono (tarefas, eventos, notas e lançamentos);
     - "Capturar “texto” como <tipo>";
     - por último, "Perguntar ao assistente", que despacha `assistente/enviar` e abre o assistente.
   - **Sem resultados:** oferecer criar com o próprio texto.
2. **Captura pelo +** (`ui.captura`).
   - **Computador:** modal "Capturar".
   - **Celular:** folha inferior com alça.
   - **Conteúdo:**
     - `CampoIA` em foco (com `comecarGravando` no modo voz);
     - chips de tipo (Tarefa, Nota, Gasto, Evento, Hábito), detectado pelo texto e trocável pela pessoa;
     - ajuda "Fale ou escreva do seu jeito…".
3. **Cartão de confirmação** (fluxo B; comparar com `figma/capturas/fluxo-b3.png`).
   - **Gasto** ("Confirmar gasto"):
     - "Você disse: “gastei 45 no mercado”";
     - linha "Mercado · Alimentação · envelope Mercado · − R$ 45,00";
     - linha "Hoje, 14:32 · terça, 17/11";
     - "Nada é salvo antes de você confirmar.";
     - Confirmar (Primário) e Editar.
   - **Editar:** campos por tipo.
     - Gasto: valor, descrição, categoria ou envelope, data e hora.
     - Tarefa: título, prazo, hora e área.
     - Evento (cria com origem 'nexus'): título, data, início e fim.
     - Nota: texto.
     - Hábito: nome.
   - **Valor ambíguo** ("quarenta e poucos"): o campo valor vem vazio e em foco.
   - **Confirmar:**
     - despacha a ação de domínio: `financas/lancar`, `tarefas/criar`, `agenda/criar`, `notas/criar` ou `habitos/criar`;
     - fecha a captura;
     - mostra um toast de sucesso ("Gasto registrado: − R$ 45,00 em Mercado.") com Desfazer, que despacha a exclusão correspondente.
   - **Fechar com texto digitado:** pergunta antes de descartar.
4. **`interpretar.ts`** (puro, com pelo menos 30 testes). Lê texto em pt-BR, digitado ou falado:
   - **Números:** dígitos e por extenso ("quarenta e cinco", "cento e vinte", "dois mil", "45,90", "R$ 45", "45 reais", "45 conto").
   - **Datas:** hoje, amanhã, depois de amanhã, dias da semana, "sexta que vem", "dia 20", "20/11".
   - **Horas:** "10h", "10:30", "às 14", "14h30", "meio-dia", "duas da tarde".
   - **Tipos:**
     - gasto: "gastei", "paguei", "comprei … por";
     - receita: "recebi";
     - evento: reunião, consulta ou aula com hora;
     - nota: "nota:" ou "anotar";
     - hábito: "todo dia" ou "hábito";
     - tarefa: o padrão.
   - **Categorias:**
     - mercado → Alimentação e envelope Mercado;
     - uber, 99, ônibus ou gasolina → Transporte;
     - farmácia → Saúde;
     - cinema ou bar → Lazer;
     - aluguel → Moradia;
     - ifood ou restaurante → Alimentação.
5. **Vitrine** (`#/vitrine/captura`): paleta (sugestões, resultados e sem resultados), folha, confirmação de gasto e edição.
6. **Testes:**
   - `interpretar.test.ts`;
   - teste de componente do fluxo de confirmação (jsdom).

## Revisor (um por módulo, adversarial)

Lê o código e o roda: testes, capturas nas 4 larguras e nos dois temas, e a vitrine. Procura:
- violação do contrato (mudar sem Confirmar, aplicar só parte, Desfazer fora das regras);
- acessibilidade (foco, ARIA, teclado, nomes acessíveis);
- fidelidade ao Figma;
- regras do cobre e do Primário único;
- texto em pt-BR;
- bugs, como efeitos duplos, timers que vazam e estados impossíveis;
- testes que faltam.

Só relata o que conferiu. Na dúvida, não relata.

## Corretor

Corrige os achados de severidade alta e média e, se der tempo, os de baixa. Depois roda de novo os tipos, os testes e as capturas.

## Integração (sessão principal)

1. `npm run build` e `npm test`.
2. Capturas dos fluxos A e B nas 4 larguras.
3. Atualizar o README.
4. Commit.

---

## Fundação pronta (16/11)

**Loja de dados.** `ProvedorLoja` com as fatias tarefas, agenda, finanças, notas, hábitos, config, assistente e ui. Os dados de exemplo vêm do Figma, nas variantes `?estado=cheio|vazio|concluido|carregando|erro`.

**Transação do assistente.**
- Confirmar aplica tudo ou nada, conferindo a versão de cada item.
- Desfazer vale por 24 h e só se o item não mudou depois.
- Desfazer tudo também é tudo ou nada.

**Rotas e componentes.** Rotas por hash, mais Toasts, Sobreposicao, Radio, Toggle, Chip, CampoIA e voz (Web Speech, no aparelho por padrão e com o motivo escrito quando o navegador não transcreve).

**Hoje e Configurações.**
- O Hoje lê da loja: concluir, pausar e retomar, e adiar, com toast e Desfazer.
- O "Monte meu dia" abre o assistente e envia o pedido.
- Configurações tem as abas Assistente (privacidade e voz) e Tema.

**Testes.** 20 testes em `src/dados/*.test.ts`.
