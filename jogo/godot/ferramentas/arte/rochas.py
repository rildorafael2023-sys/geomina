"""Tiles de rocha (paredes em 3/4) e de chão — texturas diagnósticas por litologia.

Parede: quadro 32×56 = topo 32×32 + face frontal 32×24. 16 variações (bits N=1, L=2, S=4, O=8 indicam
VIZINHO ABERTO) para encaixe automático. Chão: 4 variações 32×32 emendáveis.
Toda textura é periódica em x (as faces se emendam lado a lado) e passa pela limpeza de órfãos.
"""
import os, sys, json
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from modelador import RID, cor, RAIZ

T = 32; FACE = 24


def ruido(w, h, cel, rng):
    """Ruído de valor periódico (w e h múltiplos de cel), suavizado."""
    gw, gh = w // cel, h // cel
    g = rng.random((gh, gw))
    ys, xs = np.mgrid[0:h, 0:w]
    fx, fy = xs / cel, ys / cel
    x0, y0 = np.floor(fx).astype(int), np.floor(fy).astype(int)
    tx, ty = fx - x0, fy - y0
    tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
    a = g[y0 % gh, x0 % gw]; b = g[y0 % gh, (x0 + 1) % gw]
    c = g[(y0 + 1) % gh, x0 % gw]; d = g[(y0 + 1) % gh, (x0 + 1) % gw]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty


def fbm(w, h, rng, cels=(8, 4)):
    n = sum(ruido(w, h, c, rng) * (1 / (i + 1)) for i, c in enumerate(cels))
    return (n - n.min()) / (n.max() - n.min() + 1e-9)


class Tex:
    def __init__(self, w, h, rampa):
        self.w, self.h = w, h
        self.r = np.full((h, w), RID[rampa], np.int16)
        self.s = np.full((h, w), 2, np.int8)

    def pinta(self, mask, rampa, tom):
        self.r[mask] = RID[rampa]; self.s[mask] = tom

    def mancha(self, rng, n, rampa, tom, tamanhos=((2, 1), (1, 2), (2, 2)), wrapy=True):
        """Grãos de ≥2 px (nunca 1 px solto)."""
        for _ in range(n):
            gw, gh = tamanhos[rng.integers(len(tamanhos))]
            x, y = rng.integers(self.w), rng.integers(self.h if wrapy else self.h - gh + 1)
            for dy in range(gh):
                for dx in range(gw):
                    self.r[(y + dy) % self.h, (x + dx) % self.w] = RID[rampa]
                    self.s[(y + dy) % self.h, (x + dx) % self.w] = tom

    def limpar(self, wrap=True):
        for _ in range(3):
            r2, s2 = self.r.copy(), self.s.copy()
            for y in range(self.h):
                for x in range(self.w):
                    c = (self.r[y, x], self.s[y, x])
                    v8 = []
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            if dx or dy:
                                yy, xx = y + dy, (x + dx) % self.w
                                if wrap: yy %= self.h
                                elif not 0 <= yy < self.h: continue
                                v8.append((self.r[yy, xx], self.s[yy, xx]))
                    if c not in v8:
                        v4 = []
                        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                            yy, xx = y + dy, (x + dx) % self.w
                            if wrap: yy %= self.h
                            elif not 0 <= yy < self.h: continue
                            v4.append((self.r[yy, xx], self.s[yy, xx]))
                        r2[y, x], s2[y, x] = max(set(v4), key=v4.count)
            self.r, self.s = r2, s2
        return self


# ---------------------------------------------------------------- texturas diagnósticas (face 32×24)
def tex_arenito(rng, w, h):
    t = Tex(w, h, 'arenito'); n = fbm(w, h, rng)
    for y in range(h):
        for x in range(w):
            camada = (y + int(2 * np.sin(x / w * 2 * np.pi))) % 8
            t.s[y, x] = 3 if camada < 3 else 2
            if camada == 7: t.s[y, x] = 1  # plano de acamamento
    # estratificação cruzada no estrato do meio
    for x in range(0, w, 6):
        for k in range(4):
            yy = 9 + k; xx = (x + k) % w
            t.s[yy, xx] = 1
    t.mancha(rng, 10, 'arenito', 4, ((2, 1),))
    return t

