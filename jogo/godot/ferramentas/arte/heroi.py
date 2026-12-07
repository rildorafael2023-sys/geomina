"""Geólogo protagonista — peças ASCII + animações. Quadro 64×64, pés em y=58."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from modelador import Peca, compor, salvar_folha, RAIZ

FW = FH = 64
PES = 58

LEG = {
    'h': ('couro', 'esf'),   # chapéu
    'b': ('cabelo', 1),      # fita do chapéu
    'r': ('cabelo', 'esf'),  # cabelo e barba
    'p': ('pele', 'esf'),
    'c': ('caqui', 'esf'),   # camisa
    'v': ('oliva', 'esf'),   # colete de campo
    'l': ('lenco', 'esf'),   # lenço
    'm': ('couro', 'esf'),   # alça e bolsa de amostras
    'o': ('jeans', 'esf'),   # calça de campo (contrasta com o chão terroso)
    'k': ('cabelo', 'esf'),  # botas
    'g': ('couro', 'esf'),   # cinto
    'q': ('oliva', 1),       # aba de bolso
    'E': ('cabelo', 0),      # olho
    'N': ('pele', 1),        # sombra do nariz
    'M': ('pele', 0),        # boca
    'B': ('ouro', 3),        # fivela
    'u': ('solo', 'esf'),    # mochila de lona
    'U': ('solo', 1),        # aba da mochila
}

def P(arte, modo='esf', nome='', projeta=0):
    return Peca(arte, LEG, modo, nome, projeta)

# ---------------------------------------------------------------- FRENTE (para baixo)
CHAPEU_F = P('''
......hhhhh..hhhhh......
.....hhhhhhhhhhhhhh.....
.....hhhhhhhhhhhhhh.....
.....bbbbbbbbbbbbbb.....
..hhhhhhhhhhhhhhhhhhhh..
hhhhhhhhhhhhhhhhhhhhhhhh
.hhhhhhhhhhhhhhhhhhhhhh.
''', 'esf', 'chapeu_f', 2)

CABECA_F = P('''
...rrrpppppprrr...
..rrpppppppppprr..
.rrpppppppppppprr.
.rppppppppppppppr.
.pppppppppppppppp.
.ppppEppppppEpppp.
pppppEppppppEppppp
ppppppppNNpppppppp
.pppppppppppppppp.
..ppprrrrrrrrppp..
..pprrrMMMMrrrpp..
...prrrrrrrrrrp...
....rrrrrrrrrr....
.....rrrrrrrr.....
''', 'esf', 'cabeca_f', 1)

TRONCO_F = P('''
..vvvllllllvvv..
.vvvvcllllcvvvm.
vvvvvcclllcvvmmv
vvqqvcccccvvmmvv
vvvvvcccccvmmvvv
vvqqvcccccmmvvvv
vvvvvccccmmvvvvv
vvvvvcccmmcvvvvv
gggggggmmggggggg
gggggggBBggggggg
''', 'cil', 'tronco_f')

BRACO_F = P('''
cccc
cccc
cccc
cccc
cccc
cccc
pppp
pppp
pppp
pppp
''', 'cil', 'braco_f')

PERNA_F = P('''
oooooo.
oooooo.
oooooo.
oooooo.
oooooo.
oooooo.
oooooo.
kkkkkk.
kkkkkk.
kkkkkkk
kkkkkkk
''', 'cil', 'perna_f')

BOLSA_F = P('''
mmmmm
mmmmm
mmmmm
mmmmm
''', 'esf', 'bolsa_f')


def frente(corpo=0, pe_e=0, pe_d=0, br_e=0, br_d=0):
    """corpo: deslocamento vertical do tronco/cabeça; pe_*: quanto o pé sobe; br_*: balanço do braço."""
    y0 = PES - 36  # topo do chapéu
    cx = 32
    ped = PERNA_F.espelhada()
    pecas = [
        (PERNA_F, cx - 6, y0 + 25 - pe_e),
        (ped, cx, y0 + 25 - pe_d),
        (TRONCO_F, cx - 8, y0 + 16 + corpo),
        (BRACO_F, cx - 11, y0 + 17 + corpo + br_e),
        (BRACO_F, cx + 7, y0 + 17 + corpo + br_d),
        (CABECA_F, cx - 9, y0 + 4 + corpo),
        (CHAPEU_F, cx - 12, y0 + corpo),
    ]
    return compor(FW, FH, pecas)


# ---------------------------------------------------------------- LADO (para a direita; esquerda = espelho)
CHAPEU_L = P('''
......hhhhhhhhhh......
.....hhhhhhhhhhhh.....
.....hhhhhhhhhhhh.....
.....bbbbbbbbbbbb.....
hhhhhhhhhhhhhhhhhhhhhh
.hhhhhhhhhhhhhhhhhhhhh
''', 'esf', 'chapeu_l', 2)

CABECA_L = P('''
....rrrrpppp....
..rrrrrrppppp...
.rrrrrrpppppp...
.rrrrrppppppp...
.rrrrppppppEpp..
.rrrpNpppppEpp..
.rrrpNppppppppp.
.rrrppppppppppp.
..rrppppprrrrp..
..rrpppprrrMMr..
...rprrrrrrrr...
....rrrrrrrr....
.....rrrrrr.....
''', 'esf', 'cabeca_l', 1)

TRONCO_L = P('''
...vvvvvll..
.vvvvvvvlll.
vvvvvvvvcclv
vvvvvvvvcccv
vvvqqvvvcccv
vvvvvvvvcccv
vvvqqvvvcccv
vvvvvvvvcccv
gggggggggggg
gggggggggBBg
''', 'cil', 'tronco_l')

MOCHILA_L = P('''
.hhhh.
hhhhhh
uuuuuu
UUUUuu
uuuuuu
uuuuuu
uuuuuu
uuuuuu
uuuuuu
''', 'cil', 'mochila_l')

PERNA_L = P('''
oooooo..
oooooo..
oooooo..
oooooo..
oooooo..
oooooo..
oooooo..
kkkkkk..
kkkkkk..
kkkkkkkk
kkkkkkkk
''', 'cil', 'perna_l')


def lado(corpo=0, pf=0, pt=0, lf=0, lt=0, esq=False):
    """pf/pt: avanço (x) da perna da frente/de trás; lf/lt: quanto cada pé sobe."""
    y0 = PES - 35
    cx = 31
    br = -pf  # braço balança ao contrário da perna da frente
    pecas = [
        (BRACO_F, cx - 1 - br, y0 + 16 + corpo),
        (PERNA_L, cx - 4 + pt, y0 + 24 - lt),
        (PERNA_L, cx - 3 + pf, y0 + 24 - lf),
        (MOCHILA_L, cx - 11, y0 + 13 + corpo),
        (TRONCO_L, cx - 6, y0 + 15 + corpo),
        (BRACO_F, cx - 1 + br, y0 + 16 + corpo),
        (CABECA_L, cx - 8, y0 + 3 + corpo),
        (CHAPEU_L, cx - 11, y0 + corpo),
    ]
    if esq:
        pecas = [(p.espelhada(), 2 * 32 - x - p.g.shape[1], y) for p, x, y in pecas]
    return compor(FW, FH, pecas)


# ---------------------------------------------------------------- COSTAS (para cima)
CABECA_T = P('''
...rrrrrrrrrrrr...
..rrrrrrrrrrrrrr..
.rrrrrrrrrrrrrrrr.
.rrrrrrrrrrrrrrrr.
.rrrrrrrrrrrrrrrr.
.rrrrrrrrrrrrrrrr.
prrrrrrrrrrrrrrrrp
prrrrrrrrrrrrrrrrp
.rrrrrrrrrrrrrrrr.
..rrrrrrrrrrrrrr..
...rrrrrrrrrrrr...
....pppppppppp....
.....pppppppp.....
''', 'esf', 'cabeca_t', 1)

TRONCO_T = P('''
..vmvvvvvvvvmv..
.vvmvvvvvvvvmvv.
vvvmvvvvvvvvmvvv
vvvmvvvvvvvvmvvv
vvvvvvvvvvvvvvvv
vvvvvvvvvvvvvvvv
vvvvvvvvvvvvvvvv
vvvvvvvvvvvvvvvv
gggggggggggggggg
gggggggggggggggg
''', 'cil', 'tronco_t')

MOCHILA_T = P('''
..hhhhhhhh..
.hhhhhhhhhh.
uuuuuuuuuuuu
uUUUUUUUUUUu
uuuuuBBuuuuu
uuuuuuuuuuuu
uuuuuuuuuuuu
uuuuuuuuuuuu
uuuuuuuuuuuu
.uuuuuuuuuu.
''', 'cil', 'mochila_t')


def costas(corpo=0, pe_e=0, pe_d=0, br_e=0, br_d=0):
    y0 = PES - 36
    cx = 32
    ped = PERNA_F.espelhada()
    pecas = [
        (PERNA_F, cx - 6, y0 + 25 - pe_e),
        (ped, cx, y0 + 25 - pe_d),
        (TRONCO_T, cx - 8, y0 + 16 + corpo),
        (BRACO_F, cx - 11, y0 + 17 + corpo + br_e),
        (BRACO_F, cx + 7, y0 + 17 + corpo + br_d),
        (CABECA_T, cx - 9, y0 + 4 + corpo),
        (MOCHILA_T, cx - 6, y0 + 15 + corpo),
        (CHAPEU_F, cx - 12, y0 + corpo),
    ]
    return compor(FW, FH, pecas)


def gerar():
    dirs = {
        'frente': frente, 'costas': costas,
    }
    linhas = []
    for nome, f in dirs.items():
        linhas.append((f'parado_{nome}', [f(0), f(0), f(1), f(1)]))
        linhas.append((f'andar_{nome}', [f(0, 0, 0, 0, 0), f(-1, 2, 0, -1, 1), f(0, 1, 0, 0, 0),
                                         f(0, 0, 0, 0, 0), f(-1, 0, 2, 1, -1), f(0, 0, 1, 0, 0)]))
    for esq in (False, True):
        n = 'esquerda' if esq else 'direita'
        L = lambda *a: lado(*a, esq=esq)
        linhas.append((f'parado_{n}', [L(0), L(0), L(1), L(1)]))
        linhas.append((f'andar_{n}', [L(0, 3, -3), L(1, 2, -2), L(-1, 0, 0, 0, 2),
                                     L(0, -3, 3), L(1, -2, 2), L(-1, 0, 0, 2, 0)]))
    salvar_folha(os.path.join(RAIZ, 'arte', 'personagens', 'heroi', 'heroi.png'), linhas,
                 {'tipo': 'sprite', 'ancora': [32, PES], 'fps': 10})

if __name__ == '__main__':
    gerar()
