# Guia de construção — Nexus no Figma (direção "Fio do Dia")

## Rota e regras de execução
- O arquivo "Nexus — Redesenho 2026" está aberto no navegador interno do app, aba `seed`. Escreva nele com a ferramenta `mcp__Claude_Browser__javascript_tool` (`action: "javascript_exec"`, `tabId: "seed"`): o objeto global `figma` é a Plugin API do Figma. Se a ferramenta estiver adiada, carregue com ToolSearch: `select:mcp__Claude_Browser__javascript_tool,mcp__Claude_Browser__computer`.
- Cada chamada é um script `(async () => { try { ... return {...}; } catch (e) { return { error: String(e.message || e), stack: String(e.stack || '').slice(0, 500) }; } })()`. Devolva sempre evidência: ids criados, contagens e `NX.warn`.
- Uma chamada de cada vez, nunca em paralelo. Não navegue, não recarregue a página, não mexa em login, não feche abas, não use `figma.notify`.
- Comece todo script que cria nós com `await NX.go('01')` (prefixo do nome da página). Uma página por script.
- Idempotência: antes de recriar algo seu, remova o nó antigo de mesmo nome exato (`NX.block` já substitui o bloco de mesmo título). Nunca apague o que não é seu.
- Se `window.NX` não existir (página recarregada): rode `await eval(localStorage.getItem('NX_SRC'))`; se falhar, leia `figma/nx-fundacoes.js` e execute o conteúdo exato.
- Scripts de até ~250 linhas; divida por componente. Se um script falhar no meio, inspecione o que ficou criado antes de repetir.

## NX — funções auxiliares (`window.NX`)
- `await NX.go(prefixo)`; `await NX.reload()` (recarrega os mapas de variáveis e estilos); `NX.warn` (valores soltos detectados: tem de terminar vazio).
- Caixa com auto layout: `NX.box({ name, dir: 'H'|'V', gap, p, px, py, pl, pr, pt, pb, fill, stroke, strokeW, sides: {t,r,b,l}, dash: [4,4], radius: 'xs'|'sm'|'md'|'lg'|'xl'|'total', main: 'MIN'|'CENTER'|'MAX'|'SPACE_BETWEEN', cross: 'MIN'|'CENTER'|'MAX'|'BASELINE', w, h, minW, minH, wrap, clip, opacity, component: true, theme: 'light', grow: {h:'FILL'|'HUG'|'FIXED', v: ...}, kids: [...] })`. `gap` e paddings só aceitam valores da escala (2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96) e já saem ligados às variáveis `espaco/*`. `fill` e `stroke` são nomes de variáveis de cor.
- `await NX.text(texto, estilo, cor, { w, fillW, align, lines, strike, name })`.
- `NX.rect(w, h, cor, { radius, stroke, grow, name })`; `NX.dot(d, cor, { stroke, strokeW, dash })`.
- `NX.fill(n, cor, tema?, opacidade?)`; `NX.stroke(n, cor, espessura, tema?)`; `NX.radius(n, token)`; `NX.bindNum(n, campo, px)`.
- `NX.sz(n, { h: 'FILL', v: 'HUG' })` antes de passar o nó em `kids` (é aplicado depois de anexar); `NX.add(pai, [filhos])`.
- `await NX.fx(n, 'Flutuante'|'Modal'|'Foco', tema?)` aplica o estilo de efeito.
- Componentes: `NX.box({ component: true, name: 'Prop=Valor, Prop2=Valor' })` → `NX.variants('Nome', [comps], { w, gap, desc })` → `NX.setTextProp(set, 'Rótulo', 'nome da camada de texto', 'valor padrão')`, `NX.setBoolProp(set, 'Mostrar ícone', 'nome da camada', true)`, `NX.setSwapProp(set, 'Ícone', 'nome da camada-instância', idDoComponentePadrão)`.
- Instâncias: `await NX.inst('Nome do componente', { Prop: 'Valor', 'Rótulo': 'Texto' })`; `await NX.icon('nome', 20, 'texto/2')`; `await NX.find('Nome')`.
- Organização da página: `const g = await NX.group('Título do grupo', 'descrição', índice)` (quadro de 1760 px em x = índice × 2000) e `await NX.block(g, 'Título do bloco', 'descrição de uso', nó)`.
- Tema claro: `await NX.applyTheme(nó, 'light')` troca, na subárvore, as variáveis de "Cor · Dark" pelas de mesmo nome em "Cor · Light".
- Revisão visual: `await NX.preview(nó)` cobre a tela com o PNG do nó; tire um screenshot com `mcp__Claude_Browser__computer` (`action: "screenshot"`, `tabId: "seed"`), olhe de verdade e depois rode `NX.unpreview()`. Nós muito altos ficam ilegíveis: pré-visualize bloco a bloco.

