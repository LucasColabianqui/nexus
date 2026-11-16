# Passagem — "Nexus — Redesenho 2026" (Figma)

Escrito em 16/11/2026 por quem construiu o arquivo, para a IA que vai continuar. O arquivo fica em https://www.figma.com/design/ttsNlHZmY5Im7X596x9Mnx/Nexus-Redesenho-2026 (plano Starter). O briefing original está em `figma/BRIEFING.md`. O estado operacional e as lições estão em `figma/RETOMADA.md`. Os dois ficam na pasta desta sessão.

---

## 0. Antes de tudo: como o arquivo foi construído (e precisa continuar sendo)

**Rota de escrita**
- O conector oficial do Figma não escreve no plano Starter.
- Tudo foi escrito pela Plugin API, com o objeto global `figma` disponível na página do editor, aberto no navegador interno do app Claude (`mcp__Claude_Browser__javascript_tool`).
- O login é sempre do usuário e não persiste de um dia para o outro.
- Antes de rodar, chame `resize_window` com 1440×900; com o painel oculto, a página fica 0×0.

**Servidor local e scripts**
- O servidor `python -I figma\servidor.py 8765` serve `nx-fundacoes.js` (a biblioteca auxiliar `window.NX`, v3) e `figma/scripts/*.js`. Também recebe capturas e JSONs de estado.
- Cada bloco do arquivo é um script idempotente, rodado com `await NX.run('<nome>')`.
- O arquivo é **gerado**: ao corrigir, edite o script e rode de novo. Não edite à mão no Figma, porque a próxima execução apaga a edição.

**Ordem obrigatória ao refazer qualquer tela**

`tela-*.js` → `aplicar-textos` → `tela-light` → `fluxos` → `auditoria-telas`

Para a página 08, rode `auditoria` antes de `notas`.

**Ordem de dependência da biblioteca.** Refazer um componente transforma as instâncias dele em quadros soltos. Siga a ordem que está em `RETOMADA.md` > Lições.

**Escritas sempre em sequência, nunca em paralelo.** O erro "Policy check temporarily unavailable" se resolve repetindo a chamada.

**Rota pelo Edge com Claude in Chrome: testada e descartada.** O fetch para 127.0.0.1 fica pendurado. Não gaste tempo com ela.

---

## 1. Direção visual

**Conceitos**
- Quatro direções foram geradas e julgadas por três lentes: marca, acessibilidade e produto.
- O briefing pedia de 2 a 3. Duas alternativas foram mostradas ao dono ao lado da escolhida.

**Escolhida: Fio do Dia**, aprovada pelo dono em 15/11, com média 7,67.
- **Conceito:** o logo Elo vira sistema. O dia é um fio vertical de 2 px, e cada coisa é um nó. O estado aparece pela forma do nó:
  - Próximo: vazado.
  - Agora: cobre, 24 px.
  - Feito: cheio, com visto.
  - Pendente: tracejado.
- **Cobre só em 4 lugares:** o nó do agora, o item ativo da navegação, o + de captura e a ação principal. O cobre nunca marca estado.
- **Fontes:** Red Hat Display, Text e Mono, com números sempre em mono. Paleta grafite azulado com cobre.
- **Por que venceu:** responde "o que faço agora" por estrutura (um cartão Agora, um nó cobre, ordem 01–07) e transforma a marca em sistema. Ficou abaixo da maior média só por falhas de medida, que foram corrigidas: alvo de 44 px, nó de 20 px e o fio como borda da linha.

**Descartadas** (o que cada uma deixou como enxerto está na página 08):
- **Edição do Dia (7,83), editorial com Newsreader.** Tinha a melhor tipografia e o melhor cartão de IA. Caiu porque o conceito é o jornal, não o Elo: o cabeçalho de data de 56 px disputa com o cartão Agora em 390 px, e a serifa clara no escuro fica frágil abaixo de 20 px. Ficaram dela: o contorno exclusivo e o número da proposta, o fólio em mono e o humor de manchete no Jogador.
- **Margem Calma (7,00), acolhedora com Fraunces.** Era a mais acessível. Caiu por ser a mais datável (raio 24, pílulas, pêssego), usar caixas aninhadas como hierarquia e ter pouca densidade. Ficaram dela: alvos de 44/48 px, rótulos em caixa normal, a citação do pedido no cartão da IA e o logo de uma cor com nó vazado.
- **Régua e Agulha (6,83).** Densa, mas com cara de ferramenta de desenvolvedor (mono em caixa alta) e paleta quase igual à do Fio do Dia. Ficaram dela: a linha de tabela de 32 px, as colunas mono e o "nada aplicado ainda".
- A especificação completa ficou em `nexus-direcoes.json`, na pasta da sessão de 15/11. Esse arquivo pode não existir mais.

