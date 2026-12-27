#!/usr/bin/env python3
"""Prepara os sons do Relaxar (pasta sons/) a partir das gravações originais.

Uso: python3 tools/sons.py PASTA_DOS_ORIGINAIS   (precisa de ffmpeg e numpy; origem em sons/CREDITOS.md)

Cada ficheiro leva MARGEM segundos de sobra em cada ponta, iguais ao outro lado do laço: assim o
js/sons.js repete o miolo sem se ouvir o corte, seja qual for o atraso que o MP3 acrescente.
"""
import pathlib, subprocess, sys
import numpy as np

SR = 44100
MARGEM = 0.25   # igual a MARGEM no js/sons.js
CRUZA = 3.0     # segundos em que o fim se funde com o início
DESTINO = pathlib.Path(__file__).resolve().parent.parent / 'sons'

# nome: (segundos do laço, volume médio em dB, filtro do ffmpeg, [gravações])
RECEITAS = {
    # Chuva: chiado claro e constante, com pingos a bater por cima.
    'chuva': (45, -23, '[0:a]highpass=f=350,volume=0dB[a];[1:a]highpass=f=500,volume=2dB[b];[a][b]amix=2:normalize=0', ['rain/light-rain', 'rain/rain-on-umbrella']),
    # Mar: ondas a rebentar e a recuar, com silêncio entre elas.
    'mar': (90, -23, '[0:a]lowpass=f=5000,compand=attacks=0.4:decays=1.2:points=-80/-110|-50/-62|-38/-38|-20/-22|0/-6', ['nature/waves']),
    # Vento: assobio que sobe e desce.
    'vento': (50, -23, '[0:a]highpass=f=120,lowpass=f=2500', ['nature/howling-wind']),
    # Lareira: ronco baixo e estalos secos. O chiado agudo entre os estalos sai, senão parece chuva.
    'lareira': (60, -23, '[0:a]asplit[x][y];[x]lowpass=f=600,volume=-1dB[a];[y]highpass=f=600,agate=threshold=0.022:ratio=6:range=0.03:attack=0.3:release=45:detection=peak[b];[a][b]amix=2:normalize=0', ['nature/campfire']),
    # Trovoada ao longe: sem os agudos do trovão, para não assustar quem medita, e com chuva fraca por baixo.
    'trovoada': (62, -23, '[0:a]lowpass=f=700,lowpass=f=900[a];[1:a]highpass=f=300,lowpass=f=6000,volume=-6dB[b];[a][b]amix=2:normalize=0', ['rain/thunder', 'rain/light-rain']),
    'passaros': (60, -25, '[0:a]highpass=f=900', ['animals/birds']),
    'grilos': (45, -27, '[0:a]highpass=f=1200', ['animals/crickets']),
}

def faz(nome, origem):
    dur, alvo, filtro, fontes = RECEITAS[nome]
    entradas = sum((['-stream_loop', '-1', '-i', str(origem / (f + '.mp3'))] if i else ['-i', str(origem / (f + '.mp3'))] for i, f in enumerate(fontes)), [])
    if len(fontes) > 1: filtro += ':duration=first'
    cru = subprocess.run(['ffmpeg', '-v', 'error', *entradas, '-filter_complex', filtro + '[o]', '-map', '[o]', '-t', str(dur + CRUZA + 1), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    x = np.frombuffer(cru, '<f4').reshape(-1, 2).copy()[int(0.3 * SR):]
    c = int(CRUZA * SR); n = dur * SR  # segundos inteiros: o js/sons.js conta com isso
    if len(x) < n + c: sys.exit(f'{nome}: a gravação é curta para {dur} s')
    k = np.linspace(0, np.pi / 2, c)[:, None]
    laco = x[:n].copy(); laco[:c] = x[:c] * np.sin(k) + x[n:n + c] * np.cos(k)
    laco *= 10 ** (alvo / 20) / np.sqrt((laco ** 2).mean())
    laco = np.where(np.abs(laco) > .5, np.sign(laco) * (.5 + .4 * np.tanh((np.abs(laco) - .5) / .4)), laco)  # arredonda só os picos
    m = int(MARGEM * SR); final = np.concatenate([laco[-m:], laco, laco[:m]])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', str(DESTINO / (nome + '.mp3'))], input=final.astype('<f4').tobytes(), check=True)
    print(nome, round(n / SR, 1), 's')

if __name__ == '__main__':
    DESTINO.mkdir(exist_ok=True)
    for nome in RECEITAS: faz(nome, pathlib.Path(sys.argv[1]))
