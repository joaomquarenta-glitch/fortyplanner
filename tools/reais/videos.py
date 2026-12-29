"""Os vídeos das secções, dos botões e dos destinos: dois cortes de cada original 4K, a repetir sem se notar, e as imagens que os esperam.

nome.mp4    ao largo, 1920x1080 (PC e caixas deitadas)
nome-t.mp4  ao alto, 1272x1514 (a largura do ecrã do telemóvel)
nome-m.mp4, nome-c.mp4  as cópias pequenas de cada um, para botões e cartões
nome.webp, -p, -m, -t, -c  a primeira imagem do próprio vídeo, para nada saltar quando ele começa.
O último segundo mistura-se com o primeiro. Sem som.
Uso: python3 tools/reais/videos.py <pasta com nome.mov> [nomes...]
Só as cópias pequenas: python3 tools/reais/videos.py pequenos nome nome...
Quem tiver nome-largo.mov usa esse para o corte ao largo.
"""
import os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
REAL = os.path.join(RAIZ, 'img', 'real')
LARGO, ALTO = (1920, 1080), (1272, 1514)
# nome: (x do corte ao alto, y do corte ao largo, segundo inicial, duração)
CORTES = {
    'instagram': (.4, .5, 3.6, 6), 'cafe': (.5, .5, 1, 7), 'reunioes': (.5, .5, 1, 7), 'familia': (.85, .5, 2, 7), 'casa': (.35, .5, 2, 7),
    'saude': (.05, .5, 0, 5), 'gold': (.42, .5, 1.5, 6), 'religiao': (.5, .5, 3, 7), 'livros': (.5, .5, 0, 6), 'dinheiro': (.55, .5, 5, 7),
    'mente': (.5, .5, 2, 7), 'sonhos': (.5, .25, 4, 7), 'herois': (.5, .5, 2, 7), 'podcast': (.5, .55, .5, 7), 'calendario': (.5, .55, .5, 6.5),
    'revisao': (.5, .4, 3, 7), 'fotografia': (.98, .5, 1, 7), 'cinema': (.4, .5, 1, 7), 'balanco': (.5, .35, 0, 4.5), 'equilibrio': (.75, .5, 0, 4),
    'madeira-1': (.65, .5, 3, 7), 'madeira-2': (.5, .3, 2, 7), 'madeira-3': (.55, .5, 3, 7), 'madeira-4': (.5, .5, .3, 7), 'acores': (.5, .5, 6, 7),
    'japao': (.75, .5, 0, 6.4), 'paris': (.55, .5, 6, 7), 'roma': (.25, .5, 0, 6.8), 'londres': (.3, .5, 4, 7), 'novaiorque': (.45, .5, 4, 7),
    'algarve': (.85, .5, 4, 7), 'porto': (.45, .5, 3, 7), 'barcelona': (.6, .5, 8, 7), 'lisboa-dia': (.55, .5, 0, 5.4), 'lisboa-limpo': (.5, .35, 1, 7),
    'lisboa-sol': (.8, .5, 2, 7), 'lisboa-nublado': (.55, .5, 0, 7), 'lisboa-poente': (.5, .5, 0, 7), 'lisboa-manha': (.5, .3, 6, 7), 'lisboa-noite': (.5, .4, 6, 7),
    'aviao': (.6, .5, 2, 7), 'cama': (.5, .5, 14, 7), 'roupa': (.4, .5, 4, 7), 'santiago': (.42, .5, 3, 7), 'cozinha': (.78, .5, 3, 7),
    'comboio': (.5, .5, 4, 7), 'guitarra': (.35, .5, 1, 7), 'planta': (.6, .5, 6, 6.5), 'varanda': (.5, .6, 1, 7), 'paraquedas': (.5, .5, 1.5, 6),
    'aurora': (.6, .5, 1, 7), 'vinil': (.8, .5, 0, 7), 'bolo': (.8, .5, 0, 7), 'escrever': (.62, .5, 0, 7), 'fogo': (.76, .5, 0, 7), 'pilates': (.4, .5, 0, 10),
}
# Só há original bom ao alto: ao largo fica a fotografia (ou o vídeo) que já lá estava.
SO_ALTO = {'lisboa-manha', 'lisboa-noite', 'vinil', 'bolo', 'escrever', 'fogo'}
AJUSTE = {'roupa': 'eq=brightness=.1:contrast=1.12,', 'guitarra': 'eq=gamma=1.2,', 'equilibrio': 'hflip,'}

