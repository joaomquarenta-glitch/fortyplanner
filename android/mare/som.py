"""Faz as gravações de res/raw, em estéreo, com o laço sem corte e no compasso da imagem.
ondas.ogg       O mar: cada onda rebenta quando rebenta em mar.mp4 (8 voltas do filme)
sol_ondas.ogg   O mar do Sol, mais manso: uma onda por volta de sol_mar.mp4 (4 voltas)
chuva_som.ogg   A chuva
chuva_trovoada.ogg  Chuva forte com trovões; os segundos dos clarões estão em Chuva.java
lareira_estalos.ogg e lareira_brasas.ogg  Só madeira a estalar, com as faíscas da filmagem; a segunda, mais cheia, cresce com a carga
lisboa/rio.ogg e cidade.ogg  O Tejo, um navio e os sinos; e a cidade com o elétrico, que cresce com a carga. Os segundos estão em Lisboa.java
aurora/noite.ogg e aurora.ogg  Mar ao longe com uma nota grave; e a música, que incha e muda de lado com a luz da aurora do filme (aurora_curva.txt, 48 s)
cascata/fio.ogg e caudal.ogg  Água a correr entre pedras, com pássaros ao longe; e o caudal grande, que cresce com a carga
nuvens/brisa.ogg e cumes.ogg  O vento manso; e o vento nos cumes, que cresce com a carga. As rajadas são as mesmas que empurram as nuvens (Nuvens.java)
neve/abrigo.ogg e tempestade.ogg  A noite quase calada, com a lareira dentro da cabana; e a tempestade, que cresce com a carga, com as mesmas rajadas
fogo_s0.ogg a fogo_s3.ogg  Uma por festa, da mais pequena ao grande final: um estouro em cada estouro da filmagem, com os segundos de Fogo.java
mergulho/fundo.ogg e ondas.ogg  O fundo grave de dentro de água; e as ondas por cima com o ar a subir, que se ouvem mais perto da superfície
vulcao/rugido.ogg e erupcao.ogg  O som verdadeiro da filmagem, no mesmo segundo; o segundo ficheiro, com a lava a cair, cresce com a carga
medusas/noite.ogg e luz.ogg  A mesma música em duas camadas: abafada pela água; e aberta, que cresce com a carga
lua_musica.ogg  Música lenta com sinos suaves; o segundo de cada sino fica em res/raw/lua_notas.txt e acende uma estrela
Uso: python3 som.py <package/audio do pacote npm sounds-for-focus 0.1.0> <pasta com os .wav do Adobe Stock, pelo número> [quais]
Direitos: sons/CREDITOS.md."""
import pathlib, subprocess, sys
import numpy as np

SR = 48000
FILME_MAR, FILME_SOL = 660 * 1001 / 60000, 1413 * 1001 / 60000  # segundos de cada volta dos filmes
raiz = pathlib.Path(__file__).resolve().parent
rng = np.random.default_rng(80)

def le(de, filtro='anull'):
    f = pathlib.Path(sys.argv[1]) / de if '/' in de else pathlib.Path(sys.argv[2]) / (de + '.wav')
    cru = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-af', filtro, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(cru, '<f4').reshape(-1, 2).copy()
def db(v): return 10 ** (v / 20)
def rms(x): return np.sqrt((x ** 2).mean())
def passa(x, baixo=0, alto=1e9):
    """Filtro sem atraso, de encostas suaves."""
    f = np.fft.rfftfreq(len(x), 1 / SR); g = 1 / np.sqrt(1 + (f / alto) ** 4)
    if baixo: g *= (f / baixo) ** 2 / np.sqrt(1 + (f / baixo) ** 4)
    return np.fft.irfft(np.fft.rfft(x, axis=0) * g[:, None], len(x), axis=0).astype('f4')
