// Revisão de textos (16/11): troca exata de textos nas telas (páginas 01 a 07). Idempotente: rode de novo depois de refazer qualquer script de tela.
// A lista entre PARES e FIM também é lida por figma/ferramentas/trocar-nos-scripts.py para corrigir os literais nos scripts.
(async () => { try {
  const PARES = /*PARES*/[
    ["remarcada 2 vezes", "remarcado 2 vezes"],
    ["entrega 27/11 · R$ 2.400,00 · 3 semanas restantes", "entrega 27/11 · R$ 2.400,00 · 10 dias restantes"],
    ["sex 21/11 · faltam 5 dias", "sex 21/11 · faltam 4 dias"],
    ["Spotify · 2 h 14 min", "Spotify · 2h14"],
    ["Fatura do cartão vence amanhã", "Fatura do cartão vence em 25/11"],
    ["Qua 10:00 · 45 min", "Ter 19:30 · 45 min"],
    ["7 de 7 concluídas. Amanhã começa com 4 tarefas.", "7 de 7 feitas. Amanhã começa com 4 tarefas."],
    ["hoje · leitura com 6 dias seguidos", "hoje · água com 6 dias seguidos"],
    ["Responda 1 decisão para confirmar.", "Falta 1 decisão para confirmar."],
    ["Painel \"Meu mês\" · 4 blocos · salvo às 14:20", "Painel “Meu mês” · 4 blocos · salvo às 14:20"],
    ["Site da padaria · \"pode usar a foto do forno\"", "Site da padaria · “pode usar a foto do forno”"],
    ["\"pode usar a foto do forno\" · hoje 11:15", "“pode usar a foto do forno” · hoje 11:15"],
    ["R$ 1.240", "R$ 1.240,00"],
    ["R$ 380", "R$ 380,00"],
    ["R$ 375 de R$ 500", "R$ 375,00 de R$ 500,00"],
    ["R$ 180 de R$ 200", "R$ 180,00 de R$ 200,00"],
    ["R$ 230 de R$ 200", "R$ 230,00 de R$ 200,00"],
    ["Perto do limite: faltam R$ 20", "Perto do limite: faltam R$ 20,00"],
    ["Perto do limite: faltam R$ 50", "Perto do limite: faltam R$ 50,00"],
    ["Acima do limite em R$ 30", "Acima do limite em R$ 30,00"]
  ]/*FIM*/;
  // Trocas de trecho (dentro de textos maiores). O novo não contém o antigo, então rodar de novo não repete a troca.
  const SUBST = /*SUBST*/[
    ["Organiza minha terça: a reunião", "Monte meu dia. A reunião"]
  ]/*FIMSUBST*/;
  const mapa = new Map(PARES);
  const feitos = {};
  for (const pre of ['01', '02', '03', '04', '05', '06', '07']) {
    const pg = NX.page(pre); if (!pg) continue; await pg.loadAsync();
    for (const t of pg.findAll(n => n.type === 'TEXT' && (mapa.has(n.characters) || SUBST.some(s => n.characters.includes(s[0]))))) {
      for (const f of t.getRangeAllFontNames(0, t.characters.length)) await figma.loadFontAsync(f);
      const antigo = t.characters;
      let novo = mapa.has(antigo) ? mapa.get(antigo) : antigo; let chave = antigo;
      for (const [de, para] of SUBST) if (novo.includes(de)) { novo = novo.split(de).join(para); chave = de; }
      t.characters = novo; feitos[chave] = (feitos[chave] || 0) + 1;
    }
  }
  return { ok: true, feitos, semUso: PARES.map(p => p[0]).concat(SUBST.map(s => s[0])).filter(a => !feitos[a]) };
} catch (e) { return { error: String(e && e.message || e), stack: String(e && e.stack || '').slice(0, 400) }; } })()
