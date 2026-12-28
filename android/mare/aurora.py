"""Aurora boreal: separa a luz da aurora do céu escuro, para a carga a poder baixar até um fio no horizonte.
  python3 aurora.py FILME.mov PASTA fundo          PASTA/ceu.webp (noite sem aurora), estrelas.webp, base.npy, luz.npy
  python3 aurora.py FILME.mov PASTA camada         PASTA/camada.npy, a aurora de cada imagem sem estrelas
  python3 aurora.py FILME.mov PASTA anda K N       pedaço K de N do laço de 48 s a 30 imagens por segundo, só a aurora
  python3 aurora.py FILME.mov PASTA curva          PASTA/curva.txt, para som.py (fica em aurora_curva.txt)
Depois: ffmpeg junta os pedaços em filme.mp4 (HEVC). FILME é o 813745293 do Adobe Stock (gratuito)."""
import subprocess, sys, numpy as np, cv2
FILME, PASTA, QUE = sys.argv[1:4]
L, A, HOR = 1296, 2304, 2050          # medidas da camada da aurora e altura do horizonte
N, LACO, CRUZA = 542, 467, 75         # imagens da filmagem; as últimas 75 fundem-se com as primeiras
SAI = 1440

def mapa(l, a):
    """Endireita o mar, que a lente curva: abaixo do meio do céu tudo desce até a linha ficar direita."""
    k = l / 2160; x = np.arange(l, dtype='f4') / k; c = np.polyfit([255, 1200, 2160], [3320, 3417, 3347], 2)
    falta = (np.polyval(c, x) - 3417).astype('f4') * k; y = np.arange(a, dtype='f4')[:, None]; g = np.clip(y / (2700 * k), 0, 1); g = g * g * (3 - 2 * g)
    return np.broadcast_to(np.arange(l, dtype='f4'), (a, l)).copy(), (y + falta * g).astype('f4')
