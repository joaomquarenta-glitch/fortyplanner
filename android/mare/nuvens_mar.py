"""Mar de nuvens: a altitude de cada ponto da fotografia, para as nuvens encherem o vale até onde a carga manda.
  python3 nuvens_mar.py FOTO.jpg PASTA fundo      PASTA/serra.webp (a fotografia) e PASTA/altura.webp (R = altitude, G = o que é céu)
  python3 nuvens_mar.py FILME.mov PASTA nuvens    PASTA/nuvens.mkv: só o mar de nuvens, a cinzento, em laço
FOTO é a 451215556 (Três Cimos de Lavaredo) e FILME o 660591621, do Adobe Stock (gratuitos)."""
import subprocess, sys, numpy as np, cv2
ORIGEM, PASTA, QUE = sys.argv[1:4]
X0, K, HOR = 2900, .56, 236 / 1600 * 8217  # a fotografia usa-se a partir da coluna X0, reduzida; altura do horizonte
if QUE == 'fundo':
    from PIL import Image
    im = cv2.imread(ORIGEM); p = cv2.resize(im, (2740, 1394), interpolation=cv2.INTER_AREA); k = 2740 / 1600; P = lambda l: np.int32(np.array(l) * k)
    PERTO = [(0, 470), (20, 455), (60, 458), (110, 470), (145, 495), (155, 535), (300, 535), (420, 500), (500, 480), (600, 455), (605, 380), (622, 375), (625, 290), (645, 265), (670, 262), (690, 240), (710, 245), (722, 262), (735, 225), (775, 190), (810, 165), (835, 148), (855, 165), (872, 190), (888, 240), (900, 235), (945, 190), (980, 170), (1012, 195), (1040, 240), (1060, 290), (1090, 310), (1108, 350), (1160, 350), (1190, 385), (1260, 400), (1285, 425), (1400, 428), (1500, 440), (1600, 480), (1600, 813), (0, 813)]
    def recorta(poli, folga=23):
        a = np.zeros(p.shape[:2], 'u1'); cv2.fillPoly(a, [P(poli)], 1); n = np.ones((folga, folga), 'u1')
        m = np.full(a.shape, cv2.GC_BGD, 'u1'); m[cv2.dilate(a, n) > 0] = cv2.GC_PR_BGD; m[a > 0] = cv2.GC_PR_FGD; m[cv2.erode(a, n) > 0] = cv2.GC_FGD
        cv2.grabCut(p, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
        r = ((m == 1) | (m == 3)).astype('u1'); _, l, s, _ = cv2.connectedComponentsWithStats(r); return (l == 1 + s[1:, 4].argmax()).astype('u1')
    # o céu: tudo o que fica por cima das serras
    ceu = 1 - recorta([(0, 240), (60, 235), (190, 235), (400, 200), (440, 222), (530, 220), (590, 210), (640, 207), (690, 196), (715, 200), (745, 222), (790, 175), (835, 148), (872, 190), (890, 215), (905, 205), (980, 170), (1020, 200), (1070, 182), (1130, 192), (1170, 205), (1240, 195), (1300, 212), (1440, 212), (1600, 230), (1600, 813), (0, 813)], 17)
    perto = recorta(PERTO); y = np.arange(1394, dtype='f4')[:, None] / k; h = 236 - y
    A = np.repeat(h * 6, 2740, 1)                                                     # as serras mais longe
    def poe(poli, d, mole=5):
        global A
        m = np.zeros(p.shape[:2], 'f4'); cv2.fillPoly(m, [P(poli)], 1.); m = cv2.GaussianBlur(m, (0, 0), mole); A = A * (1 - m) + h * d * m
    poe([(590, 212), (640, 205), (695, 194), (745, 222), (900, 230), (900, 420), (560, 420), (560, 235)], 4.5)
    poe([(1020, 200), (1070, 180), (1120, 190), (1200, 215), (1300, 245), (1380, 260), (1450, 312), (1450, 380), (1020, 380)], 3.6)
    poe([(1140, 345), (1200, 318), (1290, 305), (1380, 302), (1440, 318), (1520, 322), (1600, 345), (1600, 520), (1140, 520)], 2.0)
    poe([(440, 285), (500, 270), (530, 225), (560, 245), (600, 240), (640, 250), (670, 285), (670, 520), (440, 520)], 2.1)
    chao = np.where(y < 500, h, -264 - (y - 500) * .11); A = np.where(perto > 0, chao, A)
    A = np.clip((A + 330) / 340, 0, 1) * 255
    larg, alt = round((8217 - X0) * K), round(4180 * K); corta = lambda q, i: cv2.resize(q, (round(8217 * K), alt), interpolation=i)[:, -larg:]
    f = cv2.cvtColor(corta(im, cv2.INTER_AREA), cv2.COLOR_BGR2RGB); Image.fromarray(f).save(f'{PASTA}/serra.webp', quality=90, method=5)
    c = corta(cv2.GaussianBlur(ceu.astype('f4'), (0, 0), 1.0), cv2.INTER_LINEAR); a = corta(A.astype('f4'), cv2.INTER_LINEAR)
    Image.fromarray(np.dstack([a, c * 255, a * 0]).clip(0, 255).astype('u1')).save(f'{PASTA}/altura.webp', quality=95, method=5); print(f.shape, 'horizonte', HOR * K)
else:
    # da filmagem fica só o mar de nuvens, a cinzento, com a luz igualada; laço de 389 imagens a 30 por segundo, e outra a meio de cada par, seguindo o movimento
    L, A, X, T, C, TODAS = 2940, 1060, 900, 620, 90, 479; N = TODAS - C; w, h = L // 4, A // 4
    def filme(extra, larg, alt): return subprocess.Popen(['ffmpeg', '-v', 'error', *extra, '-i', ORIGEM, '-an', '-vf', f'crop={L}:{A}:{X}:{T},scale={larg}:{alt}:flags=area,format=gray', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, bufsize=1 << 24)
    a = np.frombuffer(filme([], w, h).communicate()[0], 'u1').reshape(-1, h, w)[::12].astype('f4'); mole = lambda q: cv2.GaussianBlur(q, (0, 0), 50, borderType=cv2.BORDER_REPLICATE)
    M = mole(a.mean(0)); D = np.sqrt(mole(((a - M) ** 2).mean(0))); M, D = [cv2.resize(q, (L, A)) for q in (M, 1.1 / (D * 2.2 + 3))]
    p = filme([], L, A); lado = np.stack(np.meshgrid(np.arange(L, dtype='f4'), np.arange(A, dtype='f4')), -1); dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST)
    o = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', f'{L}x{A}', '-r', '60', '-i', '-', '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '8', f'{PASTA}/nuvens.mkv'], stdin=subprocess.PIPE)
    def le(): return ((.45 + .36 * np.tanh((np.frombuffer(p.stdout.read(L * A), 'u1').reshape(A, L) - M) * D)) * 255).astype('f4')
    def meio(a, b):
        q = [cv2.resize(i, (L // 3, A // 3), interpolation=cv2.INTER_AREA).astype('u1') for i in (a, b)]; f = cv2.resize(dis.calc(q[0], q[1], None), (L, A)) * 1.5
        return (cv2.remap(a, lado - f, None, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) + cv2.remap(b, lado + f, None, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)) / 2
    poe = lambda f: o.stdin.write((f + .5).astype('u1').tobytes()); cabeca = []; antes = primeira = None
    for i in range(TODAS):
        f = le()
        if i < C: cabeca.append(f.astype('f2')); continue
        if i >= N: k = i - N; v = np.float32(np.sin((k + .5) / C * np.pi / 2) ** 2); f = f * (1 - v) + cabeca[k].astype('f4') * v
        if antes is None: primeira = f
        else: poe(antes); poe(meio(antes, f))
        antes = f
    poe(antes); poe(meio(antes, primeira)); o.stdin.close(); o.wait()
