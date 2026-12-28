#!/usr/bin/env python3
"""Faz o corpo 3D do treinador de Pilates (img/pilates/corpo.bin e pele.webp).

Os dados do corpo são do MakeHuman / MPFB (licença CC0). Vêm dentro do pacote
"anny" do PyPI:  pip download anny==0.6.2 --no-deps  e depois unzip.

Uso: python3 tools/pilates/corpo.py <pasta .../anny/data/mpfb2>
"""
import gzip, json, os, sys
import numpy as np
from PIL import Image, ImageFilter

D = sys.argv[1].rstrip('/') + '/'
SAI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../img/pilates/')
os.makedirs(SAI, exist_ok=True)
rng = np.random.default_rng(40)

# ---------- ler a malha ----------
V, VT, F, FT, G = [], [], [], [], []
g = ''
for l in open(D + '3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': VT.append([float(x) for x in p[1:3]])
    elif p[0] == 'g': g = p[1]
    elif p[0] == 'f':
        a = [x.split('/') for x in p[1:]]
        F.append([int(x[0]) - 1 for x in a])
        FT.append([int(x[1]) - 1 if len(x) > 1 and x[1] else 0 for x in a])
        G.append(g)
V = np.array(V); VT = np.array(VT); G = np.array(G)


def alvo(nome):
    d = np.zeros_like(V)
    for l in gzip.open(D + 'targets/' + nome + '.target.gz', 'rt'):
        p = l.split()
        if len(p) == 4 and p[0][0] != '#': d[int(p[0])] += [float(x) for x in p[1:]]
    return d


# um homem de cerca de 45 anos, em boa forma, sem exageros
M = 'macrodetails/'
idade = {'young': .7, 'old': .3}; musc = {'averagemuscle': .68, 'maxmuscle': .32}; peso = {'averageweight': .88, 'maxweight': .12}
for a, wa in idade.items():
    V += wa * alvo(M + f'caucasian-male-{a}')
    for m, wm in musc.items():
        for p, wp in peso.items():
            w = wa * wm * wp
            V += w * alvo(M + f'universal-male-{a}-{m}-{p}')
            V += .35 * w * alvo(M + f'proportions/male-{a}-{m}-{p}-idealproportions')
E = 'expression/units/caucasian/'
V += .28 * alvo(E + 'mouth-corner-puller')
PISCA = (alvo(E + 'eye-left-closure') + alvo(E + 'eye-right-closure')) * .1
V *= .1
V[:, 1] -= V[:13380, 1].min()

J = {}
for f, gg in zip(F, G):
    if gg.startswith('joint-'): J.setdefault(gg, set()).update(f)
J = {k: V[list(v)].mean(0) for k, v in J.items()}

# ---------- ossos ----------
rig = json.load(open(D + 'rigs/standard/rig.game_engine.json')); rig = rig.get('bones', rig)
pesos = json.load(open(D + 'rigs/standard/weights.game_engine.json'))['weights']
OSSOS = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head']
for s in 'lr':
    OSSOS += [f'clavicle_{s}', f'upperarm0_{s}', f'upperarm_{s}', f'lowerarm_{s}', f'lowerarm1_{s}', f'hand_{s}']
    OSSOS += [f'{d}_0{i}_{s}' for d in ('thumb', 'index', 'middle', 'ring', 'pinky') for i in (1, 2, 3)]
    OSSOS += [f'thigh0_{s}', f'thigh_{s}', f'calf_{s}', f'foot_{s}', f'ball_{s}']
IX = {k: i for i, k in enumerate(OSSOS)}


def ponta(b, q):
    h = rig[b][q]
    return J[h['cube_name']] if h['strategy'] == 'CUBE' else V[h['vertex_indices']].mean(0)


cab = {}; fim = {}
for k in OSSOS:
    b = k.replace('arm0_', 'arm_').replace('arm1_', 'arm_').replace('thigh0_', 'thigh_')
    cab[k] = ponta(b, 'head'); fim[k] = ponta(b, 'tail')
W = np.zeros((len(V), len(OSSOS)))
for b, l in pesos.items():
    a = np.array(l)
    if len(a): W[a[:, 0].astype(int), IX.get(b, 0)] += a[:, 1]


def lisa(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)


# ossos de torção: a rotação do braço, do antebraço e da coxa espalha-se ao longo do osso
for s in 'lr':
    for de, para, inv in ((f'upperarm_{s}', f'upperarm0_{s}', True), (f'lowerarm_{s}', f'lowerarm1_{s}', False), (f'thigh_{s}', f'thigh0_{s}', True)):
        a, b = cab[de], fim[de]; t = (V - a) @ (b - a) / ((b - a) @ (b - a))
        q = lisa((t - .05) / .8) if not inv else 1 - lisa((t - .05) / .6)
        W[:, IX[para]] = W[:, IX[de]] * q; W[:, IX[de]] *= 1 - q


# ---------- ferramentas de malha ----------
def faces(*gs): return [(f, t) for f, t, gg in zip(F, FT, G) if gg in gs]


def tri(fs):
    o = []
    for f in fs: o += [[f[0], f[i], f[i + 1]] for i in range(1, len(f) - 1)]
    return np.array(o)


def normais(P, T):
    n = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N = np.zeros_like(P)
    for i in range(3): np.add.at(N, T[:, i], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)


def catmull(P, A, Q):
    """Catmull-Clark uma vez. P posições, A outros valores por ponto (lineares), Q faces."""
    n = len(P); ed = {}; fc = [P[f].mean(0) for f in Q]; fa = [A[f].mean(0) for f in Q]
    for i, f in enumerate(Q):
        for a, b in zip(f, np.roll(f, -1)): ed.setdefault((min(a, b), max(a, b)), []).append(i)
    ei = {e: n + i for i, e in enumerate(ed)}; fi = n + len(ed)
    EP, EA = [], []; viz = [[] for _ in range(n)]; vf = [[] for _ in range(n)]; vb = [[] for _ in range(n)]
    for (a, b), fs in ed.items():
        m = (P[a] + P[b]) / 2; EA.append((A[a] + A[b]) / 2)
        EP.append(m if len(fs) == 1 else (P[a] + P[b] + fc[fs[0]] + fc[fs[1]]) / 4)
        viz[a].append(m); viz[b].append(m)
        if len(fs) == 1: vb[a].append(m); vb[b].append(m)
    for i, f in enumerate(Q):
        for a in f: vf[a].append(fc[i])
    VP = P.copy()
    for i in range(n):
        if len(vb[i]) >= 2: VP[i] = P[i] * .5 + sum(vb[i][:2]) * .25
        elif vf[i]:
            k = len(vf[i]); VP[i] = (np.mean(vf[i], 0) + 2 * np.mean(viz[i], 0) + (k - 3) * P[i]) / k
    out = []
    for i, f in enumerate(Q):
        for j, a in enumerate(f):
            b, c = f[(j + 1) % len(f)], f[j - 1]
            out.append([a, ei[(min(a, b), max(a, b))], fi + i, ei[(min(a, c), max(a, c))]])
    return np.vstack([VP, EP, fc]), np.vstack([A, EA, fa]), out


def corta(P, A, T, c):
    """Fica só com a parte dos triângulos onde c > 0 (corte certinho na bainha)."""
    P, A, c = list(P), list(A), list(c); novo = {}; out = []

    def meio(a, b):
        k = (min(a, b), max(a, b))
        if k not in novo:
            t = c[a] / (c[a] - c[b]); P.append(P[a] + (P[b] - P[a]) * t); A.append(A[a] + (A[b] - A[a]) * t); c.append(0.); novo[k] = len(P) - 1
        return novo[k]
    for t in T:
        d = [c[i] > 0 for i in t]
        if all(d): out.append(list(t)); continue
        if not any(d): continue
        pol = []
        for i in range(3):
            a, b = t[i], t[(i + 1) % 3]
            if c[a] > 0: pol.append(a)
            if (c[a] > 0) != (c[b] > 0): pol.append(meio(a, b))
        out += [[pol[0], pol[i], pol[i + 1]] for i in range(1, len(pol) - 1)]
    return limpa(np.array(P), np.array(A), np.array(out))


def limpa(P, A, T):
    u, inv = np.unique(T, return_inverse=True)
    return P[u], A[u], inv.reshape(-1, 3)


def bracoT(P, s):  # 0 no ombro, 1 no cotovelo; só vale para pontos do braço
    a, b = cab[f'upperarm_{s}'], fim[f'upperarm_{s}']
    return (P - a) @ (b - a) / ((b - a) @ (b - a))


pesc = cab['neck_01']; anca = cab['pelvis'][1]


def campo_manga(P, lim, A):  # positivo antes do fim da manga
    o = np.full(len(P), 9.)
    for s in 'lr':
        braco = A[:, [IX[f'{b}_{s}'] for b in ('upperarm0', 'upperarm', 'lowerarm', 'lowerarm1', 'hand')]].sum(1) > .5
        o = np.where(braco, (lim - bracoT(P, s)) * .28, o)
    return o


def campo_gola(P, folga=0.):  # positivo fora da gola redonda, à volta da base do pescoço
    d = np.sqrt((P[:, 0] / .082) ** 2 + ((P[:, 2] - pesc[2] - .012) / np.where(P[:, 2] > pesc[2] + .012, .088, .074)) ** 2 + (np.minimum(P[:, 1] - pesc[1] + .01, 0) / np.where(P[:, 2] > pesc[2] - .02, .105, .06)) ** 2) - 1
    return np.where(P[:, 1] > pesc[1] - .16, d * .085 - folga, 9.)


# ---------- roupa: t-shirt e calças a partir da malha "tights" ----------
corpoT = tri([f for f, _ in faces('body')]); Ncorpo = normais(V, corpoT)[:13380]; Pcorpo = V[:13380]


def fora(P, folga):
    """Afasta o tecido do corpo pelo menos 'folga' metros."""
    P = P.copy()
    for _ in range(3):
        for i in range(0, len(P), 800):
            q = P[i:i + 800]; d = ((q[:, None] - Pcorpo[None]) ** 2).sum(2); k = np.argpartition(d, 4, 1)[:, :4]
            falta = np.array([max((folga[i + j] - ((q[j] - Pcorpo[k[j]]) * Ncorpo[k[j]]).sum(1)).max(), 0) for j in range(len(q))])
            nn = Ncorpo[k].mean(1); nn /= np.linalg.norm(nn, axis=1, keepdims=True)
            P[i:i + 800] = q + nn * falta[:, None]
    return P


def alisa(P, Q, n, quanto):
    viz = [set() for _ in P]
    for f in Q:
        for a, b in zip(f, f[1:] + f[:1]): viz[a].add(b); viz[b].add(a)
    viz = [list(v) for v in viz]
    for _ in range(n):
        m = np.array([P[v].mean(0) if v else P[i] for i, v in enumerate(viz)]); P = P + (m - P) * quanto[:, None]
    return P


q = faces('helper-tights'); ids = np.unique([i for f, _ in q for i in f]); mp = {v: i for i, v in enumerate(ids)}
Q0 = [[mp[i] for i in f] for f, _ in q]; P0 = V[ids]; A0 = W[ids]


def roupa(volta, folga, camp):
    P = alisa(P0, Q0, volta, np.full(len(P0), .5)); P = fora(P, folga(P)); P = alisa(P, Q0, 3, np.full(len(P), .5)); P = fora(P, folga(P) * .8)
    P, A, Q = catmull(P, A0, Q0); P = alisa(P, Q, 3, np.full(len(P), .5))
    T = tri(Q); P, A, T = limpa(P, A, T)
    for c in camp: P, A, T = corta(P, A, T, c(P, A))
    return P, A, T


def folga_camisola(P):  # mais solta na barriga e na manga
    barriga = np.exp(-((P[:, 1] - (anca + .06)) / .12) ** 2) * (np.abs(P[:, 0]) < .24)
    manga = np.clip(np.maximum(bracoT(P, 'l') * (P[:, 0] > .16), bracoT(P, 'r') * (P[:, 0] < -.16)), 0, .7)
    return .008 + .010 * barriga + .014 * manga


def folga_calcas(P): return .007 + .012 * np.clip((.55 - P[:, 1]) / .45, 0, 1)


camisola = roupa(9, folga_camisola, [lambda P, A: P[:, 1] - (anca - .055), lambda P, A: campo_manga(P, .62, A), lambda P, A: campo_gola(P)])
calcas = roupa(3, folga_calcas, [lambda P, A: (anca + .03) - P[:, 1], lambda P, A: P[:, 1] - .125,
                                 lambda P, A: .5 - A[:, [i for i, o in enumerate(OSSOS) if 'arm' in o or 'hand' in o]].sum(1)])

# ---------- pele: só o que se vê, com uma margem por baixo da roupa ----------
bf = faces('body')
ve = (campo_gola(V, .03) < 0) & (V[:, 1] > pesc[1] - .16) | (V[:, 1] > pesc[1] + .03) & (np.abs(V[:, 0]) < .12) | (campo_manga(V, .50, W) < 0) | (V[:, 1] < .19)
sel = [(f, t) for f, t in bf if ve[f].any()]
olhos = faces('helper-l-eye', 'helper-r-eye')


def malha_uv(sel, extra=None):
    chave = {}; P, A, U, Nn, X, T = [], [], [], [], [], []
    base = tri([f for f, _ in bf + olhos]); N = normais(V, base)
    for f, t in sel:
        r = []
        for a, b in zip(f, t):
            if (a, b) not in chave:
                chave[(a, b)] = len(P); P.append(V[a]); A.append(W[a]); U.append(VT[b]); Nn.append(N[a]); X.append(PISCA[a])
            r.append(chave[(a, b)])
        T += [[r[0], r[i], r[i + 1]] for i in range(1, len(r) - 1)]
    return [np.array(x) for x in (P, A, U, Nn, X, T)]


pP, pA, pU, pN, pX, pT = malha_uv(sel + olhos)

# ---------- cabelo: o couro cabeludo, que a app levanta em camadas ----------
cabeca = cab['head']; topo = V[:13380, 1].max()
olhoY = V[np.unique([i for f, _ in olhos for i in f])].mean(0)[1]
queixo = np.array([0, cabeca[1] - .015, .10])


_c = V[:13380][V[:13380, 1] > cabeca[1] - .02]; _o = _c[np.abs(_c[:, 0]) > .92 * np.abs(_c[:, 0]).max()]
ORE = np.array([np.abs(_o[:, 0]).mean(), _o[:, 1].mean(), _o[:, 2].mean()])  # centro da orelha


def cabelo_c(P):
    """Positivo onde há cabelo: linha da testa, patilhas e nuca."""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    zc = z - cabeca[2]
    testa = olhoY + .068 - 2.2 * np.maximum(x - .035, 0) ** 1.35      # frente
    lado = olhoY + .010 - .045 * lisa((.045 - zc) / .05)              # por cima e atrás da orelha
    nuca = olhoY - .085
    linha = np.where(zc > .045, testa, np.where(zc > -.02, lado, nuca + (lado - nuca) * lisa((zc + .06) / .04)))
    linha = np.where((zc > .025) & (zc <= .045), testa + (lado - testa) * lisa((.045 - zc) / .02), linha)
    ore = np.sqrt(((z - ORE[2]) / .024) ** 2 + ((y - ORE[1] - .002) / .036) ** 2) - 1
    return np.where(x > .055, np.minimum(y - linha, ore * .03), y - linha)


# ---------- pintura da pele: cada ponto da textura sabe onde fica no corpo ----------
S = 2048
mapa = np.zeros((S, S, 3), np.float32); cheio = np.zeros((S, S), bool); eolho = np.zeros((S, S), bool); norm = np.zeros((S, S, 3), np.float32)
Nt = normais(V, tri([f for f, _ in bf + olhos]))
for (f, t), o in [(x, False) for x in sel] + [(x, True) for x in olhos]:
    for i in range(1, len(f) - 1):
        vi = [f[0], f[i], f[i + 1]]; ui = VT[[t[0], t[i], t[i + 1]]] * S; ui[:, 1] = S - ui[:, 1]
        x0, y0 = np.floor(ui.min(0) - 1.5).astype(int); x1, y1 = np.ceil(ui.max(0) + 1.5).astype(int)
        x0, y0 = max(x0, 0), max(y0, 0); X, Y = np.meshgrid(np.arange(x0, min(x1, S)), np.arange(y0, min(y1, S)))
        (ax, ay), (bx, by), (cx, cy) = ui; de = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(de) < 1e-9: continue
        a = ((by - cy) * (X + .5 - cx) + (cx - bx) * (Y + .5 - cy)) / de; b = ((cy - ay) * (X + .5 - cx) + (ax - cx) * (Y + .5 - cy)) / de; c = 1 - a - b
        folga = 1.4 / max(np.sqrt(abs(de)), 1)
        m = (a > -folga) & (b > -folga) & (c > -folga)
        dentro = (a >= 0) & (b >= 0) & (c >= 0); yy, xx = Y[m], X[m]; po = dentro[m] | ~cheio[yy, xx]; yy, xx = yy[po], xx[po]
        B = np.stack([a[m][po], b[m][po], c[m][po]], 1)
        mapa[yy, xx] = B @ V[vi]; norm[yy, xx] = B @ Nt[vi]; cheio[yy, xx] = True; eolho[yy, xx] = o


def ruido(P, esc, sem=0):
    """Ruído suave a três dimensões (soma de ondas)."""
    r = np.random.default_rng(sem); o = np.zeros(len(P), np.float32)
    for _ in range(14):
        k = r.normal(size=3); k /= np.linalg.norm(k); o += np.sin(P @ (k * esc * r.uniform(.6, 1.5)) + r.uniform(0, 6.3))
    return o / 3.7


yy, xx = np.nonzero(cheio); P = mapa[yy, xx].astype(float); N = norm[yy, xx]; ol = eolho[yy, xx]
def masc(n): return np.asarray(Image.open(D + 'textures/' + n + '.jpg').convert('L').resize((S, S)), np.float32)[yy, xx] / 255
def mistura(c, alvo_, w): return c + (np.array(alvo_, float) - c) * np.clip(w, 0, 1)[:, None]


cor = np.tile(np.array([214., 160., 131.]), (len(P), 1))
cor *= (1 + .030 * ruido(P, 60, 1) + .022 * ruido(P, 240, 2))[:, None]
cor += np.array([5, -4, -4]) * ruido(P, 35, 3)[:, None]
cor *= (1 + rng.normal(0, .016, len(P)))[:, None]
face = P[:, 1] > cabeca[1] - .08
oX = abs(V[np.unique([i for f, _ in faces('helper-l-eye') for i in f])].mean(0)[0]); ax_ = np.abs(P[:, 0])
def bola(cx, cy, rx, ry): return np.exp(-(((ax_ - cx) / rx) ** 2 + ((P[:, 1] - cy) / ry) ** 2)) * face * (P[:, 2] > cabeca[2] + .02)
cor = mistura(cor, [206, 124, 104], .38 * bola(.042, olhoY - .045, .022, .020))      # faces
cor = mistura(cor, [205, 122, 102], .36 * bola(0, olhoY - .040, .014, .014))          # nariz
cor = mistura(cor, [176, 116, 100], .34 * bola(oX, olhoY - .013, .017, .008))         # olheiras leves
orelha = face * (ax_ > .068) * (np.abs(P[:, 1] - ORE[1]) < .036) * (np.abs(P[:, 2] - ORE[2]) < .024); cor = mistura(cor, [212, 128, 108], .35 * orelha)
cor = mistura(cor, [178, 96, 88], .78 * masc('mpfb_lips'))
cor = mistura(cor, [238, 196, 178], .75 * masc('mpfb_fingernails'))
maos = (P[:, 1] < .10) | (ax_ > .45); cor = mistura(cor, [206, 138, 112], .22 * maos)
# barba de um dia
boca = V[13380:13606].mean(0)
b_ = lisa((boca[1] + .030 - P[:, 1] - 0.55 * np.maximum(ax_ - .035, 0) * -1) / .014) * lisa((P[:, 1] - (cabeca[1] - .040)) / .02) * lisa((P[:, 2] - cabeca[2] + .004) / .03) * face
b_ *= 1 - masc('mpfb_lips'); pontos = (rng.random(len(P)) < .42)
cor = mistura(cor, [96, 92, 98], b_ * (.17 + .20 * pontos))
# sobrancelhas, pelo a pelo
sx = (ax_ - .0115) / .040; arco = olhoY + .0205 + .0065 * np.sin(np.clip(sx, 0, 1) * 2.2) - .003 * np.clip(sx, 0, 1)
larg = .0046 * np.clip(1.15 - .75 * sx, .2, 1); sob = np.exp(-(((P[:, 1] - arco) / larg) ** 2) ** 1.5) * lisa(sx / .10 + .3) * lisa((1.04 - sx) / .2) * (sx > -.05) * (sx < 1.05) * (P[:, 2] > cabeca[2] + .03)
fio = .5 + .5 * np.sin((ax_ * 1.0 - (P[:, 1] - arco) * .9) * 3600 + 3 * ruido(P, 500, 5))
cor = mistura(cor, [58, 54, 58], sob * (.52 + .42 * fio))
# raiz do cabelo por baixo das camadas
cc = cabelo_c(P); hc = lisa((cc + .004 + .004 * ruido(P, 420, 7)) / .014) * face
gris = lisa((.055 - (P[:, 1] - olhoY)) / .06) * .55
cabcor = np.array([62., 60., 66.]) * (1 - gris[:, None]) + np.array([150., 150., 156.]) * gris[:, None]
cor = cor + (cabcor - cor) * (hc * .86 * (1 - orelha * .0))[:, None]
# olhos
for sg in (1, -1):
    idx = np.unique([i for f, _ in faces('helper-l-eye' if sg > 0 else 'helper-r-eye') for i in f]); ce = (V[idx].max(0) + V[idx].min(0)) / 2
    r = (V[idx].max(0) - V[idx].min(0))[1] / 2; m = ol & (P[:, 0] * sg > 0); d = P[m] - ce
    a = np.arctan2(np.hypot(d[:, 0], d[:, 1]), d[:, 2]) * r / .0122 * 1.0; c = np.tile([232., 226., 222.], (m.sum(), 1))
    c = mistura(c, [214, 170, 160], lisa((a - .75) / .9) * .6); ang = np.arctan2(d[:, 1], d[:, 0])
    ir = a < .485; raio = .5 + .5 * np.sin(ang * 46 + 5 * np.sin(ang * 7))
    ic = np.array([98., 84., 66.]) * (.72 + .5 * raio)[:, None]; ic = mistura(ic, [120, 98, 62], lisa((.30 - a) / .12) * .6); ic = mistura(ic, [30, 36, 42], lisa((a - .40) / .08))
    c = np.where(ir[:, None], ic, c); c = np.where((a < .2)[:, None], np.array([10., 10., 12.]), c); cor[m] = c
img = np.zeros((S, S, 3), np.float32); img[:] = [206, 152, 124]; img[yy, xx] = np.clip(cor, 0, 255)
Image.fromarray(img.astype(np.uint8)).save(SAI + 'pele.webp', quality=86, method=6)

# malha do cabelo
ch = cabelo_c(V[:]); so = [f for f, _ in bf if (ch[f] > -.02).all() and V[f][:, 1].mean() > cabeca[1] - .03]
ids = np.unique([i for f in so for i in f]); mp = {v: i for i, v in enumerate(ids)}
hP, hA, hQ = catmull(V[ids], W[ids], [[mp[i] for i in f] for f in so]); hT = tri(hQ)
hP, hA, hT = limpa(hP, hA, hT); hN = normais(hP, hT)
hC = np.clip(cabelo_c(hP) / .03, 0, 1)

# ---------- músculos que acendem ----------
MUSC = ['centro', 'lado', 'costas', 'gluteos', 'coxa', 'posterior', 'gemeos', 'ombros']


def musculos(P, N, A):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; pel = cab['pelvis'][1]; joe = cab['calf_l'][1]; to = cab['foot_l'][1]
    fr, tr = lisa(N[:, 2] * 1.4 + .35), lisa(-N[:, 2] * 1.4 + .35); braco = A[:, [IX[k] for k in OSSOS if 'arm' in k or 'hand' in k or '_0' in k and 'spine' not in k and 'neck' not in k]].sum(1)
    perna = A[:, [IX[f'{b}_{s}'] for b in ('thigh0', 'thigh', 'calf') for s in 'lr']].sum(1); tronco = np.clip(1 - braco * 1.5, 0, 1)
    def f(c, r): return np.exp(-((y - c) / r) ** 4)
    o = np.zeros((len(P), 8))
    o[:, 0] = fr * f(pel + .115, .15) * lisa((.135 - x) / .06) * tronco
    o[:, 1] = f(pel + .13, .12) * lisa((x - .09) / .05) * tronco * (1 - .3 * tr)
    o[:, 2] = tr * f(pel + .20, .24) * lisa((.085 - x) / .045) * tronco
    o[:, 3] = lisa(-N[:, 2] * 1.2 + .55) * f(pel - .055, .10) * lisa((x - .008) / .03) * tronco
    cx = (y - joe) / (cab['thigh_l'][1] - joe)
    o[:, 4] = fr * lisa((cx - .04) / .12) * lisa((1.02 - cx) / .15) * np.clip(perna * 1.3, 0, 1)
    o[:, 5] = tr * lisa((cx - .05) / .12) * lisa((.86 - cx) / .15) * np.clip(perna * 1.3, 0, 1)
    gx = (y - to) / (joe - to); o[:, 6] = tr * lisa((gx - .30) / .2) * lisa((.98 - gx) / .15) * (y < joe)
    so_ = np.minimum(np.linalg.norm(P - cab['upperarm_l'] - [0, -.02, 0], axis=1), np.linalg.norm(P - cab['upperarm_r'] - [0, -.02, 0], axis=1))
    o[:, 7] = np.maximum(lisa((.125 - so_) / .06), tr * f(cab['spine_03'][1] + .06, .10) * lisa((x - .02) / .03) * tronco * (x < .2))
    return np.clip(o, 0, 1)


# ---------- guardar ----------
def pesos4(A):
    k = np.argsort(-A, 1)[:, :4]; w = np.take_along_axis(A, k, 1); w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
    q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); return k.astype(np.uint8), q.astype(np.uint8)


