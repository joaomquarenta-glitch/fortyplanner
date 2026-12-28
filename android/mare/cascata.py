"""Cascata: descobre a rocha por trás da água e o momento em que cada fio seca, para a carga a poder levar de um caudal enorme até um fio.
  python3 cascata.py FILME.mov PASTA seco        PASTA/seco.npy e med.npy, o mais escuro e o mais comum de cada ponto
  python3 cascata.py FILME.mov PASTA fundo       PASTA/rocha.webp (a parede sem água; o canal alfa diz onde há água) e PASTA/mapa.webp
  python3 cascata.py FILME.mov PASTA laco        PASTA/laco.mkv, a filmagem em laço de 10 segundos
  python3 cascata.py FILME.mov PASTA meio K N    pedaço K de N a 60 imagens por segundo
Depois: ffmpeg (HEVC). FILME é o 574993697 do Adobe Stock (gratuito)."""
import subprocess, sys, numpy as np, cv2
from PIL import Image
FILME, PASTA, QUE = sys.argv[1:4]
L, A = 1440, 2560; N, C = 300, 36   # as imagens do laço, e quantas se fundem na emenda
def imagens(l, a, filtro=''):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', FILME, '-an', '-vf', filtro + f'scale={l}:{a}:flags=lanczos,format=rgb24', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, bufsize=1 << 24)
    while len(b := p.stdout.read(l * a * 3)) == l * a * 3: yield np.frombuffer(b, 'u1').reshape(a, l, 3)
def grava(f, r, extra): return subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{L}x{A}', '-r', str(r), '-i', '-', *extra, '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '10', f], stdin=subprocess.PIPE)

# por onde a água corre, em 600 x 1066: (altura, meio, meia largura)
GRANDE = [(140, 226, 56), (260, 224, 68), (400, 236, 78), (480, 250, 84), (570, 262, 72), (700, 272, 58), (850, 274, 66), (975, 280, 96)]
FIO = [(140, 246), (260, 250), (400, 246), (480, 262), (570, 274), (700, 284), (850, 280), (975, 292)]
PEQUENA = [(170, 366, 26), (270, 374, 32), (400, 396, 40), (480, 412, 34), (610, 416, 30), (700, 414, 34), (800, 420, 42), (960, 440, 60)]
AGUA = [[(165, 140), (280, 140), (300, 330), (330, 540), (330, 780), (372, 920), (520, 925), (520, 978), (130, 980), (118, 850), (100, 790), (90, 700), (90, 560), (125, 420), (140, 300)],
        [(332, 160), (392, 160), (412, 290), (432, 400), (462, 470), (450, 700), (470, 780), (530, 785), (520, 940), (330, 940), (320, 540), (360, 500), (345, 400), (328, 280)]]
