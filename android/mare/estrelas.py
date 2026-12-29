"""O céu verdadeiro de Lisboa. Uso: python3 -I estrelas.py <package/data do pacote npm d3-celestial 0.7.35> faz | ve AAAA-MM-DDTHH:MM saida.png [largura altura]
faz  Escreve res/raw/lisboa_estrelas.bin: ascensão reta, declinação, grandeza e cor de cada estrela até à grandeza 5,6 (catálogo Hipparcos, licença BSD).
ve   Desenha a mesma imagem que Ceu.java faz no telemóvel, para os retratos e para conferir, e diz que constelações se veem."""
import datetime, json, math, pathlib, struct, sys
import numpy as np
raiz = pathlib.Path(__file__).resolve().parent; bruto = raiz / 'res/raw/lisboa_estrelas.bin'
LAT, LON, AZ, RAIO, X0, Y0 = math.radians(38.7164), -9.1316, math.radians(222), 1050, 656, 800
def faz(de):
    e = []
    for f in json.load(open(f'{de}/stars.6.json'))['features']:
        m = f['properties']['mag']; (ra, dec) = f['geometry']['coordinates']; bv = float(f['properties']['bv'] or 0)
        if m <= 5.6 and dec > -52: e.append((m, ra % 360, dec, bv))
    e.sort(); bruto.write_bytes(b''.join(struct.pack('>HhBB', round(ra / 360 * 65535), round(dec / 90 * 32767), round((m + 1.5) / 8 * 255), round(min(1, max(0, (bv + .3) / 2.3)) * 15)) for m, ra, dec, bv in e)); print(len(e), 'estrelas')
def gmst(t): return (280.46061837 + 360.98564736629 * ((t - datetime.datetime(2000, 1, 1, 12)).total_seconds() / 86400)) % 360
def lugar(ra, dec, t):
    h = np.radians(gmst(t) + LON - ra); d = np.radians(dec); e = -np.cos(d) * np.sin(h); n = np.sin(d) * math.cos(LAT) - np.cos(d) * np.cos(h) * math.sin(LAT); u = np.sin(d) * math.sin(LAT) + np.cos(d) * np.cos(h) * math.cos(LAT)
    a = e * math.sin(AZ) + n * math.cos(AZ); b = e * math.cos(AZ) - n * math.sin(AZ); k = 2 / (1 + a); return X0 + b * k * RAIO, Y0 - u * k * RAIO, a, u
def ve(de, quando, saida, largo=1300, alto=1700):
    t = datetime.datetime.fromisoformat(quando); largo, alto = int(largo), int(alto); topo = 800 - alto
    q = np.frombuffer(bruto.read_bytes(), np.dtype([('ra', '>u2'), ('dec', '>i2'), ('m', 'u1'), ('c', 'u1')])); x, y, a, u = lugar(q['ra'] / 65535 * 360, q['dec'] / 32767 * 90, t); o = np.zeros((alto, largo, 3), 'u1'); v = 0
    for i in np.flatnonzero((a > -.2) & (u > 0)):
        px, py = x[i], y[i] - topo; m = q['m'][i] / 255 * 8 - 1.5
        if not (-6 < px < largo + 6 and -6 < py < alto + 6): continue
        v += 1; s = .95 + .34 * max(0, 3.2 - m); f = min(1, 10 ** (-.115 * (m - 1.2)))
        for yy in range(int(py) - 8, int(py) + 9):
            for xx in range(int(px) - 8, int(px) + 9):
                if 0 <= xx < largo and 0 <= yy < alto:
                    w = round(255 * f * math.exp(-((xx + .5 - px) ** 2 + (yy + .5 - py) ** 2) / (2 * s * s)))
                    if w > o[yy, xx, 0]: o[yy, xx] = w, q['m'][i], q['c'][i] * 16 + i % 16
    from PIL import Image; Image.fromarray(o).save(saida); print(v, 'estrelas na imagem'); nomes = {f['id']: f['properties'].get('pt') or f['properties'].get('la') or f['properties']['name'] for f in json.load(open(f'{de}/constellations.json'))['features']}; vis = []
    for f in json.load(open(f'{de}/constellations.lines.json'))['features']:
        p = np.array([z for l in f['geometry']['coordinates'] for z in l]); x, y, a, u = lugar(p[:, 0], p[:, 1], t); d = (a > 0) & (u > .02) & (x > 0) & (x < largo) & (y > topo); vis.append((round(float(d.mean()), 2), nomes.get(f['id'], f['id'])))
    print(quando, [z for z in sorted(vis, reverse=True) if z[0] > .4])
if __name__ == '__main__': (faz if sys.argv[2] == 'faz' else ve)(sys.argv[1], *sys.argv[3:])
