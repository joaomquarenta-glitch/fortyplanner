"""Faz res/raw/ceu.webp: as estrelas verdadeiras à volta de Touro e Gémeos, por onde a Lua passa. Uso: python3 ceu.py <package/data do npm d3-celestial 0.7.35 (BSD-3, catálogo Hipparcos)>"""
import json, pathlib, sys, numpy as np
from PIL import Image
W, H = 1272, 2772; o = np.zeros((H, W, 3), np.float32); RA, DE = np.deg2rad(84), np.deg2rad(16); esc = H / np.deg2rad(64)
y, x = np.mgrid[-14:15, -14:15].astype(np.float32); n = 0
for f in json.load(open(pathlib.Path(sys.argv[1]) / 'stars.8.json'))['features']:
    a, d = np.deg2rad(f['geometry']['coordinates'][:2]); m = f['properties']['mag']; bv = float(f['properties'].get('bv') or .4)
    c = np.sin(DE) * np.sin(d) + np.cos(DE) * np.cos(d) * np.cos(a - RA)
    if c < .6 or m > 7.4: continue
    px = W / 2 - esc * np.cos(d) * np.sin(a - RA) / c; py = H / 2 - esc * (np.cos(DE) * np.sin(d) - np.sin(DE) * np.cos(d) * np.cos(a - RA)) / c
    if not (16 < px < W - 16 and 16 < py < H - 16): continue
    i, j = int(px), int(py); r2 = (x - (px - i)) ** 2 + (y - (py - j)) ** 2; L = 10 ** (-.4 * (m - 1.6) * .62); s = .85 + .75 * max(0, 3 - m) / 3
    g = L * 1.1 * np.exp(-r2 / (2 * s * s)) + L * .05 * np.exp(-r2 / 40) * (m < 3.2)
    t = np.clip((bv + .2) / 1.6, 0, 1); cor = np.array([.72 + .3 * t, .84 + .06 * t, 1.08 - .5 * t]); o[j - 14:j + 15, i - 14:i + 15] += g[..., None] * cor; n += 1
Image.fromarray((np.clip(o, 0, 1) * 255).astype(np.uint8)).save(pathlib.Path(__file__).parent / 'res/raw/ceu.webp', lossless=True); print(n, 'estrelas')
