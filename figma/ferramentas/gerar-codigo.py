"""Gera os artefatos para a implementação a partir do que os scripts exportaram do Figma.

Entradas (gravadas pelo servidor local):
  figma/estado/tokens-figma.json       <- scripts/exportar-tokens.js
  figma/estado/componentes-figma.json  <- scripts/exportar-componentes.js (opcional)
Saídas em figma/codigo/:
  tokens.json       tokens no formato DTCG (W3C Design Tokens), com referências entre si
  tokens.css        variáveis CSS: claro no :root (padrão), escuro em [data-theme="dark"],
                    "seguir o sistema" em [data-theme="system"], densidade compacta em [data-density="compact"]
  tipografia.css    uma classe por estilo de texto (.t-display, .t-numero-p ...)
  COMPONENTES.md    especificação dos componentes (props, estados, tokens usados)
  componentes.json  a mesma especificação, para ferramentas
  icones/*.svg      ícones com currentColor
  marca/*.svg       símbolo e assinatura nos dois temas
Uso: python -I figma/ferramentas/gerar-codigo.py
"""
import json
import pathlib
import re
import unicodedata

RAIZ = pathlib.Path(__file__).resolve().parent.parent
ESTADO = RAIZ / "estado"
SAIDA = RAIZ / "codigo"

PESO = {"Regular": 400, "Medium": 500, "SemiBold": 600, "Bold": 700}
FONTE = {
    "Red Hat Display": "var(--fonte-display)",
    "Red Hat Text": "var(--fonte-texto)",
    "Red Hat Mono": "var(--fonte-mono)",
}
COMPACTO = {"tamanho/alvo": 36, "tamanho/linha": 36}


def slug(nome):
    s = unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"[/\s·]+", "-", s)
    return re.sub(r"[^a-z0-9-]", "", s).strip("-")


def css_var(nome):
    return "--" + slug(nome)


def caminho(nome):
    return [slug(p) for p in nome.split("/")]


def inserir(arvore, partes, folha):
    for p in partes[:-1]:
        arvore = arvore.setdefault(p, {})
    arvore[partes[-1]] = folha


def escrever(rel, texto):
    alvo = SAIDA / rel
    alvo.parent.mkdir(parents=True, exist_ok=True)
    alvo.write_text(texto, encoding="utf-8", newline="\n")


