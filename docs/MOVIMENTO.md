# Linguagem de movimento do Nexus (Fio do Dia)

Escrita em 23/11/2026, junto da segunda etapa de animações. Vale para o app inteiro.

## Princípios

1. **O fio liga as coisas.** Movimento mostra continuidade: o nó do menu desliza pelo fio até a página nova; o cartão
   solto no Kanban voa até a coluna; a tarefa concluída sai da lista e o fio de progresso do dia avança.
2. **Proporcional à importância.** Ação comum: até 300 ms, discreta (um estalo, um deslize). Meta do dia ou missões da
   semana fechadas: um momento de 2 a 3 s, num canto, sem interromper. Subir de nível ou desbloquear conquista: o único
   momento que ocupa a tela (com o Nó), e some sozinho ou com um toque.
3. **Calmo por padrão.** Nada em loop fora do Jogador, do nó do "Agora" e do repouso do assistente. Nada de brilho,
   partícula ou confete fora do Jogador e dos momentos de recompensa (e lá, pouco, em cobre).
4. **Nunca atrapalha o trabalho.** Animação não segura a interface: o clique vale na hora (o estado muda e o movimento
   acompanha), menos as saídas curtas (≤ 220 ms) de algo que a pessoa mandou embora.
5. **Acessível.** Com "reduzir movimento", tudo para (regra global em base.css + gsap.matchMedia + o Nó parado). Nada de
   informação só no movimento: o que a animação comemora também está escrito.

## Medidas (src/estilos/movimento.css)

| Token | Valor | Uso |
|---|---|---|
| `--mov-rapido` | 160 ms | hover, apertar, trocar cor |
| `--mov-medio` | 260 ms | entrar, abrir, sair |
| `--mov-lento` | 600 ms | barras e fios que enchem |
| `--mov-saida` | cubic-bezier(0.2, 0.7, 0.2, 1) | quase tudo: rápido no começo, assenta devagar |
| `--mov-mola` | linear(…) | o "estalo" de mola (nó concluído, toast, prêmio pequeno) |

GSAP (timelines e Flip): `power3.out` para entradas, `back.out(1.6–2.6)` para estalos, `power2.inOut` para viagens.

## Quem faz o quê (sem duas bibliotecas no mesmo elemento)

- **CSS**: entradas, hover, apertar, modais (abrir e fechar com `@starting-style`), toasts, estalos. Anima só opacidade e
  as propriedades `translate`, `scale` e `rotate` (nunca `transform`, que é do arraste do Kanban e do GSAP).
- **GSAP**: sequências (Jogador, momentos de recompensa), Flip (o cartão que voa até a coluna), saídas antes de tirar
  do estado (excluir, concluir), contagens de número.
- **React Three Fiber**: só o Nó (Jogador e subir de nível), carregado sob demanda.
- **Não usamos Motion**: o que ele traria (listas e saídas) o Flip do GSAP e o CSS já cobrem, e duas bibliotecas de
  animação no mesmo app brigariam pelos mesmos elementos.

## Catálogo (o que existe e onde)

| Onde | O quê | Como |
|---|---|---|
| Todas as páginas | Entram subindo 6 px e aparecendo; listas em fila (Hoje, Kanban, Materiais) | CSS, `movimento.css` |
| Menu | O nó cobre desliza pelo fio até o item novo; grupos abrem em fila e a seta gira | `Navegacao.tsx` (mede) + CSS |
| Modais e folhas | Abrem e fecham (escala e fade; folha sobe e desce) | CSS `@starting-style` + `allow-discrete` |
| Toasts | Sobem com mola; saem descendo (200 ms) antes de sair do estado | CSS + `Toasts.tsx` |
| Botões e chips | Afundam um pouco ao apertar | CSS |
| Hoje | Fio do dia (feitas/total) que avança; a tarefa concluída estala e sai para o lado; a lista sobe deslizando (Flip); a próxima do "Agora" entra; "Tudo feito" desenha o fio e estala o nó | `Hoje.tsx`, `componentes/movimento.ts` |
| Kanban | Pega (afunda), levanta (cresce), pende para o lado do movimento, voa até o lugar ao soltar, acende em verde ao concluir, encolhe ao excluir; a coluna-alvo respira; prioridade alta com nó cobre | `Kanban.tsx` + CSS |
| Materiais | Prévia abre com zoom; estrela estala; o item organizado sai da fila; a lista reentra ao trocar vista ou filtro | `AbaMateriais.tsx` + CSS |
| Momentos | +XP sobe do Jogador no menu (pequeno); meta do dia, missões, conquista e recorde num cartão (médio); subir de nível com o Nó (grande) | `momentos/` (regras puras + GSAP) |
| Jogador | Entrada coreografada (GSAP); Nó 3D com mola, olhar, curiosidade, alegria, pulinhos, faíscas, estouro, arco do XP e anéis por nível; o Nó olha para a missão/atributo/conquista sob o ponteiro; atributos em fio de nós; conquistas e histórico | `PainelJogador.tsx`, `No3D.tsx`, `olhar.ts` |

Para ver os momentos sem esperar os dados: `#/vitrine/jogador` (em desenvolvimento), "Momentos de recompensa".