def ritmo(x, r):
    """r > 1 é mais agudo e mais curto."""
    i = np.arange(0, len(x) - 1, r); return np.stack([np.interp(i, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1).astype('f4')
def lado(x, p):
    """p de -1 (esquerda) a 1 (direita); pode variar ao longo do som."""
    a = (np.broadcast_to(p, len(x)) + 1) * np.pi / 4; return x * np.stack([np.cos(a), np.sin(a)], 1).astype('f4') * 2 ** .5
def volta(x, dur, cruza=4):
    """Um laço sem corte de «dur» segundos, repetindo a gravação o que for preciso."""
    n, c = round(dur * SR), int(cruza * SR); passo = len(x) - c; vezes = max(1, int(np.ceil(n / passo))); passo = n // vezes
    o = np.zeros((n, 2), 'f4'); k = np.linspace(0, np.pi / 2, c)[:, None]; y = x[:passo + c].copy(); y[:c] *= np.sin(k); y[-c:] *= np.cos(k)
    for i in range(vezes): junta(o, y, i * passo / SR)
    return o
def junta(o, x, em):
    """Soma x a partir do segundo «em»; o que passar do fim continua no princípio."""
    np.add.at(o, (np.arange(len(x)) + round(em * SR)) % len(o), x)
def corta(x, de, ate, sobe, desce):
    x = x[max(0, int(de * SR)):int(ate * SR)].copy(); a, b = int(sobe * SR), int(desce * SR)
    x[:a] *= (np.sin(np.linspace(0, np.pi / 2, a)) ** 1.5)[:, None]; x[-b:] *= (np.cos(np.linspace(0, np.pi / 2, b)) ** 1.5)[:, None]; return x
def grava(o, para, nivel, q=6):
    """nivel: média em dB; os picos são arredondados, nunca cortados."""
    if nivel is not None: o = o * db(nivel) / rms(o)
    o = np.where(np.abs(o) > .55, np.sign(o) * (.55 + .36 * np.tanh((np.abs(o) - .55) / .36)), o)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libvorbis', '-q:a', str(q), '-map_metadata', '-1', str(raiz / ('cenas' if '/' in para else 'res/raw') / para)], input=o.astype('<f4').tobytes(), check=True)
    s = o.mean(1); d = (o[:, 0] - o[:, 1]) / 2
    print(para, round(len(o) / SR, 3), 's, pico', round(float(np.abs(o).max()), 2), 'largura dB', round(20 * np.log10(d.std() / s.std()), 1), 'salto no laço', round(float(np.abs(o[0] - o[-1]).max()), 4))

# (gravação, segundo em que a crista cai, antes, depois)
QUEDAS = [('1925596037', 9.0, 2.2, 4.4), ('1925588919', 18.0, 2.4, 4.6), ('1925596037', 14.9, 1.6, 6.5), ('608869734', 11.2, 2.0, 4.2), ('1925588919', 21.0, 2.0, 5.6), ('608869734', 20.6, 2.0, 4.0)]
def quedas(): return [(le(n), t, a, d) for n, t, a, d in QUEDAS]
def queda(q, r, ganho, p, dura=1):
    x, t, a, d = q; y = ritmo(corta(x, t - a, t + d * dura, a * .9, d * dura * .75), r); y *= ganho / rms(y[int(a / r * SR):int((a / r + 1.5) * SR)])
    return lado(y, np.linspace(p[0], p[1], len(y))), a / r

def mar():
    n, voltas = round(8 * FILME_MAR * SR), 8; o = np.zeros((n, 2), 'f4'); Q = quedas()
    # o rumor de fundo, com um momento diferente em cada lado para soar largo
    f = le('608869734'); f = np.stack([f[:, 0], np.roll(f[:, 0], 13 * SR)], 1); f = volta(f, n / SR); o += f * db(-33) / rms(f)
    f = passa(volta(le('1925592171'), n / SR), 700); o += f * db(-35) / rms(f)
    for v in range(voltas):
        t0 = v * FILME_MAR
        for em, i, nivel, p, dura in ((.45, v * 2 + 1, -20.5, (-.45, .1), 1), (3.5, v + 3, -28, (.5, .3), .6), (7.0, v * 2, -17, (-.4, .45), 1)):
            y, a = queda(Q[i % 6], rng.uniform(.93, 1.05), db(nivel + rng.uniform(-1, 1)), p, dura); junta(o, y, t0 + em - a)
    grava(o, 'ondas.ogg', -18)

def sol():
    n = round(4 * FILME_SOL * SR); o = np.zeros((n, 2), 'f4')
    f = passa(volta(le('1925592171'), n / SR), 160, 5200); o += f * db(-29) / rms(f)  # água a lamber a areia, perto
    s = passa(le('1925586098'), 45, 4200); g = passa(le('1925596037'), 60, 3600)
    for v in range(4):
        t0 = v * FILME_SOL; r = (.92, .97, .9, .95)[v]
        # a onda enrola da direita para a esquerda aos 22,6 e cai no princípio da volta; depois dois salpicos e a água a escorrer
        y, a = queda((s, (18.2, 4.2)[v % 2], 2.6, 6.5), r, db(-19.5), (.45, -.35)); junta(o, y, t0 + .2 - a)
        for em, p in ((4.2, -.5), (5.2, .5)):
            y, a = queda((g, 9.0, .9, 2.6), r, db(-28), (p, p * .6)); junta(o, y, t0 + em - a)
        y = ritmo(corta(g, 17.5, 25.5, 2.5, 5), r); junta(o, y * db(-29) / rms(y[:3 * SR]), t0 + 3)
    grava(o, 'sol_ondas.ogg', -20)

def chuva(): grava(volta(le('rain/light-rain.mp3')[int(.3 * SR):], 90), 'chuva_som.ogg', -23)

def encorpa(x):
    """As colunas de um telemóvel não dão os graves do trovão: junta-lhe as notas de cima desses graves, que elas já dão."""
    b = passa(x, 45, 150); b = b / (np.abs(b).max() + 1e-6); h = np.tanh(4 * b + .5) - np.tanh(.5); return x + passa(h.astype('f4'), 140, 700) * rms(x) / rms(h) * .55
# clarão, gravação, segundo em que o trovão começa nela, até, ganho, velocidade
TROVOES = [(3.0, '1925599230', 3.72, 14, .55, 1), (9.2, '2261413000', .5, 7.1, .95, 1), (16.0, '1925598472', .05, 8.5, .75, 1), (22.5, '601812260', .4, 11, .95, 1),
           (30.0, '1925599230', 3.72, 14, .6, .9), (37.7, 'rain/thunder.mp3', 21.25, 37, 1.0, 1), (52.0, '2261413000', .5, 7.1, .85, .84), (61.5, 'rain/thunder.mp3', 41.88, 58, 1.1, 1),
           (75.0, 'rain/thunder.mp3', .85, 14, 1.15, 1), (84.0, '1925598472', .05, 8.5, .7, .88)]
def trovoada():
    n = 90 * SR; f = volta(le('rain/heavy-rain.mp3')[int(.3 * SR):], 90, 3); o = f * db(-22) / rms(f)
    for em, de, a, b, g, r in TROVOES:
        x = le(de); mono = np.abs(x[:, 0] - x[:, 1]).max() < 1e-4
        if mono: x = np.stack([x[:, 0], np.roll(x[:, 0], int(.011 * SR))], 1)
        y = encorpa(ritmo(corta(x, a, b, .012, min(3, (b - a) / 2)), r)); junta(o, y * g * .8 / np.abs(y).max(), em + .06)
    grava(o, 'chuva_trovoada.ogg', None)

SOLTA = 183.038  # a música repete-se ao fim deste tempo
def lua():
    x = le('593919403'); n, c = round(SOLTA * SR), 3 * SR; k = np.linspace(0, np.pi / 2, c)[:, None]; de = 12 * SR
    m = x[de:de + n].copy(); m[:c] = x[de:de + c] * np.sin(k) ** 2 + x[de + n:de + n + c] * np.cos(k) ** 2; m = passa(m, 55); o = m * db(-22) / rms(m)
    # em cada momento, a nota do acorde que mais se ouve, só entre sol, lá, si, ré e mi, que ficam sempre bem umas com as outras
    s = m.mean(1); W = 1 << 16; fr = np.fft.rfftfreq(W, 1 / SR); u = (fr > 110) & (fr < 1500); pc = np.round(12 * np.log2(fr[u] / 261.6256)).astype(int) % 12
    notas, t, antes = [], 3.0, -1; sinos = np.zeros((n, 2), 'f4')
    while t < SOLTA - 4:
        i = int(t * SR); X = np.abs(np.fft.rfft(np.roll(s, -i)[:W] * np.hanning(W)))[u]; peso = {p: X[pc == p].sum() * (.45 if p == antes else 1) for p in (7, 9, 11, 2, 4)}
        p = max(peso, key=peso.get); antes = p; f = 261.6256 * 2 ** ((p + (12 if p in (2, 4) else 0) + (12 if rng.random() < .25 else 0)) / 12)
        d = 7.0; q = np.arange(int(d * SR)) / SR; y = sum(a * np.sin(2 * np.pi * f * h * q + j) * np.exp(-q / z) for h, a, z, j in ((1, 1, 2.0, 0), (1.0018, .5, 2.2, 1), (2.004, .22, 1.0, 0), (2.98, .07, .5, 0), (5.3, .02, .18, 0)))
        y *= np.clip(q / .018, 0, 1) ** 2 * np.clip((d - q) / 1.5, 0, 1); força = rng.uniform(.7, 1)
        junta(sinos, lado(np.stack([y, y], 1).astype('f4') * força, rng.uniform(-.55, .55)), t); notas.append((t, força)); t += rng.choice([4.2, 5.4, 6.6, 7.8])
    # sala grande e macia
    q = np.arange(int(3.6 * SR)) / SR; eco = passa((rng.normal(size=(len(q), 2)) * np.exp(-q / .8)[:, None]).astype('f4'), 200, 2200); eco /= np.sqrt((eco ** 2).sum(0))
    E = np.fft.irfft(np.fft.rfft(sinos, axis=0) * np.fft.rfft(eco, n, axis=0), n, axis=0); mix = sinos + .55 * E
    o += mix * db(-27) / rms(mix); grava(o.astype('f4'), 'lua_musica.ogg', -20, 5)
    (raiz / 'res/raw/lua_notas.txt').write_text('\n'.join(f'{t:.2f} {f:.2f}' for t, f in notas) + '\n'); print(len(notas), 'notas')

FILME_LAREIRA = 408 / 30
# segundo de cada surto de faíscas na filmagem, e quantas são (contadas nas imagens)
FAISCAS = [(.05, 15), (2.63, 39), (3.47, 60), (5.57, 29), (6.4, 84), (7.43, 27), (7.87, 26), (8.5, 42), (9.03, 395), (10.5, 53), (11.1, 34), (11.63, 26), (12.03, 47), (12.53, 41), (13.13, 46)]
def solta(de, limiar=5):
    """Os estalos de uma gravação de lume, um a um e sem o sopro que os rodeia: cada um acaba quando desce até ao fundo da gravação."""
    x = passa(le(de), 180, 14000); h = SR // 400; e = np.sqrt((x.mean(1)[:len(x) // h * h].reshape(-1, h) ** 2).mean(1)); r = []
    fundo = np.array([np.median(e[max(0, i - 200):i + 200]) for i in range(0, len(e), 40)]).repeat(40)[:len(e)] + 1e-7; i = 8
    while i < len(e) - 90:
        if e[i] > limiar * fundo[i] and e[i] == e[i - 4:i + 9].max():
            j = i + 3
            while j < i + 80 and e[j:j + 4].max() > 1.7 * fundo[i]: j += 1
            n = (j - i) * h; y = x[i * h - h * 2:i * h + n + h * 4].mean(1); a = np.minimum(1, np.arange(len(y)) / (h * .7)); q = np.arange(len(y)) / len(y)
            r.append((e[i] / fundo[i], (y * a * np.cos(q * np.pi / 2) ** 2 / np.abs(y).max()).astype('f4'))); i = j
        i += 1
    return [y for f, y in sorted(r, key=lambda z: -z[0])]
def sala(o, d=.16, quanto=.10):
    """O eco curto de uma sala com móveis, para os estalos não soarem secos."""
    k = np.arange(int(4 * d * SR)) / SR; eco = passa((rng.normal(size=(len(k), 2)) * np.exp(-k / d)[:, None]).astype('f4'), 250, 5000); eco /= np.sqrt((eco ** 2).sum(0))
    return (o + quanto * np.fft.irfft(np.fft.rfft(o, axis=0) * np.fft.rfft(eco, len(o), axis=0), len(o), axis=0)).astype('f4')
def lareira():
    """Só madeira a estalar, com silêncio entre os estalos: nada de sopro nem de rugido, que pareciam vento."""
    n = round(7 * FILME_LAREIRA * SR); E = [solta(k) for k in ('nature/campfire.mp3', '2261408427', '1925579288', '1925581029')]
    fortes = [y for k in E for y in k[:max(4, len(k) // 6)]]; miudos = [y for k in E for y in k[len(k) // 6:len(k) * 3 // 4]]; print('estalos fortes', len(fortes), 'miúdos', len(miudos))
    def poe(o, y, t, db_, p): junta(o, lado(np.repeat(ritmo(np.stack([y, y], 1), rng.uniform(.8, 1.18)).mean(1, keepdims=True), 2, 1), p) * db(db_), t)
    def camada(nome, parte, por_s, nivel):
        o = np.zeros((n, 2), 'f4')
        for v in range(7):
            for t, q in FAISCAS: # nas faíscas da filmagem: um estalo maior e, logo a seguir, os que se soltam com ele
                for j in range(round((1 + q / 28) * parte + .3)):
                    poe(o, (fortes if j < 1 + (q > 80) else miudos)[rng.integers(len(fortes) if j < 1 + (q > 80) else len(miudos))], v * FILME_LAREIRA + t + (0 if j == 0 else rng.exponential(.16)), nivel + (0 if q > 55 and j == 0 else -4 if j == 0 else -8) + rng.uniform(-4, 1), rng.uniform(-.5, .5))
        t = 0
        while t < n / SR: # entre elas, a brasa vai estalando aos molhinhos, sem compasso
            for j in range(rng.integers(1, 7)): poe(o, miudos[rng.integers(len(miudos))], t + rng.exponential(.22), nivel - 9 + rng.uniform(-9, 3), rng.uniform(-.7, .7))
            t += rng.exponential(3.2 / por_s)
        grava(sala(o), nome, None, 5)
    camada('lareira_estalos.ogg', .6, 4.5, 3); camada('lareira_brasas.ogg', 1, 9, 4)

# segundos que Lisboa.java também usa: o elétrico passa, o navio apita, os sinos tocam
LISBOA, ELETRICO, NAVIO, SINOS = 96, 22, 45, (63, 66.2, 69.4)
def longe(x, alto, molhado, cauda=1.4):
    """Som que chega de longe: sem agudos e com o eco das colinas."""
    x = passa(x, 60, alto); q = np.arange(int(3 * cauda * SR)) / SR; e = (rng.normal(size=(len(q), 2)) * (np.exp(-q / cauda) * np.clip(q / .05, 0, 1))[:, None]).astype('f4'); e = passa(e, 120, alto); e /= np.sqrt((e ** 2).sum(0))
    n = len(x) + len(e); y = np.fft.irfft(np.fft.rfft(np.repeat(x.mean(1, keepdims=True), 2, 1), n, axis=0) * np.fft.rfft(e, n, axis=0), n, axis=0).astype('f4') * molhado; y[:len(x)] += x; return y
def lisboa():
    n = LISBOA * SR; o = passa(volta(le('601813213'), LISBOA), 90, 6000); o *= db(-27) / rms(o); f = passa(volta(le('1925602541'), LISBOA), 70, 1800); o += f * db(-36) / rms(f)
    y = longe(corta(le('2261412574'), 0, 5.3, .15, 1.6), 700, .8, 1.8); junta(o, lado(y, .35) * db(-20) / rms(y[:4 * SR]), NAVIO)
    b = le('1925597848')[:, :]; i = int(np.argmax(np.abs(b).max(1) > .3 * np.abs(b).max())); b = corta(b, max(0, i / SR - .004), i / SR + 11, .003, 6)
    for k, t in enumerate(SINOS): y = longe(ritmo(b, 1.0), 2200, .5); junta(o, lado(y, .3) * db(-13 - k) / np.abs(y).max(), t)
    grava(o.astype('f4'), 'lisboa/rio.ogg', -23)
    o = passa(volta(le('1925602541'), LISBOA, 3), 60, 3200); o *= db(-28) / rms(o)
    e = corta(le('2261409804'), 3, 32, 7, 9); y = longe(e, 2600, .35); h = SR // 10; v = np.sqrt((y[:len(y) // h * h].reshape(-1, h * 2) ** 2).mean(1)); pico = float(np.argmax(np.convolve(v, np.ones(15) / 15, 'same'))) / 10
    p = np.interp(np.arange(len(y)) / SR, [pico - 9, pico + 9], [-.75, .75]); junta(o, lado(np.repeat(y.mean(1, keepdims=True), 2, 1), p) * db(-20) / rms(y[int((pico - 2) * SR):int((pico + 2) * SR)]), ELETRICO - pico)
    print('o elétrico passa aos', ELETRICO, 'pico em', pico); grava(o.astype('f4'), 'lisboa/cidade.ogg', -23)

AURORA = 96
def aurora():
    n = AURORA * SR; t = np.arange(n) / SR
    c = np.loadtxt(raiz / 'aurora_curva.txt'); q = np.arange(len(c)) * .5; luz = np.interp(t, q, c[:, 0], period=48); lado_ = np.interp(t, q, c[:, 1], period=48)
    # a música: um laço de 96 segundos do meio da peça, com emenda de 8
    m = le('560769239'); m = passa(volta(m[int(22 * SR):int(126 * SR)], AURORA, 8), 50); m *= db(-23) / rms(m)
    # brilho por cima: a mesma harmonia uma oitava acima, numa sala enorme, só quando a aurora se acende
    alto = le('560769239', f'aresample={SR},asetrate={2 * SR},aresample={SR},atempo=0.5'); alto = passa(volta(alto[int(22 * SR):int(126 * SR)], AURORA, 8), 520, 4800)
    d = 3.2; k = np.arange(int(3 * d * SR)) / SR; eco = passa((rng.normal(size=(len(k), 2)) * (np.exp(-k / d) * np.clip(k / .4, 0, 1))[:, None]).astype('f4'), 300, 5200); eco /= np.sqrt((eco ** 2).sum(0))
    alto = np.fft.irfft(np.fft.rfft(alto, axis=0) * np.fft.rfft(eco, n, axis=0), n, axis=0).astype('f4'); alto *= db(-27) / rms(alto)
    mar_ = passa(volta(le('601813213'), AURORA), 60, 700); mar_ *= (.75 + .25 * np.sin(2 * np.pi * t / 12))[:, None]; vento = passa(volta(le('1925602541'), AURORA, 5), 80, 500)
    o = passa(m, 50, 260) * db(-3) + mar_ * db(-34) / rms(mar_) + vento * db(-40) / rms(vento) + passa(m, 200, 900) * db(-9)
    grava(o.astype('f4'), 'aurora/noite.ogg', -25)
    g = .30 + .70 * luz
    o = passa(m, 180) * g[:, None] + lado(alto * (luz ** 1.6)[:, None], lado_.clip(-.5, .5)) * 1.0
    grava(o.astype('f4'), 'aurora/aurora.ogg', -23)

def cascata():
    n = 90; o = passa(volta(le('nature/river.mp3'), n), 180, 9000); o *= db(-26) / rms(o); p = longe(volta(le('animals/birds.mp3'), n), 5200, .5, 1.6); p = volta(p, n, 3)
    x = passa(volta(le('601786608'), n), 90, 5000); o += p * db(-41) / rms(p) + x * db(-34) / rms(x); grava(o.astype('f4'), 'cascata/fio.ogg', -26)
    # o peso da água vem do rugido; o brilho e a espuma, da gravação feita ao pé
    a = passa(volta(le('601795913'), n), 55, 7000); b = passa(volta(le('601812709'), n), 700, 9000); t = np.arange(len(a)) / SR
    o = a * db(-23) / rms(a) + b * db(-30) / rms(b) * (1 + .18 * np.sin(2 * np.pi * t / 9) * np.sin(2 * np.pi * t / 15))[:, None]; grava(o.astype('f4'), 'cascata/caudal.ogg', -21)

# as rajadas: segundo do pico, segundos que dura e força; Nuvens.java empurra as nuvens com as mesmas
NUVENS, RAJADAS = 96, [(9, 3.2, .7), (24, 4, 1), (37, 2.6, .5), (52, 4.5, .9), (66, 3, .65), (82, 4, 1)]
def nuvens():
    n = NUVENS; t = np.arange(n * SR) / SR; r = sum(f * np.exp(-(((t - c + n / 2) % n - n / 2) / d) ** 2) for c, d, f in RAJADAS).astype('f4')
    fundo = passa(volta(le('1925602541'), n, 5), 60, 1500); folhas = passa(volta(le('nature/wind.mp3'), n, 5), 90, 2600)
    o = fundo * db(-30) / rms(fundo) * (.6 + .5 * r)[:, None] + folhas * db(-34) / rms(folhas) * (.45 + .9 * r)[:, None]; grava(o.astype('f4'), 'nuvens/brisa.ogg', -27)
    # lá em cima, o vento uiva quando passa nas rochas; cada rajada entra por um lado e sai pelo outro
    u = passa(volta(le('nature/howling-wind.mp3'), n, 5), 110, 3800); g = passa(volta(le('nature/howling-wind.mp3')[7 * SR:], n, 5), 50, 420)
    p = sum((1 if k % 2 else -1) * .6 * np.tanh(((t - c + n / 2) % n - n / 2) / d) * np.exp(-(((t - c + n / 2) % n - n / 2) / (d * 2)) ** 2) for k, (c, d, f) in enumerate(RAJADAS))
    o = lado(u / rms(u) * (.16 + r ** 1.3)[:, None], p.clip(-.7, .7)) * db(-24) + g / rms(g) * db(-29) * (.35 + .8 * r)[:, None]; grava(o.astype('f4'), 'nuvens/cumes.ogg', -23)

def festa():
    """Uma gravação por festa: cada estouro da filmagem (tabela de Fogo.java) tem o seu, no mesmo instante e do mesmo lado."""
    import re; j = (raiz / 'src/pt/fortyplanner/mare/Fogo.java').read_text(); tira = lambda nome: [tuple(float(v.strip(' f')) for v in l.split(',')) for l in re.findall(r'\{([^{}]+)\}', re.search(nome + r' = \{(.+?)\};', j, re.S).group(1))]
    FESTA, POUCOS = tira('FESTA'), tira('POUCOS'); V = float(re.search(r'VOLTA = ([\d.]+)f', j).group(1)); n = round(V * SR)
    PARTES = {1: [(12.8, 25.6, 0, 0), (12.8, 25.6, 12.1, 0)], 2: [(0, 25.6, 0, 0)], 3: [(0, 25.6, 0, 0), (0, 25.6, 12.1, 0)]}
    b = le('2261408970'); tiros = [corta(b, .195, 3.4, .002, 2.2), corta(le('1925616596'), 0, 5.2, .002, 2.6)]
    tiros = [encorpa(x) / np.abs(x).max() for x in tiros]
    # as faíscas a crepitar: muitos estalidos verdadeiros, cada vez mais raros
    e = [y for k in ('1925579288', '1925581029', '2261408427') for y in solta(k)[4:]]; crepita = np.zeros((int(2.4 * SR), 2), 'f4')
    for k in range(260): junta(crepita, lado(np.repeat(e[rng.integers(len(e))][:int(.03 * SR), None], 2, 1) * rng.uniform(.2, 1), rng.uniform(-.6, .6)), min(2.2, rng.exponential(.6)))
    crepita = passa(crepita, 900, 5000)
    dic = {0: [(*e, 0) for e in POUCOS]}
    for k, ps in PARTES.items(): dic[k] = [((e[0] - a + em) % V, 1 - e[1] if esp else e[1], e[2], e[0]) for a, z, em, esp in ps for e in FESTA if a <= e[0] < z]
    rio = passa(volta(le('601813213'), V), 90, 5000); rio /= rms(rio)
    for k, ev in dic.items():
        o = rio * db(-46 if k else -42)
        for i, (t, lx, f, orig) in enumerate(ev):
            g = f ** 1.7; r = (1.12 - .22 * f) * (.95 + .1 * ((i * .618) % 1)); x = ritmo(tiros[i % 2], r * (1 if i % 4 < 2 else .9)); p = (lx - .5) * 1.5
            y = longe(x, 5200 + 5000 * f, .22 + .10 * (1 - f), 1.3); y *= g * .62 / np.abs(y).max(); junta(o, lado(y, p), t + .02)
            # o tiro do morteiro, surdo, antes de o foguete subir
            m = passa(ritmo(tiros[1][:int(.5 * SR)], .62), 50, 420); m *= np.linspace(1, 0, len(m))[:, None]; junta(o, lado(m * .16 * g / np.abs(m).max(), p * .5), t - 1.55)
            if f >= .9: c = ritmo(crepita, .9 + .2 * ((i * .37) % 1)); junta(o, lado(c * .075 * g / np.abs(c).max(), p), t + .55)
        grava(o.astype('f4'), f'fogo_s{k}.ogg', None)

def neve():
    n = NUVENS; t = np.arange(n * SR) / SR; r = sum(f * np.exp(-(((t - c + n / 2) % n - n / 2) / d) ** 2) for c, d, f in RAJADAS).astype('f4')
    # quase silêncio: o ar da noite abafado e, muito ao longe, a lareira que arde dentro da cabana
    ar = passa(volta(le('1925602541'), n, 5), 60, 420); lume = longe(volta(le('nature/campfire.mp3'), n), 2400, .25, .5); lume = volta(lume, n, 3); lume = np.tanh(lume / rms(lume) * .45) / .45  # os estalos ouvem-se, mas nenhum assusta
    o = ar * db(-34) / rms(ar) + lume * db(-37) / rms(lume); grava(o.astype('f4'), 'neve/abrigo.ogg', -31)
    # a tempestade: um uivo mais grave que o dos cumes, e a neve a raspar quando a rajada aperta
    u = passa(volta(ritmo(le('nature/howling-wind.mp3'), .8), n, 5), 70, 2400); v = passa(volta(le('nature/wind.mp3'), n, 5), 60, 900); a = passa(volta(le('nature/wind.mp3')[9 * SR:], n, 5), 2600, 9000)
    p = .45 * np.sin(2 * np.pi * t / 32) + .25 * np.sin(2 * np.pi * t / 12)
    o = lado(u / rms(u), p) * db(-24) * (.30 + .95 * r)[:, None] + v / rms(v) * db(-27) * (.55 + .5 * r)[:, None] + lado(a / rms(a), -p) * db(-41) * (.3 + 1.1 * r)[:, None]; grava(o.astype('f4'), 'neve/tempestade.ogg', -23)

def vulcao():
    """O rugido da própria filmagem, com o mesmo princípio e o mesmo cruzamento do filme (laco.py: 25 s, 1,1 s cruzados, a partir de 1,9 s)."""
    V, c, em = 25, 1.1, 1.9; b = le('565711051'); n, k = V * SR, int(c * SR); y = b[int(em * SR):int(em * SR) + n].copy(); antes = b[int((em - c) * SR):int(em * SR)]
    s = np.linspace(0, np.pi / 2, k)[:, None]; y[-k:] = y[-k:] * np.cos(s) + antes[:k] * np.sin(s)
    baixo = passa(y, 35, 420); m = baixo.mean(1); atraso = int(.011 * SR); largo = np.stack([m + .35 * np.roll(m, atraso), m - .35 * np.roll(m, atraso)], 1)  # a filmagem é quase mono
    grava(largo, 'vulcao/rugido.ogg', -25)
    # a lava a cair: um crepitar que sobe e desce com a força do rugido naquele instante
    forca = np.sqrt(np.convolve((y.mean(1) ** 2), np.ones(SR // 4) / (SR // 4), 'same')); forca /= forca.max()
    pedra = passa(volta(le('nature/campfire.mp3'), V), 900, 9000); pedra /= rms(pedra); chuva = passa(volta(le('rain/light-rain.mp3')[int(.3 * SR):], V), 1200, 6500); chuva /= rms(chuva)
    cheio = passa(y, 45, 4000); m = cheio.mean(1); cheio = np.stack([m + .3 * np.roll(m, atraso), m - .3 * np.roll(m, atraso)], 1); cheio /= rms(cheio)
    grava(cheio + (pedra * .16 + chuva * .10) * forca[:, None] ** 1.3, 'vulcao/erupcao.ogg', -19)

def mergulho():
    """Dentro de água: um fundo grave e largo, sempre; e, perto da superfície, as ondas por cima e o ar a subir."""
    V = 96; f = passa(volta(le('1925583342'), V, 8), 28, 520); m = volta(le('601787517'), V, 1.5); m = passa(m, 60, 900); m /= rms(m); t = np.arange(V * SR) / SR
    f = np.stack([f[:, 0], np.roll(f[:, 1], 17 * SR)], 1); f /= rms(f); m *= np.clip(1, 0, 1)
    grava(f * (.88 + .12 * np.sin(2 * np.pi * t / 32))[:, None] + m * .35, 'mergulho/fundo.ogg', -25)
    # o ar que sobe: quatro vezes em cada volta, sempre de outro lado e com outro tom, abafado pela água
    o = volta(passa(le('601784931'), 90, 1600), V, 1.5); o = o / rms(o) * db(-26) * (.8 + .2 * np.sin(2 * np.pi * t / 24))[:, None]; b, c = le('601790940'), le('608868891')
    for x, em, r, p, g in ((b, 7, .72, (-.6, -.1), -31), (c, 23, .80, (.5, .6), -33), (b, 38, .60, (.7, .2), -33), (c, 55, .66, (-.5, -.6), -34), (b, 71, .82, (-.2, .5), -32)):
        y = passa(ritmo(corta(x, 0, len(x) / SR, .15, .5), r), 120, 1500); junta(o, lado(y / rms(y) * db(g), np.linspace(*p, len(y))), em)
    grava(o, 'mergulho/ondas.ogg', -24)

def medusas():
    """Uma música lenta, ouvida de dentro de água; com mais carga abre-se e ganha brilho, como a luz delas. Duas camadas do mesmo laço."""
    V = 144; t = np.arange(V * SR) / SR; m = le('2244556312'); m = passa(volta(m[int(24 * SR):int(176 * SR)], V, 8), 45); m /= rms(m)
    agua = passa(volta(le('1925583342'), V, 8), 28, 420); agua = np.stack([agua[:, 0], np.roll(agua[:, 1], 17 * SR)], 1); agua /= rms(agua)
    grava(passa(m, 45, 620) + agua * db(-13) * (.85 + .15 * np.sin(2 * np.pi * t / 24))[:, None], 'medusas/noite.ogg', -25)
    # o que é agudo passeia devagar de um lado para o outro
    a = passa(m, 620, 9000); p = .35 * np.sin(2 * np.pi * t / 18); grava(lado(a, p) + passa(m, 200, 700) * .4, 'medusas/luz.ogg', -26)

faz = {'medusas': medusas, 'mergulho': mergulho, 'vulcao': vulcao, 'festa': festa, 'neve': neve, 'nuvens': nuvens, 'cascata': cascata, 'aurora': aurora, 'lisboa': lisboa, 'lareira': lareira, 'mar': mar, 'sol': sol, 'chuva': chuva, 'trovoada': trovoada, 'lua': lua}
for q in sys.argv[3:] or faz: faz[q]()