# ---------------------------------------------------------------- tokens
def gerar_tokens():
    d = json.loads((ESTADO / "tokens-figma.json").read_text(encoding="utf-8"))
    col = {c["nome"]: c["variaveis"] for c in d["colecoes"]}
    prim, medidas = col["Primitivos"], col["Medidas"]
    temas = {"claro": col["Cor · Light"], "escuro": col["Cor · Dark"]}

    dtcg = {"$description": "Nexus — tokens exportados do Figma (direção Fio do Dia). Gerado; não edite à mão.",
            "primitivos": {}, "medidas": {}, "cor": {}, "elevacao": {}, "tipografia": {}}
    for v in prim:
        inserir(dtcg["primitivos"], caminho(v["nome"]), {"$type": "color", "$value": v["cor"]})
    for v in medidas:
        tok = {"$type": "dimension", "$value": f'{v["valor"]:g}px'}
        if v["descricao"]:
            tok["$description"] = v["descricao"]
        if v["nome"] in COMPACTO:
            tok["$extensions"] = {"nexus.compacto": f'{COMPACTO[v["nome"]]}px'}
        inserir(dtcg["medidas"], caminho(v["nome"]), tok)
    for tema, vs in temas.items():
        for v in vs:
            ref = "{primitivos." + ".".join(caminho(v["alias"]["nome"])) + "}" if v.get("alias") else v.get("cor")
            tok = {"$type": "color", "$value": ref}
            if v["descricao"]:
                tok["$description"] = v["descricao"]
            inserir(dtcg["cor"].setdefault(tema, {}), caminho(v["nome"]), tok)

    # efeitos: geometria por tema, cor ligada à variável semântica do tema
    sombras = {"claro": {}, "escuro": {}}
    for e in d["efeito"]:
        _, tema_fig, nome = e["nome"].split("/")
        tema = "claro" if tema_fig == "Light" else "escuro"
        efs = sorted(e["efeitos"], key=lambda f: f["spread"]) if nome == "Foco" else e["efeitos"]
        partes, dt = [], []
        for f in efs:
            cor = f'var({css_var(f["corVar"]["nome"])})' if f.get("corVar") else f["cor"]
            ref = "{cor." + tema + "." + ".".join(caminho(f["corVar"]["nome"])) + "}" if f.get("corVar") else f["cor"]
            inset = "inset " if f["tipo"] == "INNER_SHADOW" else ""
            partes.append(f'{inset}{f["x"]:g}px {f["y"]:g}px {f["raio"]:g}px {f["spread"]:g}px {cor}')
            dt.append({"color": ref, "offsetX": f'{f["x"]:g}px', "offsetY": f'{f["y"]:g}px', "blur": f'{f["raio"]:g}px', "spread": f'{f["spread"]:g}px'})
        chave = "anel-foco" if nome == "Foco" else slug(nome)
        sombras[tema][chave] = ", ".join(partes)
        inserir(dtcg["elevacao"].setdefault(tema, {}), [chave], {"$type": "shadow", "$value": dt})

    classes = []
    for t in d["texto"]:
        lh = t["alturaLinha"]
        lh_css = f'{lh["value"]:g}px' if lh["unit"] == "PIXELS" else (f'{lh["value"]:g}%' if lh["unit"] == "PERCENT" else "normal")
        ls = t["espacamento"]
        ls_css = f'{ls["value"] / 100:g}em' if ls["unit"] == "PERCENT" else f'{ls["value"]:g}px'
        peso = PESO.get(t["estilo"], 400)
        inserir(dtcg["tipografia"], [slug(t["nome"])], {"$type": "typography", "$description": t["descricao"], "$value": {
            "fontFamily": t["familia"], "fontWeight": peso, "fontSize": f'{t["tamanho"]:g}px', "lineHeight": lh_css, "letterSpacing": ls_css}})
        regras = [f'font-family: {FONTE.get(t["familia"], repr(t["familia"]))};', f"font-weight: {peso};", f'font-size: {t["tamanho"]:g}px;',
                  f"line-height: {lh_css};", f"letter-spacing: {ls_css};"]
        if t["familia"] == "Red Hat Mono":
            regras.append("font-variant-numeric: tabular-nums;")
        if t["decoracao"] == "STRIKETHROUGH":
            regras.append("text-decoration: line-through;")
        desc = f'/* {t["descricao"]} */\n' if t["descricao"] else ""
        classes.append(f'{desc}.t-{slug(t["nome"])} {{\n  ' + "\n  ".join(regras) + "\n}")

    def bloco_cores(vs, recuo="  "):
        return "\n".join(f'{recuo}{css_var(v["nome"])}: ' + (f'var({css_var(v["alias"]["nome"])})' if v.get("alias") else v["cor"]) + ";" for v in vs)

    def bloco_sombras(tema, recuo="  "):
        return "\n".join(f"{recuo}--elevacao-{k}: {s};" if k != "anel-foco" else f"{recuo}--anel-foco: {s};" for k, s in sombras[tema].items())

    css = [
        "/* Nexus — tokens do Fio do Dia. Gerado por figma/ferramentas/gerar-codigo.py a partir do Figma; não edite à mão. */",
        "/* Fontes: https://fonts.googleapis.com/css2?family=Red+Hat+Display:wght@500;600&family=Red+Hat+Text:wght@400;500;600&family=Red+Hat+Mono:wght@400;500&display=swap */",
        "/* Tema: claro é o padrão. <html data-theme=\"dark\"> força o escuro; data-theme=\"system\" segue o sistema. */",
        "/* Densidade: <html data-density=\"compact\"> usa alvos de 36 px, só com ponteiro fino (mouse). No toque, o mínimo segue 44/48 px. */",
        "",
        ":root {",
        "  color-scheme: light;",
        "  --fonte-display: \"Red Hat Display\", system-ui, sans-serif;",
        "  --fonte-texto: \"Red Hat Text\", system-ui, sans-serif;",
        "  --fonte-mono: \"Red Hat Mono\", ui-monospace, monospace;",
        "",
        "  /* primitivos: só para as variáveis semânticas abaixo; não use direto na interface */",
        "\n".join(f'  {css_var(v["nome"])}: {v["cor"]};' for v in prim),
        "",
        "  /* medidas */",
        "\n".join(f'  {css_var(v["nome"])}: {v["valor"]:g}px;' for v in medidas),
        "",
        "  /* cor semântica: tema claro */",
        bloco_cores(temas["claro"]),
        "",
        "  /* elevação e foco: tema claro */",
        bloco_sombras("claro"),
        "}",
        "",
        ':root[data-theme="dark"] {',
        "  color-scheme: dark;",
        bloco_cores(temas["escuro"]),
        bloco_sombras("escuro"),
        "}",
        "",
        "@media (prefers-color-scheme: dark) {",
        '  :root[data-theme="system"] {',
        "    color-scheme: dark;",
        bloco_cores(temas["escuro"], "    "),
        bloco_sombras("escuro", "    "),
        "  }",
        "}",
        "",
        "@media (pointer: fine) {",
        '  :root[data-density="compact"] {',
        "\n".join(f"    {css_var(k)}: {v}px;" for k, v in COMPACTO.items()),
        "  }",
        "}",
        "",
    ]
    escrever("tokens.css", "\n".join(css))
    escrever("tipografia.css", "/* Estilos de texto do Fio do Dia. Gerado; não edite à mão. Requer tokens.css. */\n\n" + "\n\n".join(classes) + "\n")
    escrever("tokens.json", json.dumps(dtcg, ensure_ascii=False, indent=2) + "\n")
    return {"primitivos": len(prim), "medidas": len(medidas), "cores_por_tema": len(temas["claro"]), "texto": len(d["texto"]), "efeitos": len(d["efeito"])}


