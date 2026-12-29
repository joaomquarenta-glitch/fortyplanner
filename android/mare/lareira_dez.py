# lareira_dez.py PASTA SAIDA : as duas camadas de chamas da Lareira em 10 bits e 60 imagens por segundo (laço de 408 imagens a 30). PASTA tem 366569606.mov, 336000748.mov e base.npy (de lareira.py).
import subprocess, sys, numpy as np, cv2
cv2.setNumThreads(2); D, S = sys.argv[1:3]; L, A, B = 1472, 1080, 864; N, C = 408, 30; H = A + B
bl = np.load(f'{D}/base.npy').astype('f4') @ np.array([.3, .55, .15], 'f4') / 255
def abre(f, vf): return subprocess.Popen(['ffmpeg', '-v', 'error', '-threads', '2', '-i', f'{D}/{f}', '-vf', vf + ',format=gbrp10le,format=rgb48le', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, bufsize=1 << 24).stdout
a = abre('366569606.mov', f'crop=2944:2160:480:0,scale={L}:{A}:flags=lanczos'); b = abre('336000748.mov', f'trim=start_frame=150:end_frame={150 + N + C},scale={L}:828:flags=lanczos,pad={L}:{B}:0:0')
x = np.empty((N + C, H, L), '<u2'); le = lambda p, h: np.frombuffer(p.read(L * h * 6), '<u2').reshape(h, L, 3).astype('f4') / 65535
for i in range(N + C):
    x[i, :A] = np.clip(le(a, A) @ np.array([.3, .55, .15], 'f4') - bl - 2 / 255, 0, 1) * 65535; x[i, A:] = np.clip(le(b, B) @ np.array([.55, .35, .10], 'f4') - 3 / 255, 0, 1) * 65535
for i in range(C): t = (i + .5) / C; x[i] = (x[i] * t + x[N + i] * (1 - t)).astype('<u2')
o = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray16le', '-s', f'{L}x{H}', '-r', '60', '-i', '-', '-vf', 'scale=out_range=tv:flags=accurate_rnd,format=yuv420p10le', '-c:v', 'libx265', '-preset', 'faster', '-crf', '18', '-x265-params', 'log-level=error:pools=2:keyint=240:min-keyint=30:aq-mode=1:colorprim=bt709:transfer=bt709:colormatrix=bt709:range=limited', '-tag:v', 'hvc1', '-movflags', '+faststart', S], stdin=subprocess.PIPE)
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); X, Y = np.meshgrid(np.arange(L, dtype='f4'), np.arange(H, dtype='f4'))
p = lambda f: (np.clip(cv2.GaussianBlur(cv2.resize(f, (L // 2, H // 2), interpolation=cv2.INTER_AREA).astype('f4') / 65535, (0, 0), 1), 0, 1) ** .6 * 255).astype('u1')
g = lambda w: cv2.resize(cv2.GaussianBlur(w, (0, 0), 2), (L, H), interpolation=cv2.INTER_LINEAR)
for i in range(N):
    u, v = x[i], x[(i + 1) % N]; o.stdin.write(u.tobytes()); pu, pv = p(u), p(v); f, h = g(dis.calc(pu, pv, None)), g(dis.calc(pv, pu, None)) # metade do caminho em metade do tamanho: o fator é 1
    o.stdin.write(cv2.addWeighted(cv2.remap(u, X - f[..., 0], Y - f[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE), .5, cv2.remap(v, X - h[..., 0], Y - h[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE), .5, 0).tobytes())
o.stdin.close(); o.wait(); print('feito', S)