def tex_folhelho(rng, w, h):
    t = Tex(w, h, 'folhelho')
    for y in range(h):
        t.s[y, :] = (2, 2, 1, 2, 3, 2)[y % 6]
    for _ in range(5):  # fissilidade: trincas horizontais curtas
        y, x = rng.integers(h), rng.integers(w); L = rng.integers(4, 9)
        for k in range(L): t.s[y, (x + k) % w] = 0
    return t

def tex_granito(rng, w, h):
    t = Tex(w, h, 'granito'); n = fbm(w, h, rng, (8,))
    t.s[:] = np.where(n > 0.55, 2, 1) + (n > 0.8)
    t.mancha(rng, 26, 'quartzito', 3)          # quartzo
    t.mancha(rng, 18, 'carvao', 2)             # biotita
    t.mancha(rng, 14, 'granito', 3, ((2, 2), (3, 2)))  # feldspato
    return t

def tex_itabirito(rng, w, h):
    t = Tex(w, h, 'itabirito')
    for y in range(h):
        for x in range(w):
            b = (y + int(1.5 * np.sin(x / w * 4 * np.pi))) % 6
            if b < 3: t.r[y, x], t.s[y, x] = RID['hematita'], (3 if b == 0 else 2)
            else: t.s[y, x] = 2 if b < 5 else 1
    return t

def tex_xisto(rng, w, h):
    t = Tex(w, h, 'xisto')
    for y in range(h):
        for x in range(w):
            f = (y + 2.2 * np.sin(x / w * 2 * np.pi * 2 + y * 0.3)) % 4
            t.s[y, x] = 1 if f < 1 else (2 if f < 3 else 3)
    t.mancha(rng, 12, 'xisto', 4, ((2, 1),))  # brilho de mica
    return t

