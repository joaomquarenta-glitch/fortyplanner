# Areia verdadeira do Mar (Adobe Stock gratuito 460641795, praia lisa vista de um drone). Uso: python3 areia_real.py FOTOGRAFIA. Dois pedaços da fotografia, um a seguir ao outro, sem costura; cor relativa em 8 bits (128 = a cor média)
# A areia fica LISA: a primeira (1031084546) tinha sulcos e, à noite, parecia pele de elefante (28/12/2026)
import sys,cv2,numpy as np
from PIL import Image
G=lambda a,s: cv2.GaussianBlur(a,(0,0),s)
p=cv2.imread(sys.argv[1])[:3400][::-1].astype('f4'); p=cv2.resize(p[180:],None,fx=.75,fy=.75,interpolation=cv2.INTER_AREA); g=p@np.array([.15,.55,.30],'f4')
# conchas brancas: fora
al=(g>G(g,14)*1.06).astype('u1'); al=cv2.dilate(cv2.morphologyEx(al,cv2.MORPH_OPEN,np.ones((3,3))),np.ones((11,11)))
g=cv2.inpaint(np.clip(g,0,255).astype('u1'),al,5,cv2.INPAINT_TELEA).astype('f4')
# as pregas (de 2 a 60 pontos) ficam a menos de metade; o grão e os tons largos da fotografia, com a cor, ficam
m=G(g,1.6); fino=(m/G(g,60))**.6*(g/m)**1.7; P=cv2.resize(p,None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA); P=cv2.resize(G(P,12),(g.shape[1],g.shape[0]),interpolation=cv2.INTER_CUBIC); t=(P/P.mean((0,1)))**1.0*fino[...,None]
a=t[:,40:1312]; b=t[:,740:2012][::-1]; H=3600; c=len(a)+len(b)-H; print(t.shape,c)
k=np.linspace(0,1,c)[:,None]; r=cv2.resize(np.random.default_rng(3).random((8,10)).astype('f4'),(1272,c),interpolation=cv2.INTER_CUBIC)-.5; k=np.clip((k-.5)*1.3+r*.6+.5,0,1); k=(k*k*(3-2*k))[...,None]
o=np.concatenate([a[:-c],a[-c:]*(1-k)+b[:c]*k,b[c:]]); o/=o.mean((0,1)); print(o.std((0,1)),np.percentile(o,[1,99],(0,1))); Image.fromarray(np.clip(o[...,::-1]*128+.5,0,255).astype('u1')).save('res/raw/areia.webp',quality=92,method=6)
