"""Aplica nos scripts de figma/scripts as mesmas trocas de texto de aplicar-textos.js.

Textos curtos (até 16 caracteres) só trocam quando o literal inteiro está entre aspas,
para não estragar valores maiores (ex.: 'R$ 1.240' dentro de 'R$ 1.240,00').
Uso: python -I figma/ferramentas/trocar-nos-scripts.py
"""
import json
import pathlib
import re

RAIZ = pathlib.Path(__file__).resolve().parent.parent
FONTE = RAIZ / "scripts" / "aplicar-textos.js"

texto = FONTE.read_text(encoding="utf-8")
bloco = re.search(r"/\*PARES\*/(.*?)/\*FIM\*/", texto, re.S).group(1)
pares = json.loads(bloco)
subst = json.loads(re.search(r"/\*SUBST\*/(.*?)/\*FIMSUBST\*/", texto, re.S).group(1))

relatorio = {}
for js in sorted((RAIZ / "scripts").glob("*.js")):
    if js.name == FONTE.name:
        continue
    src = js.read_text(encoding="utf-8")
    novo_src = src
    for atual, novo in pares:
        if len(atual) <= 16:
            for q in ("'", '"', "`"):
                novo_src = novo_src.replace(q + atual + q, q + novo + q)
        else:
            # Em literais com aspas simples, as aspas duplas do texto aparecem cruas; com aspas duplas, escapadas.
            # O lookahead impede trocar de novo um valor já corrigido ("R$ 30" dentro de "R$ 30,00").
            for a, n in ((atual, novo), (atual.replace('"', '\\"'), novo.replace('"', '\\"'))):
                novo_src = re.sub(re.escape(a) + r"(?![\d,])", lambda _m, n=n: n, novo_src)
    for atual, novo in subst:
        novo_src = novo_src.replace(atual, novo)
    if novo_src != src:
        js.write_text(novo_src, encoding="utf-8", newline="")
        relatorio[js.name] = "alterado"

print(json.dumps(relatorio, ensure_ascii=False, indent=1))
