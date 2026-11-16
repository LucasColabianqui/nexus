# Nexus — pacote para a implementação

Tudo nesta pasta é **gerado a partir do Figma** ("Nexus — Redesenho 2026"). Não edite à mão: mude o Figma e exporte de novo (ver o fim deste arquivo).

| Arquivo | O que é |
|---|---|
| `tokens.css` | Variáveis CSS: primitivos, medidas, cores semânticas, elevação e anel de foco. |
| `tipografia.css` | Uma classe por estilo de texto: `.t-display`, `.t-titulo`, `.t-corpo`, `.t-numero-p` e as demais. |
| `tokens.json` | Os mesmos tokens no formato DTCG (W3C Design Tokens), com referências entre si. Serve para Style Dictionary, Tailwind e afins. |
| `COMPONENTES.md` | Especificação dos 69 componentes e dos 59 ícones: props (variantes viram props), estados, tokens e estilos que cada um usa e regras de uso. |
| `componentes.json` | A mesma especificação, para ferramentas. |
| `icones/*.svg` | Ícones 20 × 20 com `currentColor`. |
| `marca/*.svg` | Símbolo (padrão, uma cor e reduzido) e assinatura, em versão clara e escura. |
| `amostra.html` | Página de conferência dos tokens. Sirva a pasta por HTTP: `python -m http.server 8770 --directory figma/codigo`. |

## Como usar

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Red+Hat+Display:wght@500;600&family=Red+Hat+Text:wght@400;500;600&family=Red+Hat+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="tokens.css">
<link rel="stylesheet" href="tipografia.css">
<html data-theme="light" data-density="comfortable">
```

**Tema**
- O claro é o padrão.
- `data-theme="dark"` força o escuro.
- `data-theme="system"` segue `prefers-color-scheme`.
- Guarde a escolha da pessoa (Configurações > Tema).

**Densidade**
- `data-density="compact"` reduz `--tamanho-alvo` e `--tamanho-linha` para 36 px, mas só com ponteiro fino (`@media (pointer: fine)`).
- No toque, o mínimo continua 44 px. Linhas de lista no celular usam `--tamanho-linha-celular` (48 px).

**Foco**
- `:focus-visible { outline: none; box-shadow: var(--anel-foco); }`
- O anel tem 2 px do fundo e 4 px de anel. Nunca remova o foco sem pôr o anel.

**Use só as variáveis semânticas** (`--fundo-*`, `--texto-*`, `--borda-*`, `--marca-*`, `--estado-*`, `--foco-anel`, `--veu-fundo`). Os primitivos (`--grafite-950`, `--cobre-700` e outros) existem só para elas.

**Ícones**
- Para herdar a cor do texto, use o SVG inline ou como máscara CSS:
  `background: currentColor; mask: url(icones/alerta.svg) center / contain no-repeat;`
- Em `<img>`, o `currentColor` não funciona.

**Números**
- Sempre com `.t-numero-g`, `.t-numero-m` ou `.t-numero-p`, que usam Red Hat Mono com algarismos tabulares.

**Formatos de exemplo:** `R$ 1.240,00` (negativo com `−`), `14:32`, `5h20`, `45 min`, `17/11`.

## Regras do Fio do Dia que o código precisa respeitar

**Cobre** (`--marca-acento`)
- Só aparece em quatro lugares: o nó do agora, o item ativo da navegação, o + de captura e o botão Primário.
- Um único Primário por tela, cartão, modal ou folha.

**Estado**
- Sempre ícone + texto, nunca só cor.
- Desabilitado sempre vem com o motivo escrito ao lado.

**O fio**
- Linhas empilhadas sem intervalo, com a coluna `--tamanho-calha` (32 px) levando o fio de 2 px (`--traco-fio`).
- O nó tem 20 px; o do agora tem 24 px.
- Tracejado quer dizer "ainda não aconteceu" ou "ainda não confirmado".

**Assistente**
- Nunca altera dados sem o Confirmar do cartão de proposta.
- Depois de aplicar, cada mudança tem Desfazer.

## Como exportar de novo

1. No Figma, com o NX carregado (ver `figma/RETOMADA.md`), rode `await NX.run('exportar-tokens')` e `await NX.run('exportar-componentes')`.
2. Rode `python -I figma/ferramentas/gerar-codigo.py`.
