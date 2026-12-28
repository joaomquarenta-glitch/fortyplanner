# lisboa.py FOTO.jpg PASTA VIA.jpg : separa, na fotografia 307822983 (Adobe Stock gratuito), a luz do céu da luz das lâmpadas.
# noite.webp = a cidade só com a luz da noite; luz.webp = só as lâmpadas; mapa.webp = quando se apaga cada uma (R), o seu tremer (G) e o céu (B); halo.webp = o clarão geral ; via.webp e estrelas.webp = a Via Láctea da fotografia 492709589 (Adobe Stock gratuito).
import sys, numpy as np, cv2
from PIL import Image
L, A = 2880, 1922; rng = np.random.default_rng(28); para = sys.argv[2]
x = (np.asarray(Image.open(sys.argv[1]).convert('RGB').resize((L, A), Image.LANCZOS)) / 255.).astype('f4') ** 2.2
r, g, b = x[..., 0], x[..., 1], x[..., 2]
def degrau(a, b_, v): t = np.clip((v - a) / (b_ - a), 0, 1); return t * t * (3 - 2 * t)
def turva(v, s): return cv2.GaussianBlur(v, (0, 0), s)
Y, X = np.mgrid[0:A, 0:L].astype('f4')
# céu: a cor lisa que se vê bem acima dos telhados, prolongada até ao horizonte; o que for mais escuro do que ela é cidade, árvore ou cabo da ponte
cinza = turva(x @ np.array([.3, .55, .15], 'f4'), 1.2); passo = np.abs(cinza[6:] - cinza[:-6]) / (cinza[:-6] + .03); linha = np.zeros(L, 'f4')
for c in range(L):
    k = np.nonzero(passo[380:, c] > .30)[0]; linha[c] = 380 + (k[0] if len(k) else 500) + 3
