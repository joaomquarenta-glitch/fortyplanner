# aurora_60.py FILME PASTA K P : pedaço K de P do laço de 48 s, só a aurora, a 60 imagens por segundo, 10 bits e 1944 x 3456. PASTA tem base.npy e m.npy, de «aurora.py … fundo». Os pedaços juntam-se com ffmpeg -f concat -c copy.
import subprocess, sys, numpy as np, cv2
cv2.setNumThreads(1); FILME, PASTA, K, P = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
L, A = 1944, 3456; LACO, CRUZA, SAI = 467, 75, 2880; l, a = 1296, 2304
gr = lambda x: cv2.resize(np.load(f'{PASTA}/{x}.npy').astype('f4'), (L, A), interpolation=cv2.INTER_CUBIC)
base, m = gr('base') / 255, gr('m')[..., None]
k = L / 2160; X = np.arange(L, dtype='f4') / k; c = np.polyfit([255, 1200, 2160], [3320, 3417, 3347], 2); falta = (np.polyval(c, X) - 3417).astype('f4') * k; y = np.arange(A, dtype='f4')[:, None]; g = np.clip(y / (2700 * k), 0, 1); g = g * g * (3 - 2 * g)
mx, my = np.broadcast_to(np.arange(L, dtype='f4'), (A, L)).copy(), (y + falta * g).astype('f4')
gx, gy = np.meshgrid(np.arange(L, dtype='f4'), np.arange(A, dtype='f4')); dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
def limpa(f):
    """Só a aurora: sem o céu escuro e sem as estrelas, que se reconhecem por saírem do que as rodeia."""
    d = np.clip(cv2.remap(f, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype('f4') / 65535 - base, 0, 1)
    u = (cv2.resize(d, (l, a), interpolation=cv2.INTER_AREA) * 255).astype('u1'); s = cv2.resize(cv2.GaussianBlur(np.dstack([cv2.medianBlur(u[..., i], 7) for i in range(3)]).astype('f4'), (0, 0), 1.6), (L, A), interpolation=cv2.INTER_CUBIC) / 255
    e = cv2.dilate(np.clip(((d - s).max(-1) - .016) / .02, 0, 1), np.ones((5, 5))); e = cv2.GaussianBlur(e, (0, 0), 1.5)[..., None]
    v = cv2.GaussianBlur(d, (0, 0), 1.8); v = v * (1 - e) + s * e
    return np.clip(v * m + d * (1 - m), 0, 1)
class Fita:
    """A filmagem a partir de uma imagem, por ordem; entre(q) dá a imagem no instante q, com as cortinas a andarem."""
    def __init__(s, q):
        s.j = int(q); s.p = subprocess.Popen(['ffmpeg', '-v', 'error', '-threads', '2', '-ss', f'{max(0, s.j - .4) / FPS:.5f}', '-i', FILME, '-an', '-vf', f'scale={L}:{A}:flags=area,format=gbrp10le,format=rgb48le', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, bufsize=1 << 26); s.u = s.le(); s.v = s.le(); s.f = None
    def le(s):
        b = s.p.stdout.read(L * A * 6); return limpa(np.frombuffer(b, '<u2').reshape(A, L, 3)) if len(b) == L * A * 6 else s.v
    def entre(s, q):
        while int(q) > s.j: s.u, s.v, s.f = s.v, s.le(), None; s.j += 1
        t = q - s.j
        if t < 1e-3: return s.u
        if s.f is None:
            z = [cv2.GaussianBlur((cv2.resize(w, (324, 576), interpolation=cv2.INTER_AREA).max(-1) * 255).astype('u1'), (0, 0), 1.5) for w in (s.u, s.v)]
            s.f = [cv2.resize(cv2.GaussianBlur(w, (0, 0), 3), (L, A), interpolation=cv2.INTER_LINEAR) * 6 for w in (dis.calc(*z, None), dis.calc(*z[::-1], None))]
        r = lambda im, w, n: cv2.remap(im, gx - w[..., 0] * n, gy - w[..., 1] * n, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        return cv2.addWeighted(r(s.u, s.f[0], t), 1 - t, r(s.v, s.f[1], 1 - t), t, 0)
from fractions import Fraction
FPS = float(Fraction(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', FILME], capture_output=True, text=True).stdout.strip().strip(',')))
de, ate = SAI * K // P, SAI * (K + 1) // P
o = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb48le', '-s', f'{L}x{A}', '-r', '60', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd,format=yuv420p10le', '-c:v', 'libx265', '-preset', 'faster', '-crf', '17', '-x265-params', 'log-level=error:pools=1:frame-threads=1:open-gop=0:keyint=240:min-keyint=30:aq-mode=1:colorprim=bt709:transfer=bt709:colormatrix=bt709:range=limited', '-tag:v', 'hvc1', f'{PASTA}/a{K}.mp4'], stdin=subprocess.PIPE)
f1 = Fita(de * LACO / SAI); f2 = None
for i in range(de, ate):
    q = i * LACO / SAI; r = f1.entre(q)
    if q < CRUZA - 1:
        if f2 is None: f2 = Fita(q + LACO)
        w = float(np.sin((q + .5) / CRUZA * np.pi / 2) ** 2); r = cv2.addWeighted(r, w, f2.entre(q + LACO), 1 - w, 0)
    o.stdin.write((r * 65535 + .5).clip(0, 65535).astype('<u2').tobytes())
    if i % 60 == 0: print(K, i - de, flush=True)
o.stdin.close(); o.wait(); print(K, 'feito', flush=True)
