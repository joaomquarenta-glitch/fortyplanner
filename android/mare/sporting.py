"""Prepara o cenário Sporting: python3 -I sporting.py EMBLEMA.png CAMISOLA.jpg PASTA_RAW
O emblema é o de julho de 2026; a camisola é uma fotografia de tecido de futebol (Adobe Stock 558280938, gratuita).
O coração é feito aqui, só os dois sons da batida (48 kHz, 16 bits, estéreo); Sporting.java junta-os ao ritmo da carga."""
import sys, subprocess
import numpy as np, cv2
emblema, camisola, sai = sys.argv[1:4]

# ---------- O emblema: vermelho = partes brancas, verde = forma, azul = altura do relevo ----------
i = cv2.imread(emblema, cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
a = i[..., 3]; b = i[..., 2]  # o vermelho é 0 no verde do clube e 1 no branco
y, x = np.where(a > .5); m = 60
c = (slice(y.min() - m if y.min() >= m else 0, y.max() + m + 1), slice(x.min() - m, x.max() + m + 1)); a, b = a[c], b[c] * a[c]
falta = [max(0, m - y.min()), max(0, y.max() + m + 1 - i.shape[0])]; a = np.pad(a, (falta, (0, 0))); b = np.pad(b, (falta, (0, 0)))
def beira(x, l):  # sobe da beira para dentro, em arco, ao longo de l pontos
    d = np.clip(cv2.distanceTransform((x > .5).astype(np.uint8), cv2.DIST_L2, 5) / l, 0, 1); return np.sqrt(1 - (1 - d) ** 2)
h = cv2.GaussianBlur(.5 * beira(a, 16) + .5 * beira(b, 12), (0, 0), 2.2)
t = np.dstack([h, a, b]); e = 1280 / t.shape[1]
t = cv2.resize(t, None, fx=e, fy=e, interpolation=cv2.INTER_AREA); cv2.imwrite('/tmp/scp.png', np.round(t * 255).astype(np.uint8))
subprocess.run(['convert', '/tmp/scp.png', '-define', 'webp:lossless=true', sai + '/scp_emblema.webp'], check=True); print('emblema', t.shape)

# ---------- A camisola: só a luz do tecido; a cor dá-lha o cenário ----------
g = cv2.cvtColor(cv2.imread(camisola), cv2.COLOR_BGR2GRAY).astype(np.float32); s = min(g.shape); x0 = (g.shape[1] - s) // 2; g = g[:s, x0:x0 + s]
g = g / cv2.GaussianBlur(g, (0, 0), 90); g = cv2.resize(g, (2880, 2880), interpolation=cv2.INTER_AREA)
lo, hi = np.percentile(g, [.5, 99.5]); cv2.imwrite('/tmp/scp_t.png', np.round(np.clip((g - lo) / (hi - lo), 0, 1) * 255).astype(np.uint8))
subprocess.run(['convert', '/tmp/scp_t.png', '-quality', '74', sai + '/scp_tecido.webp'], check=True)

# ---------- O coração ----------
R = 48000; rng = np.random.default_rng(80)
def golpe(modos, dur, sopro):  # vários modos que se apagam, como a parede do peito a responder às válvulas
    t = np.arange(int(R * dur)) / R; o = np.zeros_like(t)
    for f, q, d, at in modos:
        u = np.clip(t - at, 0, None); o += (t >= at) * q * np.sin(2 * np.pi * (f * u + f * .35 * .03 * (1 - np.exp(-u / .03)))) * np.exp(-u / d) * (1 - np.exp(-u / .004))
    n = np.fft.rfft(rng.standard_normal(len(t))); f = np.fft.rfftfreq(len(t), 1 / R); n *= np.exp(-((f - 170) / 110) ** 2); n = np.fft.irfft(n, len(t)); n /= np.abs(n).max()
    return o + sopro * n * np.exp(-t / .035) * (1 - np.exp(-t / .006))
PRIMEIRO = golpe([(46, 1, .085, 0), (72, .85, .07, .004), (108, .6, .05, .012), (152, .38, .035, .016), (215, .2, .022, .02), (62, .5, .06, .03)], .5, .22)
SEGUNDO = golpe([(62, .7, .05, 0), (98, .75, .04, .002), (146, .5, .028, .005), (205, .3, .02, .006), (290, .12, .012, .008)], .35, .16)
T = int(R * .62)
for nome, som, q in (('um', PRIMEIRO, 1), ('dois', SEGUNDO, .62)):  # Sporting.java põe-nos à distância que a carga manda
    o = np.zeros((T, 2))
    for lado, atraso, w in ((0, 0, 1), (1, 17, .93), (0, 610, .16), (1, 730, .18), (0, 1490, .07), (1, 1390, .06)):  # o peito e o quarto à volta
        n = min(len(som), T - atraso); o[atraso:atraso + n, lado] += som[:n] * w
    o = np.tanh(o / np.abs(o).max() * 1.5) / np.tanh(1.5)
    # as colunas de um telemóvel quase não dão nada abaixo dos 200 Hz: os harmónicos do próprio golpe fazem ouvir o que elas não alcançam
    f = np.fft.rfftfreq(2 * T, 1 / R); faixa = 1 / (1 + (210 / np.maximum(f, 1)) ** 6) / (1 + (f / 620) ** 4)
    alto = np.fft.irfft(np.fft.rfft(np.tanh(o * 5) + .9 * np.abs(o) ** 1.5, 2 * T, axis=0) * faixa[:, None], 2 * T, axis=0)[:T]; alto *= np.minimum(1, np.abs(o).max(1, keepdims=True) * 4)
    o = o * .62 + alto / np.abs(alto).max() * .52; o *= q * .84 / np.abs(o).max(); o[-2400:] *= np.linspace(1, 0, 2400)[:, None]
    (o * 32767).astype('<i2').tofile(f'{sai}/scp_{nome}.pcm'); print(nome, np.abs(o).max(), T)