blocos = bytearray(); partes = {}


def poe(a):
    while len(blocos) % 4: blocos.append(0)
    i = len(blocos); blocos.extend(a.tobytes()); return [i, a.size]


def junta(nome, P, A, T, N, **k):
    si, sw = pesos4(A); d = {'n': len(P), 'pos': poe(np.round(P * 16000).astype(np.int16)), 'nor': poe(np.round(N * 127).astype(np.int8)),
                             'ossos': poe(si), 'pesos': poe(sw), 'tri': poe(T.astype(np.uint16)), 'musc': poe(np.round(musculos(P, N, A) * 255).astype(np.uint8))}
    for q, v in k.items(): d[q] = poe(v)
    partes[nome] = d; assert len(P) < 65536; print(nome, len(P), 'pontos', len(T), 'triângulos')


junta('pele', pP, pA, pT, pN, uv=np.round(pU * 65535).astype(np.uint16), pisca=np.round(pX * 160000).astype(np.int16))
junta('camisola', *camisola, normais(camisola[0], camisola[2]))
junta('calcas', *calcas, normais(calcas[0], calcas[2]))
junta('cabelo', hP, hA, hT, hN, forca=np.round(hC * 255).astype(np.uint8))
cabec = json.dumps({'ossos': OSSOS, 'cab': [np.round(cab[k], 5).tolist() for k in OSSOS], 'fim': [np.round(fim[k], 5).tolist() for k in OSSOS],
                    'musc': MUSC, 'partes': partes, 'olhos': round(float(olhoY), 4)}, separators=(',', ':')).encode()
cabec += b' ' * (-(len(cabec) + 4) % 4)
open(SAI + 'corpo.bin', 'wb').write(np.uint32(len(cabec)).tobytes() + cabec + bytes(blocos))
print('corpo.bin', os.path.getsize(SAI + 'corpo.bin') // 1024, 'KB; pele.webp', os.path.getsize(SAI + 'pele.webp') // 1024, 'KB')
