#!/usr/bin/env python3
"""Desenha as nuvens do tema «Nuvens» (img/nuvem-*.webp): bolas fundidas em 3D, com luz creme por baixo.
Só é preciso correr outra vez para mudar a forma ou as cores. Precisa de numpy e pillow."""
import pathlib
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageFilter

OUT = pathlib.Path(__file__).resolve().parent.parent / 'img'
hexc = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
# corpo, corpo rosado, topo iluminado, sombra das dobras, luz por baixo, brilho do rebordo
CORES = {
    'claro': [hexc(c) for c in ('#dccdf3', '#f4d3e4', '#fbf1fb', '#bda8e2', '#ffe6bd', '#fff3df')],
    'escuro': [hexc(c) for c in ('#4c4590', '#6d4a9a', '#8d84d6', '#2c2866', '#e08fca', '#f3c4e8')],
}
# nome: (semente, largura, altura, [grandes bolas: x, y, raio])
FORMAS = {
    'a': (11, 760, 560, [(-.44, .14, .31), (.0, .10, .40), (.46, .10, .34), (.20, -.24, .31), (-.20, -.18, .27), (.76, .24, .19), (-.78, .26, .18), (.22, .26, .27), (-.18, .28, .24)]),
    'b': (5, 700, 480, [(-.40, .06, .29), (.04, .02, .36), (.46, .12, .26), (-.10, -.22, .24), (.26, -.14, .24), (-.74, .20, .16), (.74, .22, .14), (.10, .24, .22), (-.22, .24, .20)]),
    'c': (14, 560, 300, [(-.60, .08, .18), (-.24, .0, .27), (.16, .02, .25), (.52, .09, .19), (-.04, .10, .22)]),
}


def bolas(seed, base):
    r = np.random.default_rng(seed)
    out = [(x, y, 0., s * .92) for x, y, s in base]
    for x, y, s in base:                      # bolas pequenas à volta das grandes: o ar fofo
        for _ in range(13):
            a, b = r.uniform(0, 2 * np.pi), r.uniform(-.15, 1.1)
            k = s * r.uniform(.30, .56)
            d = s * r.uniform(.80, 1.02)
            out.append((x + np.cos(a) * np.cos(b) * d, y + np.sin(a) * np.cos(b) * d, np.sin(b) * d, k))
    return np.array(out, np.float32)


def sdf(p, B, k=.034):
    acc = np.zeros(p.shape[0], np.float32)
    for x, y, z, s in B:                      # união suave (exponencial)
        d = np.sqrt((p[:, 0] - x) ** 2 + (p[:, 1] - y) ** 2 + (p[:, 2] - z) ** 2) - s
        acc += np.exp(-np.clip(d, -1, 3) / k)
    d = -k * np.log(np.maximum(acc, 1e-30))
    return d + .010 * np.sin(p[:, 0] * 17 + 2 * p[:, 1]) * np.sin(p[:, 1] * 15) * np.sin(p[:, 2] * 16 + 1)


def desenha(seed, w, h, base):
    B = bolas(seed, base)
    esc = 2.5 / w
    X, Y = np.meshgrid((np.arange(w) - w / 2) * esc, (np.arange(h) - h / 2) * esc)
    P = np.stack([X.ravel(), Y.ravel(), np.full(w * h, 1.3)], 1).astype(np.float32)
    vivo = np.arange(w * h)
    perto = np.full(w * h, 9., np.float32)
    toca = np.zeros(w * h, bool)
    for _ in range(46):
        d = sdf(P[vivo], B)
        perto[vivo] = np.minimum(perto[vivo], d)
        toca[vivo[d < .004]] = True
        fica = (d >= .004) & (P[vivo, 2] > -1)
        P[vivo[fica], 2] -= d[fica] * .9
        vivo = vivo[fica]
        if not len(vivo):
            break
    i = np.flatnonzero(toca)
    e = .012
    q = P[i]
    N = np.stack([sdf(q + v, B) - sdf(q - v, B) for v in np.eye(3, dtype=np.float32) * e], 1)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-6
    ao = np.clip(sdf(q + N * .16, B) / .16, 0, 1)
    return (h, w), i, N, ao, q, toca, perto


smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))[:, None]
mix = lambda a, b, t: a * (1 - t) + b * t


def pinta(g, cores):
    (h, w), i, N, ao, q, toca, perto = g
    corpo, rosa, topo, dobra, luz, brilho = cores
    nx, ny, nz = N.T                          # y cresce para baixo
    c = mix(corpo, rosa, smooth(-.5, .7, np.sin(q[:, 0] * 2.6 + 1) * .6 + q[:, 1]))
    c = mix(c, topo, smooth(.05, .95, -ny * .8 + nz * .15) * .85)
    c = mix(c, dobra, (1 - smooth(.25, .95, ao)) * .60)
    borda = 1 - np.clip(nz, 0, 1)
    baixo = np.clip(ny * .75 + np.abs(nx) * .30, 0, 1)
    c = mix(c, luz, smooth(.18, .85, borda * .55 + baixo * .75) * smooth(.05, .5, baixo) * .85)
    c = mix(c, brilho, smooth(.62, .98, borda) * .75)
    img = np.zeros((h * w, 3), np.float32) + (corpo + brilho) / 2
    img[i] = c
    a = np.zeros(h * w, np.float32)
    a[i] = .16 + .84 * smooth(.0, .6, nz)[:, 0]          # rebordo a desfazer-se
    rgb = Image.fromarray((np.clip(img, 0, 1) * 255).astype('uint8').reshape(h, w, 3)).filter(ImageFilter.GaussianBlur(2.2))
    alfa = Image.fromarray((a * 255).astype('uint8').reshape(h, w)).filter(ImageFilter.GaussianBlur(3.4))
    # halo muito leve à volta
    halo = alfa.filter(ImageFilter.GaussianBlur(16)).point(lambda v: int(v * .35))
    alfa = Image.fromarray(np.maximum(np.asarray(alfa), np.asarray(halo)))
    rgb.putalpha(alfa)
    return rgb.resize((w * 2, h * 2), Image.LANCZOS)


def faz(nome):
    seed, w, h, base = FORMAS[nome]
    g = desenha(seed, w, h, base)
    for modo, cores in CORES.items():
        f = OUT / f'nuvem-{nome}-{modo}.webp'
        pinta(g, cores).save(f, quality=82, method=6)
        print(f.name, f.stat().st_size)


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    with Pool() as p:
        p.map(faz, FORMAS)