---

## 2. Desvios do prompt original

**Temas: limite do plano Starter**
- O briefing pede variáveis de cor com modos Dark e Light, mas o Starter permite um modo por coleção.
- Solução: coleções gêmeas `Cor · Dark` e `Cor · Light`, com os mesmos 25 nomes.
- **Não existe troca de modo.** Uma tela clara é um clone da escura com as variáveis religadas (`NX.applyTheme(nó, 'light')`).
- Editar a escura não atualiza a clara: é preciso rodar `tela-light` de novo.
- Os componentes da página 01 estão ligados a `Cor · Dark`.

**Tema padrão e versão clara**
- O briefing dizia que o padrão era escuro, com claro só nas 4 telas ★.
- Em 16/11 o dono decidiu: os dois temas em todas as telas, com o **claro como padrão**.
- Por isso todas as telas têm versão clara, e o protótipo está no claro.

**Densidade e alvos**
- O dono escolheu o modo compacto de 36 px.
- Interpretei como **preferência do computador**, desenhada na aba Configurações > Tema. O padrão segue em 44 px e o celular fica em 48 px.
- Com um modo por coleção, o compacto **não existe em variáveis**: fica para o código (`tamanho/alvo` e `tamanho/linha` valendo 36).
- Se o dono quiser 36 como padrão no computador, é preciso trocar `tamanho/alvo` e `tamanho/linha` e conferir todas as telas.

**Tipografia e elevação**
- São estilos, não variáveis: 16 estilos de texto e 6 de efeito (`Efeito/Dark|Light/Flutuante|Modal|Foco`).
- O Starter não tem variável de tipografia útil para isso.

**"Desktop e celular lado a lado" para cada tela.** Algumas telas têm só uma plataforma, ou estados diferentes por plataforma, de propósito:

| Tela | Desktop | Celular |
|---|---|---|
| Captura | Digitando (modal) | Folha aberta |
| Notas | Editor | Prévia |
| Agenda | Semana | Dia |
| Clientes | Lista e ficha | Ficha |
| Tarefas · Calendário | sim | não |
| Estudos | Flashcards | Pomodoro |
| Construtor | Editar | Galeria de modelos |
| Configurações | Assistente; Tema (só claro) | Módulos |

**"Auto Layout em tudo".** Há posição absoluta onde a grade é livre:
- a área de 12 colunas do Construtor;
- as alças, a seleção e o lugar livre;
- os toasts e as áreas clicáveis do protótipo;
- os véus e as folhas de modal.

**Nome dos quadros.** "Organização interna" usa o nome `Organização / … / Rotina em curso`.

**Fluxo A na página 07**
- O texto do pedido virou "Monte meu dia. A reunião com a Ana passou para quarta às 10h.", nas telas originais do Assistente e nas cópias.
- Foi criado o estado intermediário "Decisão respondida", porque o Confirmar fica desabilitado até a decisão ser respondida.

**Primário único por tela.** Para cumprir a regra, mudei telas que o briefing não pedia para mudar:
- Assistente no desktop com a gaveta pedindo ação: o Concluir do cartão Agora fica Secundário.
- Detalhe de Tarefas: Nova tarefa fica Secundário.
- Estudos no celular: ganhou "Iniciar Pomodoro" como Primário no cabeçalho, para o fluxo C.

---

## 3. Inventário

**Total: 164 quadros de tela**
- 151 nas páginas 02 a 06, todos em Dark e Light.
- 13 no protótipo da página 07, só Light.
- Legenda: D = Desktop 1440, C = Celular 390; d = Dark, l = Light.

**02 · Acesso (28)**

