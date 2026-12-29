"""A chuva a cair do filme da Chuva, a 120. Os riscos andam 391 pontos para baixo e 50 para o lado de uma imagem para a outra (medido na filmagem),
longe demais para o dobra.py os seguir: aqui cada imagem desce ao seu ritmo e o que falta na ponta vem da imagem do lado.
Usado pelo dobra.py: python3 -I dobra.py FILME SAIDA CRF PRESET chuva_120.py 240616608.mov"""
import subprocess, numpy as np, cv2
from PIL import Image
N, CRUZA, INI, L, A, M, TOPO, DESCE, LADO = 420, 30, 60, 656, 2160, 30, 1504, 391., 50.
def suave(m, w, a, l, h): return np.asarray(Image.fromarray(m.astype('f4')).resize((w, a), Image.BOX).resize((l, h), Image.BICUBIC))
class Faixa:
    def __init__(s, original):
        W = L + 2 * M; sw = round(W * 990 / L / 2) * 2
        cru = subprocess.run(['ffmpeg', '-v', 'error', '-i', original, '-vf', f'trim=start_frame={INI}:end_frame={INI + N + CRUZA},crop={sw}:2160:{700 + 495 - sw // 2}:0,scale={W}:{A}:flags=lanczos,format=gray10le', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(cru, '<u2').reshape(-1, A, W); assert len(x) == N + CRUZA
        k = 208 / np.maximum(suave(x[::9].astype('f4').mean(0), 9, 10, W, A), 48); s.x = np.empty((N, A, W), 'u2')
        for i in range(N):
            a = x[i].astype('f4')
            if i < CRUZA: t = (i + .5) / CRUZA; a = a * t + x[N + i] * (1 - t)
            s.x[i] = np.clip(a * k, 0, 1023)
    def anda(s, i, f):
        m = np.float32([[1, 0, f * LADO], [0, 1, f * DESCE]]); return cv2.warpAffine(s.x[i % N].astype('f4'), m, (L + 2 * M, A), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    def poe(s, y, n):
        t = (n + .5) / 4; i = int(t); f = t - i - .5; a = s.anda(i, f); d = abs(f) * DESCE
        # a ponta que ficou vazia: a imagem de antes ou a de depois, no mesmo instante
        b = s.anda(i + 1, f - 1) if f > 0 else s.anda(i - 1, f + 1); r = np.arange(A, dtype='f4'); w = np.clip(((r if f > 0 else A - 1 - r) - d) / 70, 0, 1)[:, None]
        y = y.copy(); y[TOPO:TOPO + L] = np.clip((64 + (a * w + b * (1 - w)) * 876 / 1023 + .5)[:, M:M + L].T, 0, 1023); return y
