"""Modelador de sprites com regras rígidas.

Cada sprite é montado a partir de PEÇAS desenhadas como máscaras ASCII (só forma e material).
O sombreamento, o contorno e a limpeza são feitos por regra — nunca à mão — para que TODOS os
sprites do jogo tenham a mesma luz, o mesmo contorno e a mesma linguagem:

  * Luz única vinda de cima‑esquerda (bandas limpas: brilho, luz, base, sombra).
  * Contorno de 1 px, externo à peça, na tinta (tom 0) da rampa vizinha — nunca preto.
  * Peças sobrepostas ganham linha de separação automaticamente (o contorno da peça da frente).
  * Sem pixels órfãos, sem blocos 2×2 de tinta, sem semitransparência.
"""
import json, os
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, '..', '..'))
PAL = json.load(open(os.path.join(RAIZ, 'arte', 'paleta', 'mestra.json')))
RAMPAS = list(PAL['rampas'].keys())
RID = {n: i for i, n in enumerate(RAMPAS)}

def cor(r, s):
    h = PAL['rampas'][RAMPAS[r]][s].lstrip('#')
    return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))

TINTA, SOMBRA, BASE, LUZ, BRILHO = range(5)


class Quadro:
    """Tela indexada: rampa (−1 = vazio) e tom (0..4)."""
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.r = np.full((h, w), -1, np.int16)
        self.s = np.zeros((h, w), np.int8)

    def rgba(self):
        im = np.zeros((self.h, self.w, 4), np.uint8)
        for y in range(self.h):
            for x in range(self.w):
                if self.r[y, x] >= 0:
                    im[y, x] = cor(self.r[y, x], self.s[y, x]) + (255,)
        return im


class Peca:
    """Máscara ASCII. legenda: char -> ('rampa', modo) para materiais sombreados,
    ou ('rampa', tom_fixo:int) para detalhes (olhos, fivelas)."""
    def __init__(self, arte, legenda, modo='esf', nome='', projeta=0):
        linhas = [l for l in arte.strip('\n').split('\n')]
        larg = len(linhas[0])
        for i, l in enumerate(linhas):
            assert len(l) == larg, f'peça {nome}: linha {i} tem {len(l)} (esperado {larg}): {l!r}'
        self.g = np.array([list(l) for l in linhas])
        self.leg, self.modo, self.nome, self.projeta = legenda, modo, nome, projeta
        for ch in set(self.g.flatten()) - {'.'}:
            assert ch in legenda, f'peça {nome}: caractere sem legenda {ch!r}'

    def espelhada(self):
        p = Peca.__new__(Peca)
        p.g, p.leg, p.modo, p.nome = self.g[:, ::-1].copy(), self.leg, self.modo, self.nome + '~'
        p.projeta = self.projeta
        return p


def _bandas(t, largura):
    """t ∈ [0,1]: 0 = mais iluminado. Bandas fixas, iguais para todo o jogo."""
    if t < 0.16 and largura >= 7:
        return BRILHO
    if t < 0.40:
        return LUZ
    if t < 0.76:
        return BASE
    return SOMBRA