| Tela | Estado | Versões |
|---|---|---|
| Entrar | Padrão | Dd, Cd, Dl, Cl |
| Entrar | Erro | Dd, Cd, Dl, Cl |
| Entrar | Bloqueio | Dd, Cd, Dl, Cl |
| Onboarding | 1 Perfil | Dd, Cd, Dl, Cl |
| Onboarding | 2 Módulos | Dd, Cd, Dl, Cl |
| Onboarding | 3 Agenda | Dd, Cd, Dl, Cl |
| Onboarding | 4 Assistente | Dd, Cd, Dl, Cl |

O claro desta página fica em x = 5100, porque o onboarding é largo.

**03 · Núcleo (48)**

| Tela | Estado | Versões |
|---|---|---|
| Hoje | Dia cheio | Dd, Cd, Dl, Cl |
| Hoje | Dia vazio | Dd, Cd, Dl, Cl |
| Hoje | Tudo concluído | Dd, Cd, Dl, Cl |
| Assistente | Com decisão | Dd, Cd, Dl, Cl |
| Assistente | Aplicada | Dd, Cd, Dl, Cl |
| Assistente | Erro | Dd, Cd, Dl, Cl |
| Dashboard | Visão geral | Dd, Cd, Dl, Cl |
| Busca | Resultados | Dd, Cd, Dl, Cl |
| Captura | Digitando | Dd, Dl |
| Captura | Folha aberta | Cd, Cl |
| Notas | Editor | Dd, Dl |
| Notas | Prévia | Cd, Cl |
| Alertas | Lista | Dd, Cd, Dl, Cl |
| Revisão | Semana | Dd, Cd, Dl, Cl |

**04 · Profissional (30)**

| Tela | Estado | Versões |
|---|---|---|
| Tarefas | Kanban | Dd, Cd, Dl, Cl |
| Tarefas | Calendário | Dd, Dl |
| Tarefas | Detalhe | Dd, Cd, Dl, Cl |
| Agenda | Semana | Dd, Dl |
| Agenda | Dia | Cd, Cl |
| Execução | Foco | Dd, Cd, Dl, Cl |
| Projetos | Detalhe | Dd, Cd, Dl, Cl |
| Clientes | Lista e ficha | Dd, Dl |
| Clientes | Ficha | Cd, Cl |
| Organização | Rotina em curso | Dd, Cd, Dl, Cl |

**05 · Pessoal (36)**

| Tela | Estado | Versões |
|---|---|---|
| Estudos | Visão geral | Dd, Cd, Dl, Cl |
| Estudos | Flashcards | Dd, Dl |
| Estudos | Pomodoro | Cd, Cl |
| Hábitos | Hoje | Dd, Cd, Dl, Cl |
| Finanças | Mês | Dd, Cd, Dl, Cl |
| Investimentos | Visão geral | Dd, Cd, Dl, Cl |
| Saúde | Hoje | Dd, Cd, Dl, Cl |
| Biblioteca | Estante | Dd, Cd, Dl, Cl |
| Videoteca | Por tema | Dd, Cd, Dl, Cl |
| Jogador | Semana | Dd, Cd, Dl, Cl |

**06 · Personalizado (9)**

| Tela | Estado | Versões |
|---|---|---|
| Construtor | Editar | Dd, Dl |
| Construtor | Galeria de modelos | Cd, Cl |
| Configurações | Assistente | Dd, Dl |
| Configurações | Módulos | Cd, Cl |
| Configurações | Tema | só Dl |

**07 · Fluxos (13)** — ver o tópico 5.

**Páginas 00, 01 e 08**
- **00:** 3 grupos de documentação.
- **01:** 7 grupos, 127 componentes (59 ícones e 68 peças), 440 variantes.
- **08:** um grupo com 8 blocos de notas.

### O que do briefing NÃO foi feito ou ficou incompleto

**Assistente**
- Não há telas para os estados de anexo de arquivo, entrada por voz na conversa e "resumo do dia".
- Os componentes existem: `IA/Campo` tem os estados Com anexo e Gravando; `IA/Mensagem` tem Anexo, Voz e Pensando.