def imagens(l, a, filtro=''):
    m = mapa(l, a)
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', FILME, '-an', '-vf', filtro + f'scale={l}:{a}:flags=area,format=rgb48le', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, bufsize=1 << 24)
    while True:
        b = p.stdout.read(l * a * 6)
        if len(b) < l * a * 6: return
        yield cv2.remap(np.frombuffer(b, '<u2').reshape(a, l, 3), *m, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

if QUE == 'fundo':
    l, a = 2160, 3840; h = round(HOR * l / L)
    x = np.stack([(i >> 8).astype('u1') for i in imagens(l, a, "select='not(mod(n,14))',")]); print(x.shape)
    b = np.empty((a, l, 3), 'f4'); cheio = np.empty((a, l), 'f4')
    for i in range(0, a, 128): s = np.sort(x[:, i:i + 128], 0); b[i:i + 128] = s[1:4].mean(0); cheio[i:i + 128] = s[-6].max(-1)
    # o céu sem aurora nenhuma: a cor mais escura de cada altura, tirada do lado do céu onde ela não chegou sempre
    t = np.percentile(cv2.resize(b, (270, 960), interpolation=cv2.INTER_AREA)[:, 170:], 12, axis=1).astype('f4'); t[int(960 * HOR / A) - 6:] = t[int(960 * HOR / A) - 7]
    ceu = np.repeat(cv2.resize(cv2.GaussianBlur(t[:, None], (1, 151), sigmaX=1, sigmaY=25).reshape(960, 1, 3), (1, a), interpolation=cv2.INTER_LINEAR).reshape(a, 1, 3), l, 1)
    # o que é céu: acima do horizonte e fora das rochas, que nunca se iluminam
    m = np.zeros((a, l), 'f4'); m[:h] = 1; rocha = cv2.medianBlur((cheio < 40).astype('u1'), 9); rocha[:int(h * .92)] = 0; m[rocha > 0] = 0; m = cv2.GaussianBlur(m, (0, 0), 1.2)
    base = ceu * m[..., None] + b * (1 - m[..., None])
    # as estrelas de uma só imagem, sem a aurora
    e = x[29].astype('f4'); e = np.clip(e - cv2.GaussianBlur(np.dstack([cv2.medianBlur(x[29][..., c], 21) for c in range(3)]), (0, 0), 3) - 9, 0, 255) * 1.5 * m[..., None]; e *= np.clip((h * .955 - np.arange(a)) / (h * .05), 0, 1)[:, None, None]
    np.save(f'{PASTA}/base.npy', cv2.resize(base, (L, A), interpolation=cv2.INTER_AREA)); np.save(f'{PASTA}/m.npy', cv2.resize(m, (L, A), interpolation=cv2.INTER_AREA))
    from PIL import Image
    r = np.random.default_rng(8).random(base.shape)
    Image.fromarray(np.dstack([(base + r).clip(0, 255).astype('u1'), (m * 255).astype('u1')])).save(f'{PASTA}/ceu.webp', quality=92, method=5, exact=True)
    Image.fromarray(e.clip(0, 255).astype('u1')).save(f'{PASTA}/estrelas.webp', quality=88, method=5)
elif QUE == 'camada':
    base = np.load(f'{PASTA}/base.npy'); m = np.load(f'{PASTA}/m.npy')[..., None]; o = np.lib.format.open_memmap(f'{PASTA}/camada.npy', 'w+', 'u1', (N, A, L, 3)); r = np.random.default_rng(3)
    for i, f in enumerate(imagens(L, A)):
        d = np.clip(f.astype('f4') / 257 - base, 0, 255); u = d.astype('u1')
        # sem estrelas no céu; a água fica como é
        liso = np.dstack([cv2.medianBlur(u[..., c], 7) for c in range(3)]).astype('f4'); o[i] = (np.where(m > .5, cv2.GaussianBlur(liso, (0, 0), 1.6), d) + r.random((A, L, 1), 'f4')).clip(0, 255).astype('u1')
    print(i)
elif QUE == 'curva':
    # quanto brilha a aurora em cada segundo do laço e de que lado está (-1 a 1): o som segue estes números
    x = np.load(f'{PASTA}/camada.npy', mmap_mode='r')[:, 200:HOR:8, ::8].astype('f4').max(-1); luz = (x ** 1.5).mean((1, 2)); lado = ((x ** 1.5).mean(1) * np.linspace(-1, 1, x.shape[2])).sum(1) / (x ** 1.5).mean(1).sum(1)
    q = np.arange(0, 48, .5) * LACO / 48; p = np.sin(np.clip((q + .5) / CRUZA, 0, 1) * np.pi / 2) ** 2; t = np.arange(N)
    v = lambda c: p * np.interp(q, t, c) + (1 - p) * np.interp(np.minimum(q + LACO, N - 1), t, c)
    u = v(luz); open(f'{PASTA}/curva.txt', 'w').write('\n'.join(f'{a:.3f} {b:.3f}' for a, b in zip(u / u.max(), v(lado))) + '\n')
else:
    K, P = int(sys.argv[4]), int(sys.argv[5]); x = np.load(f'{PASTA}/camada.npy', mmap_mode='r')
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); l, a = 324, 576; gx, gy = np.meshgrid(np.arange(L, dtype='f4'), np.arange(A, dtype='f4'))
    cinza = lambda f: cv2.GaussianBlur(cv2.resize(f, (l, a), interpolation=cv2.INTER_AREA).max(-1), (0, 0), 1.5)
    maior = lambda f: cv2.resize(cv2.GaussianBlur(f, (0, 0), 3), (L, A), interpolation=cv2.INTER_LINEAR) * 4
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{L}x{A}', '-r', '30', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '8', f'{PASTA}/p{K}.mkv'], stdin=subprocess.PIPE)
    guarda = {}
    def entre(j, t):
        """A imagem j+t da filmagem, com as cortinas a andarem de uma para a outra."""
        if t < 1e-3: return x[j].astype('f4')
        if j not in guarda:
            if len(guarda) > 3: guarda.clear()
            u, v = cinza(x[j]), cinza(x[j + 1]); guarda[j] = (maior(dis.calc(u, v, None)), maior(dis.calc(v, u, None)))
        f, g = guarda[j]
        q = lambda i, w: cv2.remap(np.asarray(x[i]), gx + w[..., 0], gy + w[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        return cv2.addWeighted(q(j, -t * f), 1 - t, q(j + 1, -(1 - t) * g), t, 0, dtype=cv2.CV_32F)
    for i in range(SAI * K // P, SAI * (K + 1) // P):
        s = i * LACO / SAI; j = int(s); o = entre(j, s - j)
        if s < CRUZA - 1: w = np.float32(np.sin((s + .5) / CRUZA * np.pi / 2) ** 2); z = s + LACO; o = o * w + entre(int(z), z - int(z)) * (1 - w)
        p.stdin.write((o + .5).clip(0, 255).astype('u1').tobytes())
    p.stdin.close(); p.wait(); print(K, 'feito')
