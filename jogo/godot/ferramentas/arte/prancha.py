"""Pranchas de revisão (documentação, não arte do jogo): herói, rochas e chão ampliados + GIF de caminhada."""
import os, sys, json, glob
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from modelador import RAIZ, PAL

OUT = os.path.join(RAIZ, 'arte', 'pranchas')
FUNDO = (38, 30, 40, 255)
try:
    FONTE = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 28)
    FONTE_P = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 22)
except Exception:
    FONTE = FONTE_P = ImageFont.load_default()

def heroi():
    im = Image.open(os.path.join(RAIZ, 'arte/personagens/heroi/heroi.png'))
    meta = json.load(open(os.path.join(RAIZ, 'arte/personagens/heroi/heroi.json')))
    E = 5
    W = 260 + 6 * 64 * E; H = 80 + len(meta['animacoes']) * 64 * E
    pr = Image.new('RGBA', (W, H), FUNDO); d = ImageDraw.Draw(pr)
    d.text((24, 20), 'Geólogo — folha de animação (quadro 64×64, pés em y=58, 10 fps)', font=FONTE, fill=(240, 225, 190))
    for a in meta['animacoes']:
        j = a['linha']
        d.text((24, 80 + j * 64 * E + 150), a['nome'], font=FONTE_P, fill=(220, 200, 170))
        for i in range(a['quadros']):
            q = im.crop((i * 64, j * 64, i * 64 + 64, j * 64 + 64)).resize((64 * E, 64 * E), Image.NEAREST)
            pr.alpha_composite(q, (260 + i * 64 * E, 80 + j * 64 * E))
    pr.save(os.path.join(OUT, 'prancha_heroi.png'))
    # GIF: caminhada nas 4 direções, lado a lado
    E = 6; fr = []
    linhas = {a['nome']: a['linha'] for a in meta['animacoes']}
    for i in range(6):
        f = Image.new('RGBA', (4 * 64 * E, 64 * E), FUNDO)
        for k, n in enumerate(['andar_frente', 'andar_direita', 'andar_costas', 'andar_esquerda']):
            q = im.crop((i * 64, linhas[n] * 64, i * 64 + 64, linhas[n] * 64 + 64)).resize((64 * E, 64 * E), Image.NEAREST)
            f.alpha_composite(q, (k * 64 * E, 0))
        fr.append(f.convert('RGB'))
    fr[0].save(os.path.join(OUT, 'heroi_andando.gif'), save_all=True, append_images=fr[1:], duration=100, loop=0)

def rochas():
    arqs = sorted(glob.glob(os.path.join(RAIZ, 'arte/tiles/paredes/*.png')))
    E = 4; cw = 3 * 32 * E + 40
    cols = 4; rows = (len(arqs) + cols - 1) // cols
    pr = Image.new('RGBA', (cols * cw + 40, 90 + rows * (4 * 32 * E + 70)), FUNDO); d = ImageDraw.Draw(pr)
    d.text((24, 20), 'Rochas — bloco 3×2 montado com o encaixe automático (topo 32 + face 24)', font=FONTE, fill=(240, 225, 190))
    for k, a in enumerate(arqs):
        t = Image.open(a); nome = os.path.basename(a)[:-4]
        meta = json.load(open(os.path.join(RAIZ, 'dados/rochas', nome + '.tres').replace('.tres', '.tres'))) if False else None
        bloco = Image.new('RGBA', (3 * 32, 2 * 32 + 24), (0, 0, 0, 0))
        for y in range(2):
            for x in range(3):
                bits = (1 if y == 0 else 0) | (2 if x == 2 else 0) | (4 if y == 1 else 0) | (8 if x == 0 else 0)
                bloco.alpha_composite(t.crop((bits * 32, 0, bits * 32 + 32, 56)), (x * 32, y * 32))
        ox, oy = 20 + (k % cols) * cw, 90 + (k // cols) * (4 * 32 * E + 70)
        pr.alpha_composite(bloco.resize((bloco.width * E, bloco.height * E), Image.NEAREST), (ox, oy + 40))
        d.text((ox, oy), nome.capitalize(), font=FONTE_P, fill=(230, 210, 175))
    pr.save(os.path.join(OUT, 'prancha_rochas.png'))

def paleta():
    E = 26
    rs = PAL['rampas']
    pr = Image.new('RGBA', (60 + 6 * (5 * E + 190), 80 + ((len(rs) + 5) // 6) * (E + 14)), FUNDO); d = ImageDraw.Draw(pr)
    d.text((24, 20), f'Paleta mestra — {len(rs)} rampas × 5 tons (tinta, sombra, base, luz, brilho)', font=FONTE, fill=(240, 225, 190))
    for k, (n, cs) in enumerate(rs.items()):
        ox, oy = 24 + (k % 6) * (5 * E + 190), 80 + (k // 6) * (E + 14)
        for i, c in enumerate(cs):
            d.rectangle([ox + i * E, oy, ox + i * E + E - 1, oy + E - 1], fill=c)
        d.text((ox + 5 * E + 8, oy + 1), n, font=FONTE_P, fill=(220, 200, 170))
    pr.save(os.path.join(OUT, 'prancha_paleta.png'))

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    heroi(); rochas(); paleta()
    print('pranchas em', OUT)
