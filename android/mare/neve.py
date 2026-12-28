"""Neve: prepara a fotografia da cabana. A neve que cai é feita no ecrã (neve_luz.glsl), para seguir a carga e as rajadas sem um soluço.
  python3 neve.py FOTO.jpg PASTA      PASTA/casa.webp e PASTA/mapa.webp (R = céu, G = distância, B = luz das janelas)
FOTO é a 231696588 do Adobe Stock (gratuita)."""
import sys, numpy as np, cv2
from PIL import Image
im = cv2.imread(sys.argv[1]); K, Y0 = 2772 / 3417, 560
# o rasto de um satélite, que parecia um risco
m = np.zeros(im.shape[:2], 'u1'); cv2.line(m, (1243, 690), (1135, 1440), 255, 22); im = cv2.inpaint(im, m, 9, cv2.INPAINT_TELEA)
p = cv2.resize(im, (2772, round(5126 * K)), interpolation=cv2.INTER_AREA)[round(Y0 * K):]; H, W = p.shape[:2]
q = cv2.resize(p, (W // 4, H // 4), interpolation=cv2.INTER_AREA); h, w = q.shape[:2]
# o céu é azul e liga ao topo; as árvores e a casa recortam-se contra ele
P = lambda l: np.int32([[x * 5.766 * K / 4, (y * 5.766 - Y0) * K / 4] for x, y in l])
g = np.full((h, w), cv2.GC_PR_BGD, 'u1'); cv2.fillPoly(g, [P([(-9, 0), (601, 0), (601, 560), (520, 560), (480, 575), (430, 600), (320, 590), (245, 545), (130, 585), (40, 610), (-9, 600)])], cv2.GC_PR_FGD)
cv2.fillPoly(g, [P([(-9, 0), (601, 0), (601, 540), (300, 555), (240, 535), (100, 570), (-9, 580)])], cv2.GC_FGD); cv2.fillPoly(g, [P([(-9, 660), (60, 625), (240, 562), (330, 670), (601, 690), (601, 900), (-9, 900)])], cv2.GC_BGD)
s = cv2.medianBlur(q, 5); cv2.grabCut(s, g, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK); ceu = ((g == 1) | (g == 3)).astype('f4')
# nas árvores, o que é céu diz-se pela cor: azul como o que está logo acima
f = q.astype('f4'); az = f[..., 0] - f[..., 2]; y0, y1, x0 = P([(0, 545)])[0][1], P([(0, 700)])[0][1], P([(322, 0)])[0][0]
cima = cv2.GaussianBlur(cv2.medianBlur(q, 9)[y0 - 60:y0].astype('f4'), (0, 0), 25).mean(0); c = (cima[:, 0] - cima[:, 2])[None]
t = np.clip((cv2.GaussianBlur(az, (0, 0), .7) / c - .35) / .35, 0, 1); arv = np.zeros_like(ceu); arv[y0:y1, x0:] = 1; arv = cv2.GaussianBlur(arv, (0, 0), 3)
desce = np.clip((P([(0, 668)])[0][1] - np.arange(h)[:, None]) / 12, 0, 1); ceu = ceu * (1 - arv) + t * arv * desce
# longe: céu, árvores ao fundo, casa, neve da frente
d = np.full((h, w), .62, 'f4')
for l, v in (([(-9, 600), (100, 575), (240, 550), (335, 680), (335, 770), (-9, 770)], .30), ([(-9, 700), (320, 745), (600, 740), (600, 900), (-9, 900)], .16), ([(320, 900), (345, 830), (470, 765), (540, 712), (601, 740), (601, 900)], .04)): cv2.fillPoly(d, [P(l)], v)
d = cv2.GaussianBlur(d, (0, 0), 7) * (1 - ceu) + ceu
b = q.astype('f4').min(2); luz = np.clip((b - 120) / 90, 0, 1) * (np.arange(h)[:, None] > P([(0, 670)])[0][1]) * (np.arange(h)[:, None] < P([(0, 760)])[0][1])
brilho = sum(cv2.GaussianBlur(luz, (0, 0), k) * a for k, a in ((6, .35), (28, .9), (90, 2.2))); print('luz', brilho.max(), H, W); brilho /= brilho.max()
Image.fromarray(cv2.cvtColor(p, cv2.COLOR_BGR2RGB)).save(f'{sys.argv[2]}/casa.webp', quality=88, method=5)
Image.fromarray((np.dstack([cv2.GaussianBlur(ceu, (0, 0), .8), d, brilho ** .5]) * 255).clip(0, 255).astype('u1')).save(f'{sys.argv[2]}/mapa.webp', quality=95, method=5)
