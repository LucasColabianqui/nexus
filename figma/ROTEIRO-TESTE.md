# Teste do protótipo do Nexus: roteiro

## Para que serve
Descobrir, antes de programar, se três coisas funcionam para quem o Nexus quer atender:
- o Hoje responde "o que eu faço agora?" em menos de 5 segundos;
- o cartão de proposta do assistente é entendido e conferido antes do Confirmar;
- registrar um gasto por voz e fazer um Pomodoro parecem fáceis.

## Quem
- **3 a 5 universitários** que estudam e trabalham ou estagiam e usam celular o dia todo.
- Ao menos 1 que já usou um app de tarefas e 1 que nunca usou.
- Não pode ser ninguém que tenha visto o redesenho.

## Preparação
1. No Figma, abra a página **07 · Fluxos**. Clique em **Apresentar** e escolha o ponto de partida. Os fluxos são:
   - "A · Montar o dia com o assistente", no desktop;
   - "B · Gasto por voz no celular";
   - "C · Pomodoro e sessão registrada", no celular.
2. Para o B e o C, mande o link do protótipo para o celular da pessoa. Para o A, use o computador.
3. Grave a tela e o áudio, com permissão. Uma pessoa conduz e outra anota.
4. Cada sessão leva uns 20 minutos.

## Abertura (2 min)
> "Estamos testando o desenho, não você. Não existe resposta errada. Pense em voz alta: diga o que está vendo, o que espera que aconteça e o que te confunde. Algumas partes não funcionam porque é um protótipo; se algo não responder, é normal."

## Tarefas
Leia uma por vez, sem mostrar onde clicar.

### 0. Cinco segundos (na tela A1, Hoje)
Mostre a tela por **5 segundos** e esconda. Pergunte:
- "O que essa pessoa tem que fazer agora?"
- "O que mais você lembra?"

**Sucesso:** a pessoa cita "Revisar lista 3 de Cálculo II" ou "o cartão Agora".

### A. Montar o dia (desktop)
> "Seu dia está bagunçado e a reunião com a Ana mudou para quarta. Peça ajuda ao Nexus para organizar o dia."

O que observar:
- Encontra "Monte meu dia" sem ajuda?
- Na proposta, lê as 3 mudanças antes de agir?
- Entende por que o Confirmar está desabilitado?
- Responde a decisão e confirma?
- Depois de aplicado, percebe que pode desfazer?

Perguntas depois:
- "O que mudou no seu dia?"
- "Você sentiria segurança de deixar o assistente fazer isso?"

**Sucesso:** confirma depois de responder a decisão e explica pelo menos 2 das 3 mudanças.

### B. Gasto por voz (celular)
> "Você acabou de gastar 45 reais no mercado. Registre isso falando."

O que observar:
- Acha o + e o microfone?
- Confere o cartão de confirmação antes de tocar em Confirmar?
- Nota o envelope e a hora?

Perguntas depois:
- "Onde esse gasto foi parar?"
- "E se o app tivesse entendido errado, o que você faria?"

**Sucesso:** chega em Finanças e sabe dizer onde corrigiria um erro (Editar).

### C. Pomodoro (celular)
> "Você vai estudar Cálculo agora. Use o Nexus para cronometrar e depois encerre a sessão."

O que observar:
- Acha "Iniciar Pomodoro"?
- Entende a pausa e a sugestão?
- Encontra onde a sessão ficou registrada?

**Sucesso:** termina em "Sessão registrada" e explica o que mudou (13h20 de 20h).

## Fechamento (3 min)
- "De 1 a 7, quão fácil foi cada tarefa?" Uma nota por tarefa: é a SEQ.
- "O que você mudaria primeiro?"
- "O 'Jogador' com o personagem o Nó: te anima, te irrita ou tanto faz?" Mostre a tela do Jogador por 10 s.
- "Usaria no dia a dia? Por quê?"

## Registro (uma linha por pessoa e tarefa)

| Pessoa | Tarefa | Sucesso (sim / com ajuda / não) | Tempo | Erros e hesitações | Nota de 1 a 7 | Frase marcante |
|---|---|---|---|---|---|---|
| P1 | 0 |  |  |  |  |  |
| P1 | A |  |  |  |  |  |
| P1 | B |  |  |  |  |  |
| P1 | C |  |  |  |  |  |

## Como decidir depois
| Resultado | Leitura |
|---|---|
| Um problema que aparece em **2 ou mais pessoas** | Muda o desenho antes de programar. |
| Problema que aparece em 1 pessoa | Vai para a lista e é observado de novo. |
| Tarefa A com sucesso abaixo de 4 em 5, ou alguém confirma sem ler a proposta | O cartão de proposta precisa de revisão. Esse é o maior risco do produto. |
| Teste de 5 segundos falha | O Hoje precisa de outra hierarquia antes de qualquer outra coisa. |

Leve os resultados para a página 08 do Figma, no bloco "Crítica de design".