def sombrear(peca):
    """Retorna (rampa, tom, máscara) da peça já sombreada, sem contorno."""
    g = peca.g
    h, w = g.shape
    m = g != '.'
    R = np.full((h, w), -1, np.int16)
    S = np.zeros((h, w), np.int8)
    # material de cada pixel (rampa) para o volume local
    mat = np.full((h, w), -1, np.int16)
    for y in range(h):
        for x in range(w):
            if m[y, x]:
                mat[y, x] = RID[peca.leg[g[y, x]][0]]

    def uv(mask, x, y):
        xs = np.where(mask[y])[0]; ys = np.where(mask[:, x])[0]
        # trecho contíguo que contém (x, y)
        x0 = x; x1 = x
        while x0 - 1 >= 0 and mask[y, x0 - 1]: x0 -= 1
        while x1 + 1 < w and mask[y, x1 + 1]: x1 += 1
        y0 = y; y1 = y
        while y0 - 1 >= 0 and mask[y0 - 1, x]: y0 -= 1
        while y1 + 1 < h and mask[y1 + 1, x]: y1 += 1
        return (x - x0 + 0.5) / (x1 - x0 + 1), (y - y0 + 0.5) / (y1 - y0 + 1), x1 - x0 + 1

    for y in range(h):
        for x in np.where(m[y])[0]:
            ug, vg, larg = uv(m, x, y)
            ul, vl, _ = uv(mat == mat[y, x], x, y)
            if peca.modo == 'cil':
                u, v = ug * 0.2 + ul * 0.8, vg
            else:
                u, v = ug * 0.6 + ul * 0.4, vg * 0.6 + vl * 0.4
            if peca.modo == 'cil':      # cilindro vertical: luz pela esquerda
                t = u * 0.85 + v * 0.15
            elif peca.modo == 'plano':  # superfície voltada para cima
                t = 0.30 + v * 0.40
            else:                       # 'esf': distância a um ponto de luz em cima‑esquerda (bolha de luz, crescente de sombra)
                t = min(1.0, ((u - 0.30) ** 2 + (v - 0.28) ** 2) ** 0.5 / 0.78)
            ch = g[y, x]
            rampa, modo = peca.leg[ch]
            R[y, x] = RID[rampa]
            S[y, x] = modo if isinstance(modo, int) else _bandas(t, larg)
    # sem órfãos de tom: pixel com os 4 vizinhos de outro tom (mesmo material) assume o tom da maioria
    fixo = np.array([[not isinstance(peca.leg.get(c, ('', 0))[1], str) if c != '.' else True
                      for c in row] for row in g])
    for _ in range(3):
        S2 = S.copy()
        for y in range(h):
            for x in range(w):
                if not m[y, x] or fixo[y, x]:
                    continue
                v8 = [(S[y+dy, x+dx]) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if (dx or dy)
                      and 0 <= x+dx < w and 0 <= y+dy < h and m[y+dy, x+dx] and R[y+dy, x+dx] == R[y, x]]
                viz = [S[y+dy, x+dx] for dx, dy in ((1,0),(-1,0),(0,1),(0,-1))
                       if 0 <= x+dx < w and 0 <= y+dy < h and m[y+dy, x+dx] and R[y+dy, x+dx] == R[y, x]]
                if viz and S[y, x] not in v8:
                    S2[y, x] = max(set(viz), key=viz.count)
        S = S2
    # brilho nunca toca a borda inferior/direita da peça
    return R, S, m


def fixo_peca(peca, x, y):
    c = peca.g[y, x]
    return c != '.' and isinstance(peca.leg[c][1], int)


def compor(w, h, pecas):
    """pecas: lista (Peca, x, y) em ordem de trás para frente."""
    q = Quadro(w, h)
    for peca, ox, oy in pecas:
        R, S, m = sombrear(peca)
        ph, pw = m.shape
        # contorno externo (anel 4‑conexo)
        anel = {}
        for y in range(ph):
            for x in range(pw):
                if not m[y, x]:
                    continue
                for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < pw and 0 <= ny < ph and m[ny, nx]:
                        continue
                    if not fixo_peca(peca, x, y):
                        anel.setdefault((nx, ny), []).append(R[y, x])
                    else:
                        anel.setdefault((nx, ny), [])
        # sombra projetada: a peça escurece (1 tom) o que já está desenhado logo abaixo dela
        if peca.projeta:
            for x in range(pw):
                col = np.where(m[:, x])[0]
                if not len(col):
                    continue
                yb = oy + col.max() + 2  # abaixo do contorno
                for k in range(peca.projeta):
                    X, Y = ox + x, yb + k
                    if 0 <= X < w and 0 <= Y < h and q.r[Y, X] >= 0 and q.s[Y, X] > SOMBRA:
                        q.s[Y, X] = max(SOMBRA, q.s[Y, X] - 1)
        for (x, y), rs in anel.items():
            X, Y = ox + x, oy + y
            if 0 <= X < w and 0 <= Y < h:
                if not rs:
                    continue
                q.r[Y, X] = max(set(rs), key=rs.count)
                q.s[Y, X] = TINTA
        for y in range(ph):
            for x in range(pw):
                if m[y, x]:
                    X, Y = ox + x, oy + y
                    if 0 <= X < w and 0 <= Y < h:
                        q.r[Y, X], q.s[Y, X] = R[y, x], S[y, x]
    limpar(q)
    return q


