"""Paleta mestra: rampas de 5 tons geradas em OKLCH com deslocamento de matiz.

Índice da rampa: 0 = tinta (contorno colorido), 1 = sombra, 2 = base, 3 = luz, 4 = brilho.
Sombras puxam para azul‑violeta (h≈285°), luzes para amarelo quente (h≈85°).
Fonte única de verdade: tudo que é desenhado usa SOMENTE estas cores.
"""
import json, math, os

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, '..', '..'))

# nome: (hex base, grupo)
BASES = {
    # personagem e equipamento
    'pele':        ('#d49a6a', 'personagem'),
    'cabelo':      ('#6e4429', 'personagem'),
    'couro':       ('#8f5b33', 'personagem'),
    'caqui':       ('#bfa46a', 'personagem'),
    'oliva':       ('#6f7a43', 'personagem'),
    'lenco':       ('#c0453a', 'personagem'),
    'jeans':       ('#4b6b98', 'personagem'),
    'metal':       ('#8d97a8', 'material'),
    'bronze':      ('#b67b3a', 'material'),
    'ouro':        ('#e6b437', 'material'),
    'madeira':     ('#8b5d3a', 'material'),
    # natureza
    'folha':       ('#4f9b45', 'natureza'),
    'selva':       ('#2f8061', 'natureza'),
    'cogumelo':    ('#8c50b3', 'natureza'),
    'biolum':      ('#4ed8d0', 'natureza'),
    'agua':        ('#3b80c6', 'natureza'),
    'lava':        ('#f06a1e', 'natureza'),
    'solo':        ('#735a42', 'natureza'),
    # rochas
    'arenito':     ('#c79b62', 'rocha'),
    'folhelho':    ('#5c5b66', 'rocha'),
    'carvao':      ('#34323a', 'rocha'),
    'granito':     ('#c39b92', 'rocha'),
    'itabirito':   ('#9e4c3a', 'rocha'),
    'hematita':    ('#6f7282', 'rocha'),
    'xisto':       ('#7b8c7d', 'rocha'),
    'quartzito':   ('#d6cdbd', 'rocha'),
    'marmore':     ('#e6e2db', 'rocha'),
    'basalto':     ('#42465a', 'rocha'),
    'pegmatito':   ('#d8a79c', 'rocha'),
    'kimberlito':  ('#4f7c77', 'rocha'),
    'embasamento': ('#5e5560', 'rocha'),
    # minerais
    'malaquita':   ('#2f9c6b', 'mineral'),
    'cassiterita': ('#6a4532', 'mineral'),
    'turmalina':   ('#d0537e', 'mineral'),
    'rubi':        ('#c9283e', 'mineral'),
    'ametista':    ('#9c5ad8', 'mineral'),
    'diamante':    ('#bfe3f2', 'mineral'),
    'esmeralda':   ('#2fb56c', 'mineral'),
    'enxofre':     ('#e6d244', 'mineral'),
    # civilização e interface
    'ouralem':     ('#bb9b67', 'civilizacao'),
    'pergaminho':  ('#e7d4a6', 'interface'),
    'neutro':      ('#8a8798', 'interface'),
}

# --- conversões OKLab ---------------------------------------------------------
def _lin(c): return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
def _gam(c): return 12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055

def hex_rgb(h): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
def rgb_hex(r): return '#%02x%02x%02x' % tuple(r)

def rgb_oklch(rgb):
    r, g, b = (_lin(v / 255) for v in rgb)
    l = (0.4122214708*r + 0.5363325363*g + 0.0514459929*b) ** (1/3)
    m = (0.2119034982*r + 0.6806995451*g + 0.1073969566*b) ** (1/3)
    s = (0.0883024619*r + 0.2817188376*g + 0.6299787005*b) ** (1/3)
    L = 0.2104542553*l + 0.7936177850*m - 0.0040720468*s
    a = 1.9779984951*l - 2.4285922050*m + 0.4505937099*s
    bb = 0.0259040371*l + 0.7827717662*m - 0.8086757660*s
    return L, math.hypot(a, bb), math.degrees(math.atan2(bb, a)) % 360

def oklch_rgb(L, C, h):
    a, b = C * math.cos(math.radians(h)), C * math.sin(math.radians(h))
    l = (L + 0.3963377774*a + 0.2158037573*b) ** 3
    m = (L - 0.1055613458*a - 0.0638541728*b) ** 3
    s = (L - 0.0894841775*a - 1.2914855480*b) ** 3
    r = 4.0767416621*l - 3.3077115913*m + 0.2309699292*s
    g = -1.2684380046*l + 2.6097574011*m - 0.3413193965*s
    bl = -0.0041960863*l - 0.7034186147*m + 1.7076147010*s
    return r, g, bl

def dentro(L, C, h):
    return all(-1e-4 <= v <= 1 + 1e-4 for v in oklch_rgb(L, C, h))

def para_rgb(L, C, h):
    L = min(max(L, 0.0), 1.0)
    while C > 0 and not dentro(L, C, h):
        C -= 0.002
    return tuple(int(round(min(max(_gam(max(v, 0)), 0), 1) * 255)) for v in oklch_rgb(L, max(C, 0), h))

def puxa(h, alvo, graus):
    d = ((alvo - h + 540) % 360) - 180
    return (h + max(-abs(graus), min(abs(graus), d))) % 360

def rampa(base):
    L, C, h = rgb_oklch(hex_rgb(base))
    cinza = C < 0.03
    tons = [
        # tinta: escura e saturada na matiz da rampa, puxada para violeta (contorno colorido, nunca preto)
        (min(max(L * 0.40, 0.20), 0.30), min(C * 0.75, 0.09) + 0.02, puxa(h, 300, 30)),
        (L * 0.76, C * 0.95, puxa(h, 285, 0 if cinza else 14)),
        (L, C, h),
        (L + (1 - L) * 0.34, C * 0.88, puxa(h, 85, 0 if cinza else 10)),
        (L + (1 - L) * 0.64, C * 0.62, puxa(h, 85, 0 if cinza else 20)),
    ]
    return [rgb_hex(para_rgb(*t)) for t in tons]

def gerar():
    paleta = {n: rampa(b) for n, (b, _) in BASES.items()}
    grupos = {n: g for n, (_, g) in BASES.items()}
    todas = [c for r in paleta.values() for c in r]
    assert len(set(todas)) == len(todas), 'cores repetidas entre rampas'
    assert '#000000' not in todas and '#ffffff' not in todas
    d = os.path.join(RAIZ, 'arte', 'paleta')
    os.makedirs(d, exist_ok=True)
    json.dump({'rampas': paleta, 'grupos': grupos,
               'indices': ['tinta', 'sombra', 'base', 'luz', 'brilho']},
              open(os.path.join(d, 'mestra.json'), 'w'), indent=1, ensure_ascii=False)
    with open(os.path.join(d, 'mestra.gpl'), 'w') as f:
        f.write('GIMP Palette\nName: Paleta mestra\nColumns: 5\n#\n')
        for n, r in paleta.items():
            for i, c in enumerate(r):
                f.write('%3d %3d %3d\t%s_%d\n' % (*hex_rgb(c), n, i))
    from PIL import Image
    im = Image.new('RGBA', (5, len(paleta)))
    for y, r in enumerate(paleta.values()):
        for x, c in enumerate(r):
            im.putpixel((x, y), hex_rgb(c) + (255,))
    im.save(os.path.join(d, 'mestra.png'))
    print('paleta:', len(paleta), 'rampas,', len(todas), 'cores')
    return paleta

if __name__ == '__main__':
    gerar()