**Tarefas**
- O checklist "Hoje" não tem tela própria; só aparece como aba.
- Não há painel de filtros (status, prioridade, área, projeto, prazo). Só existe o botão "Vistas salvas".
- Não conferi se o Detalhe mostra a "previsão de entrega".

**Projetos**
- Faltam a galeria e o Kanban de projetos. Só o Detalhe foi feito, com Gantt.

**Estudos**
- Faltam as perguntas abertas, a tela de simulado cronometrado (só o botão existe) e o calendário de provas. A contagem regressiva aparece só no cartão "Próxima prova".

**Hábitos**
- O mapa de calor existe só no período de 3 meses. Faltam 6 meses e 1 ano.

**Finanças**
- Faltam contas e cartões, metas e relatórios de 12 meses.
- A importação de extrato (OFX/CSV) é só o botão "Importar extrato".

**Investimentos**
- Falta a evolução patrimonial no tempo. Existem barras por classe, carteira, bens e dívidas.

**Saúde**
- Medidas corporais aparecem só no fólio (peso) e no botão "Registrar medida". Não há histórico.

**Construtor**
- O modo Visualizar não tem quadro.
- Arrastar e redimensionar aparecem como estado parado (seleção com alças e lugar livre), sem protótipo.
- A galeria dos 6 modelos existe só no celular.

**Configurações**
- Faltam as abas Integrações, Avisos no celular e Dados e backup.

**Estados vazios e de erro**
- Existem no Hoje (vazio e concluído), no Entrar e no Assistente.
- Faltam nos demais módulos.

**Estados por plataforma**
- O menu lateral recolhido existe no componente (`Nav/Lateral` Modo=Recolhido), mas nenhuma tela o usa.

---

## 4. Design system

### Coleções de variáveis (todas com 1 modo)

**`Primitivos` (49)**
- Rampas: `grafite/*`, `areia/*`, `tinta/*`, `cobre/*`, `verde/*`, `ambar/*`, `rosa/*`, `azul/*`.
- Transparências: `preto/a08…a28`, `grafite/950-a60`, `tinta/900-a32`.
- São usados só pelas semânticas, nunca direto nas telas.

**`Cor · Dark` e `Cor · Light` (25 cada, nomes idênticos)**

| Grupo | Variáveis |
|---|---|
| fundo | `fundo/app`, `fundo/superficie`, `fundo/superficie-2` |
| texto | `texto/1`, `texto/2`, `texto/3` |
| borda | `borda/sutil`, `borda/forte` |
| marca | `marca/acento`, sobre acento, acento sutil |
| estado | `estado/sucesso`, `estado/alerta`, `estado/perigo`, `estado/info` |
| outros | foco, véu |

Os valores hex dos dois temas estão na página 00.

**`Medidas` (30)**

| Grupo | Variáveis |
|---|---|
| espaço | `espaco/2…96` (base 4) |
| raio | `raio/xs 2`, `sm 4`, `md 8`, `lg 12`, `xl 16`, `total 999` |
| traço | `traco/fino 1`, `traco/fio 2` |
| tamanho | `tamanho/alvo 44`, `tamanho/linha 44`, `tamanho/linha-celular 48`, `tamanho/linha-tabela 32`, `tamanho/no 20`, `tamanho/no-agora 24`, `tamanho/calha 32`, `tamanho/icone 20`, `tamanho/icone-p 16` |

### Estilos
- **Texto (16):** Display, Título, Subtítulo, Corpo, Corpo forte, Corpo pequeno, Legenda, Legenda forte, Rótulo, Rótulo médio, Número/G, Número/M e Número/P, mais as versões riscadas de Corpo forte, Corpo pequeno e Número/P.
- **Efeito (6):** por tema.

### Componentes (página 01)
- Um grupo por linha de 2000 px: 0 Peças do fio e ícones; 1 Ações e tarefa; 2 Formulário; 3 Listas, progresso e retorno; 4 Assistente; 5 Navegação e contêineres; 6 Dados e tempo.
- A lista nominal está em `RETOMADA.md`.
- Nomes de componente: `Família/Peça` (`Tarefa/Linha`, `IA/Proposta`, `Nav/Barra inferior`).
- Nomes de propriedade em pt-BR (`Estado`, `Tipo`, `Plataforma`, `Selecionado`), com valores capitalizados (`Padrão`, `Hover`, `Foco`, `Ativo`, `Desabilitado`, `Carregando`).
- Ícones: `Ícone/<nome-sem-acento>`. Cada um tem uma única camada "Traço", para a cor sobreviver à troca de ícone.