# ---------------------------------------------------------------- componentes
COR_HEX = re.compile(r'(fill|stroke)="#[0-9a-fA-F]{3,8}"')


def gerar_componentes():
    arq = ESTADO / "componentes-figma.json"
    if not arq.exists():
        return None
    d = json.loads(arq.read_text(encoding="utf-8"))
    for nome, svg in d.get("icones", {}).items():
        escrever(f"icones/{slug(nome.split('/', 1)[1])}.svg", COR_HEX.sub(lambda m: f'{m.group(1)}="currentColor"', svg) + "\n")
    for nome, svg in d.get("marca", {}).items():
        escrever(f"marca/{slug(nome)}.svg", svg + "\n")

    md = ["# Nexus — componentes (Fio do Dia)", "",
          "Gerado por `figma/ferramentas/gerar-codigo.py` a partir da página 01 do Figma. Não edite à mão: mude o Figma e exporte de novo.", "",
          "**Como ler.** Cada propriedade de variante vira uma prop do componente no código. `Estado` lista estados visuais: no código, Hover, Foco, Ativo e Pressionado vêm do CSS (`:hover`, `:focus-visible`, `:active`), não de prop; Desabilitado, Carregando, Erro, Selecionado e afins são props. Os tokens usados são variáveis de `tokens.css`; os estilos de texto são classes de `tipografia.css`.", "",
          "**Regras que valem para todos.**",
          "- O cobre (`--marca-acento`) só aparece em 4 lugares: o nó do agora, o item ativo da navegação, o + de captura e a ação principal. Um só botão Primário por tela.",
          "- Estado nunca só por cor: sempre ícone + texto. Foco sempre visível (`box-shadow: var(--anel-foco)`).",
          "- Alvo mínimo `--tamanho-alvo` (44 px; 36 no compacto com mouse) e `--tamanho-linha-celular` (48 px) no toque. Exceções: Elo (26 px, link dentro de uma linha) e Segmentado/Item (40 px dentro do contêiner de 44).",
          "- Números sempre em Red Hat Mono com algarismos tabulares (estilos Número/*).",
          "- Textos que mudam por variante (mensagens, frações, datas) não são props de texto no Figma; no código, são props normais.", ""]
    total = 0
    for g in d["grupos"]:
        comps = [c for c in g["componentes"] if not c["nome"].startswith("Ícone/")]
        icones = [c["nome"].split("/", 1)[1] for c in g["componentes"] if c["nome"].startswith("Ícone/")]
        md += [f'## {g["nome"]}', ""]
        if icones:
            md += [f"**Ícones ({len(icones)})**, em `icones/` com `currentColor`, 20 px (`--tamanho-icone`) ou 16 px (`--tamanho-icone-p`), traço de 1,5–2 px. Para herdar a cor do texto, use o SVG inline ou como máscara CSS (`mask: url(...)` com `background: currentColor`); dentro de `<img>` o currentColor não funciona. Lista: " + ", ".join(f"`{i}`" for i in icones) + ".", ""]
        for c in comps:
            total += 1
            md += [f'### {c["nome"]}', ""]
            if c["descricao"]:
                md += [c["descricao"], ""]
            md += [f'{c["variantes"]} variante(s) · tamanho padrão {c["largura"]:g} × {c["altura"]:g} px', ""]
            if c["props"]:
                md += ["| Prop | Tipo | Valores | Padrão |", "|---|---|---|---|"]
                for p in c["props"]:
                    valores = " · ".join(p.get("opcoes") or []) or ("texto" if p["tipo"] == "TEXT" else "sim / não" if p["tipo"] == "BOOLEAN" else ", ".join(p.get("preferidos") or []) or "componente")
                    md.append(f'| {p["nome"]} | {p["tipo"].lower()} | {valores} | {p.get("padrao", "")} |')
                md.append("")
            if c["variaveis"]:
                md += ["Tokens: " + ", ".join(f"`{css_var(v)}`" for v in c["variaveis"]), ""]
            if c["estilosTexto"]:
                md += ["Texto: " + ", ".join(f"`.t-{slug(s)}`" for s in c["estilosTexto"]), ""]
            if c["estilosEfeito"]:
                md += ["Efeito: " + ", ".join(s.split("/")[-1] for s in c["estilosEfeito"]), ""]
    escrever("COMPONENTES.md", "\n".join(md))
    escrever("componentes.json", json.dumps({"grupos": d["grupos"]}, ensure_ascii=False, indent=2) + "\n")
    return {"componentes": total, "icones": len(d.get("icones", {})), "marca": len(d.get("marca", {}))}


if __name__ == "__main__":
    print(json.dumps({"tokens": gerar_tokens(), "componentes": gerar_componentes()}, ensure_ascii=False))
