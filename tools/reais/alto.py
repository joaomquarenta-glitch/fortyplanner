"""Cortes ao alto das fotografias de img/real, para caixas altas do telemóvel e para cartões.

nome-t.webp: 0,84 de largura por 1 de altura, até 2000 px de alto. nome-c.webp: o mesmo corte com 660 px de alto.
O corte respeita o FOCO de js/reais.js, por isso o enquadramento é o mesmo da fotografia ao largo.
Uso: python3 tools/reais/alto.py [pasta com os originais nome.jpg ou nome.png] [nomes...]
Sem original, usa nome.webp (2000 px de largura).
"""
import os, re, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS = None
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
REAL, RAZAO, ALTO = os.path.join(RAIZ, 'img', 'real'), .84, 2000
FOCO = {(a or b): float(x) / 100 for a, b, x in re.findall(r"(?:'([a-z0-9-]+)'|\b([a-z0-9-]+)): '(\d+)% \d+%'", re.search(r'FOCO = \{(.*?)\};', open(os.path.join(RAIZ, 'js', 'reais.js')).read(), re.S).group(1))}

def alinha(orig, pub):
    """O publicado pode ser um recorte do original: procura a altura onde começa (a largura é sempre toda)."""
    w = 200; a = np.asarray(orig.convert('L').resize((w, round(w * orig.height / orig.width))), float); b = np.asarray(pub.convert('L').resize((w, round(w * pub.height / pub.width))), float)
    n = max(1, a.shape[0] - b.shape[0] + 1); b = (b[:a.shape[0]] - b[:a.shape[0]].mean()) / b.std(); melhor = (-9, 0)
    for y in range(n):
        c = a[y:y + b.shape[0]]; m = min(len(c), len(b)); v = float((((c[:m] - c[:m].mean()) / (c[:m].std() + 1e-6)) * b[:m]).mean()); melhor = max(melhor, (v, y))
    k = orig.width / w; return melhor[0], round(melhor[1] * k)

def um(arg):
    nome, pasta = arg; pub = Image.open(f'{REAL}/{nome}.webp').convert('RGB'); im, nota = pub, 'publicado'
    for e in ('jpg', 'png'):
        f = os.path.join(pasta, f'{nome}.{e}') if pasta else ''
        if f and os.path.exists(f):
            o = Image.open(f).convert('RGB'); v, y = alinha(o, pub); h = min(o.height - y, round(o.width * pub.height / pub.width))
            if v > .9: im, nota = o.crop((0, y, o.width, y + h)), f'original {v:.3f} y={y}'
            else: nota = f'ORIGINAL NÃO BATE {v:.3f}'
    cw = min(im.width, round(im.height * RAZAO)); x = round(FOCO.get(nome, .5) * (im.width - cw)); im = im.crop((x, 0, x + cw, im.height))
    t = im if im.height <= ALTO else im.resize((round(ALTO * RAZAO), ALTO), Image.LANCZOS).filter(ImageFilter.UnsharpMask(.8, 45, 2))
    t.save(f'{REAL}/{nome}-t.webp', quality=76, method=6); c = im.resize((round(660 * RAZAO), 660), Image.LANCZOS).filter(ImageFilter.UnsharpMask(.6, 45, 2)); c.save(f'{REAL}/{nome}-c.webp', quality=78, method=6)
    return f'{nome}: {t.size} {os.path.getsize(f"{REAL}/{nome}-t.webp") // 1024} KB, {os.path.getsize(f"{REAL}/{nome}-c.webp") // 1024} KB, {nota}'

if __name__ == '__main__':
    pasta = sys.argv[1] if len(sys.argv) > 1 else ''
    nomes = sys.argv[2:] or sorted(f[:-5] for f in os.listdir(REAL) if f.endswith('.webp') and not re.search(r'-[pmtc]\.webp$', f))
    with ProcessPoolExecutor() as e:
        for r in e.map(um, [(n, pasta) for n in nomes]): print(r)
