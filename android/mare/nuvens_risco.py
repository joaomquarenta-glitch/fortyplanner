"""Mar de nuvens, quarto passo: tira do céu claro os riscos finos e escuros, passa de 30 para 60 imagens por segundo e grava em 10 bits.
  python3 nuvens_risco.py ENTRADA.mkv K SAIDA.mp4 [CRF]      K é a hora, de 0 a 7"""
import cv2, numpy as np, subprocess, sys
cv2.setNumThreads(1); W, H = 1600, 3048
# a faixa de céu claro de cada hora: onde começa e onde acaba (por baixo dela já são as nuvens)
FAIXA = {3: (400, 640), 4: (560, 790), 5: (655, 915), 6: (795, 1045), 7: (930, 1190)}
def limpa(f, k):
    """f: imagem de 8 bits. Devolve-a em 16 bits, com o risco trocado pelo céu que está por cima e por baixo dele."""
    o = f.astype('u2') * 257
    if k not in FAIXA: return o
    a, b = FAIXA[k]; p = 60; z = f[a - p:b + p].astype('f4'); g = cv2.GaussianBlur(z, (0, 0), 2)
    c = cv2.morphologyEx(g, cv2.MORPH_CLOSE, np.ones((91, 1), 'u1'), borderType=cv2.BORDER_REPLICATE)
    c = cv2.GaussianBlur(c, (0, 0), sigmaX=26, sigmaY=9, borderType=cv2.BORDER_REPLICATE)
    y = np.arange(a - p, b + p, dtype='f4'); s = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    m = np.clip(((c - g).max(2) - 1.2) / 3.5, 0, 1); m = cv2.GaussianBlur(cv2.dilate(m, np.ones((9, 9))), (0, 0), 4) * (s((y - a) / 45) * s((b - y) / 45))[:, None]
    o[a - p:b + p] = ((z + (c - z) * m[..., None]) * 257 + .5).clip(0, 65535).astype('u2'); return o
if __name__ == '__main__':
    e, k, sai = sys.argv[1], int(sys.argv[2]), sys.argv[3]; crf = sys.argv[4] if len(sys.argv) > 4 else '22'
    i = subprocess.Popen(['ffmpeg', '-v', 'error', '-threads', '1', '-i', e, '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], stdout=subprocess.PIPE, bufsize=1 << 24)
    o = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr48le', '-s', f'{W}x{H}', '-r', '60', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd,format=yuv420p10le', '-c:v', 'libx265', '-preset', 'veryfast', '-crf', crf, '-x265-params', 'log-level=error:pools=2:keyint=240:min-keyint=30:aq-mode=1:vbv-maxrate=16000:vbv-bufsize=20000:colorprim=bt709:transfer=bt709:colormatrix=bt709:range=limited', '-tag:v', 'hvc1', '-movflags', '+faststart', sai], stdin=subprocess.PIPE)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST); X, Y = np.meshgrid(np.arange(W, dtype='f4'), np.arange(H, dtype='f4')); w, h = W // 4, H // 4
    pq = lambda f: cv2.resize(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY), (w, h), interpolation=cv2.INTER_AREA)
    def meio(a, b, pa, pb):
        d = cv2.resize(cv2.GaussianBlur(dis.calc(pa, pb, None) - dis.calc(pb, pa, None), (0, 0), 1.5), (W, H)) # metade do caminho, com os dois sentidos
        return cv2.addWeighted(cv2.remap(a, X - d[..., 0], Y - d[..., 1], 1, borderMode=1), .5, cv2.remap(b, X + d[..., 0], Y + d[..., 1], 1, borderMode=1), .5, 0)
    ant = pri = None
    while len(b := i.stdout.read(W * H * 3)) == W * H * 3:
        f = np.frombuffer(b, 'u1').reshape(H, W, 3); p = pq(f); f = limpa(f, k)
        if ant: o.stdin.write(ant[0].tobytes()); o.stdin.write(meio(ant[0], f, ant[1], p).tobytes())
        else: pri = (f, p)
        ant = (f, p)
    o.stdin.write(ant[0].tobytes()); o.stdin.write(meio(ant[0], pri[0], ant[1], pri[1]).tobytes()); o.stdin.close(); o.wait(); print('feito', k, flush=True)
