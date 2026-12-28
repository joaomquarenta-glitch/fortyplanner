"""Mar na horizontal: a mesma filmagem do mar.mp4, com as ondas a vir de cima e à largura do ecrã deitado. Anda no mesmo compasso, por isso o som serve para os dois.
  python3 mar_deitado.py FILME.mov PASTA laco        PASTA/laco.mkv, 264 imagens em laço (as do mar.mp4)
  python3 mar_deitado.py FILME.mov PASTA meio K      pedaço K de 4 a 60 imagens por segundo
Depois: ffmpeg (HEVC) para res/raw/mar_deitado.mp4. FILME é o 217931183 do Adobe Stock (gratuito); do lado comprido usam-se 2336 pontos, a partir do 1100."""
import subprocess, sys, numpy as np
FILME, PASTA, QUE = sys.argv[1:4]
L, A, DE, N, C = 2160, 2336, 1100, 264, 29
if QUE == 'laco':
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', FILME, '-an', '-vf', f'crop={A}:{L}:{DE}:0,transpose=1,format=rgb24', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE, bufsize=1 << 24)
    o = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{L}x{A}', '-r', '24000/1001', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '6', f'{PASTA}/laco.mkv'], stdin=subprocess.PIPE)
    cabeca = []
    for i in range(N + C):
        f = np.frombuffer(p.stdout.read(L * A * 3), 'u1')
        if i < C: cabeca.append(f); continue
        k = i - C  # a imagem k do laço; as últimas 29 fundem-se com as que vêm antes da primeira
        if k >= N - C: j = k - (N - C); w = np.float32(np.sin((j + .5) / C * np.pi / 2) ** 2); f = (f * (1 - w) + cabeca[j] * w + .5).astype('u1')
        o.stdin.write(f.tobytes())
    o.stdin.close(); o.wait()
else:
    K = int(sys.argv[4]); a = N + 66 * K - 4
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-stream_loop', '2', '-i', f'{PASTA}/laco.mkv', '-vf', f"trim=start_frame={a}:end_frame={a+74},setpts=PTS-STARTPTS,minterpolate=fps=60000/1001:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none,select='gte(t,0.1660)',setpts=N/(60000/1001)/TB", '-frames:v', '165', '-r', '60000/1001', '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '8', '-pix_fmt', 'yuv420p', f'{PASTA}/m{K}.mkv'], check=True); print(K, 'feito')
