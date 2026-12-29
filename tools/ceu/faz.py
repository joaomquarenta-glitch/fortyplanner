# Faz lib/ceu/estrelas.bin e linhas.json a partir do d3-celestial (BSD-3), e lua.webp a partir da textura da NASA.
#   python3 -I tools/ceu/faz.py <pasta com stars.6.json, starnames.json, constellations.lines.json e lua.jpg>
# estrelas.bin: 6 bytes por estrela: ascensão (u16, 0-360), declinação (i16, -90 a 90), brilho (u8, (mag+2)*25), cor B-V (u8, (bv+.4)*100)
import json, struct, sys, os
from PIL import Image
P, D = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'lib', 'ceu')
F = json.load(open(P + '/stars.6.json'))['features']; F.sort(key=lambda f: f['properties']['mag'])
lim = lambda v, a, b: max(a, min(b, v))
with open(D + '/estrelas.bin', 'wb') as o:
    for f in F:
        ra, de = f['geometry']['coordinates']; bv = float(f['properties']['bv'] or .6)
        o.write(struct.pack('<HhBB', lim(round((ra % 360) / 360 * 65536), 0, 65535), lim(round(de / 90 * 32767), -32767, 32767), lim(round((f['properties']['mag'] + 2) * 25), 0, 255), lim(round((bv + .4) * 100), 0, 255)))
N = json.load(open(P + '/starnames.json'))
nomes = [[N[str(f['id'])]['name'], round(f['geometry']['coordinates'][0] % 360, 2), round(f['geometry']['coordinates'][1], 2)] for f in F[:90] if N.get(str(f['id']), {}).get('name')]
L = [[f['id'], int(f['properties']['rank']), [[[round(x % 360, 1), round(y, 1)] for x, y in l] for l in f['geometry']['coordinates']]] for f in json.load(open(P + '/constellations.lines.json'))['features']]
json.dump({'nomes': nomes, 'linhas': L}, open(D + '/linhas.json', 'w'), ensure_ascii=False, separators=(',', ':'))
Image.open(P + '/lua.jpg').convert('L').save(D + '/lua.webp', quality=86)
print(len(F), [n[0] for n in nomes])
