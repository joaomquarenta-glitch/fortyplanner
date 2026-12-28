"""O café de «O meu dia» e do Trabalho: vapor verdadeiro (Adobe Stock 539472351), filmado em fundo preto, com uma manhã desfocada por trás.

O vapor é claro sobre preto, por isso junta-se ao fundo novo como luz. A caneca está parada: recorta-se com um contorno fixo.
O moinho, os grãos e a mesa do original ficam de fora.
Faz <pasta>/cafe.mov (ao alto) e <pasta>/cafe-largo.mov (ao largo); depois corre-se: python3 tools/reais/videos.py <pasta> cafe
Uso: python3 tools/reais/cafe.py <original.mov> <pasta>
"""
import os, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
W, H, INICIO, DURA = 3840, 2160, 8, 9.2

def suave(pts, n=12):
    p = [np.array(x, float) for x in pts]; q = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]; o = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1:i + 3]
        o += [tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)) for t in np.linspace(0, 1, n, endpoint=False)]
    return o + [tuple(p[-1])]

def mascaras(pasta):
    """caneca.png: o contorno da caneca. vapor.png: onde o vapor conta. manha.png: o fundo."""
    e = lambda pts: [((x / 1.5 + 140) * 2, (y / 1.5 + 380) * 2) for x, y in pts]
    m = Image.new('L', (W, H)); d = ImageDraw.Draw(m)
    fora = [(332, 162), (292, 174), (250, 189), (192, 217), (133, 265), (93, 321), (68, 382), (59, 430), (67, 481), (88, 535), (123, 587), (172, 636), (236, 673), (300, 693), (385, 702)]
    dentro = [(362, 582), (345, 603), (300, 609), (250, 601), (200, 579), (160, 540), (134, 490), (124, 430), (135, 375), (160, 325), (200, 286), (250, 265), (300, 264), (338, 274)]
    borda = [(328, 116), (336, 103), (380, 93), (500, 85), (700, 80), (900, 80), (1050, 83), (1150, 88), (1184, 97), (1193, 109)]
    corpo = [(1191, 190), (1171, 520), (1152, 700), (1131, 900), (1127, 965), (410, 965), (395, 800), (384, 695), (372, 610), (358, 580), (333, 250), (328, 150)]
    d.polygon(suave(e(fora)) + suave(e(dentro)), fill=255); d.polygon(suave(e(borda)) + e(corpo), fill=255)
    m.filter(ImageFilter.GaussianBlur(2)).save(f'{pasta}/caneca.png')
    y, x = np.mgrid[0:H, 0:W].astype('float32')
    f = np.clip((2620 - x) / 420, 0, 1) * np.clip((1670 - y) / 120, 0, 1); Image.fromarray((f * f * (3 - 2 * f) * 255).astype('uint8')).save(f'{pasta}/vapor.png')
    # do azul-lilás do alto ao rosado do horizonte, com o sol a nascer à direita
    ys = [0, .3, .52, .66, .82, 1]; cs = [(58, 62, 120), (92, 80, 140), (146, 104, 146), (158, 112, 138), (108, 84, 132), (70, 60, 108)]
    a = np.stack([np.interp(y / H, ys, [c[k] for c in cs]) for k in range(3)], -1).astype('float32')
    sol = lambda lx, ly: np.exp(-(((x - 3000) / lx) ** 2 + ((y - 1180) / ly) ** 2))[..., None]
    a += sol(900, 560) * np.array([70, 52, 18], 'float32') + sol(1900, 900) * np.array([26, 12, 0], 'float32') + np.random.default_rng(1).uniform(-.5, .5, (H, W, 1)).astype('float32')
    Image.fromarray(np.clip(a + .5, 0, 255).astype('uint8')).save(f'{pasta}/manha.png')

def junta(orig, pasta, sai, corte, tam):
    q = f'crop={corte},scale={tam}:flags=lanczos'
    g = (f"[0:v]{q},fps=25,format=gbrp,split[a][b];[1:v]{q},format=gbrp[fundo];[2:v]{q},format=gbrp[onde];[3:v]{q},format=gray[cont];"
         "[a]lutrgb=r='clip((val-7)*1.5,0,255)':g='clip((val-6)*1.5,0,255)':b='clip((val-9)*1.45,0,255)'[v];[v][onde]blend=all_mode=multiply[vapor];[fundo][vapor]blend=all_mode=screen[cena];"
         "[b]lutrgb=r='255*pow(val/255,.72)':g='255*pow(val/255,.72)':b='255*pow(val/255,.68)'[c];[c][cont]alphamerge[caneca];[cena][caneca]overlay=format=gbrp:shortest=1,format=yuv444p")
    fixa = [x for n in ('manha', 'vapor', 'caneca') for x in ('-loop', '1', '-framerate', '25', '-i', f'{pasta}/{n}.png')]
    return subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-ss', str(INICIO), '-t', str(DURA), '-i', orig, *fixa, '-filter_complex', g, '-t', str(DURA), '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '8', sai])

if __name__ == '__main__':
    orig, sai = sys.argv[1:3]
    with tempfile.TemporaryDirectory() as t:
        mascaras(t)
        ps = [junta(orig, t, os.path.join(sai, 'cafe.mov'), '1600:1904:310:0', '1272:1514'), junta(orig, t, os.path.join(sai, 'cafe-largo.mov'), '3400:1912:200:0', '1920:1080')]
        if any([p.wait() for p in ps]): sys.exit('o ffmpeg falhou')