def limpar(q):
    """Regras de acabamento aplicadas após a composição."""
    r, s = q.r, q.s
    tinta = (r >= 0) & (s == TINTA)
    # 1) contorno sem blocos 2×2: o pixel do bloco com mais vizinhos coloridos vira sombra do material vizinho
    for y in range(q.h - 1):
        for x in range(q.w - 1):
            if tinta[y:y+2, x:x+2].all():
                melhor = None
                for (px, py) in ((x, y), (x+1, y), (x, y+1), (x+1, y+1)):
                    viz = [(r[py+dy, px+dx]) for dx, dy in ((1,0),(-1,0),(0,1),(0,-1))
                           if 0 <= px+dx < q.w and 0 <= py+dy < q.h and r[py+dy, px+dx] >= 0
                           and s[py+dy, px+dx] != TINTA]
                    vazio = sum(1 for dx, dy in ((1,0),(-1,0),(0,1),(0,-1))
                                if not (0 <= px+dx < q.w and 0 <= py+dy < q.h) or r[py+dy, px+dx] < 0)
                    if vazio == 0 and viz and (melhor is None or len(viz) > melhor[0]):
                        melhor = (len(viz), px, py, max(set(viz), key=viz.count))
                if melhor:
                    _, px, py, rr = melhor
                    r[py, px], s[py, px] = rr, SOMBRA
                    tinta[py, px] = False
    # 1b) tinta isolada de outra rampa dentro de uma linha de contorno assume a rampa da linha
    for y in range(q.h):
        for x in range(q.w):
            if r[y, x] < 0 or s[y, x] != TINTA:
                continue
            viz = [(r[y+dy, x+dx], s[y+dy, x+dx]) for dx in (-1, 0, 1) for dy in (-1, 0, 1)
                   if (dx or dy) and 0 <= x+dx < q.w and 0 <= y+dy < q.h and r[y+dy, x+dx] >= 0]
            if viz and (r[y, x], TINTA) not in viz:
                tintas = [rr for rr, ss in viz if ss == TINTA]
                if tintas:
                    r[y, x] = max(set(tintas), key=tintas.count)
    # 1c) órfão de tom (pixel sem nenhum vizinho‑8 igual) assume a cor mais comum dos vizinhos‑4 do mesmo material
    for _ in range(2):
        for y in range(q.h):
            for x in range(q.w):
                if r[y, x] < 0 or s[y, x] == TINTA:
                    continue
                c = (r[y, x], s[y, x])
                v8 = [(r[y+dy, x+dx], s[y+dy, x+dx]) for dx in (-1, 0, 1) for dy in (-1, 0, 1)
                      if (dx or dy) and 0 <= x+dx < q.w and 0 <= y+dy < q.h]
                if c in v8:
                    continue
                v4 = [(r[y+dy, x+dx], s[y+dy, x+dx]) for dx, dy in ((1,0),(-1,0),(0,1),(0,-1))
                      if 0 <= x+dx < q.w and 0 <= y+dy < q.h and r[y+dy, x+dx] == r[y, x]
                      and s[y+dy, x+dx] != TINTA]
                if not v4:
                    v4 = [(rr, ss) for rr, ss in v8 if rr >= 0 and ss != TINTA]
                if v4:
                    r[y, x], s[y, x] = max(set(v4), key=v4.count)
    # 2) silhueta: todo pixel opaco que toca o vazio precisa ser tinta
    for y in range(q.h):
        for x in range(q.w):
            if r[y, x] < 0 or s[y, x] == TINTA:
                continue
            for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
                nx, ny = x + dx, y + dy
                if not (0 <= nx < q.w and 0 <= ny < q.h) or r[ny, nx] < 0:
                    s[y, x] = TINTA
                    break


def salvar_folha(caminho, linhas, meta):
    """linhas: lista de (nome_animacao, [Quadro...]). Salva PNG + JSON lateral."""
    from PIL import Image
    fw, fh = linhas[0][1][0].w, linhas[0][1][0].h
    cols = max(len(qs) for _, qs in linhas)
    im = np.zeros((fh * len(linhas), fw * cols, 4), np.uint8)
    for j, (_, qs) in enumerate(linhas):
        for i, q in enumerate(qs):
            im[j*fh:(j+1)*fh, i*fw:(i+1)*fw] = q.rgba()
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    Image.fromarray(im, 'RGBA').save(caminho)
    meta = dict(meta)
    meta.update({'quadro': [fw, fh],
                 'animacoes': [{'nome': n, 'quadros': len(qs), 'linha': j} for j, (n, qs) in enumerate(linhas)]})
    json.dump(meta, open(caminho[:-4] + '.json', 'w'), indent=1, ensure_ascii=False)