if QUE == 'fundo':
    l, a = 2160, 3840; k = l / 600; seco, med = np.load(f'{PASTA}/seco.npy').astype('f4'), np.load(f'{PASTA}/med.npy').astype('f4')
    y = np.arange(a, dtype='f4') / k; x = np.arange(l, dtype='f4')[None] / k
    reta = lambda t, i: np.interp(y, [p[0] for p in t], [p[i] for p in t]).astype('f4')[:, None]
    m = np.zeros((a, l), 'f4')
    for p in AGUA: cv2.fillPoly(m, [np.int32(np.array(p) * k)], 1.)
    cv2.ellipse(m, (int(280 * k), int(980 * k)), (int(190 * k), int(24 * k)), 0, 0, 360, 1., -1); m = cv2.GaussianBlur(m, (0, 0), 26)
    # a rocha molhada: o brilho da água apaga-se, e ficam os veios que ela desenha
    v = seco.max(-1); cor = 1 - (v - seco.min(-1)) / np.maximum(v, 1); agua = np.clip((v - 26) / 40, 0, 1) * np.clip((cor - .52) / .2, 0, 1) * m; agua = cv2.GaussianBlur(agua, (0, 0), 2)
    fina = v - cv2.GaussianBlur(v, (0, 0), 14); g = np.random.default_rng(4).normal(size=(a // 6, l // 3)).astype('f4'); g = cv2.resize(cv2.GaussianBlur(g, (0, 0), 1.2), (l, a), interpolation=cv2.INTER_CUBIC)
    molhada = np.clip(17 + v * .085 + fina * .30 + g * 7, 4, 90)[..., None] * np.array([.93, 1.0, 1.0], 'f4')
    rocha = seco * (1 - agua[..., None]) + molhada * agua[..., None]
    # quando seca cada fio: os de fora primeiro, o do meio nunca
    meio = cv2.GaussianBlur(np.interp(y, [p[0] for p in FIO], [p[1] for p in FIO]).astype('f4')[:, None], (1, 601), sigmaX=1, sigmaY=110, borderType=cv2.BORDER_REPLICATE); d = np.abs(x - meio) / reta(GRANDE, 2); t1 = .015 + .62 * d ** .85
    t2 = .40 + .30 * np.abs(x - reta(PEQUENA, 1)) / reta(PEQUENA, 2); y2 = y[:, None]
    t = np.where((x > reta(PEQUENA, 1) - reta(PEQUENA, 2) * 1.35 - 10) & (y2 < 960), np.minimum(t2, np.maximum(t1, .3)), t1)
    t = np.where((x < 212) & (y2 > 785) & (y2 < 962), .52 + .25 * np.abs(x - np.interp(y, [790, 960], [165, 195]).astype('f4')[:, None]) / 40, t)
    po = np.hypot((x - 285) / 190, (y2 - 972) / 60); j = np.clip((y2 - 945) / 30, 0, 1); j = j * j * (3 - 2 * j); t = t * (1 - j) + (.03 + .75 * po) * j
    r = np.random.default_rng(5).normal(size=(a // 90, l // 5)).astype('f4'); r = cv2.resize(cv2.GaussianBlur(r, (0, 0), 1.), (l, a), interpolation=cv2.INTER_CUBIC); r /= r.std()
    t = t + .055 * r * np.clip(t * 5, 0, 1) - .10 * np.clip(med.max(-1) / 200 - .6, -1, 1) * np.clip(t * 3, 0, 1)
    t = cv2.GaussianBlur(np.clip(t, .015, .97).astype('f4'), (0, 0), 3)
    Image.fromarray(np.dstack([rocha.clip(0, 255).astype('u1')])).save(f'{PASTA}/rocha.webp', quality=86, method=5)
    Image.fromarray(cv2.resize(np.dstack([t * 255, m.clip(0, 1) * 255, np.zeros_like(t)]).astype('u1'), (1080, 1920), interpolation=cv2.INTER_AREA)).save(f'{PASTA}/mapa.webp', quality=94, method=5)
elif QUE == 'seco':
    x = np.stack(list(imagens(2160, 3840, f"trim=end_frame={N+C},select='not(mod(n,9))',"))); seco = np.empty(x.shape[1:], 'u1'); med = seco.copy()
    for i in range(0, 3840, 64): s = np.sort(x[:, i:i + 64], 0); seco[i:i + 64] = s[1]; med[i:i + 64] = s[len(s) // 2]
    np.save(f'{PASTA}/seco.npy', seco); np.save(f'{PASTA}/med.npy', med)
elif QUE == 'laco':
    p = grava(f'{PASTA}/laco.mkv', 30, []); cabeca = []
    for i, f in enumerate(imagens(L, A)):
        if i < C: cabeca.append(f.astype('f4')); continue
        if i < N: p.stdin.write(f.tobytes()); continue
        if i >= N + C: break
        w = (i - N + .5) / C; q = f.astype('f4') * np.cos(w * np.pi / 2) ** 2 + cabeca[i - N] * np.sin(w * np.pi / 2) ** 2; p.stdin.write((q + .5).astype('u1').tobytes())
    p.stdin.close(); p.wait()
else:
    K, P = int(sys.argv[4]), int(sys.argv[5]); de, ate = N * K // P, N * (K + 1) // P; g = 4; VEZES = 3  # três imagens por cada uma filmada: a água cai a dois terços da velocidade
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-stream_loop', '2', '-i', f'{PASTA}/laco.mkv', '-vf', f'trim=start_frame={N+de-g}:end_frame={N+ate+g},setpts=PTS-STARTPTS,minterpolate=fps={30*VEZES}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none,trim=start_frame={VEZES*g}:end_frame={VEZES*(g+ate-de)},setpts=N/60/TB', '-r', '60', '-frames:v', str(VEZES * (ate - de)), '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '10', f'{PASTA}/m{K}.mkv'], check=True); print(K, 'feito')
