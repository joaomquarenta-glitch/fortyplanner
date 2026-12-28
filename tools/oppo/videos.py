"""Os vídeos do separador «O meu OPPO»: os mesmos nomes e medidas de tools/reais/videos.py, mas em AV1 de 10 bits.
O Find X10 Pro Max lê AV1 no próprio processador: com o mesmo peso ficam mais nítidos e sem riscas nos degradês escuros.
Guardam a cadência do original (24 a 30 imagens por segundo). O último segundo mistura-se com o primeiro. Sem som.
Uso: python3 tools/oppo/videos.py <pasta com ID.mov> [nomes...]   (os números estão em img/real/LICENCAS.md)
"""
import os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
REAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'img', 'real')
# nome: (número, x do corte ao alto, y do corte ao alto, y do corte ao largo, segundo inicial, duração)
CORTES = {
    'op-ecra': (327662807, .5, .5, .5, 6, 7), 'op-fluido': (495467145, .5, .5, .5, 2, 7), 'op-camaras': (677810928, .5, .55, .53, 0, 5),
    'op-zoom': (641881863, .5, .5, .5, 8, 7), 'op-macro': (1362532459, .62, .5, .5, 6, 7),
    'op-video': (551862702, .62, .5, .5, 1, 8), 'op-lento': (194796023, .42, .5, .35, 0, 5.2), 'op-agua': (190410599, .6, .5, .5, 3.4, 4.6),
    'op-som': (302575111, 0, .5, .5, 2, 8), 'op-chip': (619487456, .5, .5, .5, 2, 8), 'op-frio': (541842918, .5, .5, .5, 1, 7),
    'op-noite': (476235644, .5, .5, .5, 0, 8), 'op-carga': (462637352, .08, .5, .5, 2, 7), 'op-rosto': (1523223868, .5, .45, .45, 8, 7),
    'op-ceu': (209129494, .7, .5, .5, 0, 5.6), 'op-metal': (483598820, .5, .5, .5, 0, 8), 'op-cor': (398547297, .62, .5, .5, 6, 8),
}
# Só ao largo: que parte do original se aproveita (o pombo é pequeno). E a cor: a madeira castanha da coluna passa a aço.
PERTO = {'op-lento': .52}
TOM = {'op-som': 'hue=s=.12,colorbalance=rs=-.05:bs=.09:rm=-.04:bm=.07,'}
def corre(*a): subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], check=True)
def filtro(l, a, x, y, d, perto=1, tom=''):
    return (f"crop='min(iw,ih*{l}/{a})*{perto}':'min(ih,iw*{a}/{l})*{perto}':'(iw-ow)*{x}':'(ih-oh)*{y}',{tom}scale={l}:{a}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p10le,settb=AVTB,split[a][b];"
            f"[a]trim=1:{d + 1},setpts=PTS-STARTPTS[m];[b]trim=0:1,setpts=PTS-STARTPTS[i];[m][i]xfade=duration=1:offset={d - 1}[v]")
def av1(crf, teto): return ['-an', '-c:v', 'libsvtav1', '-preset', '6', '-crf', str(crf), '-svtav1-params', f'tune=0:mbr={teto}', '-g', '60', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart']
W = ['-frames:v', '1', '-c:v', 'libwebp', '-quality']
def um(arg):
    nome, pasta = arg; n, x, ya, yl, s, d = CORTES[nome]; f = f'{pasta}/{n}.mov'; b = f'{REAL}/{nome}'
    for suf, l, a, xx, y in (('-t', 1272, 1514, x, ya), ('', 1920, 1080, .5, yl)):
        corre('-ss', str(s), '-t', str(d + 1), '-i', f, '-filter_complex', '[0:v]' + filtro(l, a, xx, y, d, PERTO.get(nome, 1) if not suf else 1, TOM.get(nome, '')), '-map', '[v]', *av1(27, 5000), f'{b}{suf}.mp4')
    for de, para, t in (('-t', '-c', '640:762'), ('', '-m', '800:450')): corre('-i', f'{b}{de}.mp4', '-vf', f'scale={t}:flags=lanczos', *av1(32, 1300), f'{b}{para}.mp4')
    corre('-i', b + '-t.mp4', *W, '84', b + '-t.webp'); corre('-i', b + '-t.mp4', '-vf', 'scale=554:660:flags=lanczos', *W, '80', b + '-c.webp'); corre('-i', b + '.mp4', *W, '84', b + '.webp')
    for l, suf in ((1000, '-p'), (480, '-m')): corre('-i', b + '.mp4', '-vf', f'scale={l}:-2:flags=lanczos', *W, '80', b + suf + '.webp')
    return f'{nome}: ' + ', '.join(f"{t or 'largo'} {os.path.getsize(b + t + '.mp4') // 1024} KB" for t in ('-t', '', '-c', '-m'))
if __name__ == '__main__':
    pasta = sys.argv[1]
    with ThreadPoolExecutor(2) as e:
        for r in e.map(um, [(n, pasta) for n in sys.argv[2:] or CORTES]): print(r, flush=True)
