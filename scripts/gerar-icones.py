"""
Gera os ícones PNG do app instalável (public/icones/) a partir do símbolo da marca (o "N" com o nó cobre,
public/marca/marca-simbolo-tipo-padrao-escuro.svg), desenhado aqui com o PIL. Rodar de novo se a marca mudar:

    python -I scripts/gerar-icones.py

- nexus-192.png e nexus-512.png: o ícone comum (Android, Chrome, Edge).
- nexus-maskable-512.png: o Android recorta em círculo, gota ou quadrado: o símbolo fica menor, dentro da área segura
  (o círculo central de 80%).
- apple-touch-icon.png (180): a tela inicial do iPhone (o iOS arredonda os cantos sozinho; não aceita transparência).
"""
from pathlib import Path

from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parent.parent
SAIDA = RAIZ / 'public' / 'icones'

FUNDO = (23, 26, 31)  # #171A1F, o fundo do tema escuro
TRACO = (233, 236, 240)  # #E9ECF0
COBRE = (240, 136, 74)  # #F0884A

# O símbolo no viewBox 24×24 (do SVG): as duas hastes, os dois tracinhos da diagonal e o nó.
HASTES = [((5.25, 4), (5.25, 20)), ((18.75, 4), (18.75, 20))]
DIAGONAIS = [((5.93, 4.806), (8.37, 7.7)), ((15.63, 16.3), (18.07, 19.194))]
NO = ((12, 12), 3.125)
ESPESSURA = 2.5
SUPER = 4  # desenha em 4× e reduz: bordas lisas


def desenhar(tamanho: int, escala_simbolo: float) -> Image.Image:
    """`escala_simbolo`: quanto do lado o viewBox de 24 ocupa (1 = o viewBox inteiro)."""
    t = tamanho * SUPER
    img = Image.new('RGB', (t, t), FUNDO)
    d = ImageDraw.Draw(img)
    lado = t * escala_simbolo
    origem = (t - lado) / 2
    u = lado / 24

    def ponto(p):
        return (origem + p[0] * u, origem + p[1] * u)

    largura = round(ESPESSURA * u)
    for a, b in HASTES + DIAGONAIS:
        d.line([ponto(a), ponto(b)], fill=TRACO, width=largura)
    (cx, cy), r = NO
    x, y = ponto((cx, cy))
    d.ellipse([x - r * u, y - r * u, x + r * u, y + r * u], fill=COBRE)
    return img.resize((tamanho, tamanho), Image.LANCZOS)


def main():
    SAIDA.mkdir(parents=True, exist_ok=True)
    # Comum e Apple: o símbolo com folga (o viewBox ocupa 80% do lado; o desenho, uns 54%).
    for nome, tamanho in [('nexus-192.png', 192), ('nexus-512.png', 512), ('apple-touch-icon.png', 180)]:
        desenhar(tamanho, 0.8).save(SAIDA / nome, optimize=True)
    # Maskable: o canto mais distante do símbolo fica a ~53% do raio, bem dentro do círculo seguro de 80%.
    desenhar(512, 0.6).save(SAIDA / 'nexus-maskable-512.png', optimize=True)
    print('ícones em', SAIDA)


if __name__ == '__main__':
    main()