## Variáveis e estilos disponíveis
- Cores (coleção "Cor · Dark"; a gêmea "Cor · Light" tem os mesmos nomes): `fundo/app`, `fundo/superficie`, `fundo/superficie-2`, `texto/1`, `texto/2`, `texto/3`, `borda/sutil`, `borda/forte`, `marca/acento`, `marca/acento-hover`, `marca/acento-pressionado`, `marca/sobre-acento`, `marca/acento-sutil`, `estado/sucesso`, `estado/alerta`, `estado/perigo`, `estado/info` (e o `-sutil` de cada), `foco/anel`, `veu/fundo`.
- Medidas: `espaco/2…96`; `raio/xs` (2), `sm` (4), `md` (8), `lg` (12), `xl` (16), `total`; `traco/fino` (1), `traco/fio` (2); `tamanho/alvo` (44), `linha` (44), `linha-celular` (48), `linha-tabela` (32), `no` (20), `no-agora` (24), `calha` (32), `icone` (20), `icone-p` (16).
- Estilos de texto: `Display` 28/32, `Título` 22/28, `Subtítulo` 18/24, `Corpo` 15/22, `Corpo forte` 15/22, `Corpo pequeno` 13/18, `Legenda` 12/16, `Rótulo` 14/20 (600), `Rótulo médio` 14/20 (500), `Número/G` 28/32, `Número/M` 15/22, `Número/P` 13/18 (os três em mono).

## Regras de design (a especificação completa está em `figma/spec-fio-do-dia.json`)
- Nada de valor solto: cor sempre por variável, texto sempre por estilo, espaço e raio pelos tokens.
- O cobre (`marca/acento`) só aparece em: nó do "agora", marca do item ativo na navegação, botão + de captura e o botão principal do contexto. Nunca em estado.
- Estado = ícone de forma própria + texto; a cor só reforça. Nada é comunicado só por cor.
- Toda linha interativa tem 44 px (48 no celular). Nenhum texto abaixo de 12 px. Rótulos nunca em caixa alta.
- Cartões não têm sombra: superfície + borda de 1 px. Sombra só em flutuante e modal.
- Foco: estilo de efeito `Foco` (anel de 2 px com vão de 2 px).
- Números (horas, R$, datas, contadores, numeração 01–07) sempre nos estilos `Número/*`.
- Textos de exemplo realistas em pt-BR (R$ 1.240,00; 17/11; 14:30). Nada de lorem ipsum, nada de emoji.
- Sem "cara de IA": nada de gradiente, vidro, brilho, nem cartão com borda colorida só à esquerda.
- Componentes: nomes em pt-BR; variantes no formato `Prop=Valor`; no máximo 30 variantes por conjunto; ícone sempre por troca de instância; preencha `description` com propósito e uso.

## Evidência e registro
Ao terminar, grave `figma/estado/<sua-etapa>.json` com `{ etapa, componentes: [{ nome, id, variantes, props }], avisos, pendencias }` e devolva o mesmo resumo como resposta.
