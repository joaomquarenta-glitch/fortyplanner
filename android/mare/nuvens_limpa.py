"""Mar de nuvens, terceiro passo: tira os pontos claros soltos na rocha escura.
  python3 nuvens_limpa.py K      seg/lK.mkv -> seg/mK.mkv; com mais um argumento faz só uma amostra (dK.jpg)"""
import cv2,numpy as np,subprocess,sys,re
cv2.setNumThreads(1);k=int(sys.argv[1]);W,H=1600,3048
L=eval(re.search(r'^L=(.*)\[k\]$',open('nuvens_laco.py').read(),re.M).group(1))[k]
c=cv2.VideoCapture(f'seg/l{k}.mkv');fs=[]
for i in range(0,264,53): c.set(1,i);fs.append(c.read()[1])
med=np.median(np.stack(fs),0).astype('u1');g=med.max(2);f=cv2.medianBlur(g,61)
dentro=np.zeros((H,W),'u1');cv2.fillPoly(dentro,[np.int32([[x*W,(y+.02)*3054] for x,y in L]+[[W,H+50],[0,H+50]])],1)
esc=cv2.resize(cv2.GaussianBlur(cv2.resize(g,(W//8,H//8),interpolation=cv2.INTER_AREA),(0,0),8),(W,H))<50
m=((g.astype("i2")-f>58)&(g>88)&esc&(dentro>0)).astype('u1');n,lb,st,_=cv2.connectedComponentsWithStats(cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((3,3))))
ok=np.zeros(n,bool);ok[1:]=(st[1:,4]<4000)&(st[1:,4]>=3);m=cv2.dilate((ok[lb]).astype('u1'),np.ones((7,7)));print(k,'pontos',int(ok.sum()),'pixeis',int(m.sum()),flush=True)
macia=cv2.GaussianBlur(m.astype('f4'),(0,0),1.2);macia=np.maximum(macia,m*1.)[...,None]
def trata(a):
    p=cv2.resize(a,(W//2,H//2),interpolation=cv2.INTER_AREA);r=cv2.inpaint(p,cv2.resize(m,(W//2,H//2),interpolation=cv2.INTER_NEAREST),4,cv2.INPAINT_TELEA);r=cv2.resize(r,(W,H),interpolation=cv2.INTER_LINEAR)
    b=a.copy();y,x=np.nonzero(macia[...,0]>.01);v=macia[y,x];b[y,x]=(a[y,x]*(1-v)+r[y,x]*v+.5).astype('u1');return b
if len(sys.argv)>2: cv2.imwrite(f'd{k}.jpg',cv2.resize(np.hstack([med[-900:],trata(med)[-900:]]),None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA));sys.exit()
i=subprocess.Popen(['ffmpeg','-v','error','-threads','1','-i',f'seg/l{k}.mkv','-f','rawvideo','-pix_fmt','bgr24','-'],stdout=subprocess.PIPE,bufsize=1<<24)
o=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','30','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','ultrafast','-qp','9',f'seg/m{k}.mkv'],stdin=subprocess.PIPE)
while 1:
    b=i.stdout.read(W*H*3)
    if len(b)<W*H*3:break
    o.stdin.write(trata(np.frombuffer(b,'u1').reshape(H,W,3)).tobytes())
o.stdin.close();o.wait()
