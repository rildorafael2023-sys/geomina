"""Validador de arte: reprova qualquer PNG em arte/ que quebre as regras do Guia de Estilo.

Uso: python3 ferramentas/arte/validar.py [arquivos...]   (sem argumentos: tudo em arte/)
Cada PNG precisa de um JSON lateral (mesmo nome) declarando o tipo. Código de saída ≠ 0 se houver falha.
"""
import json, os, sys, glob
import numpy as np
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, '..', '..'))
PAL = json.load(open(os.path.join(RAIZ, 'arte', 'paleta', 'mestra.json')))
GRADE = 32

COR = {}
for n, rs in PAL['rampas'].items():
    for i, c in enumerate(rs):
        h = c.lstrip('#'); COR[tuple(int(h[k:k+2], 16) for k in (0, 2, 4))] = (n, i)

LIMITES = {  # padrões por tipo (o JSON lateral pode apertar, nunca afrouxar além do teto)
    'sprite': {'max_cores': 32, 'orfaos_max': 3, 'contorno': True, 'luz': True, 'emendavel': False},
    'tile':   {'max_cores': 20, 'orfaos_max': 6, 'contorno': False, 'luz': False, 'emendavel': True},
    'parede': {'max_cores': 22, 'orfaos_max': 8, 'contorno': False, 'luz': False, 'emendavel': False},
    'icone':  {'max_cores': 16, 'orfaos_max': 2, 'contorno': True, 'luz': True, 'emendavel': False},
}
TETO_CORES = {'sprite': 32, 'tile': 24, 'parede': 24, 'icone': 20}


def regioes(R, S, m):
    """Regiões 4‑conexas de mesma rampa (sem a tinta). Retorna lista de (rampa, ys, xs)."""
    h, w = R.shape
    vis = np.zeros((h, w), bool)
    out = []
    for y0 in range(h):
        for x0 in range(w):
            if vis[y0, x0] or not m[y0, x0] or S[y0, x0] == 0:
                continue
            r = R[y0, x0]; pilha = [(y0, x0)]; vis[y0, x0] = True; ys = []; xs = []
            while pilha:
                y, x = pilha.pop(); ys.append(y); xs.append(x)
                for dy, dx in ((1,0),(-1,0),(0,1),(0,-1)):
                    ny, nx = y+dy, x+dx
                    if 0 <= ny < h and 0 <= nx < w and not vis[ny, nx] and m[ny, nx] \
                            and S[ny, nx] != 0 and R[ny, nx] == r:
                        vis[ny, nx] = True; pilha.append((ny, nx))
            out.append((r, np.array(ys), np.array(xs)))
    return out


