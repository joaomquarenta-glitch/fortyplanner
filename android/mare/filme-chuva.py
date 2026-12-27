"""Faz res/raw/chuva_agua.mp4 e chuva_primeiro.jpg. Uso, numa pasta com os originais ID.mov: python3 filme-chuva.py
Cada filmagem fica sem a luz própria (dividida pela média no tempo), fecha o laço em 420 imagens (14 s a 30 por segundo) e as da água são interpoladas até 60."""
import subprocess
import numpy as np
from PIL import Image

N, CRUZA = 420, 30
FILMES = {'A': ('272341678', '1550:2160:900:0', 1080, 1504, 8), 'B': ('597084442', '1550:2160:1000:0', 1080, 1504, 8), 'C': ('240616608', '990:2160:700:0', 656, 2160, 60)}
def suave(m, w, a, l, h): return np.asarray(Image.fromarray(m.astype('f4')).resize((w, a), Image.BOX).resize((l, h), Image.BICUBIC))
def le(nome):
    f, corte, L, A, ini = FILMES[nome]
    cru = subprocess.run(['ffmpeg', '-v', 'error', '-i', f + '.mov', '-vf', f'trim=start_frame={ini}:end_frame={ini + N + CRUZA},crop={corte},scale={L}:{A}:flags=lanczos,format=gray', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(cru, np.uint8).reshape(-1, A, L); m = x[::9].mean(0)
    k = 52 / np.maximum(suave(m, 8, 10, L, A), 12) if nome == 'C' else 128 / suave(m, 22, 31, L, A)
    o = np.empty((N, A, L), np.uint8)
    for i in range(N):
        a = x[i].astype('f4')
        if i < CRUZA: t = (i + .5) / CRUZA; a = a * t + x[N + i] * (1 - t)
        o[i] = np.clip(a * k + .5, 0, 255)
    return o
A, B, C = (le(n) for n in 'ABC')
def quadro(agua, chuva): return np.concatenate([agua, chuva.T])
Image.fromarray(quadro(np.concatenate([A[0], B[0]], 1), C[0])).save('chuva_primeiro.jpg', quality=90)
with open('agua.raw', 'wb') as f:
    for i in range(-4, N + 4): f.write(np.concatenate([A[i % N], B[i % N]], 1).tobytes())
le60 = subprocess.Popen(['ffmpeg', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', '2160x1504', '-r', '30', '-i', 'agua.raw', '-vf', f'format=yuv420p,minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none,trim=start_frame=8:end_frame={8 + 2 * N},setpts=PTS-STARTPTS,format=gray', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
grava = subprocess.Popen(('ffmpeg -v error -y -f rawvideo -pix_fmt gray -s 2160x2160 -r 60 -i - -vf scale=out_color_matrix=bt709:out_range=tv,hqdn3d=1:0:2.5:0,format=yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv '
    '-c:v libx265 -preset faster -tag:v hvc1 -b:v 13M -maxrate 20M -bufsize 26M -g 60 -an -movflags +faststart chuva_agua.mp4').split(), stdin=subprocess.PIPE)
for n in range(2 * N): grava.stdin.write(quadro(np.frombuffer(le60.stdout.read(2160 * 1504), np.uint8).reshape(1504, 2160), C[n // 2]).tobytes())
grava.stdin.close(); grava.wait()
