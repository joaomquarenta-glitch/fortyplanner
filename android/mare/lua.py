"""Faz as texturas da Lua a partir dos mapas da NASA/USGS (domínio público), já reduzidos por lua_baixa.py.
Uso: python3 lua.py <pasta com lua_dem.npy, lua_clem.npy e lua_wac.npy> <pasta de saída>
relevo: metros; as sombras são as verdadeiras, medidas em direção a oeste, de onde vem a luz na Lua que mingua."""
import sys, numpy as np
from PIL import Image
P, S = sys.argv[1:3]; R = 1737400.
def borra(a, s):
    from scipy.ndimage import gaussian_filter
    return gaussian_filter(a, s)
dem, clem, wac = [np.load(f'{P}/lua_{n}.npy') for n in ('dem', 'clem', 'wac')]
N = dem.shape[0]; lat = np.deg2rad(90 - (np.arange(N) + .5) * 180 / N)[:, None]; passo = R * np.pi / N
cos = np.maximum(np.cos(lat), .08)
norte = -np.gradient(dem, axis=0) / passo; leste = np.gradient(dem, axis=1) / (passo * cos)
# Horizonte a oeste: a altura (seno do ângulo) a que o Sol tem de estar para chegar a cada ponto.
hor = np.full(dem.shape, -1., np.float32); r = R + dem
for k in list(range(1, 24)) + list(range(24, 80, 3)) + list(range(80, 240, 10)):
    ang = k * np.pi / N * cos; d = np.empty_like(dem); d[:, k:] = dem[:, :-k]; d[:, :k] = dem[:, :1]
    hor = np.maximum(hor, np.sin(np.arctan2((R + d) * np.cos(ang) - r, (R + d) * np.sin(ang))).astype(np.float32))
# Cor: Clementine (sol alto, sem sombras), limpa de falhas, com o pormenor fino do WAC.
f = clem < 6; c = np.where(f, borra(wac, 2) * 1.3, clem)
w = wac / np.maximum(borra(wac, 14), 8); perto = np.clip(np.cos(lat) * 3 - .9, 0, 1)
cor = c * (1 + (w - 1) * .35) * perto + (borra(wac, 1) * 1.35) * (1 - perto)
cor = np.clip(cor / np.percentile(cor, 99.7), 0, 1)
np.savez('/tmp/w/lua_f.npz', cor=cor.astype(np.float32), n=norte.astype(np.float32), e=leste.astype(np.float32), h=hor)
q = lambda a, m: np.clip(np.sign(a) * np.sqrt(np.abs(a) / m) * 127.5 + 127.5, 0, 255).astype(np.uint8)
Image.fromarray((cor * 255).astype(np.uint8)).save(f'{S}/lua_cor.webp', quality=90)
Image.fromarray(np.dstack([q(leste, .9), q(norte, .9), np.clip(hor / .5 * 255, 0, 255).astype(np.uint8)])).save(f'{S}/lua_relevo.webp', quality=92)
