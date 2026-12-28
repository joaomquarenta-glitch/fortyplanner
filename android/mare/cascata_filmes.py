"""As outras duas quedas da Cascata, em laço, a 60 imagens por segundo e 10 bits.
  python3 cascata_filmes.py FILME.mov FILTRO L A N C VEZES CRF SAIDA.mp4
FILTRO é o corte do ffmpeg; N são as imagens do laço, C as que se fundem na emenda, VEZES quantas imagens saem por cada uma filmada.
A cheia, 595463670 (30 por segundo, a dois terços da velocidade): crop=2160:3840:0:0 1944 3456 297 34 3 20
O fio, 1935193518 (já filmado a 60): crop=2160:2880:0:700 2160 2880 900 100 1 22"""
import collections, concurrent.futures, subprocess, sys, numpy as np, cv2
cv2.setNumThreads(1); FILME, FILTRO = sys.argv[1:3]; L, A, N, C, VEZES = map(int, sys.argv[3:8]); CRF, SAIDA = sys.argv[8:10]; n = L * A * 6; P = 4
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-threads', '2', '-i', FILME, '-an', '-vf', f'{FILTRO},scale={L}:{A}:flags=lanczos+accurate_rnd,format=gbrp10le,format=rgb48le', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, bufsize=1 << 26)
s = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb48le', '-s', f'{L}x{A}', '-r', '60', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd,format=yuv420p10le', '-c:v', 'libx265', '-preset', 'veryfast', '-crf', CRF, '-x265-params', 'log-level=error:keyint=240:min-keyint=30:aq-mode=1:vbv-maxrate=28000:vbv-bufsize=30000:colorprim=bt709:transfer=bt709:colormatrix=bt709:range=limited', '-tag:v', 'hvc1', '-movflags', '+faststart', SAIDA], stdin=subprocess.PIPE)
def le():
    b = p.stdout.read(n); assert len(b) == n, 'o filme acabou antes do tempo'; return np.frombuffer(b, '<u2').reshape(A, L, 3)
def laco():
    """As imagens C a N, e depois o fim a desfazer-se no princípio; os quadrados somam um, para a espuma não perder força."""
    cab = [(le() >> 4).astype('u2') for _ in range(C)]
    for _ in range(N - C): yield le()
    for i in range(C): w = (i + .5) / C; yield cv2.addWeighted(le(), np.cos(w * np.pi / 2) ** 2, cab[i], 16 * np.sin(w * np.pi / 2) ** 2, 0)
dis = lambda: cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); X, Y = np.meshgrid(np.arange(L, dtype='f4'), np.arange(A, dtype='f4'))
pq = lambda f: (cv2.cvtColor(cv2.resize(f, (L // P, A // P), interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2GRAY) >> 8).astype('u1')
def entre(a, b):
    d, u, v = dis(), pq(a), pq(b); ab, ba = [cv2.resize(cv2.GaussianBlur(z, (0, 0), 2), (L, A)) * P for z in (d.calc(u, v, None), d.calc(v, u, None))]; r = [a]
    for j in range(1, VEZES):
        w = j / VEZES; r.append(cv2.addWeighted(cv2.remap(a, X - ab[..., 0] * w, Y - ab[..., 1] * w, 1, borderMode=1), 1 - w, cv2.remap(b, X - ba[..., 0] * (1 - w), Y - ba[..., 1] * (1 - w), 1, borderMode=1), w, 0))
    return r
def sai(r):
    for f in r: s.stdin.write(f.tobytes())
if VEZES == 1:
    for f in laco(): sai([f])
else:
    with concurrent.futures.ThreadPoolExecutor(3) as e:
        fila = collections.deque(); pri = ant = None
        for f in laco():
            if ant is None: pri = f
            else: fila.append(e.submit(entre, ant, f))
            ant = f
            if len(fila) >= 4: sai(fila.popleft().result())
        fila.append(e.submit(entre, ant, pri))
        while fila: sai(fila.popleft().result())
s.stdin.close(); s.wait(); p.kill(); print('feito', SAIDA)