def quadros(im, meta):
    fw, fh = meta['quadro']
    H, W = im.shape[:2]
    for j in range(H // fh):
        for i in range(W // fw):
            yield (i, j), im[j*fh:(j+1)*fh, i*fw:(i+1)*fw]


def validar(png):
    erros, avisos = [], []
    js = png[:-4] + '.json'
    if not os.path.exists(js):
        return [f'R00 sem JSON lateral ({os.path.basename(js)})'], []
    meta = json.load(open(js))
    tipo = meta.get('tipo')
    if tipo not in LIMITES:
        return [f'R00 tipo desconhecido: {tipo}'], []
    reg = dict(LIMITES[tipo]); reg.update({k: v for k, v in meta.items() if k in reg})
    if reg['max_cores'] > TETO_CORES[tipo]:
        erros.append(f'R05 max_cores {reg["max_cores"]} acima do teto {TETO_CORES[tipo]}')
    im = np.array(Image.open(png).convert('RGBA'))
    H, W = im.shape[:2]
    fw, fh = meta['quadro']

    # R01 alfa binário
    a = im[..., 3]
    if ((a != 0) & (a != 255)).any():
        erros.append(f'R01 semitransparência em {int(((a != 0) & (a != 255)).sum())} px')
    # R02/R03 só cores da paleta mestra (o que inclui: nada de preto ou branco puros)
    op = a == 255
    fora = {tuple(c) for c in im[op][:, :3].tolist() if tuple(c) not in COR}
    if fora:
        erros.append(f'R02 {len(fora)} cor(es) fora da paleta mestra, ex.: ' +
                     ', '.join('#%02x%02x%02x' % c for c in list(fora)[:4]))
        return erros, avisos
    # R04 grade
    if W % fw or H % fh:
        erros.append(f'R04 imagem {W}×{H} não divide em quadros {fw}×{fh}')
    if tipo in ('tile', 'parede') and fw % GRADE:
        erros.append(f'R04 largura do quadro {fw} não é múltipla da grade {GRADE}')

    def idx(q):
        R = np.full(q.shape[:2], -1, np.int32); S = np.zeros(q.shape[:2], np.int32)
        nomes = list(PAL['rampas'].keys())
        for y in range(q.shape[0]):
            for x in range(q.shape[1]):
                if q[y, x, 3] == 255:
                    n, i = COR[tuple(q[y, x, :3].tolist())]
                    R[y, x], S[y, x] = nomes.index(n), i
        return R, S

    areas = {}
    for (i, j), q in quadros(im, meta):
        R, S = idx(q)
        m = R >= 0
        if not m.any():
            continue
        onde = f'quadro {i},{j}'
        # R05 cores por quadro
        n_cores = len({(r, s) for r, s in zip(R[m], S[m])})
        if n_cores > reg['max_cores']:
            erros.append(f'R05 {onde}: {n_cores} cores (máx. {reg["max_cores"]})')
        h, w = R.shape
        viz4 = ((1, 0), (-1, 0), (0, 1), (0, -1))
        # R06 silhueta contornada em tinta
        if reg['contorno']:
            ruins = 0
            for y in range(h):
                for x in range(w):
                    if m[y, x] and S[y, x] != 0:
                        for dx, dy in viz4:
                            nx, ny = x+dx, y+dy
                            if not (0 <= nx < w and 0 <= ny < h) or not m[ny, nx]:
                                ruins += 1; break
            if ruins:
                erros.append(f'R06 {onde}: {ruins} px de silhueta sem contorno de tinta')
            # R07 contorno sem engrossamento (bloco 2×2 de tinta)
            T = m & (S == 0)
            b = T[:-1, :-1] & T[1:, :-1] & T[:-1, 1:] & T[1:, 1:]
            if b.any():
                erros.append(f'R07 {onde}: {int(b.sum())} bloco(s) 2×2 de tinta (contorno grosso)')
        # R08 pixels órfãos (cor única cercada pelos 8 vizinhos de outras cores)
        orf = 0
        for y in range(h):
            for x in range(w):
                if not m[y, x]:
                    continue
                c = (R[y, x], S[y, x]); igual = False; viz = 0
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        if dx == dy == 0: continue
                        ny, nx = y+dy, x+dx
                        if reg['emendavel']:
                            ny %= h; nx %= w
                        elif not (0 <= nx < w and 0 <= ny < h):
                            continue
                        if m[ny, nx]:
                            viz += 1
                            if (R[ny, nx], S[ny, nx]) == c: igual = True
                if viz >= 5 and not igual:
                    orf += 1
                    if os.environ.get('DEPURAR'): print('      órfão', onde, x, y, list(PAL['rampas'])[R[y,x]], S[y,x])
        if orf > reg['orfaos_max']:
            erros.append(f'R08 {onde}: {orf} pixels órfãos (máx. {reg["orfaos_max"]})')
        # R09 emenda invisível (tiles): a borda que dá a volta não pode ser mais contrastada que o interior
        if reg['emendavel']:
            # a junta que dá a volta (última coluna→primeira, última linha→primeira) não pode ser
            # mais contrastada que a pior junta interna do próprio tile
            L = S.astype(float) * 10 + R.astype(float)
            dif = lambda a, b: float((a != b).mean())
            cols = [dif(L[:, k], L[:, k + 1]) for k in range(w - 1)]
            lins = [dif(L[k, :], L[k + 1, :]) for k in range(h - 1)]
            bc, bl = dif(L[:, -1], L[:, 0]), dif(L[-1, :], L[0, :])
            if bc > max(cols) * 1.5 + 0.02 or bl > max(lins) * 1.5 + 0.02:
                erros.append(f'R09 {onde}: emenda visível (junta {max(bc, bl):.2f} > pior interna {max(max(cols), max(lins)):.2f})')
        # R10 luz de cima‑esquerda: em cada material, o lado de cima‑esquerda é mais claro
        regs = regioes(R, S, m) if (reg['luz'] or tipo in ('sprite', 'icone')) else []
        if reg['luz']:
            peso_ok = peso = 0
            for r, ys, xs in regs:
                if len(ys) < 8: continue
                d = (xs - xs.mean()) + (ys - ys.mean())
                a1, a2 = S[ys[d < 0], xs[d < 0]], S[ys[d > 0], xs[d > 0]]
                if len(a1) == 0 or len(a2) == 0: continue
                peso += len(ys)
                if a1.mean() >= a2.mean() - 0.05: peso_ok += len(ys)
            if peso and peso_ok / peso < 0.80:
                erros.append(f'R10 {onde}: luz incoerente ({100*peso_ok/peso:.0f}% das regiões iluminadas de cima‑esquerda)')
        # R12 volume: região de material com área relevante usa ≥ 3 tons (nada de cor chapada)
        if tipo in ('sprite', 'icone'):
            for r, ys, xs in regs:
                esp = len(ys) / max(ys.max() - ys.min() + 1, xs.max() - xs.min() + 1)  # espessura média
                if len(ys) >= 32 and esp >= 3 and len(set(S[ys, xs].tolist())) < 3:
                    erros.append(f'R12 {onde}: região de {list(PAL["rampas"])[r]} chapada (menos de 3 tons)')
        # R13 chão não compete com personagens: sem brilho e pouca tinta
        if tipo == 'tile' and meta.get('papel') == 'chao':
            if (S[m] == 4).any():
                erros.append(f'R13 {onde}: chão usando tom de brilho')
            if (S[m] == 0).mean() > 0.06:
                erros.append(f'R13 {onde}: chão com {100*(S[m]==0).mean():.0f}% de tinta (máx. 6%)')
        areas.setdefault(j, []).append(((i, j), int(m.sum()), np.nonzero(m)[0].max()))
    # R11 animação estável: pés no chão e área sem saltos
    if tipo == 'sprite' and 'ancora' in meta:
        ay = meta['ancora'][1]
        for j, lst in areas.items():
            anim = meta['animacoes'][j]
            for (pos, area, base) in lst:
                if anim.get('pes', True) and base != ay:
                    erros.append(f'R11 quadro {pos}: pés em y={base}, âncora em y={ay}')
            a = [x[1] for x in lst]
            if max(a) > min(a) * 1.30:
                erros.append(f'R11 animação {anim["nome"]}: área varia {min(a)}–{max(a)} px (>30%)')
    return erros, avisos


def main(args):
    arqs = args or sorted(glob.glob(os.path.join(RAIZ, 'arte', '**', '*.png'), recursive=True))
    arqs = [a for a in arqs if not a.endswith('mestra.png') and '/pranchas/' not in a]
    falhas = 0
    for a in arqs:
        e, _ = validar(a)
        rel = os.path.relpath(a, RAIZ)
        if e:
            falhas += 1
            print(f'✗ {rel}')
            for x in e[:12]: print('    ', x)
            if len(e) > 12: print(f'     … e mais {len(e)-12}')
        else:
            print(f'✓ {rel}')
    print(f'\n{len(arqs) - falhas}/{len(arqs)} aprovados')
    return 1 if falhas else 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
