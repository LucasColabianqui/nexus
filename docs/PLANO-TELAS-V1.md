# Plano: as telas que fecham a v1 (Alertas, Acesso e Configurações)

Escrito em 17/11/2026. Mesmo formato do `docs/PLANO-MODULOS.md`:
- três agentes em paralelo, um por frente;
- depois, cada frente passa por um revisor adversário e pela correção;
- por último, a sessão principal integra e faz o commit.

O escopo está em `figma/ESPECIFICACAO-V1.md`, tópico 1 (linhas Acesso, Alertas e Configurações). Os estados obrigatórios estão no tópico 2, e as larguras, no tópico 3. **As regras para todos os agentes do `docs/PLANO-MODULOS.md` valem aqui também** (ambiente, capturas, arquivos, dados de exemplo e design).

## Encaixes já prontos (sessão principal)

**Rotas no `App.tsx`**
- `#/alertas` → `src/modulos/alertas/TelaAlertas.tsx` (stub), dentro da moldura.
- `#/mais` → `src/telas/Mais.tsx` (stub), dentro da moldura. É o destino "Mais" da barra inferior do celular.
- `#/entrar` e `#/onboarding/<passo>` → `src/acesso/TelaAcesso.tsx` (stub), **fora da moldura**, em tela cheia. O App também mostra essa tela sempre que `precisaDeAcesso(estado)` for verdadeiro.
- Módulo desligado (`config.modulos[id] === false`): o App mostra um estado vazio "Tarefas está desligado", com o botão "Ligar Tarefas".

**Fatias de dados** (registradas em `loja.tsx` e `acoes.ts`)
- `src/dados/alertas.ts` (stub). Mantenha os nomes exportados: `EstadoAlertas`, `AcaoAlertas`, `reduzirAlertas`, `alertasDeExemplo` e `contarNaoLidos(estado, agora)`. O `contarNaoLidos` já alimenta o número do sino no menu lateral e no Hoje do celular.
- `src/dados/acesso.ts` (stub). Mantenha os nomes `EstadoAcesso`, `AcaoAcesso`, `reduzirAcesso`, `acessoDeExemplo` e `precisaDeAcesso(estado)`.
- Em `src/dados/pequenas.ts`, a configuração ganhou:
  - `modulos: Record<string, boolean>` (ausente = ligado);
  - a ação `config/modulo` (`{ id, ligado }`);
  - o atalho `moduloLigado(config, id)`.
- O menu lateral já esconde os módulos desligados, e um grupo sem nenhum ligado some.

**Vitrines**
- `#/vitrine/alertas` → `src/modulos/alertas/VitrineAlertas.tsx` (stub).
- `#/vitrine/acesso` → `src/acesso/VitrineAcesso.tsx` (stub).
- A frente de Configurações não tem vitrine própria: as telas dela já mostram tudo, com os dados de exemplo.

## Regras extras desta rodada

- **O app abre como hoje.** Com os dados de exemplo a sessão já começa "dentro". O caminho de Acesso se vê por:
  - `#/entrar` e `#/onboarding/1`;
  - um parâmetro de demonstração `?acesso=fora|onboarding`, que a frente de Acesso cria e tira da URL depois de usar, como os outros parâmetros.
- **Nada de credencial de verdade.** A chave de acesso é um texto do e-mail de boas-vindas (`7KQ2-9FJD-P4LA`), não WebAuthn nem senha. Não existe servidor: a validação é local, contra a chave de exemplo.
- **Não quebre o que existe:** Hoje, Assistente, Captura, os 5 módulos e os 529 testes.

## Frente A: Alertas (`src/modulos/alertas/**` e `src/dados/alertas.ts`)

**Figma**
- Script `figma/scripts/tela-nucleo3.js` (seção Alertas) e captura `figma/capturas/nucleo3-ad.png`.
- O cabeçalho do desktop tem Segmentado e ação "Marcar tudo como lido". A lista vem agrupada por "Hoje" e "Esta semana", em `LinhaLista` com ícone, título, descrição e hora.
- Confira o resto no script, inclusive o celular.

**Dados.** Os alertas saem **dos dados**, não de uma lista fixa. Os exemplos do Figma viram regras:
- fatura ou conta prevista vencendo (Finanças `previstos`, no valor real: R$ 860,00 em 25/11, não o R$ 412,30 do Figma);
- prova chegando (Estudos e Agenda: Física II na sexta, 20/11);
- tarefa atrasada (Física, há 2 dias);
- envelope acima do limite ou perto dele (Finanças);
- proposta do assistente aplicada (histórico do Assistente);
- missão do Jogador perto de fechar (opcional).

Cada alerta tem:
- um id estável (por exemplo `fatura:l-fatura`), para o "lido" valer de uma visita para outra;
- um destino ao tocar: ir para o módulo, e para a tarefa ou o dia quando der.

A fatia guarda só o que é da pessoa: os lidos e, se fizer sentido, os dispensados. `contarNaoLidos` conta os não lidos.

