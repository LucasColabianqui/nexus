# Nexus — componentes (Fio do Dia)

Gerado por `figma/ferramentas/gerar-codigo.py` a partir da página 01 do Figma. Não edite à mão: mude o Figma e exporte de novo.

**Como ler.** Cada propriedade de variante vira uma prop do componente no código. `Estado` lista estados visuais: no código, Hover, Foco, Ativo e Pressionado vêm do CSS (`:hover`, `:focus-visible`, `:active`), não de prop; Desabilitado, Carregando, Erro, Selecionado e afins são props. Os tokens usados são variáveis de `tokens.css`; os estilos de texto são classes de `tipografia.css`.

**Regras que valem para todos.**
- O cobre (`--marca-acento`) só aparece em 4 lugares: o nó do agora, o item ativo da navegação, o + de captura e a ação principal. Um só botão Primário por tela.
- Estado nunca só por cor: sempre ícone + texto. Foco sempre visível (`box-shadow: var(--anel-foco)`).
- Alvo mínimo `--tamanho-alvo` (44 px; 36 no compacto com mouse) e `--tamanho-linha-celular` (48 px) no toque. Exceções: Elo (26 px, link dentro de uma linha) e Segmentado/Item (40 px dentro do contêiner de 44).
- Números sempre em Red Hat Mono com algarismos tabulares (estilos Número/*).
- Textos que mudam por variante (mensagens, frações, datas) não são props de texto no Figma; no código, são props normais.

## Peças do fio e ícones

**Ícones (59)**, em `icones/` com `currentColor`, 20 px (`--tamanho-icone`) ou 16 px (`--tamanho-icone-p`), traço de 1,5–2 px. Para herdar a cor do texto, use o SVG inline ou como máscara CSS (`mask: url(...)` com `background: currentColor`); dentro de `<img>` o currentColor não funciona. Lista: `mais`, `menos`, `visto`, `fechar`, `chevron-direita`, `chevron-esquerda`, `chevron-baixo`, `chevron-cima`, `seta-direita`, `seta-esquerda`, `busca`, `microfone`, `anexo`, `sino`, `casa`, `calendario`, `relogio`, `lista`, `kanban`, `pasta`, `pessoa`, `pessoas`, `alvo`, `engrenagem`, `assistente`, `livro`, `repetir`, `carteira`, `grafico`, `coracao`, `filme`, `trofeu`, `grade`, `nota`, `alerta`, `info`, `erro`, `sucesso`, `pergunta`, `lapis`, `lixeira`, `desfazer`, `tocar`, `pausar`, `mais-opcoes`, `filtro`, `arrastar`, `elo`, `enviar`, `olho`, `cadeado`, `menu`, `estrela`, `fogo`, `etiqueta`, `sol`, `lua`, `sair`, `externo`.

### Marca/Símbolo

N cuja diagonal é interrompida por um nó. Construção: traço, folga igual ao traço, nó circular. Padrão: hastes em texto/1 e nó cobre. Uma cor: o nó vira anel vazado. Reduzido: para 16 px ou menos, só a diagonal interrompida e o nó.

3 variante(s) · tamanho padrão 24 × 24 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Tipo | variant | Padrão · Uma cor · Reduzido | Padrão |

Tokens: `--marca-acento`, `--texto-1`

### Marca/Assinatura

Símbolo padrão + "Nexus" em Red Hat Display 600. Na sidebar recolhida fica só o símbolo.

1 variante(s) · tamanho padrão 94 × 28 px

Tokens: `--espaco-8`, `--marca-acento`, `--texto-1`

Texto: `.t-titulo`

### Nó

O estado se lê pela forma, nunca só pela cor. Próximo: anel vazado. Agora: anel, folga e centro cobre em 24 px (o único nó colorido da tela). Feito: disco neutro com visto. Pendente: anel tracejado (sem hora ou ainda não confirmado). Atraso não mora no nó: vem como ícone + texto na linha. O alvo de toque de 44 × 44 fica na linha que usa o nó.

4 variante(s) · tamanho padrão 24 × 24 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Estado | variant | Próximo · Agora · Feito · Pendente | Próximo |

Tokens: `--borda-forte`, `--fundo-app`, `--marca-acento`, `--traco-fio`

### Nó/Marcador

Ponto de 6 px para subitens e histórico. Marca só a posição no fio, nunca um estado.

1 variante(s) · tamanho padrão 6 × 6 px

Tokens: `--borda-forte`

### Calha

Coluna de 32 px que leva o fio e o nó de cada linha. Empilhe as linhas com intervalo zero para o fio emendar sozinho. Tracejado = ainda não aconteceu ou não foi confirmado. Início e Fim abrem e fecham um grupo; Nenhum deixa só o nó. A folga entre fio e nó é sempre de 2 px. A calha estica na vertical com a linha: os segmentos crescem e o nó fica no meio.

25 variante(s) · tamanho padrão 32 × 44 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Fio | variant | Contínuo · Tracejado · Início · Fim · Nenhum | Contínuo |
| Nó | variant | Próximo · Agora · Feito · Pendente · Sem nó | Próximo |

Tokens: `--borda-forte`, `--espaco-2`, `--fundo-app`, `--marca-acento`, `--traco-fio`

### Elo

Vínculo com outro módulo (projeto, cliente, disciplina). Leva ao item de origem.

3 variante(s) · tamanho padrão 80 × 26 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | Cálculo II |
| Estado | variant | Padrão · Hover · Foco | Padrão |

Tokens: `--espaco-4`, `--espaco-8`, `--foco-anel`, `--fundo-app`, `--fundo-superficie-2`, `--raio-sm`, `--texto-1`, `--texto-2`, `--texto-3`

Texto: `.t-corpo-pequeno`

Efeito: Foco

### Seção/Cabeçalho

Cabeçalho de seção: nó vazado na calha de 32 px, rótulo em caixa normal, contagem em mono e um fio horizontal de 1 px até o fim da linha. É onde o fio vertical se interrompe entre grupos (24 px entre grupos). Nunca em caixa alta.

1 variante(s) · tamanho padrão 640 × 44 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Título | text | texto | Para hoje |
| Contagem | text | texto | 4 de 9 |
| Mostrar contagem | boolean | sim / não | true |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-8`, `--texto-1`, `--texto-3`, `--traco-fino`, `--traco-fio`

Texto: `.t-numero-p`, `.t-rotulo`

## Ações e tarefa

### Botão

Ação em um toque, sempre com 44 px de altura. Primário: a ação principal, em cobre; um único Primário por contexto (tela, cartão, modal ou folha). Secundário: ação alternativa ao lado do Primário (Pausar, Editar). Texto: ação de baixa ênfase ou de saída (Adiar, Cancelar) e ações dentro de linha. Perigo: ação destrutiva que pede confirmação (Excluir). Carregando troca o ícone pelo anel de progresso e mantém o rótulo. Desabilitado sempre vem com o motivo escrito ao lado.

24 variante(s) · tamanho padrão 100 × 44 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | Confirmar |
| Mostrar ícone | boolean | sim / não | false |
| Ícone | instance_swap | componente | Ícone/mais |
| Tipo | variant | Primário · Secundário · Texto · Perigo | Primário |
| Estado | variant | Padrão · Hover · Foco · Ativo · Desabilitado · Carregando | Padrão |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-16`, `--espaco-8`, `--estado-perigo`, `--estado-perigo-sutil`, `--foco-anel`, `--fundo-app`, `--fundo-superficie-2`, `--marca-acento`, `--marca-acento-hover`, `--marca-acento-pressionado`, `--marca-sobre-acento`, `--raio-md`, `--tamanho-alvo`, `--texto-1`, `--texto-3`, `--traco-fino`, `--traco-fio`

Texto: `.t-rotulo`

Efeito: Foco

### Tarefa/Linha

Linha de tarefa presa ao fio, sem caixa. O nó é a caixa de marcar (alvo de 44 × 44). Altura: 44 px no desktop e 48 px no celular; 56 px com a linha de contexto. Empilhe com intervalo zero para o fio emendar; na primeira linha do grupo use Calha Fio=Início e na última, Fio=Fim. Atraso vem em ícone + texto, nunca só em cor. No celular as ações ficam no deslizar e no menu da linha; a variante Hover vale como toque.

12 variante(s) · tamanho padrão 700 × 56 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Título | text | texto | Revisar lista 3 de Cálculo II |
| Número | text | texto | 03 |
| Hora | text | texto | 14:30 |
| Motivo | text | texto | vence hoje |
| Atraso | text | texto | há 2 dias |
| Fração | text | texto | 2 de 5 |
| Mostrar contexto | boolean | sim / não | true |
| Mostrar número | boolean | sim / não | true |
| Mostrar subtarefas | boolean | sim / não | false |
| Estado | variant | Próxima · Agora · Feita · Atrasada · Hover · Foco | Próxima |
| Plataforma | variant | Desktop · Celular | Desktop |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--espaco-16`, `--espaco-2`, `--espaco-4`, `--espaco-8`, `--estado-perigo`, `--foco-anel`, `--fundo-app`, `--fundo-superficie-2`, `--marca-acento`, `--raio-lg`, `--raio-md`, `--raio-sm`, `--tamanho-alvo`, `--tamanho-linha-celular`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fio`

Texto: `.t-corpo-forte`, `.t-corpo-forte-riscado`, `.t-corpo-pequeno`, `.t-numero-p`, `.t-rotulo`

### Tarefa/Feitas

As tarefas concluídas do dia, recolhidas numa linha no fim de "Para hoje", para o próximo item pendente ficar logo abaixo do cartão Agora. Recolhida: presa ao fio com o nó feito (Fio=Fim), 44 px no desktop e 48 no celular; a linha inteira é o botão de expandir (aria-expanded), com seta e texto. Aberta: as feitas riscadas, sem número, com "feita 08:40" à direita, e o fio termina na última. As pendentes acima são numeradas a partir de 01.

12 variante(s) · tamanho padrão 700 × 44 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | 2 feitas |
| Aberto | variant | Não · Sim | Não |
| Estado | variant | Padrão · Hover · Foco | Padrão |
| Plataforma | variant | Desktop · Celular | Desktop |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--espaco-4`, `--espaco-8`, `--foco-anel`, `--fundo-app`, `--fundo-superficie-2`, `--raio-lg`, `--raio-md`, `--raio-sm`, `--tamanho-alvo`, `--tamanho-linha-celular`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fio`

Texto: `.t-corpo-forte-riscado`, `.t-corpo-pequeno`, `.t-numero-p`, `.t-rotulo-medio`

### Agora/Cartão

O único cartão de fato da tela Hoje: um por tela. Leva o único nó cobre da tela, o tempo restante em mono e a ação principal (Concluir). Superfície com borda de 1 px, sem sombra. A lista abaixo recua 16 px (12 no celular) para o fio passar pelo centro do nó.

2 variante(s) · tamanho padrão 700 × 186 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Título | text | texto | Revisar lista 3 de Cálculo II |
| Tempo | text | texto | 24:10 |
| Motivo | text | texto | vence hoje |
| Fração | text | texto | 2 de 5 |
| Mostrar subtarefas | boolean | sim / não | true |
| Plataforma | variant | Desktop · Celular | Desktop |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-16`, `--espaco-2`, `--espaco-20`, `--espaco-4`, `--espaco-8`, `--fundo-superficie`, `--marca-acento`, `--marca-sobre-acento`, `--raio-lg`, `--raio-md`, `--raio-sm`, `--tamanho-alvo`, `--tamanho-linha-celular`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`, `--traco-fio`

Texto: `.t-corpo-pequeno`, `.t-legenda`, `.t-numero-g`, `.t-numero-p`, `.t-rotulo`, `.t-titulo`

## Formulário e ações

### Botão/Ícone

Botão só com ícone, 44 × 44. Sempre com nome acessível: dica ao passar o ponteiro e ao focar, e rótulo para leitor de tela. Primário só na ação principal do contexto; Secundário para ações frequentes; Texto em barras de ferramentas e no menu da linha (mais-opções). Troque o ícone pela propriedade Ícone: a cor acompanha a troca.

15 variante(s) · tamanho padrão 44 × 44 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Ícone | instance_swap | componente | Ícone/mais |
| Tipo | variant | Primário · Secundário · Texto | Primário |
| Estado | variant | Padrão · Hover · Foco · Ativo · Desabilitado | Padrão |

Tokens: `--borda-forte`, `--borda-sutil`, `--foco-anel`, `--fundo-app`, `--fundo-superficie-2`, `--marca-acento`, `--marca-acento-hover`, `--marca-acento-pressionado`, `--marca-sobre-acento`, `--raio-lg`, `--raio-md`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`, `--traco-fio`

Efeito: Foco

### Botão/Captura

O + de captura, em toda tela. Desktop: 44 × 44 ao lado do campo "Buscar ou capturar" (Ctrl K). Celular: círculo de 56 no centro da barra inferior, subindo 8 px sobre o fio, com sombra Flutuante. Toque abre a folha de captura com o campo em foco e o microfone visível; toque longo vai direto para a voz. Rótulo acessível: "Capturar".

8 variante(s) · tamanho padrão 44 × 44 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Plataforma | variant | Desktop · Celular | Desktop |
| Estado | variant | Padrão · Hover · Foco · Ativo | Padrão |

Tokens: `--foco-anel`, `--fundo-app`, `--marca-acento`, `--marca-acento-hover`, `--marca-acento-pressionado`, `--marca-sobre-acento`, `--raio-md`, `--raio-total`, `--sombra-flutuante`, `--tamanho-alvo`, `--traco-fio`

Efeito: Flutuante, Foco

### Tecla

Tecla de atalho em mono, uma por tecla, com 4 px entre elas (Ctrl K). Aparece no campo de busca, em menus, dicas e na paleta de comandos. O atalho nunca é o único caminho para uma ação.

1 variante(s) · tamanho padrão 42 × 20 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Tecla | text | texto | Ctrl |

Tokens: `--borda-forte`, `--espaco-4`, `--fundo-superficie`, `--raio-sm`, `--texto-2`, `--traco-fino`

Texto: `.t-numero-p`

### Menu/Item

Item de menu, select e menu da linha: 44 px. Selecionado = visto à direita + peso 600, sem cor. Atalho em mono à direita, opcional. Para ações destrutivas use Menu/Item perigo, sempre por último e depois de um separador.

5 variante(s) · tamanho padrão 232 × 44 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | Editar |
| Atalho | text | texto | Ctrl E |
| Mostrar ícone | boolean | sim / não | true |
| Mostrar atalho | boolean | sim / não | false |
| Ícone | instance_swap | componente | Ícone/lapis |
| Estado | variant | Padrão · Hover · Foco · Selecionado · Desabilitado | Padrão |

Tokens: `--borda-sutil`, `--espaco-12`, `--foco-anel`, `--raio-md`, `--raio-sm`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fio`

Texto: `.t-corpo`, `.t-numero-p`, `.t-rotulo`

### Menu/Item perigo

Ação destrutiva em menu (Excluir, Remover). Cor de perigo + ícone de lixeira; a ação pede confirmação ou oferece Desfazer.

4 variante(s) · tamanho padrão 232 × 44 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | Excluir |
| Mostrar ícone | boolean | sim / não | true |
| Ícone | instance_swap | componente | Ícone/lixeira |
| Estado | variant | Padrão · Hover · Foco · Desabilitado | Padrão |

Tokens: `--borda-sutil`, `--espaco-12`, `--estado-perigo`, `--foco-anel`, `--raio-md`, `--raio-sm`, `--tamanho-alvo`, `--texto-3`, `--traco-fio`

Texto: `.t-corpo`

### Menu

Menu flutuante (menu da linha, mais-opções). Superfície 2, borda forte e sombra Flutuante. Itens de 44 px; a ação destrutiva vai por último, depois de um separador. Fecha com Esc e devolve o foco a quem abriu.

1 variante(s) · tamanho padrão 240 × 195 px

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--espaco-4`, `--estado-perigo`, `--fundo-superficie-2`, `--raio-md`, `--raio-sm`, `--sombra-flutuante`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`

Texto: `.t-corpo`, `.t-numero-p`

Efeito: Flutuante

### Campo/Texto

Campo de texto com rótulo sempre visível acima (nunca só o exemplo). Caixa de 44 px no desktop e 48 no celular, borda forte de 1 px. Erro: borda de 2 px + ícone + mensagem que diz como corrigir; não depende só da cor. Exemplo em texto 3, valor em texto 1.

12 variante(s) · tamanho padrão 320 × 98 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | E-mail |
| Exemplo | text | texto | voce@exemplo.com |
| Valor | text | texto | ana.souza@email.com |
| Ajuda | text | texto | Usamos só para avisos da conta. |
| Mensagem de erro | text | texto | Confira o formato: nome@dominio.com |
| Mostrar rótulo | boolean | sim / não | true |
| Mostrar ajuda | boolean | sim / não | true |
| Mostrar ícone | boolean | sim / não | false |
| Ícone | instance_swap | componente | Ícone/busca |
| Estado | variant | Padrão · Hover · Foco · Preenchido · Erro · Desabilitado | Padrão |
| Plataforma | variant | Desktop · Celular | Desktop |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--espaco-4`, `--espaco-8`, `--estado-perigo`, `--foco-anel`, `--fundo-app`, `--fundo-superficie`, `--fundo-superficie-2`, `--raio-md`, `--tamanho-alvo`, `--tamanho-linha-celular`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`, `--traco-fio`

Texto: `.t-corpo`, `.t-corpo-pequeno`, `.t-rotulo-medio`

Efeito: Foco

### Campo/Select

Escolha de uma opção numa lista curta. Aberto: lista flutuante logo abaixo, com a opção atual marcada por visto e peso 600. No celular abre uma folha inferior com linhas de 48 px. Mais de 10 opções: use busca dentro da lista.

5 variante(s) · tamanho padrão 320 × 72 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | Disciplina |
| Valor | text | texto | Cálculo II |
| Mostrar rótulo | boolean | sim / não | true |
| Estado | variant | Padrão · Hover · Foco · Aberto · Desabilitado | Padrão |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--espaco-4`, `--espaco-8`, `--foco-anel`, `--fundo-app`, `--fundo-superficie`, `--fundo-superficie-2`, `--raio-md`, `--raio-sm`, `--sombra-flutuante`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`

Texto: `.t-corpo`, `.t-numero-p`, `.t-rotulo`, `.t-rotulo-medio`

Efeito: Flutuante, Foco

### Checkbox

Marcação independente. Caixa de 20 dentro de uma linha de 44 (o rótulo também marca). Marcado = caixa cheia em texto 1 com visto; Misto = traço, para "alguns marcados" em listas. Sem cobre: marcado não é ação principal. Para tarefas, use o Nó da linha de tarefa.

12 variante(s) · tamanho padrão 192 × 44 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | Lembrar deste aparelho |
| Mostrar rótulo | boolean | sim / não | true |
| Marcado | variant | Não · Sim · Misto | Não |
| Estado | variant | Padrão · Hover · Foco · Desabilitado | Padrão |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--foco-anel`, `--fundo-app`, `--fundo-superficie-2`, `--raio-md`, `--raio-sm`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fio`

Texto: `.t-corpo`

Efeito: Foco

### Rádio

Uma escolha entre opções que se excluem (2 a 5). Círculo de 20 numa linha de 44; selecionado = anel e ponto em texto 1. Usado no bloco "Precisa da sua decisão" da proposta do assistente.

8 variante(s) · tamanho padrão 169 × 44 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | Mover só esta tarefa |
| Mostrar rótulo | boolean | sim / não | true |
| Selecionado | variant | Não · Sim | Não |
| Estado | variant | Padrão · Hover · Foco · Desabilitado | Padrão |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--foco-anel`, `--fundo-superficie-2`, `--raio-total`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fio`

Texto: `.t-corpo`

### Toggle

Liga e desliga com efeito imediato (módulos, avisos, tema). Rótulo à esquerda, trilho de 40 × 24 à direita, linha de 44. Ligado = trilho cheio em texto 1 e botão à direita: posição e preenchimento, nunca só cor. Se a mudança precisa de Salvar, use Checkbox.

8 variante(s) · tamanho padrão 320 × 44 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | Avisos no celular |
| Mostrar rótulo | boolean | sim / não | true |
| Ligado | variant | Não · Sim | Não |
| Estado | variant | Padrão · Hover · Foco · Desabilitado | Padrão |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--espaco-4`, `--foco-anel`, `--fundo-app`, `--fundo-superficie-2`, `--raio-total`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fio`

Texto: `.t-corpo`

Efeito: Foco

### Chip

Filtro e escolha de tipo (filtros de Tarefas, tipos na captura: tarefa, nota, gasto, evento). Pílula de 32 dentro de alvo de 44. Selecionado = superfície 2, visto e peso 600, sem cor. Contagem em mono, opcional.

8 variante(s) · tamanho padrão 67 × 44 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | Tarefa |
| Contagem | text | texto | 12 |
| Mostrar ícone | boolean | sim / não | false |
| Mostrar contagem | boolean | sim / não | false |
| Ícone | instance_swap | componente | Ícone/nota |
| Selecionado | variant | Não · Sim | Não |
| Estado | variant | Padrão · Hover · Foco · Desabilitado | Padrão |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--espaco-4`, `--foco-anel`, `--fundo-app`, `--fundo-superficie`, `--fundo-superficie-2`, `--raio-total`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`, `--traco-fio`

Texto: `.t-numero-p`, `.t-rotulo`, `.t-rotulo-medio`

Efeito: Foco

### Tag

Etiqueta de estado, não clicável, 24 px. Cada tom tem ícone de forma própria (triângulo = alerta, octógono = perigo, círculo com visto = sucesso, círculo com i = info) e o texto diz o estado. Fundo tingido só aqui e em avisos, nunca em linha de lista.

5 variante(s) · tamanho padrão 73 × 24 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | Status |
| Tom | variant | Neutro · Sucesso · Alerta · Perigo · Info | Neutro |

Tokens: `--espaco-4`, `--espaco-8`, `--estado-alerta`, `--estado-alerta-sutil`, `--estado-info`, `--estado-info-sutil`, `--estado-perigo`, `--estado-perigo-sutil`, `--estado-sucesso`, `--estado-sucesso-sutil`, `--fundo-superficie-2`, `--raio-sm`, `--texto-2`

Texto: `.t-legenda`

### Prioridade

Prioridade em barras (1, 2 ou 3 cheias) + o nome do nível. Só Urgente usa cor de perigo, e troca as barras pelo triângulo de alerta. O nome do nível sempre aparece.

4 variante(s) · tamanho padrão 52 × 24 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Nível | variant | Baixa · Média · Alta · Urgente | Baixa |

Tokens: `--borda-forte`, `--espaco-2`, `--espaco-4`, `--estado-perigo`, `--raio-xs`, `--texto-2`

Texto: `.t-corpo-pequeno`

### Avatar

Pessoa ou cliente: iniciais em neutro (sem cor por pessoa) ou ícone quando não há nome. 24 em listas densas, 32 em linhas, 44 em fichas e no cabeçalho. Foto, quando houver, entra como preenchimento de imagem.

6 variante(s) · tamanho padrão 24 × 24 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Iniciais | text | texto | AP |
| Tipo | variant | Iniciais · Ícone | Iniciais |
| Tamanho | variant | 24 · 32 · 44 | 24 |

Tokens: `--borda-sutil`, `--fundo-superficie-2`, `--raio-total`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--traco-fino`

Texto: `.t-legenda`, `.t-rotulo`, `.t-subtitulo`

### Segmentado/Item

Item do Segmentado. 40 px dentro do contêiner de 44: a área de toque inclui o respiro de 2 px. Selecionado = fundo do app, borda forte e peso 600.

8 variante(s) · tamanho padrão 85 × 40 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | Semana |
| Selecionado | variant | Não · Sim | Não |
| Estado | variant | Padrão · Hover · Foco · Desabilitado | Padrão |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-16`, `--foco-anel`, `--fundo-app`, `--raio-md`, `--raio-sm`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`, `--traco-fio`

Texto: `.t-rotulo`, `.t-rotulo-medio`

Efeito: Foco

### Segmentado

Troca de vista no mesmo conteúdo, 2 a 4 opções (Dia, Semana, Mês). Para trocar de conteúdo, use Abas. Setas do teclado movem a seleção.

1 variante(s) · tamanho padrão 209 × 44 px

Tokens: `--borda-forte`, `--espaco-16`, `--espaco-2`, `--fundo-app`, `--fundo-superficie-2`, `--raio-md`, `--raio-sm`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--traco-fino`

Texto: `.t-rotulo`, `.t-rotulo-medio`

### Abas/Item

Aba de 44 px. Selecionada = peso 600 e traço de 2 px em texto 1 embaixo (forma e peso, nunca cobre). Contagem em mono, opcional.

8 variante(s) · tamanho padrão 73 × 44 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | Kanban |
| Contagem | text | texto | 12 |
| Mostrar contagem | boolean | sim / não | false |
| Selecionada | variant | Não · Sim | Não |
| Estado | variant | Padrão · Hover · Foco · Desabilitado | Padrão |

Tokens: `--espaco-12`, `--espaco-8`, `--foco-anel`, `--fundo-superficie`, `--raio-sm`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fio`

Texto: `.t-numero-p`, `.t-rotulo`, `.t-rotulo-medio`

### Abas

Troca de conteúdo dentro de um módulo (Tarefas: Hoje, Kanban, Calendário, Lista). Fio de 1 px sob a barra; a aba ativa leva o traço de 2 px. Com mais abas que a largura, a barra rola na horizontal.

1 variante(s) · tamanho padrão 640 × 45 px

Tokens: `--borda-sutil`, `--espaco-12`, `--espaco-4`, `--espaco-8`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`, `--traco-fio`

Texto: `.t-numero-p`, `.t-rotulo`, `.t-rotulo-medio`

## Listas, progresso e retorno

### Lista/Linha

Linha de lista sem sequência (Clientes, Notas, Configurações, folha Mais). 44 px no desktop e 48 no celular; 56 com descrição. Selecionada (lista e detalhe lado a lado) = superfície 2 + contorno em borda forte. Valor em mono à direita. Listas com ordem ou horário usam Tarefa/Linha, com o fio.

10 variante(s) · tamanho padrão 700 × 56 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Título | text | texto | Ana Paula Ribeiro |
| Descrição | text | texto | Cliente · 3 projetos ativos |
| Valor | text | texto | R$ 1.240,00 |
| Mostrar ícone | boolean | sim / não | true |
| Mostrar descrição | boolean | sim / não | true |
| Mostrar valor | boolean | sim / não | true |
| Mostrar seta | boolean | sim / não | true |
| Ícone | instance_swap | componente | Ícone/pessoa |
| Estado | variant | Padrão · Hover · Foco · Selecionada · Desabilitada | Padrão |
| Plataforma | variant | Desktop · Celular | Desktop |

Tokens: `--borda-forte`, `--espaco-12`, `--espaco-8`, `--foco-anel`, `--fundo-superficie`, `--fundo-superficie-2`, `--raio-lg`, `--raio-md`, `--tamanho-alvo`, `--tamanho-linha-celular`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`, `--traco-fio`

Texto: `.t-corpo-forte`, `.t-corpo-pequeno`, `.t-numero-p`

### Tabela/Cabeçalho

Cabeçalho de tabela: Legenda em texto 3, sem caixa alta; números alinhados à direita como as células. Edite os títulos direto na instância.

1 variante(s) · tamanho padrão 700 × 32 px

Tokens: `--borda-sutil`, `--espaco-12`, `--espaco-16`, `--tamanho-linha-tabela`, `--texto-3`, `--traco-fino`

Texto: `.t-legenda`

### Tabela/Linha

Linha de tabela (Finanças, Investimentos, CRM). Leitura: 32 px. Clicável: 44 px, com Hover e Foco. Números e datas em mono, valores à direita; sinal escrito (− R$ 45,00, + R$ 2.300,00), sem cor para entrada ou saída.

4 variante(s) · tamanho padrão 700 × 32 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Data | text | texto | 17/11 |
| Descrição | text | texto | Mercado Bom Preço |
| Categoria | text | texto | Alimentação |
| Valor | text | texto | − R$ 45,00 |
| Tipo | variant | Leitura · Clicável | Leitura |
| Estado | variant | Padrão · Hover · Foco | Padrão |

Tokens: `--borda-sutil`, `--espaco-12`, `--espaco-16`, `--foco-anel`, `--fundo-superficie`, `--raio-sm`, `--tamanho-alvo`, `--tamanho-linha-tabela`, `--texto-1`, `--texto-2`, `--traco-fino`, `--traco-fio`

Texto: `.t-corpo`, `.t-corpo-pequeno`, `.t-numero-p`

### Tabela/Total

Linha de total: fio de 1 px em borda forte em cima, rótulo em peso 600 e valor em Número/M à direita.

1 variante(s) · tamanho padrão 700 × 44 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | Total do mês |
| Valor | text | texto | − R$ 1.240,00 |

Tokens: `--borda-forte`, `--espaco-12`, `--espaco-16`, `--tamanho-alvo`, `--texto-1`, `--traco-fino`

Texto: `.t-numero-m`, `.t-rotulo`

### Progresso/Barra

Progresso com meta (envelope de gastos, horas de estudo). A fração em mono vem sempre escrita acima do trilho de 4 px. Perto do limite e Acima do limite somam ícone + mensagem; a cor só reforça. Fração e mensagem são texto da variante: edite direto na instância.

7 variante(s) · tamanho padrão 320 × 30 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | Mercado |
| Estado | variant | Normal · Perto do limite · Acima do limite | Normal |
| Valor | variant | 0 · 25 · 50 · 75 · 100 · 90 | 0 |

Tokens: `--borda-sutil`, `--espaco-4`, `--espaco-8`, `--estado-alerta`, `--estado-perigo`, `--raio-total`, `--texto-1`, `--texto-2`

Texto: `.t-corpo-pequeno`, `.t-numero-p`

### Progresso/Anel

Progresso sem meta de valor (subtarefas, etapas): anel ao lado da fração em mono, sempre escrita. 16 px em linhas, 24 em cartões. A fração é texto da variante: edite direto na instância.

10 variante(s) · tamanho padrão 71 × 18 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Mostrar fração | boolean | sim / não | true |
| Tamanho | variant | 16 · 24 | 16 |
| Valor | variant | 0 · 25 · 50 · 75 · 100 | 0 |

Tokens: `--borda-sutil`, `--espaco-8`, `--texto-1`, `--texto-2`

Texto: `.t-numero-m`, `.t-numero-p`

### Skeleton

Carregando: formas em superfície 2, sem brilho, sem gradiente. Só aparece depois de 300 ms; com movimento reduzido fica parado. O leitor de tela anuncia "Carregando". Passou de 10 s: mostre o Estado vazio de erro.

3 variante(s) · tamanho padrão 700 × 56 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Tipo | variant | Linha de tarefa · Texto · Cartão | Linha de tarefa |

Tokens: `--borda-sutil`, `--espaco-12`, `--espaco-16`, `--espaco-8`, `--fundo-superficie`, `--fundo-superficie-2`, `--raio-lg`, `--raio-xs`, `--traco-fino`

### Estado vazio

Tela ou área sem conteúdo. Sempre diz o que aconteceu e o próximo passo, com uma ação. Vazio usa o fio tracejado (ainda não aconteceu); Tudo concluído, o nó feito. Os textos são da variante: edite direto na instância.

4 variante(s) · tamanho padrão 480 × 264 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Tipo | variant | Vazio · Sem resultados · Erro · Tudo concluído | Vazio |

Tokens: `--borda-forte`, `--espaco-16`, `--espaco-32`, `--espaco-8`, `--estado-perigo`, `--fundo-app`, `--marca-acento`, `--marca-sobre-acento`, `--raio-md`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--traco-fino`, `--traco-fio`

Texto: `.t-corpo`, `.t-rotulo`, `.t-subtitulo`

### Aviso

Faixa de aviso dentro da página (integração caiu, importação, backup). Único lugar, com a Tag, onde o fundo tingido de estado aparece. Ícone de forma própria + título que diz o fato + texto com a consequência. Os textos são da variante: edite direto na instância.

4 variante(s) · tamanho padrão 700 × 74 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Tom | variant | Info · Sucesso · Alerta · Perigo | Info |

Tokens: `--espaco-12`, `--espaco-16`, `--espaco-4`, `--espaco-8`, `--estado-alerta`, `--estado-alerta-sutil`, `--estado-info`, `--estado-info-sutil`, `--estado-perigo`, `--estado-perigo-sutil`, `--estado-sucesso`, `--estado-sucesso-sutil`, `--raio-md`, `--tamanho-alvo`, `--texto-1`, `--texto-2`

Texto: `.t-corpo-pequeno`, `.t-rotulo`

### Toast

Confirmação curta de algo que já aconteceu, com Desfazer quando der. Fica 6 s (10 s com ação) e pausa com ponteiro ou foco; nunca some com erro. Desktop: canto inferior esquerdo; celular: acima da barra inferior, largura total. Mensagem é texto da variante: edite direto na instância.

4 variante(s) · tamanho padrão 440 × 54 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Tom | variant | Neutro · Sucesso · Alerta · Perigo | Neutro |

Tokens: `--borda-forte`, `--espaco-16`, `--espaco-4`, `--espaco-8`, `--estado-alerta`, `--estado-perigo`, `--estado-sucesso`, `--fundo-superficie-2`, `--raio-md`, `--sombra-flutuante`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--traco-fino`

Texto: `.t-corpo`, `.t-rotulo`

Efeito: Flutuante

### Dica

Nome de botões só com ícone e da sidebar recolhida. Aparece ao passar o ponteiro (500 ms) e ao focar; some com Esc. Nunca guarda informação que não esteja em outro lugar.

2 variante(s) · tamanho padrão 68 × 26 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Texto | text | texto | Capturar |
| Atalho | variant | Não · Sim | Não |

Tokens: `--borda-forte`, `--espaco-4`, `--espaco-8`, `--fundo-superficie`, `--fundo-superficie-2`, `--raio-sm`, `--sombra-flutuante`, `--texto-1`, `--texto-2`, `--traco-fino`

Texto: `.t-legenda`, `.t-numero-p`

Efeito: Flutuante

## Assistente

### IA/Alteração

Uma linha do diff da proposta, presa ao fio. Proposta: fio e nó tracejados (ainda não aconteceu), com o glifo do tipo em mono (+ criada, → movida, ~ alterada, − removida); o antes vem riscado em texto 3 e o depois em texto 1, valores em mono. Aplicada: fio contínuo, nó feito e Desfazer. Desligue Fio acima na primeira linha e Fio abaixo na última. O detalhe é texto da variante: edite direto na instância.

8 variante(s) · tamanho padrão 600 × 58 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Título | text | texto | Reunião de alinhamento com a Ana |
| Fio acima | boolean | sim / não | true |
| Fio abaixo | boolean | sim / não | true |
| Tipo | variant | Criada · Movida · Alterada · Removida | Criada |
| Estado | variant | Proposta · Aplicada | Proposta |

Tokens: `--borda-forte`, `--espaco-16`, `--espaco-2`, `--espaco-8`, `--fundo-app`, `--raio-md`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fio`

Texto: `.t-corpo-forte`, `.t-corpo-forte-riscado`, `.t-corpo-pequeno`, `.t-numero-p`, `.t-numero-p-riscado`, `.t-rotulo`

### IA/Proposta

Cartão de proposta do assistente: documento, não bolha. Único contêiner com contorno inteiro em borda forte, para "pendente de você" se reconhecer de longe; depois de aplicada, a borda cai para sutil. Ordem: cabeçalho com número e resumo em mono, pedido citado, frase de resumo, o diff no fio tracejado, decisão (se houver), a garantia escrita e o rodapé. Com decisão aberta, Confirmar fica desabilitado com o motivo ao lado. Celular: Confirmar e Editar lado a lado em 48 px, Cancelar abaixo. Os textos são da variante: edite direto na instância.

8 variante(s) · tamanho padrão 640 × 454 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Estado | variant | Pendente · Com decisão · Aplicada · Erro | Pendente |
| Plataforma | variant | Desktop · Celular | Desktop |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--espaco-16`, `--espaco-2`, `--espaco-20`, `--espaco-4`, `--espaco-8`, `--estado-perigo`, `--estado-perigo-sutil`, `--fundo-app`, `--fundo-superficie`, `--fundo-superficie-2`, `--marca-acento`, `--marca-sobre-acento`, `--raio-lg`, `--raio-md`, `--raio-total`, `--tamanho-alvo`, `--tamanho-linha-celular`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`, `--traco-fio`

Texto: `.t-corpo`, `.t-corpo-forte`, `.t-corpo-pequeno`, `.t-legenda`, `.t-numero-p`, `.t-numero-p-riscado`, `.t-rotulo`, `.t-subtitulo`

### IA/Mensagem

Conversa com o assistente. Você: bolha em superfície 2, alinhada à direita, até 400 px; anexo e voz mostram o arquivo ou a duração, e a voz diz onde foi transcrita. Assistente: sem bolha, texto corrido com o ícone do nó; ações que mudam dados nunca vêm na mensagem, vêm no IA/Proposta logo abaixo. Pensando: anel girando (parado com movimento reduzido). Os textos são da variante: edite direto na instância.

6 variante(s) · tamanho padrão 400 × 68 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Autor | variant | Você · Assistente | Você |
| Tipo | variant | Texto · Anexo · Voz · Pensando · Erro | Texto |

Tokens: `--borda-sutil`, `--espaco-12`, `--espaco-16`, `--espaco-4`, `--espaco-8`, `--estado-perigo`, `--fundo-superficie`, `--fundo-superficie-2`, `--raio-lg`, `--raio-md`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`

Texto: `.t-corpo`, `.t-corpo-forte`, `.t-corpo-pequeno`, `.t-legenda`, `.t-numero-p`, `.t-rotulo`

### IA/Campo

Campo do assistente: anexar (PDF, imagem), escrever, falar e enviar. O microfone fica sempre visível: a voz nunca depende só de gesto. Enviar só ativa com texto ou anexo. Gravando: rótulo com ícone + tempo em mono e a transcrição ao vivo; Concluir envia, o x descarta. Botões de 44 no desktop e 48 no celular. Os textos são da variante: edite direto na instância.

12 variante(s) · tamanho padrão 640 × 54 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Estado | variant | Vazio · Foco · Digitando · Com anexo · Gravando · Desabilitado | Vazio |
| Plataforma | variant | Desktop · Celular | Desktop |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--espaco-2`, `--espaco-4`, `--espaco-8`, `--estado-perigo`, `--foco-anel`, `--fundo-app`, `--fundo-superficie`, `--fundo-superficie-2`, `--marca-acento`, `--marca-sobre-acento`, `--raio-lg`, `--raio-md`, `--tamanho-alvo`, `--tamanho-linha-celular`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`

Texto: `.t-corpo`, `.t-corpo-pequeno`, `.t-numero-p`, `.t-rotulo`

Efeito: Foco

### Comando/Item

Linha da paleta de comandos: 44 px. Resultado: ícone do módulo, título e contexto. Ação: verbo no infinitivo e atalho, se houver. Ativo (setas do teclado ou ponteiro) = fundo + peso 600 + Enter à direita. Título e contexto são texto da variante: edite direto na instância.

4 variante(s) · tamanho padrão 632 × 44 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Tipo | variant | Resultado · Ação | Resultado |
| Estado | variant | Padrão · Ativo | Padrão |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--espaco-4`, `--espaco-8`, `--fundo-superficie`, `--raio-sm`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--traco-fino`

Texto: `.t-corpo`, `.t-corpo-pequeno`, `.t-numero-p`, `.t-rotulo`

### Comando/Paleta

Paleta Ctrl K: busca em todos os módulos ativos e captura sem sair da tela. Sem texto: ações rápidas e recentes. Com texto: resultados agrupados por módulo, com a contagem em mono, e por último perguntar ao assistente. Sem resultados: oferece criar com o próprio texto. Setas movem, Enter abre, Esc fecha e devolve o foco. No celular é a busca no topo da folha Mais.

3 variante(s) · tamanho padrão 640 × 476 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Estado | variant | Sugestões · Resultados · Sem resultados | Sugestões |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--espaco-16`, `--espaco-24`, `--espaco-4`, `--espaco-8`, `--fundo-superficie`, `--fundo-superficie-2`, `--raio-lg`, `--raio-sm`, `--sombra-flutuante`, `--tamanho-alvo`, `--tamanho-linha-celular`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`

Texto: `.t-corpo`, `.t-corpo-pequeno`, `.t-legenda`, `.t-numero-p`, `.t-rotulo`

Efeito: Flutuante

## Navegação e contêineres

### Nav/Item

Item da sidebar: 44 px. O trilho de 12 px leva o fio da navegação; empilhe sem intervalo para o fio correr contínuo. Ativo = nó cobre no fio + fundo de acento sutil + peso 600 (forma, fundo e peso, nunca só cor). Recolhido: só o ícone, com o nome na Dica ao passar o ponteiro e ao focar. Contagem em mono, opcional.

8 variante(s) · tamanho padrão 236 × 44 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | Tarefas |
| Contagem | text | texto | 12 |
| Mostrar contagem | boolean | sim / não | false |
| Ícone | instance_swap | componente | Ícone/lista |
| Estado | variant | Padrão · Hover · Foco · Ativo | Padrão |
| Modo | variant | Expandido · Recolhido | Expandido |

Tokens: `--borda-sutil`, `--espaco-12`, `--espaco-4`, `--foco-anel`, `--fundo-superficie`, `--marca-acento`, `--marca-acento-sutil`, `--raio-lg`, `--raio-md`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fio`

Texto: `.t-numero-p`, `.t-rotulo`, `.t-rotulo-medio`

### Nav/Grupo

Cabeçalho de grupo da sidebar com 15 módulos (Pessoal, Profissional): rótulo em caixa normal, contagem em mono e seta. Recolhe e expande o grupo; o estado fica salvo por pessoa.

6 variante(s) · tamanho padrão 236 × 44 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | Pessoal |
| Contagem | text | texto | 9 |
| Aberto | variant | Sim · Não | Sim |
| Estado | variant | Padrão · Hover · Foco | Padrão |

Tokens: `--borda-sutil`, `--espaco-12`, `--espaco-4`, `--espaco-8`, `--foco-anel`, `--fundo-superficie`, `--raio-lg`, `--raio-md`, `--tamanho-alvo`, `--texto-2`, `--texto-3`, `--traco-fio`

Texto: `.t-numero-p`, `.t-rotulo-medio`

### Nav/Lateral

Sidebar do desktop, 248 px (64 recolhida), no fundo do app e separada por fio. Topo fixo: marca, + de captura, Buscar ou capturar (Ctrl K), Hoje e Assistente. Miolo rola sozinho entre topo e rodapé fixos. Com 3 módulos: lista única e o convite "Ligar módulos". Com 15: grupos Profissional e Pessoal, recolhíveis, com contagem em mono. Rodapé fixo: Alertas com contador, Configurações e Recolher. O fio corre contínuo pela borda esquerda da navegação; o módulo ativo é o nó cobre.

4 variante(s) · tamanho padrão 248 × 900 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Módulos | variant | 3 · 15 | 3 |
| Modo | variant | Expandido · Recolhido | Expandido |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--espaco-4`, `--espaco-8`, `--fundo-app`, `--fundo-superficie`, `--marca-acento`, `--marca-acento-sutil`, `--marca-sobre-acento`, `--raio-md`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`

Texto: `.t-corpo`, `.t-numero-p`, `.t-rotulo`, `.t-rotulo-medio`, `.t-titulo`

### Nav/Destino

Destino da barra inferior: coluna de 78 × 64 com rótulo sempre visível em 12 px. Ativo = nó cobre de 6 px sobre o fio da barra, ícone com traço mais forte e rótulo em peso 600.

3 variante(s) · tamanho padrão 78 × 64 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Rótulo | text | texto | Hoje |
| Ícone | instance_swap | componente | Ícone/casa |
| Estado | variant | Padrão · Ativo · Foco | Padrão |

Tokens: `--espaco-12`, `--espaco-4`, `--foco-anel`, `--marca-acento`, `--raio-sm`, `--texto-1`, `--texto-2`, `--traco-fio`

Texto: `.t-legenda`, `.t-legenda-forte`

### Nav/Barra inferior

Barra inferior do celular: 64 px + área segura, cinco colunas de 78 px: Hoje, um destino fixável (padrão: Agenda), o + central, Assistente e Mais. A borda de cima é o fio; o + é o nó que o interrompe: círculo cobre de 56 que sobe 8 px, com 4 px de folga no fundo do app. Toque no + abre a folha de captura; toque longo vai para a voz.

4 variante(s) · tamanho padrão 390 × 98 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Ativo | variant | Hoje · Agenda · Assistente · Mais | Hoje |

Tokens: `--borda-forte`, `--espaco-12`, `--espaco-4`, `--fundo-app`, `--marca-acento`, `--marca-sobre-acento`, `--raio-total`, `--sombra-flutuante`, `--texto-1`, `--texto-2`, `--traco-fino`, `--traco-fio`

Texto: `.t-legenda`, `.t-legenda-forte`

Efeito: Flutuante

### Cabeçalho/Página

Cabeçalho de página. Desktop raiz: o único título Display da tela + fólio em mono, e as ações do contexto à direita (um Primário no máximo). Interna: Voltar, caminho e título. Celular: título em 22 px; na raiz, busca e o sino de Alertas com contador em mono. Os textos são da variante: edite direto na instância.

4 variante(s) · tamanho padrão 1192 × 102 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Plataforma | variant | Desktop · Celular | Desktop |
| Tipo | variant | Raiz · Interna | Raiz |

Tokens: `--borda-forte`, `--espaco-12`, `--espaco-16`, `--espaco-24`, `--espaco-32`, `--espaco-4`, `--espaco-8`, `--marca-acento`, `--marca-sobre-acento`, `--raio-md`, `--tamanho-alvo`, `--tamanho-linha-celular`, `--texto-1`, `--texto-2`, `--traco-fino`

Texto: `.t-corpo-pequeno`, `.t-display`, `.t-numero-p`, `.t-rotulo`, `.t-titulo`

### Modal/Diálogo

Diálogo do desktop, 480 px, superfície 2, borda forte, raio xl e sombra Modal, sempre sobre o Véu. Título em pergunta, descrição com a consequência e ações à direita, com a principal por último. Foco preso no diálogo; Esc e o x fecham; o foco volta a quem abriu.

1 variante(s) · tamanho padrão 480 × 214 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Título | text | texto | Excluir 3 tarefas? |
| Descrição | text | texto | Elas saem do Hoje e vão para a lixeira. Dá para recuperar por 30 dias. |

Tokens: `--borda-forte`, `--espaco-16`, `--espaco-24`, `--espaco-8`, `--estado-perigo`, `--estado-perigo-sutil`, `--fundo-superficie-2`, `--raio-md`, `--raio-xl`, `--sombra-modal`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--traco-fino`

Texto: `.t-corpo`, `.t-rotulo`, `.t-titulo`

Efeito: Modal

### Modal/Folha inferior

Folha inferior do celular (aqui, a captura do +): alça, título, campo já em foco com o microfone visível e os tipos em chips. Raio xl só em cima, sombra Modal, sobre o Véu. Arrastar para baixo ou tocar no véu fecha; com texto digitado, pede para descartar.

1 variante(s) · tamanho padrão 390 × 336 px

Tokens: `--borda-forte`, `--espaco-12`, `--espaco-16`, `--espaco-32`, `--espaco-4`, `--espaco-8`, `--foco-anel`, `--fundo-app`, `--fundo-superficie`, `--fundo-superficie-2`, `--raio-lg`, `--raio-md`, `--raio-total`, `--raio-xl`, `--sombra-modal`, `--tamanho-alvo`, `--tamanho-linha-celular`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`

Texto: `.t-corpo`, `.t-corpo-pequeno`, `.t-numero-p`, `.t-rotulo`, `.t-rotulo-medio`, `.t-titulo`

Efeito: Foco, Modal

### Modal/Véu

Véu atrás de modal, folha e gaveta sobreposta: fundo do app a 60% no escuro e tinta a 32% no claro. Estique para cobrir a tela. Tocar no véu fecha, exceto com dados não salvos.

1 variante(s) · tamanho padrão 390 × 240 px

Tokens: `--veu-fundo`

### Gaveta

Gaveta lateral do desktop, 400 px (o Assistente). Fixa: empurra o conteúdo, fundo do app e fio à esquerda. Sobreposta: em telas estreitas, superfície, borda forte e sombra Modal sobre o Véu (superfície e não superfície 2, para a bolha de você continuar visível). Cabeçalho com abrir em tela cheia e fechar; campo do assistente fixo embaixo.

2 variante(s) · tamanho padrão 400 × 900 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Tipo | variant | Fixa · Sobreposta | Fixa |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--espaco-16`, `--espaco-24`, `--espaco-4`, `--espaco-8`, `--fundo-app`, `--fundo-superficie`, `--fundo-superficie-2`, `--raio-lg`, `--raio-md`, `--sombra-modal`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`

Texto: `.t-corpo`, `.t-legenda`, `.t-subtitulo`

Efeito: Modal

### Cartão/Módulo

Cartão de módulo (Dashboard e Configurações): superfície com borda de 1 px, sem sombra, 16 px de respiro. Um número principal em Número/G e uma linha de contexto. O cartão inteiro abre o módulo. Desligado: contorno tracejado (ainda não está em uso) e o convite Ligar. Os textos são da variante: edite direto na instância.

6 variante(s) · tamanho padrão 340 × 132 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Estado | variant | Padrão · Hover · Foco · Desligado · Carregando · Vazio | Padrão |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--espaco-16`, `--espaco-8`, `--foco-anel`, `--fundo-app`, `--fundo-superficie`, `--fundo-superficie-2`, `--raio-lg`, `--raio-md`, `--raio-xs`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`

Texto: `.t-corpo`, `.t-corpo-pequeno`, `.t-numero-g`, `.t-rotulo`, `.t-subtitulo`

Efeito: Foco

## Dados e tempo

### Gráfico/Barras

Barras de uma série, em tons neutros, ponta arredondada de 4 px presa à base. Colunas: até 7 períodos, o de hoje em texto 1 e peso 600 no rótulo; só hoje e o maior valor ganham número; meta em linha tracejada. Horizontal: categorias com valor em mono à direita. Hover mostra a Dica com data e valor. Sempre há a opção de ver como tabela. A variante Hover ou foco vale para o ponteiro e para o teclado: o gráfico recebe foco e as setas percorrem os pontos com a mesma Dica.

3 variante(s) · tamanho padrão 520 × 270 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Tipo | variant | Colunas · Horizontal | Colunas |
| Estado | variant | Padrão · Hover ou foco | Padrão |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--espaco-16`, `--espaco-4`, `--espaco-8`, `--fundo-superficie`, `--fundo-superficie-2`, `--raio-lg`, `--raio-sm`, `--sombra-flutuante`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`

Texto: `.t-corpo-pequeno`, `.t-legenda`, `.t-legenda-forte`, `.t-numero-p`, `.t-subtitulo`

Efeito: Flutuante

### Gráfico/Linha

Linha de 2 px num eixo só. Realizado em texto 1, contínuo; previsão em texto 2, tracejada (ainda não aconteceu, como no fio). Hoje marcado por linha fina e rótulo; só o ponto de hoje ganha valor (o fim da previsão já está no fólio). Hover: mira vertical, ponto de 8 px com anel da superfície e Dica. Legenda sempre presente com duas séries. A variante Hover ou foco vale para o ponteiro e para o teclado: o gráfico recebe foco e as setas percorrem os pontos com a mesma Dica.

2 variante(s) · tamanho padrão 520 × 302 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Estado | variant | Padrão · Hover ou foco | Padrão |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-16`, `--espaco-24`, `--espaco-4`, `--espaco-8`, `--fundo-superficie`, `--fundo-superficie-2`, `--raio-lg`, `--raio-sm`, `--sombra-flutuante`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`, `--traco-fio`

Texto: `.t-legenda`, `.t-numero-p`, `.t-subtitulo`

Efeito: Flutuante

### Gráfico/Donut

Parte de um todo com até 3 fatias em passos neutros bem distantes (texto 1, texto 3 e o trilho para o resto), separadas por 2 px de folga. Total no centro em Número/G e legenda com valor e porcentagem em mono: a cor nunca é a única pista. Mais de 3 partes: use Gráfico/Barras horizontal.

1 variante(s) · tamanho padrão 520 × 214 px

Tokens: `--borda-sutil`, `--espaco-12`, `--espaco-16`, `--espaco-32`, `--espaco-8`, `--fundo-superficie`, `--raio-lg`, `--raio-xs`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`

Texto: `.t-corpo-pequeno`, `.t-legenda`, `.t-numero-g`, `.t-numero-p`, `.t-subtitulo`

### Calor/Célula

Célula do mapa de calor de Hábitos. Nível 0 não fez (só contorno), 1 versão mínima, 2 feito, 3 além da meta: um matiz só, do claro ao escuro, sempre com legenda em texto. Com número (28 px) traz o dia do mês; Compacta (12 px) serve para 6 meses e 1 ano. Hoje = nó cobre de 6 px (ou anel cobre na compacta).

8 variante(s) · tamanho padrão 28 × 28 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Dia | text | texto | 17 |
| Hoje | boolean | sim / não | false |
| Nível | variant | 0 · 1 · 2 · 3 | 0 |
| Tamanho | variant | Com número · Compacta | Com número |

Tokens: `--borda-sutil`, `--fundo-app`, `--fundo-superficie-2`, `--marca-acento`, `--raio-sm`, `--raio-xs`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`, `--traco-fio`

Texto: `.t-numero-p`

### Mapa de calor

Mapa de calor de um hábito, semana começando na segunda. 3 meses com o número do dia em cada célula; 6 meses compacto (1 ano usa o mesmo desenho com 52 semanas). Legenda sempre em texto e resumo em mono: sequência atual, melhor e constância. Dias futuros ficam vazios.

2 variante(s) · tamanho padrão 460 × 302 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Período | variant | 3 meses · 6 meses | 3 meses |

Tokens: `--borda-sutil`, `--espaco-16`, `--espaco-2`, `--espaco-4`, `--espaco-8`, `--fundo-app`, `--fundo-superficie-2`, `--marca-acento`, `--raio-sm`, `--raio-xs`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`, `--traco-fio`

Texto: `.t-legenda`, `.t-numero-p`

### Kanban/Cartão

Cartão do Kanban: a linha de tarefa sem calha e sem número, com elo e data em mono. Sem caixa e sem sombra: os cartões se separam por fio de 1 px dentro da coluna. Arrastando: sobe com superfície 2, borda forte e sombra Flutuante (sem girar). Atrasado: ícone + texto, a cor só reforça.

5 variante(s) · tamanho padrão 280 × 81 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Título | text | texto | Wireframe da página inicial |
| Data | text | texto | 18/11 |
| Mostrar prioridade | boolean | sim / não | false |
| Estado | variant | Padrão · Hover · Foco · Arrastando · Atrasado | Padrão |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--espaco-2`, `--espaco-4`, `--espaco-8`, `--estado-perigo`, `--foco-anel`, `--fundo-superficie-2`, `--raio-md`, `--raio-sm`, `--raio-xs`, `--sombra-flutuante`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`, `--traco-fio`

Texto: `.t-corpo-forte`, `.t-corpo-pequeno`, `.t-numero-p`

Efeito: Flutuante

### Kanban/Coluna

Coluna do Kanban: cada coluna é uma etapa e leva o nó da etapa no cabeçalho (vazado = pendente, agora = em andamento, cheio = concluída), com a contagem em mono e o + para adicionar. Superfície com raio lg, sem sombra.

3 variante(s) · tamanho padrão 304 × 299 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Etapa | variant | Pendente · Em andamento · Concluída | Pendente |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-12`, `--espaco-2`, `--espaco-4`, `--espaco-8`, `--estado-perigo`, `--fundo-app`, `--fundo-superficie`, `--marca-acento`, `--raio-lg`, `--raio-md`, `--raio-sm`, `--raio-xs`, `--tamanho-alvo`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`, `--traco-fio`

Texto: `.t-corpo-forte`, `.t-corpo-pequeno`, `.t-numero-p`, `.t-subtitulo`

### Calendário/Célula

Célula do calendário do mês. Desktop: fundo do app com fio de 1 px, número em mono e até 2 compromissos (hora em mono) + "mais". Celular: 48 × 48, número e até 3 marcadores de 6 px. Hoje = nó cobre + número em Número/M. Selecionada = superfície 2 e contorno forte. A semana começa na segunda.

10 variante(s) · tamanho padrão 160 × 112 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Estado | variant | Padrão · Hoje · Selecionada · Fora do mês · Foco | Padrão |
| Plataforma | variant | Desktop · Celular | Desktop |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-4`, `--espaco-8`, `--foco-anel`, `--fundo-app`, `--fundo-superficie-2`, `--marca-acento`, `--raio-lg`, `--raio-md`, `--tamanho-linha-celular`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`, `--traco-fio`

Texto: `.t-corpo-pequeno`, `.t-legenda`, `.t-numero-m`, `.t-numero-p`

Efeito: Foco

### Agenda/Agora

Marcador de agora na Agenda (dia e semana): hora em mono, o nó cobre e uma linha fina por toda a largura da coluna de hoje. É a mesma peça do fio, deitada.

1 variante(s) · tamanho padrão 600 × 18 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Hora | text | texto | 14:32 |

Tokens: `--espaco-4`, `--marca-acento`, `--texto-1`, `--texto-2`, `--traco-fino`

Texto: `.t-numero-p`

### Agenda/Bloco

Bloco de tempo na Agenda. Evento (Google Calendar): superfície e borda sutil. Tarefa do Nexus: fundo do app, borda forte e o nó da tarefa. Proposta do assistente ainda não confirmada: contorno tracejado, sem fundo. A origem vem escrita, com ícone. A altura acompanha a duração (48 px por hora na semana).

9 variante(s) · tamanho padrão 160 × 112 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Tipo | variant | Evento · Tarefa · Proposta | Evento |
| Estado | variant | Padrão · Hover · Foco | Padrão |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-4`, `--espaco-8`, `--foco-anel`, `--fundo-app`, `--fundo-superficie`, `--fundo-superficie-2`, `--raio-md`, `--raio-sm`, `--texto-1`, `--texto-2`, `--texto-3`, `--traco-fino`, `--traco-fio`

Texto: `.t-legenda`, `.t-numero-p`, `.t-rotulo`

### Timer

Timer circular (Pomodoro, Execução): anel de 2 px que avança a partir do topo, com o nó do estado na ponta (agora cobre rodando, vazado pausado, tracejado na pausa, cheio concluído). Tempo em Número/G e rótulo do bloco. Compacto (64 px) só com o tempo, para cabeçalhos e o modo foco no celular. Os controles ficam fora, em Botões.

10 variante(s) · tamanho padrão 240 × 240 px

| Prop | Tipo | Valores | Padrão |
|---|---|---|---|
| Estado | variant | Parado · Rodando · Pausado · Pausa · Concluído | Parado |
| Tamanho | variant | Grande · Compacto | Grande |

Tokens: `--borda-forte`, `--borda-sutil`, `--espaco-4`, `--fundo-app`, `--marca-acento`, `--texto-1`, `--texto-3`, `--traco-fio`

Texto: `.t-legenda`, `.t-numero-g`, `.t-numero-p`