### Convenções nas telas
- Quadro: `Tela / Plataforma / Tema / Estado`.
- Rótulos de linha: textos de topo `Rótulo · …`, com `· Light` para os claros.
- Persona: Bia, universitária que estagia em Recife. Data "terça, 17/11", agora 14:32.
- Formatos: `R$ 1.240,00` (negativo com `−` tipográfico), `14:32`, `5h20`, `45 min`, `17/11`, frações "2 de 7", aspas curvas.
- Proibido nomear camadas "Quadro", "Texto", "Linha N" ou "Caixa", que são nomes padrão do Figma em pt-BR. A auditoria aponta.

### Valores soltos e gambiarras (sabidas)

**Temas e cópias**
- O tema é feito por clone com variáveis religadas, não por modo (ver o tópico 2).
- As telas do protótipo são cópias e precisam ser regeneradas com `fluxos.js`.

**Textos**
- Propriedade de texto tem um único padrão para todas as variantes. Por isso, textos que mudam por variante (mensagens, frações, datas) não têm propriedade e são editados direto na instância.
- `aplicar-textos.js` sobrescreve 20 textos por correspondência exata e precisa rodar depois de qualquer script de tela.

**Componentes adaptados nas telas**
- O componente `Abas` tem 4 itens. Configurações monta a barra de 6 abas com `Abas/Item` soltos e um fio, sem instância de `Abas`.
- Quando há menos rótulos que itens, os itens a mais do Segmentado ficam com `visible=false`.
- B3, a confirmação do gasto, usa um `Modal/Folha inferior` **desanexado**, com conteúdo novo dentro.

**Construtor**
- A grade (colunas de 52 px, gap 16, 816 de largura), as posições dos cartões e as alças de 8 px são números absolutos, não variáveis.
- O tracejado da seleção e do lugar livre é `dashPattern [4,4]` solto.

**Protótipo**
- As áreas clicáveis ("Área clicável · …") são quadros transparentes em posição absoluta, por cima dos botões.

**Jogador**
- O personagem "o Nó" é um SVG convertido em vetor. Traço e cores estão ligados a variáveis, mas a geometria é fixa.

**Exceções de alvo registradas**
- Elo: 26 px, por ser link dentro de uma linha.
- Segmentado/Item: 40 px dentro de um contêiner de 44.

**Menu lateral**
- `Nav/Lateral` tem a variante `Módulos: 3 | 15`.
- Desde a padronização de 16/11, todas as 66 barras laterais das telas usam 15, que é a conta da Bia (Configurações > Módulos: 15 de 15).
- O padrão de `NX.desktop` passou a ser '15'. A variante de 3 módulos fica só na biblioteca, como prova do princípio "3 ou 15 módulos".

---

## 5. Fluxos do protótipo (página 07)

Três pontos de partida (`flowStartingPoints`). Todas as transições são Dissolve de 250 ms, ease-out, por clique em áreas transparentes. São 12 ligações no total.

**A · Montar o dia com o assistente** (desktop, linha y = 0, começa em `Hoje / Desktop / Light / Dia cheio`)
1. Monte meu dia
2. Com decisão (clicar no primeiro rádio, "Mover o estudo para 16:00")
3. Decisão respondida (Confirmar)
4. Aplicada (Fechar a gaveta)
5. `Hoje / Desktop / Light / Atualizado`: a cópia da Aplicada sem a gaveta, com toast "Seu dia foi atualizado: 3 mudanças."

**B · Gasto por voz no celular** (linha y = 1300, começa em `Hoje / Celular / Light / Dia cheio`)
1. Tocar no +
2. `Captura / … / Folha aberta` (Concluir gravação)
3. `Captura / … / Confirmação`: folha "Confirmar gasto" com "− R$ 45,00", Mercado, hoje 14:32 (Confirmar)
4. `Finanças / … / Gasto registrado`, com toast

