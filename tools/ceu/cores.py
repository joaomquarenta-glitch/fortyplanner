"""Pinta as nuvens de cada hora a partir dos moldes de faz.js (vermelho: sol, verde: altura, azul: opacidade)."""
import os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

MOLDES, IMG = sys.argv[1:3]
# sombra, meio e luz. «escuro» é o do tema escuro.
CORES = {
    'dia': ((158, 150, 216), (236, 214, 240), (255, 252, 250)), 'poente': ((150, 112, 186), (244, 176, 186), (255, 236, 206)),
    'noite': ((92, 82, 164), (176, 150, 216), (244, 220, 238)), 'escuro': ((38, 30, 92), (88, 66, 158), (186, 160, 236)),
}
MARES, SOLTAS = ('frente', 'fundo'), ('solta1', 'solta2', 'solta3')


def pinta(nome, hora):
    a = np.asarray(Image.open(f'{MOLDES}/{nome}.png').convert('RGB')).astype('f4') / 255
    sol, alto, opaco = a[..., 0], a[..., 1], a[..., 2]
    v = sol * .8 + alto * .2
    lo, hi = np.percentile(v[opaco > .6], [3, 97])
    v = np.clip((v - lo) / (hi - lo), 0, 1) ** .9
    if nome == 'fundo':
        v *= .72  # as de trás ficam à sombra, para o relógio se ler por cima delas
    s, m, l = np.array(CORES[hora], 'f4')
    x, y = np.clip(v * 2, 0, 1)[..., None], np.clip(v * 2 - 1, 0, 1)[..., None]
    c = (s * (1 - x) + m * x) * (1 - y) + l * y
    return Image.fromarray(np.dstack([c, opaco * 255]).round().clip(0, 255).astype('u1'), 'RGBA')


def faz(par):
    nome, hora = par
    i = pinta(nome, hora)
    if nome in SOLTAS:
        i = i.crop(i.getchannel('A').point(lambda v: 255 * (v > 12)).getbbox())
        i = i.resize((900, round(i.height * 900 / i.width)), Image.LANCZOS)
    else:
        topo = int(np.argmax((np.asarray(i)[..., 3] > 30).mean(1) > .004))
        i = i.crop((0, topo, i.width, i.height)).resize((2400, round((i.height - topo) * .8)), Image.LANCZOS)
        b = np.asarray(i).copy()  # desfaz-se em baixo, para a página continuar no céu
        t = np.clip((1 - np.linspace(0, 1, i.height)[:, None]) / .52, 0, 1)
        b[..., 3] = (b[..., 3] * (t * t * (3 - 2 * t))).astype('u1')
        if nome == 'frente':  # a partir do primeiro terço há texto por cima: a nuvem fica mais lisa (clara de dia, funda no tema escuro)
            y = np.clip((np.linspace(0, 1, i.height)[:, None, None] - .14) / .24, 0, 1) * (.78 if hora == 'escuro' else .5)
            b[..., :3] = (b[..., :3] * (1 - y) + np.array(CORES[hora][0 if hora == 'escuro' else 2]) * y).astype('u1')
        i = Image.fromarray(b, 'RGBA')
    f = f'{IMG}/ceu-{nome}-{hora}.webp'
    i.save(f, quality=80, alpha_quality=80, method=4)
    return f'{os.path.basename(f)} {i.size} {os.path.getsize(f) // 1024} KB'


with ThreadPoolExecutor(4) as t:
    print(*t.map(faz, [(n, h) for n in MARES for h in CORES] + [(n, h) for n in SOLTAS for h in ('dia', 'escuro')]), sep='\n')