def tex_quartzito(rng, w, h):
    t = Tex(w, h, 'quartzito'); n = fbm(w, h, rng)
    t.s[:] = np.where(n > 0.62, 3, 2); t.s[n < 0.22] = 1
    for _ in range(2):  # fraturas
        x, y = rng.integers(w), rng.integers(h)
        for k in range(7):
            t.s[(y + k) % h, (x + k // 2) % w] = 0
    return t

def tex_marmore(rng, w, h):
    t = Tex(w, h, 'marmore'); n = fbm(w, h, rng, (8, 4))
    t.s[:] = np.where(n > 0.5, 3, 2)
    veio = np.abs(n - 0.42) < 0.035
    t.pinta(veio, 'neutro', 3)
    t.pinta(np.abs(n - 0.42) < 0.012, 'neutro', 2)
    return t

def tex_basalto(rng, w, h):
    t = Tex(w, h, 'basalto'); n = fbm(w, h, rng)
    t.s[:] = np.where(n > 0.6, 2, 1)
    for x in range(0, w, 8):  # disjunção colunar
        t.s[:, x] = 0; t.s[:, (x + 1) % w] = 3
    for _ in range(5):  # vesículas
        x, y = rng.integers(2, w - 2), rng.integers(1, h - 3)
        if x % 8 in (0, 1, 7): continue
        t.s[y, x] = t.s[y, x + 1] = 0; t.s[y + 1, x] = 0; t.s[y + 1, x + 1] = 3
    return t

def tex_pegmatito(rng, w, h):
    t = Tex(w, h, 'pegmatito')
    pts = [(rng.integers(w), rng.integers(h)) for _ in range(9)]
    mins = [('pegmatito', 2), ('pegmatito', 3), ('quartzito', 3), ('pegmatito', 2), ('carvao', 2),
            ('quartzito', 4), ('pegmatito', 3), ('metal', 3), ('pegmatito', 2)]
    for y in range(h):
        for x in range(w):
            ds = sorted(((min(abs(x - px), w - abs(x - px)) ** 2 + (y - py) ** 2 * 2.2, i) for i, (px, py) in enumerate(pts)))
            i = ds[0][1]
            if ds[1][0] - ds[0][0] < 6:
                t.r[y, x], t.s[y, x] = RID['pegmatito'], 1  # contato entre cristais
            else:
                t.r[y, x], t.s[y, x] = RID[mins[i][0]], mins[i][1]
    return t

def tex_kimberlito(rng, w, h):
    t = Tex(w, h, 'kimberlito'); n = fbm(w, h, rng, (4,))
    t.s[:] = np.where(n > 0.5, 2, 1)
    for _ in range(6):  # xenólitos angulosos
        x, y = rng.integers(w), rng.integers(h); a, b = rng.integers(2, 5), rng.integers(2, 4)
        rr, tom = [('granito', 2), ('basalto', 2), ('marmore', 2), ('xisto', 3)][rng.integers(4)]
        for dy in range(b):
            for dx in range(a - (dy % 2)):
                t.r[(y + dy) % h, (x + dx) % w] = RID[rr]; t.s[(y + dy) % h, (x + dx) % w] = tom
    return t

def tex_embasamento(rng, w, h):
    t = Tex(w, h, 'embasamento')
    for y in range(h):
        for x in range(w):
            f = (y + 3 * np.sin(x / w * 2 * np.pi + y * 0.25)) % 7
            if f < 2: t.r[y, x], t.s[y, x] = RID['granito'], 2
            else: t.s[y, x] = 2 if f < 5 else 1
    return t

ROCHAS = {
    'arenito': tex_arenito, 'folhelho': tex_folhelho, 'granito': tex_granito,
    'itabirito': tex_itabirito, 'xisto': tex_xisto, 'quartzito': tex_quartzito,
    'marmore': tex_marmore, 'basalto': tex_basalto, 'pegmatito': tex_pegmatito,
    'kimberlito': tex_kimberlito, 'embasamento': tex_embasamento,
}


def limpar_quadro(R, S):
    """Órfão (sem vizinho‑8 igual) assume a cor mais comum dos vizinhos‑4; tinta e vazio ficam."""
    h, w = R.shape
    for _ in range(3):
        for y in range(h):
            for x in range(w):
                if R[y, x] < 0 or S[y, x] == 0:
                    continue
                c = (R[y, x], S[y, x])
                v8 = [(R[y+dy, x+dx], S[y+dy, x+dx]) for dy in (-1, 0, 1) for dx in (-1, 0, 1)
                      if (dx or dy) and 0 <= y+dy < h and 0 <= x+dx < w]
                if c in v8:
                    continue
                v4 = [(R[y+dy, x+dx], S[y+dy, x+dx]) for dx, dy in ((1,0),(-1,0),(0,1),(0,-1))
                      if 0 <= y+dy < h and 0 <= x+dx < w and R[y+dy, x+dx] >= 0 and S[y+dy, x+dx] != 0]
                if v4:
                    R[y, x], S[y, x] = max(set(v4), key=v4.count)


def parede(nome, semente=1):
    rng = np.random.default_rng(semente)
    face = ROCHAS[nome](rng, T, FACE).limpar()
    topo = ROCHAS[nome](rng, T, T).limpar()
    rr = RID[nome]
    # topo: massa escura (até 2 tons), lê como "teto" da rocha
    # topo: massa escura (tinta + sombra), a textura aparece só como sombra discreta
    topo.r[:] = rr
    pontos = ruido(T, T, 4, rng) * 0.6 + rng.random((T, T)) * 0.4 > 0.70
    topo.s[:] = np.where(pontos, 1, 0)
    topo.limpar()
    # face: luz de cima (topo da face mais claro), oclusão embaixo
    for y in range(FACE):
        if y < 2: face.s[y] = np.minimum(face.s[y] + 1, 4)
        elif y >= FACE - 4: face.s[y] = np.maximum(face.s[y] - 1, 1)
    variantes = []
    for bits in range(16):
        N, L, S, O = bits & 1, bits & 2, bits & 4, bits & 8
        R = np.full((T + FACE, T), -1, np.int16); Sh = np.zeros((T + FACE, T), np.int8)
        R[:T], Sh[:T] = topo.r, topo.s
        R[T:], Sh[T:] = face.r, face.s
        def px(y, x, r, s): R[y, x] = r; Sh[y, x] = s
        # bordas do topo onde o vizinho é aberto: aresta clara (luz de cima‑esquerda) por dentro
        if N:
            for x in range(T): px(0, x, rr, 3); px(1, x, rr, 2)
        if O:
            for y in range(T): px(y, 0, rr, 3)
            for y in range(1 if N else 0, T): px(y, 1, rr, 2)
        if L:
            for y in range(T): px(y, T - 1, rr, 2)
            for y in range(T + FACE): px(y, T - 1, rr, 1) if y >= T else None
        if O:
            for y in range(T, T + FACE): px(y, 0, rr, 2)
        if S:
            for x in range(T): px(T - 1, x, rr, 4); px(T - 2, x, rr, 2)  # lábio iluminado topo/face
            for x in range(T): px(T + FACE - 1, x, rr, 0)                # base da face no chão
        # cantos externos arredondados
        if N and O: R[0, 0] = -1
        if N and L: R[0, T - 1] = -1
        if S and O: R[T + FACE - 1, 0] = -1
        if S and L: R[T + FACE - 1, T - 1] = -1
        if not S:  # vizinho sul é parede: a face fica escondida pelo topo dele
            pass
        limpar_quadro(R, Sh)
        variantes.append((R, Sh))
    return variantes


def chao(nome, base, semente=1):
    """Chão calmo: tom base dominante, manchas grandes e suaves, poucos seixos e trincas.
    As variações mudam só os detalhes — nunca o tom geral (sem xadrez)."""
    rng = np.random.default_rng(semente)
    nfundo = fbm(T, T, np.random.default_rng(semente), (16, 8))  # mesmo fundo em todas as variações
    out = []
    for v in range(4):
        t = Tex(T, T, base)
        t.s[:] = 2
        if nome == 'musgo':
            t.mancha(rng, 5, 'folha', 1, ((2, 1), (3, 1)))
        if nome == 'areia':
            for y in range(2, T, 6):
                for x in range(T):
                    if (x + v * 5) % 11 < 6: t.s[(y + (x // 6) % 2) % T, x] = 1  # marcas de ondulação
        # seixos: 2×1 claro com sombra embaixo
        for _ in range(2 + rng.integers(2)):
            x, y = rng.integers(T), rng.integers(T)
            for dx in range(2):
                t.s[y, (x + dx) % T] = 3; t.s[(y + 1) % T, (x + dx) % T] = 1
        if nome in ('pedra', 'terra') and v % 2:
            x, y = rng.integers(T), rng.integers(T)
            for k in range(6): t.s[(y + k // 3) % T, (x + k) % T] = 1  # trinca
        t.limpar()
        out.append((t.r, t.s))
    return out


def salvar(caminho, quadros, fw, fh, meta):
    from PIL import Image
    im = np.zeros((fh, fw * len(quadros), 4), np.uint8)
    for i, (R, S) in enumerate(quadros):
        for y in range(fh):
            for x in range(fw):
                if R[y, x] >= 0:
                    im[y, i * fw + x] = cor(R[y, x], S[y, x]) + (255,)
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    Image.fromarray(im, 'RGBA').save(caminho)
    m = dict(meta); m['quadro'] = [fw, fh]
    json.dump(m, open(caminho[:-4] + '.json', 'w'), indent=1, ensure_ascii=False)


def gerar():
    for i, nome in enumerate(ROCHAS):
        salvar(os.path.join(RAIZ, 'arte', 'tiles', 'paredes', nome + '.png'), parede(nome, 100 + i), T, T + FACE,
               {'tipo': 'parede', 'bits': 'N=1 L=2 S=4 O=8 (vizinho aberto)', 'rocha': nome})
    for i, (nome, base) in enumerate([('terra', 'solo'), ('areia', 'arenito'), ('musgo', 'selva'), ('pedra', 'embasamento')]):
        salvar(os.path.join(RAIZ, 'arte', 'tiles', 'chao', nome + '.png'), chao(nome, base, 200 + i), T, T,
               {'tipo': 'tile', 'papel': 'chao', 'emendavel': True})

if __name__ == '__main__':
    gerar()
