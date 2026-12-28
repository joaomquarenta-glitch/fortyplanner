# Areia verdadeira do Mar (Adobe Stock gratuito 1031084546). Uso: python3 areia_real.py FOTOGRAFIA. Dois pedaços da fotografia, um a seguir ao outro, sem costura; luminância relativa em 8 bits (128 = 1)
import sys,cv2,numpy as np
from PIL import Image
G=lambda a,s: cv2.GaussianBlur(a,(0,0),s)
p=cv2.imread(sys.argv[1]).astype('f4'); esc=.36; p=cv2.resize(p,None,fx=esc,fy=esc,interpolation=cv2.INTER_AREA); g=p@np.array([.15,.55,.30],'f4')
# conchas brancas: fora
al=(g>G(g,14)*1.22).astype('u1'); al=cv2.dilate(cv2.morphologyEx(al,cv2.MORPH_OPEN,np.ones((5,5))),np.ones((15,15)))
g=cv2.inpaint(np.clip(g,0,255).astype('u1'),al,5,cv2.INPAINT_TELEA).astype('f4')
fino=g/G(g,3.0); medio=G(g,3.0)/G(g,220); t=medio**1.25*fino**.55
a=t[:,1010:1010+1272]; b=t[::-1,60:60+1272]; H=3600; c=len(a)+len(b)-H; print(t.shape,c)
k=np.linspace(0,1,c)[:,None]; r=cv2.resize(np.random.default_rng(3).random((8,10)).astype('f4'),(1272,c),interpolation=cv2.INTER_CUBIC)-.5; k=np.clip((k-.5)*2.4+r*.9+.5,0,1); k=k*k*(3-2*k)
o=np.concatenate([a[:-c],a[-c:]*(1-k)+b[:c]*k,b[c:]]); o/=o.mean(); Image.fromarray(np.clip(o*128+.5,0,255).astype('u1')).save('res/raw/areia.webp',quality=88,method=6)
