# Nexus

Organizador pessoal e profissional com assistente de IA. A interface segue a direção visual **Fio do Dia**, desenhada no Figma ("Nexus — Redesenho 2026").

## Rodar

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # checa os tipos e gera dist/
```

Requer o Node.js LTS (instalado com `winget install OpenJS.NodeJS.LTS`).

## Conferência

| Endereço | O que mostra |
|---|---|
| `/?estado=cheio` | O Hoje no dia cheio (padrão). |
| `/?estado=vazio` | O Hoje sem nada planejado. |
| `/?estado=concluido` | O Hoje com tudo feito. |
| `/?estado=carregando` | O Hoje carregando. |
| `/larguras.html?estado=vazio&tema=dark` | O app em 390, 768 e 1024 lado a lado. |

O tema (claro é o padrão, escuro ou seguir o sistema) e a densidade (36 px, só com mouse) ficam em **Configurações**, no menu.

## Onde está cada coisa

| Caminho | O que é |
|---|---|
| `src/design/` | Tokens, tipografia e ícones **gerados do Figma**. Não edite: atualize com `npm run design`. |
| `src/componentes/` | O fio e o nó, Botão, linha de tarefa, cartão Agora, navegação, estados (vazio e carregando) e painéis. |
| `src/telas/` | A moldura (navegação por largura), o Hoje e Configurações. |
| `src/dados/` | Dados de exemplo (a Bia, terça 17/11) e os módulos da v1. Ficam assim até existir o backend. |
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

## Estado atual

Primeira etapa da v1:
- base visual: tokens, temas e densidade;
- componentes do Hoje;
- a tela **Hoje**, com os 4 estados e as 4 larguras;
- **Configurações > Tema**.

O resto dos módulos aparece no menu como "ainda não foi construído".
