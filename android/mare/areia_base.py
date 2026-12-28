# A areia do filme sem as ondas por cima: a mediana de 20 imagens reduzidas, espalhada para onde nunca se vê. Uso: python3 areia_base.py PASTA_DE_PNG SAIDA (depois res/raw/areia_base*.png)
import cv2,numpy as np,glob,sys
F=np.stack([cv2.imread(p)[:,:,::-1]/255. for p in sorted(glob.glob(sys.argv[1]+'/*.png'))]).astype('f4'); d=F[...,0]-F[...,2]; L=F.mean(-1)
ok=(d>.22)&(L>.45); n=ok.sum(0); G=np.where(ok[...,None],F,np.nan)
with np.errstate(all='ignore'): R=np.nanmedian(G,0)
bom=n>=4; bom=cv2.erode(bom.astype('u1'),np.ones((5,5)))>0; R=np.where(bom[...,None],np.nan_to_num(R),0).astype('f4'); w=bom.astype('f4')
# alisa e espalha a areia para onde nunca se vê
o=np.zeros_like(R); feito=np.zeros(w.shape,'f4')
for s in (7,18,45,110,250):
    a=cv2.GaussianBlur(R,(0,0),s); b=cv2.GaussianBlur(w,(0,0),s); v=np.clip(b*3-.3,0,1)*(1-feito) if s<250 else 1-feito; o+=(a/np.maximum(b,1e-5)[...,None])*v[...,None]; feito+=v
o=cv2.GaussianBlur(o,(0,0),5); np.save(''+sys.argv[2]+'.npy',o); cv2.imwrite(''+sys.argv[2]+'.png',o[:,:,::-1]*255); print(o.min((0,1)),o.max((0,1)),bom.mean())
