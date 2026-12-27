"""Faz res/raw/ondas.ogg: a gravação do mar inteira (sem cortar os agudos), em estéreo e com o laço sem corte.
Uso: python3 som.py <pasta package/audio do pacote npm sounds-for-focus 0.1.0>. Direitos: sons/CREDITOS.md."""
import pathlib, subprocess, sys
import numpy as np

SR, DUR, CRUZA = 48000, 90, 4
raiz = pathlib.Path(__file__).resolve().parent
cru = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(pathlib.Path(sys.argv[1]) / 'nature/waves.mp3'), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
x = np.frombuffer(cru, '<f4').reshape(-1, 2).copy()[int(.3 * SR):]
c, n = CRUZA * SR, DUR * SR
k = np.linspace(0, np.pi / 2, c)[:, None]
laco = x[:n].copy(); laco[:c] = x[:c] * np.sin(k) + x[n:n + c] * np.cos(k)
laco *= 10 ** (-20 / 20) / np.sqrt((laco ** 2).mean())
laco = np.where(np.abs(laco) > .6, np.sign(laco) * (.6 + .32 * np.tanh((np.abs(laco) - .6) / .32)), laco)  # arredonda só os picos
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libvorbis', '-q:a', '7', '-map_metadata', '-1', str(raiz / 'res/raw/ondas.ogg')], input=laco.astype('<f4').tobytes(), check=True)
s = laco.mean(1); d = (laco[:, 0] - laco[:, 1]) / 2
print('pico', round(float(np.abs(laco).max()), 2), 'largura estéreo dB', round(20 * np.log10(d.std() / s.std()), 1), 'salto no laço', round(float(np.abs(laco[0] - laco[-1]).max()), 4))