terra = np.interp(np.arange(L), [0, 860, 1200, 1500, 1880, 2280, 2440, 2780, 2879], [0, 742, 748, 750, 762, 772, 772, 758, 756]); chao = np.where(np.arange(L) < 880, cv2.dilate(linha.reshape(1, -1), np.ones((1, 9))).ravel() + 14, terra + 12)
limpo = (Y < np.minimum(linha - 14, chao)[None]) & (Y > 330); T = lambda X, Y: np.stack([(X / L) ** i * ((Y - 330) / 450) ** j for i in range(4) for j in range(4 - i)], -1)
P = np.nonzero(limpo); P = [v[::97] for v in P]; liso = np.zeros((A, L, 3), 'f4')
for i in range(3): liso[330:820, :, i] = T(X[330:820], Y[330:820]) @ np.linalg.lstsq(T(X[P[0], P[1]], Y[P[0], P[1]]), x[P[0], P[1], i], rcond=None)[0]
igual = np.min(x[330:820] / np.maximum(liso[330:820], .01), -1); ceu = np.zeros((A, L), 'f4'); ceu[:330] = 1; ceu[330:820] = degrau(.45, .92, igual); ceu[330:820] *= 1 - degrau(-3, 3, Y[330:820] - chao[None]); ceu[limpo] = 1; ceu[:430] = 1
# luz do ambiente = o que há em comum nas três cores; o resto, se for quente, é lâmpada
amb = np.minimum(np.minimum(r / .8, g / .8), b); resto = np.maximum(x - amb[..., None] * np.array([.8, .8, 1], 'f4'), 0)
razao = g / np.maximum(r, 1e-3)
quente = degrau(.05, .30, resto[..., 0]) * degrau(.16, .36, razao) * (1 - degrau(.92, 1.15, razao)) * (1 - degrau(.55, .95, b / np.maximum(g, 1e-3)))
branca = degrau(.55, .85, x.min(-1)) # janelas e candeeiros já queimados na fotografia
rosa = ((X > 1810) & (X < 2130) & (Y > 900) & (Y < 1010)) * degrau(.45, .8, r) * degrau(.4, .75, b)
folhas = (Y > 1580) & (X < 420)
luz = resto * quente[..., None] + x * np.maximum(branca, rosa)[..., None]
# as luzes pequenas da ponte, da outra margem e o Cristo Rei: pontos mais claros do que o que têm à volta
longe = (X > 860) & (X < 2360) & (Y > 660) & (Y < 850); lum = x.max(-1); ponto = degrau(.05, .22, lum - turva(cv2.erode(turva(lum, .6), np.ones((9, 9))), 3)) * longe * (razao > .62) * (r > b * .85) * (1 - ceu * (lum < liso.max(-1) * 1.12))
mancha = ponto * (cinza > turva(cinza, 5) * 1.12)
luz = np.maximum(luz * (1 - longe[..., None]), 0) + longe[..., None] * x * (mancha + quente * .8).clip(0, 1)[..., None] * np.array([1.5, 1.2, .7], 'f4')
luz *= (1 - ceu * (1 - (ponto > .1)))[..., None]; luz[folhas] = 0
# noite: a luz do ambiente, azul e baixa, com um resto da cor verdadeira
sem = 1 - np.clip(quente * 1.3 + turva(cv2.dilate(branca, np.ones((9, 9))), 5) * 2, 0, 1); viz = turva(amb * sem, 22) / (turva(sem, 22) + .004); pormenor = np.clip(cinza / (turva(cinza, 14) + .01), .4, 1.6); amb = amb * sem + np.minimum(viz * pormenor, .5) * (1 - sem)
cor = np.minimum(x, amb[..., None] * np.array([1.9, 1.6, 1.7], 'f4') + .004) * sem[..., None]
n = amb[..., None] * np.array([.30, .42, .74], 'f4') * .30 + cor * np.array([.035, .045, .07], 'f4')
n += np.maximum(np.minimum(g, b) - amb * .8, 0)[..., None] * (1 - quente[..., None]) * np.array([.03, .10, .19], 'f4')  # o rio e as fachadas frias
n *= (1 - ceu)[..., None]
# cada lâmpada, com a zona que ilumina, apaga-se de uma vez
ll = turva(luz @ np.array([.4, .5, .1], 'f4'), 2.2); m = cv2.morphologyEx((ll > .035).astype('u1'), cv2.MORPH_OPEN, np.ones((3, 3), 'u1')); m |= ((mancha > .3) & (luz.max(-1) > .1)).astype('u1')
q, rot, est, cen = cv2.connectedComponentsWithStats(m, connectivity=8)
# as manchas muito grandes partem-se em quarteirões, senão metade da cidade ia abaixo ao mesmo tempo
grande = est[:, 2] > 260; cel = (X // 190).astype('i4') * 31 + (Y // 120).astype('i4'); rot = np.where(grande[rot] & (rot > 0), q + rot * 997 + cel, rot); u, rot = np.unique(rot, return_inverse=True); rot = rot.reshape(A, L)
_, perto = cv2.distanceTransformWithLabels((rot == 0).astype('u1'), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); dono = np.zeros(perto.max() + 1, 'i4'); dono[perto[rot > 0]] = rot[rot > 0]; dono = dono[perto]
quando = rng.uniform(.10, .97, len(u)); fase = rng.uniform(0, 1, len(u))
def fixa(cond, v):
    k = np.unique(rot[cond & (rot > 0)]); quando[k] = v if np.isscalar(v) else rng.uniform(*v, len(k))
fixa((X > 860) & (X < 2360) & (Y > 660) & (Y < 800), (.14, .22)) # a ponte quase até ao fim
fixa((X > 1000) & (X < 1080) & (Y > 710) & (Y < 756), .07) # Cristo Rei
fixa((X < 300) & (Y > 440) & (Y < 620), .035) # o castelo é a última luz
mapa = np.stack([quando[dono], fase[dono], ceu], -1).astype('f4'); mapa[..., :2] = turva(mapa[..., :2], 1.6)
halo = turva(luz, 5) * .55 + turva(luz, 16) * .40; geral = cv2.resize(turva(luz, 60), (360, 240), interpolation=cv2.INTER_AREA)
def grava(v, nome, q=88, perda=False): Image.fromarray((np.clip(v, 0, 1) * 255 + .5).astype('u1')).save(f'{para}/{nome}.webp', quality=q, lossless=perda, method=4)
grava((n * 3) ** (1 / 2.2), 'noite', 86); grava(((luz + halo) / 1.6).clip(0, 1) ** (1 / 2.2), 'luz', 88); grava(mapa, 'mapa', 90, True); grava((geral * 2) ** (1 / 2.2), 'halo', 90)
v = Image.open(sys.argv[3]).convert('RGB'); k = v.width / 1280; v = v.crop((0, 0, v.width, round(630 * k))).resize((2720, 1339), Image.LANCZOS); v.save(f'{para}/via.webp', quality=88, method=4)
z = np.asarray(v).max(-1); z = cv2.subtract(z, cv2.morphologyEx(z, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))); Image.fromarray(z).convert('RGB').save(f'{para}/estrelas.webp', quality=88, method=4)
print(len(u), 'luzes', linha.min(), linha.max())
