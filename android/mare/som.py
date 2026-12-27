"""Faz as gravações de res/raw, sem cortar os agudos, em estéreo e com o laço sem corte: ondas.ogg (mar), chuva_som.ogg (chuva)
e chuva_trovoada.ogg (chuva forte com três trovões; os segundos deles estão em Chuva.java).
Uso: python3 som.py <pasta package/audio do pacote npm sounds-for-focus 0.1.0>. Direitos: sons/CREDITOS.md."""
import pathlib, subprocess, sys
import numpy as np

SR, CRUZA = 48000, 4
raiz = pathlib.Path(__file__).resolve().parent
def le(de):
    cru = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(pathlib.Path(sys.argv[1]) / de), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(cru, '<f4').reshape(-1, 2).copy()
def grava(laco, para, nivel):
    if nivel is not None: laco = laco * 10 ** (nivel / 20) / np.sqrt((laco ** 2).mean())
    laco = np.where(np.abs(laco) > .6, np.sign(laco) * (.6 + .32 * np.tanh((np.abs(laco) - .6) / .32)), laco)  # arredonda só os picos
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libvorbis', '-q:a', '7', '-map_metadata', '-1', str(raiz / 'res/raw' / para)], input=laco.astype('<f4').tobytes(), check=True)
    s = laco.mean(1); d = (laco[:, 0] - laco[:, 1]) / 2
    print(para, len(laco) / SR, 'pico', round(float(np.abs(laco).max()), 2), 'largura estéreo dB', round(20 * np.log10(d.std() / s.std()), 1), 'salto no laço', round(float(np.abs(laco[0] - laco[-1]).max()), 4))
def laca(de, para, dur, nivel):
    x = le(de)[int(.3 * SR):]; c, n = CRUZA * SR, dur * SR
    k = np.linspace(0, np.pi / 2, c)[:, None]
    laco = x[:n].copy(); laco[:c] = x[:c] * np.sin(k) + x[n:n + c] * np.cos(k)
    grava(laco, para, nivel)
def trovoada(para, dur):
    """A chuva forte só tem 21 s: cinco voltas cruzadas. Cada trovão entra no seu segundo; o que passar do fim continua no princípio."""
    n = dur * SR; o = np.zeros((n, 2), 'f4')
    def junta(x, em, sobe, desce, ganho):
        x = x * ganho; a, b = int(sobe * SR), int(desce * SR)
        x[:a] *= np.sin(np.linspace(0, np.pi / 2, a))[:, None]; x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b))[:, None]
        np.add.at(o, (np.arange(len(x)) + int(em * SR)) % n, x)
    f = le('rain/heavy-rain.mp3')[int(.3 * SR):][:21 * SR]; g = 10 ** (-23 / 20) / np.sqrt((f ** 2).mean())
    for i in range(5): junta(f, i * 18, 3, 3, g)
    t = le('rain/thunder.mp3')
    for de, ate, em in ((.2, 17, 9.4), (20.2, 37, 37.6), (39.5, 66, 60.2)): junta(t[int(de * SR):int(ate * SR)], em, .05, 3, 1.15)
    grava(o, para, None)
laca('nature/waves.mp3', 'ondas.ogg', 90, -20)
laca('rain/light-rain.mp3', 'chuva_som.ogg', 90, -23)
trovoada('chuva_trovoada.ogg', 90)
