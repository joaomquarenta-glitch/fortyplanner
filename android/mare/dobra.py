"""O dobro das imagens por segundo, para o ecrã de 120: python3 -I dobra.py FILME SAIDA CRF [preset [FAIXA.py ORIGINAL]]
Entre cada duas imagens do filme mete a que falta: segue a água (ou a luz, ou os peixes) de uma para a outra e põe-na a meio do caminho.
O filme é um laço, por isso a última liga à primeira. As imagens que já lá estavam ficam iguais. Sai em 10 bits."""
import subprocess, sys, json, collections, numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
F, SAI, CRF = sys.argv[1:4]; PRE = sys.argv[4] if len(sys.argv) > 4 else 'medium'; cv2.setNumThreads(1)
s = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=width,height,r_frame_rate,nb_read_packets,color_range', '-of', 'json', F], capture_output=True, text=True).stdout)['streams'][0]
L, A, N = s['width'], s['height'], int(s['nb_read_packets']); n, d = map(int, s['r_frame_rate'].split('/')); T = L * A * 3 // 2 * 2
e = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', F, '-fps_mode', 'passthrough', '-pix_fmt', 'yuv420p10le', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, bufsize=1 << 26)
def le():
    b = e.stdout.read(T)
    if len(b) < T: return None
    v = np.frombuffer(b, '<u2'); p = L * A
    y = v[:p].reshape(A, L); c = np.dstack([v[p:p + p // 4].reshape(A // 2, L // 2), v[p + p // 4:].reshape(A // 2, L // 2)])
    return y, c, cv2.resize(y, (L // 2 // 8 * 8, A // 2 // 8 * 8), interpolation=cv2.INTER_AREA)
gx, gy = np.meshgrid(np.arange(L, dtype='f4'), np.arange(A, dtype='f4')); hx, hy = gx[:A // 2, :L // 2], gy[:A // 2, :L // 2]
def meio(a, b):
    # a claridade esticada, para a água escura também se seguir
    lo, hi = np.percentile(a[2][::4, ::4], [1, 99]); g = [np.clip((w[2].astype('f4') - lo) * (255 / max(40., hi - lo)), 0, 255).astype('u1') for w in (a, b)]
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); vai, vem = dis.calc(g[0], g[1], None), dis.calc(g[1], g[0], None)
    k = L / g[0].shape[1]; o = []
    vai, vem = [cv2.GaussianBlur(w, (0, 0), 1.5) for w in (vai, vem)]
    for i, (w, x, y, z) in enumerate(((L, gx, gy, 1), (L // 2, hx, hy, .5))):
        f, t = [cv2.resize(q, (w, x.shape[0]), interpolation=cv2.INTER_LINEAR) * (k * z / 2) for q in (vai, vem)]
        u = cv2.remap(a[i], x - f[..., 0], y - f[..., 1], cv2.INTER_CUBIC if i == 0 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); v = cv2.remap(b[i], x - t[..., 0], y - t[..., 1], cv2.INTER_CUBIC if i == 0 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        o.append(np.minimum(cv2.addWeighted(u, .5, v, .5, 0), 1023))
    return o
faixa = None
if len(sys.argv) > 5:
    import importlib.util as u; e_ = u.spec_from_file_location('faixa', sys.argv[5]); m_ = u.module_from_spec(e_); e_.loader.exec_module(m_); faixa = m_.Faixa(sys.argv[6])
conta = 0
def poe(q):
    global conta
    y = faixa.poe(q[0], conta) if faixa else q[0]; conta += 1
    x.stdin.write(y.tobytes()); x.stdin.write(q[1][..., 0].tobytes()); x.stdin.write(q[1][..., 1].tobytes())
gama = 'full' if s.get('color_range') == 'pc' else 'limited'
x = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'yuv420p10le', '-s', f'{L}x{A}', '-r', f'{2 * n}/{d}', '-i', '-', '-c:v', 'libx265', '-preset', PRE, '-crf', CRF, '-x265-params', f'log-level=error:keyint=240:min-keyint=60:open-gop=0:aq-mode=1:colorprim=bt709:transfer=bt709:colormatrix=bt709:range={gama}', '-tag:v', 'hvc1', '-movflags', '+faststart', SAI], stdin=subprocess.PIPE)
with ThreadPoolExecutor(4) as ex:
    fila = collections.deque(); um = ant = le(); m = 0; acabou = False
    while True:
        while not acabou and len(fila) < 8:
            prox = le()
            if prox is None: prox = um; acabou = True
            fila.append((ant, ex.submit(meio, ant, prox))); ant = prox
        if not fila: break
        a, f = fila.popleft(); poe(a); poe(f.result()); m += 1
        if m % 60 == 0: print(m, N, flush=True)
x.stdin.close(); assert x.wait() == 0 and m == N, (m, N); print('feito', flush=True)