**Estados**
- **Vazio:** "Nada novo".
- **Carregando** e **erro**, seguindo o tópico 2.
- Abrir a tela não marca tudo como lido sozinho; quem marca é "Marcar tudo como lido", com Desfazer.
- Na lista, o não lido se distingue por forma ou peso, **nunca só por cor**.

**Telas e larguras.** Desktop e celular. No celular, a tela é aberta pelo sino do Hoje e pelo "Mais".

**Testes.** Regras de cada alerta, ids estáveis, contar e marcar como lido, e a tela.

## Frente B: Acesso (`src/acesso/**` e `src/dados/acesso.ts`)

**Figma.** Script `figma/scripts/tela-acesso.js` (textos e estrutura exatos) e capturas `figma/capturas/acesso-*.png`.

**Entrar** (Padrão, Erro, Bloqueio)
- Cartão de 560 px centralizado no desktop; coluna no celular.
- Campo "Chave de acesso" com ícone de cadeado e a ajuda "Está no e-mail de boas-vindas do Nexus.".
- A chave aceita maiúsculas e minúsculas, com ou sem hífens e espaços.
- **Erro:** "Chave não encontrada. Confira letras e números: restam N tentativas.".
- **Bloqueio:** depois de 5 tentativas, a entrada fica bloqueada por 15 min ("Tente de novo às HH:MM"). O botão Entrar fica desabilitado e o Primário passa a ser "Pedir nova chave". A duração ainda é pendência do dono (tópico 6, item 4); use 15 min numa constante só.
- "Não recebi a chave" e "Pedir nova chave" simulam o envio, com um aviso de que a chave foi reenviada para o e-mail. Não existe e-mail de verdade.

**Onboarding** em 4 passos, com o fio de nós no topo ("Passo N de 4 · Perfil/Módulos/Agenda/Assistente"). Os textos estão no script.
- **Perfil:** "Profissional autônomo" mostra Clientes e Projetos como "em breve", sem toggle (tópico 1).
- **Módulos:** liga e desliga **os módulos da v1** pela ação `config/modulo`.
- **Agenda:** conectar o Google Calendar é **simulado** (só leitura), com "Agora não".
- **Assistente:** as mesmas escolhas de Configurações > Assistente, pela ação `config/assistente`.

Navegação do onboarding:
- Voltar e Continuar em cada passo; dá para pular o passo da Agenda.
- O fim leva ao Hoje e põe a sessão "dentro".
- Rotas `#/onboarding/1..4`: recarregar a página mantém o passo.

**Sair da conta.** A ação `acesso/sair` já existe, e o botão "Sair" fica em Configurações (frente C). Sair volta para Entrar. Os dados de exemplo continuam: não existe servidor.

**Acessibilidade**
- O foco vai para o título de cada passo.
- O erro é anunciado (aria-live) e fica ligado ao campo.
- O bloqueio informa o horário em texto.
- Enter envia.

**Testes.** Normalizar a chave, tentativas, bloqueio e desbloqueio pelo relógio, o fluxo inteiro do onboarding e o efeito em `config`.

## Frente C: Configurações e Mais (`src/telas/Configuracoes.tsx`, `configuracoes.css`, `src/telas/Mais.tsx` e o CSS dele; em `src/dados/pequenas.ts`, só a parte de Configurações)

**Figma.** Script `figma/scripts/tela-pers.js` e capturas `figma/capturas/pers-*.png`.

**Abas da v1:** Módulos, Assistente, Tema e Dados e backup. Integrações e Avisos no celular ficam para a v1.1 e não aparecem. As abas Assistente e Tema já existem; não mude o que funciona.

**Módulos**
- Os módulos da v1 agrupados em Profissional e Pessoal, com toggles e o fólio "N de 5 ligados".
- A explicação: "O menu mostra só os módulos ligados. Desligar não apaga nada.".
- Desligar o módulo da tela atual não pode deixar a pessoa num beco.
- O Hoje e o Assistente não são módulos e não desligam.

**Dados e backup**
- "Exportar tudo" baixa um JSON com os dados da loja (sem `ui`), com o nome `nexus-AAAA-MM-DD.json`.
- Um texto honesto: por enquanto os dados ficam só neste navegador e a sincronização chega com a conta. Nada de importar backup nesta rodada.
- A seção Conta, com "Sair" (`acesso/sair`) e confirmação, porque sair interrompe o que está aberto.

**Mais (celular)**
- Lista dos módulos ligados por grupo, com ícone e contagem quando houver.
- Depois os destinos Alertas (com o número de não lidos, por `contarNaoLidos`) e Configurações.
- Siga o padrão das telas de lista do Figma: `LinhaLista`, `Secao` e cabeçalho de celular.
- No desktop, `#/mais` não aparece no menu; se alguém abrir a rota, a tela mostra a mesma lista sem quebrar.

**Testes.** Toggles mudam `config.modulos`, o menu reflete, o estado de módulo desligado aparece, o export gera um JSON válido sem `ui`, o Sair pede confirmação, e o Mais lista só o que está ligado.