**C · Pomodoro e sessão registrada** (linha y = 2450, começa em `Estudos / Celular / Light / Visão geral`)
1. Iniciar Pomodoro
2. Pomodoro (Concluir bloco, ou Pular para a pausa)
3. Pausa: timer no estado Pausa (03:10) e Aviso "Sugestão para a pausa". Encerrar sessão segue para o passo 4; Próximo bloco volta ao Pomodoro.
4. Sessão registrada: "13h20 de 20h", Cálculo II com "4h50 de 6h" e um toast

---

## 6. Auditorias

### Biblioteca (`auditoria.js`, resultado em `figma/estado/biblioteca.json`)
- Zero valores soltos.
- Contraste AA em 1.515 textos por tema, com mínimo de 4,53:1 no escuro e 4,71:1 no claro.
- Foco em todos os 25 conjuntos interativos.
- Sem texto abaixo de 12 px, sem caixa alta, sem estado comunicado só por cor e sem conjunto com mais de 30 variantes.

### Telas (`auditoria-telas.js`, resultado em `figma/estado/telas.json`)
Em 164 quadros:
- 0 itens de auditoria (nomes, cores soltas) e 0 falhas de contraste no tema de cada quadro;
- 0 textos abaixo de 12 px;
- 1 Primário por tela (sob véu de modal, conta só o do modal) e 1 nó Agora por tela.

**Corrigido ao longo do trabalho**
- Primários duplicados em Estudos, Assistente e Tarefas > Detalhe.
- Nó Agora triplicado em Hábitos.
- Escala da Agenda: 52 px/h e horário escondido em blocos de até 1 h.
- Trilho do Progresso/Barra que não esticava.
- Respiro do Aviso.
- "R$ 1.240,00" estourando o cartão de Finanças no celular.
- Grade do Construtor cortada.
- Fólio cortado em Estudos no celular.

### Revisão de textos
- Um subagente leu os 1.109 textos únicos e fez 29 apontamentos, em `figma/estado/revisao-textos.json`.
- 17 foram aplicados, mais 3 pares que achei depois (centavos nas mensagens dos envelopes): 20 trocas no total (ver a lista em `scripts/aplicar-textos.js`).
- **Recusados:**
  - por contrariarem termos do briefing: "Monte meu dia" → "Montar meu dia", "Dashboard" → "Painel", "Avisos no celular" → "Alertas no celular";
  - por serem a voz do fio: "amarrou" e "solta" na Revisão;
  - por gosto: encurtar os rádios da decisão.
- **Não resolvidos:** a unificação de "alterações" e "mudanças".
- **Inconsistências de números resolvidas em 16/11:**
  - Dashboard: "6 módulos no painel", e o cartão Clientes passou a mostrar "R$ 3.200,00 a receber em novembro · 4 clientes ativos";
  - Agenda: o Hoje mostra "3 a seguir", e a Agenda no celular mostra "terça, 17/11 · 2 compromissos · 2 tarefas", como na grade.
- **Não resolvido:** o bloqueio do Entrar ("Tente de novo às 15:02") não declara a duração.

### Crítica de design (página 08)
- **Pontos fortes:** o fio dá identidade sem cor, e a hierarquia vem de tipografia e numeração.
- **Atenção:**
  - hover sutil no escuro, por volta de 1,2:1;
  - texto 2 e texto 3 próximos no escuro, por isso texto 3 só para metadado;
  - no celular, só 3 ou 4 tarefas cabem na primeira dobra;
  - a alça do cartão de Kanban precisa aparecer no hover e no foco, com "Mover para" no menu. **Não confirmei** se isso foi desenhado nas telas;
  - o cobre fica perto do alerta. O dono decidiu manter.

---

## 7. Problemas conhecidos e próximos passos

**Resolvido em 16/11, antes da implementação**
- Menu padronizado em 15 módulos.
- Números alinhados.
- Pedido do fluxo A igual nas telas originais e no protótipo: "Monte meu dia. A reunião com a Ana passou para quarta às 10h.", aplicado por `SUBST` em `aplicar-textos`.
- Pacote para o código gerado em `figma/codigo/` (ver `figma/codigo/README.md`):
  - `tokens.css` (claro padrão, `[data-theme]` e `[data-density="compact"]`), `tipografia.css` e `tokens.json` (DTCG);
  - `COMPONENTES.md` e `componentes.json` (69 componentes);
  - 59 ícones e 8 versões da marca em SVG.