def corre(*a): subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], check=True)
def filtro(l, a, x, y, d, n, extra=''):
    return (f"{'hflip,' if extra == 'hflip,' else ''}crop='min(iw,ih*{l}/{a})':'min(ih,iw*{a}/{l})':'(iw-ow)*{x}':'(ih-oh)*{y}',scale={l}:{a}:flags=lanczos,{'' if extra == 'hflip,' else extra}fps=25,format=yuv420p,split[a{n}][b{n}];"
            f"[a{n}]trim=1:{d + 1},setpts=PTS-STARTPTS[m{n}];[b{n}]trim=0:1,setpts=PTS-STARTPTS[i{n}];[m{n}][i{n}]xfade=duration=1:offset={d - 1}[v{n}]")
# AV1 de 10 bits: com o mesmo peso fica muito mais nítido do que H.264. O pix_fmt tem de ir aqui também: a mistura (xfade) devolve 4:4:4, que os telemóveis não leem no processador de vídeo.
def av1(crf): return ['-an', '-c:v', 'libsvtav1', '-preset', '5', '-crf', str(crf), '-pix_fmt', 'yuv420p10le', '-svtav1-params', 'tune=0', '-g', '60', '-movflags', '+faststart']
AV1 = av1(36)

def pequenos(nome):
    """As cópias para botões e cartões: nome-c.mp4 (640x762) e nome-m.mp4 (800x450)."""
    for de, para, t in (('-t', '-c', '640:762'), ('', '-m', '800:450')):
        if os.path.exists(f'{REAL}/{nome}{de}.mp4'):
            corre('-i', f'{REAL}/{nome}{de}.mp4', '-vf', f'scale={t}:flags=lanczos', *av1(36), f'{REAL}/{nome}{para}.mp4')

def um(arg):
    nome, pasta = arg; x, y, s, d = CORTES[nome]; f = f'{pasta}/{nome}.mov'; e = AJUSTE.get(nome, ''); b = f'{REAL}/{nome}'
    outro = f'{pasta}/{nome}-largo.mov'; largo = nome not in SO_ALTO; dois = largo and os.path.exists(outro)
    corte = ['-ss', str(s), '-t', str(d + 1)]
    if largo and not dois:
        corre(*corte, '-i', f, '-filter_complex', '[0:v]split[p][q];[p]' + filtro(*ALTO, x, .5, d, 1, e) + ';[q]' + filtro(*LARGO, .5, y, d, 2, e), '-map', '[v1]', *AV1, b + '-t.mp4', '-map', '[v2]', *AV1, b + '.mp4')
    else:
        corre(*corte, '-i', f, '-filter_complex', '[0:v]' + filtro(*ALTO, x, .5, d, 1, e), '-map', '[v1]', *AV1, b + '-t.mp4')
        if dois: corre('-ss', '1', '-t', str(d + 1), '-i', outro, '-filter_complex', '[0:v]' + filtro(*LARGO, .5, .5, d, 2, e), '-map', '[v2]', *AV1, b + '.mp4')
    w = ['-frames:v', '1', '-c:v', 'libwebp', '-quality']
    corre('-i', b + '-t.mp4', *w, '84', b + '-t.webp'); corre('-i', b + '-t.mp4', '-vf', 'scale=554:660:flags=lanczos', *w, '80', b + '-c.webp')
    if largo:
        corre('-i', b + '.mp4', *w, '84', b + '.webp')
        for l, suf in ((1000, '-p'), (480, '-m')): corre('-i', b + '.mp4', '-vf', f'scale={l}:-2:flags=lanczos', *w, '80', b + suf + '.webp')
    pequenos(nome)
    kb = lambda s: os.path.getsize(b + s) // 1024
    return f"{nome}: ao alto {kb('-t.mp4')} KB" + (f", ao largo {kb('.mp4')} KB" if largo else '')

if __name__ == '__main__':
    if sys.argv[1] == 'pequenos':
        with ThreadPoolExecutor(4) as e: list(e.map(pequenos, sys.argv[2:]))
        sys.exit()
    pasta = sys.argv[1]; nomes = sys.argv[2:] or [n for n in CORTES if os.path.exists(f'{pasta}/{n}.mov')]
    with ThreadPoolExecutor(3) as e:
        for r in e.map(um, [(n, pasta) for n in nomes]): print(r, flush=True)