- O CSS foi conferido numa página de amostra: tema, densidade de 36 px, anel de foco e fontes.
- Para exportar de novo: `exportar-tokens` → `exportar-componentes` → `python -I figma/ferramentas/gerar-codigo.py`.

**Feito depois, ainda em 16/11**
- Estados da v1 (`tela-estados.js`, 10 quadros escuros e 10 claros):
  - Hoje · Carregando;
  - Tarefas · Sem tarefas;
  - Agenda · Sem conexão;
  - Estudos · Sem matérias;
  - Finanças · Sem lançamentos, com a importação falha.
- Larguras intermediárias (`tela-larguras.js`, 4 escuros e 4 claros): Hoje em Notebook 1024 e Tablet 768, Assistente em 1024 (gaveta sobreposta) e Kanban em 1024.
- Total: 179 telas mais 13 do protótipo, 192 quadros com a auditoria limpa.
- `figma/ESPECIFICACAO-V1.md`: escopo proposto da v1, estados obrigatórios, larguras, contrato do assistente e regras do Jogador, com as pendências para o dono.
- `figma/ROTEIRO-TESTE.md`: teste de 5 segundos e fluxos A, B e C com 3 a 5 estudantes.

**Problemas conhecidos**
1. **A5 "Hoje atualizado" parece vazia.** Herdou da tela Aplicada só 2 itens em "Para hoje", com o contador "2 de 7".
2. **Densidade de 36 px só descrita e em CSS.** Não existe amostra no Figma.

**Próximos passos, nesta ordem**
1. Fechar o escopo da v1 e desenhar os estados vazio, de erro e de carregando dos módulos da v1.
2. Abas de Configurações que faltam e regras para larguras intermediárias (768 a 1280 px).
3. Lacunas de conteúdo do tópico 3: Projetos (galeria e Kanban), Finanças (contas, metas, 12 meses), Estudos (simulado, calendário de provas), Assistente (anexo, voz, resumo do dia).
4. Amostra da densidade compacta no Kanban e na tabela de Finanças.
5. Protótipo do Construtor (arrastar e redimensionar) e modo Visualizar.
6. Teste do protótipo com 3 a 5 estudantes.

---

## 8. Feedback e preferências do usuário

**Comunicação**
- pt-BR curto e direto.
- Avisar o que está fazendo durante blocos longos.

**Regras de trabalho impostas**
- Escritas sempre em sequência, nunca em paralelo.
- Nunca inventar ids.
- Tudo ligado a variáveis e estilos.
- Um bloco por script.
- Poucas capturas.
- Conferir o uso da conta (janela de 5 h apertada, plano Team) antes de cada etapa pesada.
- Em subagentes, usar Sonnet ou Opus.
- Gravar o progresso em `figma/estado/*.json` e manter `figma/RETOMADA.md` atualizado.

**Segurança**
- Nunca deslogar nem mexer em credenciais.
- O login no Figma é sempre feito pelo usuário. Peça e espere "já entrei".
- Popups de login abertos travam o painel: peça para fechar.

**Fluxo de aprovação seguido**
- Direção e design system primeiro.
- Parar e pedir o OK antes das telas, que veio em 16/11 com "Pode começar".
- Captura a cada bloco.

**Decisões do dono**

| Data | Decisão |
|---|---|
| 15/11 | Fio do Dia aprovada |
| 16/11 | Amostra do Hoje aprovada com "Aprovar e recolher feitas": feitas recolhidas no fim de "Para hoje", pendentes numeradas a partir de 01 |
| 16/11 | Autorizou usar o Figma pelo Edge; a rota falhou e foi abandonada |
| 16/11 | Respostas às 9 dúvidas: manter o cobre; manter Agenda fixável; voz na v1 (a transcrição pode sair do aparelho); 36 px; ordem do dia pela IA; Jogador ligado, com "o Nó" e o tom aprovados; módulos por perfil a meu critério (registrados na página 08); os dois temas com o claro como padrão; logo aprovado |
