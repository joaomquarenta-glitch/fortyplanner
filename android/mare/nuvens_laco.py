"""Mar de nuvens, segundo passo: cada hora em laço, quatro vezes mais devagar, com a luz igualada e a rocha em tons de ardósia.
  python3 nuvens_laco.py K      seg/K.mkv -> seg/lK.mkv (264 imagens a 30 por segundo); com mais um argumento faz só uma amostra
Depois: x265 para cK.mp4, e a primeira imagem para cK.webp."""
import cv2,numpy as np,subprocess,sys
from PIL import Image
cv2.setNumThreads(1);k=int(sys.argv[1]);so=len(sys.argv)>2;N,C,V=66,22,4;T=N+C;w,h=1600,3054;H=3048
def abre(extra,vf,fmt): return subprocess.Popen(['ffmpeg','-v','error','-threads','2','-i',f'seg/{k}.mkv',*extra,'-vf',vf,'-f','rawvideo','-pix_fmt',fmt,'-'],stdout=subprocess.PIPE,bufsize=1<<24)
a,b=50,95;s=np.frombuffer(abre([],f'scale={a}:{b}:flags=area','rgb24').communicate()[0],'u1').reshape(T,b,a,3).astype('f4')
s=np.stack([cv2.GaussianBlur(f,(0,0),4,borderType=cv2.BORDER_REPLICATE) for f in s]);t=np.arange(T)-T/2;m=s.mean(0);d=(s*t[:,None,None,None]).sum(0)/(t*t).sum()
g=np.stack([(m+6)/(np.clip(m+d*x,1,None)+6) for x in t]);r=(s*g).mean((1,2));g*=(r.mean(0)/r)[:,None,None,:] # cintilação
med=np.median(np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'seg/{k}.mkv','-vf','select=not(mod(n\\,9)),scale=400:764:flags=area','-fps_mode','passthrough','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout,'u1').reshape(-1,764,400,3),0).astype('u1')
# a rocha: escura, com pormenor fino, ligada ao fundo
L=[[(0,.63),(.13,.57),(.29,.445),(.42,.50),(.62,.51),(.8,.62),(1,.70)],[(0,.65),(.17,.47),(.45,.53),(.62,.55),(.8,.66),(1,.76)],[(0,.50),(.12,.535),(.33,.56),(.48,.62),(1,.865)],[(0,.555),(.2,.59),(.33,.63),(.6,.76),(.88,.845),(1,.80)],[(0,.61),(.13,.63),(.35,.75),(.62,.85),(.74,.865),(.9,.74),(1,.72)],[(0,.69),(.2,.76),(.5,.875),(.7,.75),(.84,.715),(1,.76)],[(0,.77),(.36,.89),(.6,.74),(.83,.775),(1,.62)],[(0,.885),(.17,.91),(.42,.77),(.62,.80),(.72,.72),(.8,.62),(.9,.57),(1,.52)]][k]
P=lambda dy:np.int32([[x*400,(y+dy)*764] for x,y in L]+[[400,764],[0,764]]);z=np.full((764,400),cv2.GC_BGD,'u1')
cv2.fillPoly(z,[P(-.035)],cv2.GC_PR_BGD);cv2.fillPoly(z,[P(0)],cv2.GC_PR_FGD);cv2.fillPoly(z,[P(.05)],cv2.GC_FGD)
cv2.grabCut(cv2.cvtColor(med,cv2.COLOR_RGB2BGR),z,None,np.zeros((1,65)),np.zeros((1,65)),5,cv2.GC_INIT_WITH_MASK);roc=((z==1)|(z==3)).astype('u1')
roc=cv2.morphologyEx(roc,cv2.MORPH_CLOSE,np.ones((5,5)));_,lb,st,_=cv2.connectedComponentsWithStats(roc);roc=np.isin(lb,[i for i in range(1,len(st)) if st[i,4]>1500]).astype('f4')
roc=cv2.resize(cv2.GaussianBlur(roc,(0,0),1.1),(w,h),interpolation=cv2.INTER_CUBIC).clip(0,1)[...,None]
def trata(f,i):
    f=f.astype('f4')/257*cv2.resize(g[i],(w,h),interpolation=cv2.INTER_LINEAR)
    l=f@np.float32([.32,.56,.12]);x=np.clip((l-70)/110,0,1)[...,None];cor=np.float32([.84,.93,1.16])*(1-x)+np.float32([1.13,.985,.86])*x
    return np.clip(f*(1-roc)+(l[...,None]*cor*(1-.22*x)+f*.22*x)*roc,0,255)
p=abre([],'null','rgb48le');cab=[]
def le(i): return np.frombuffer(p.stdout.read(w*h*6),'u2').reshape(h,w,3)
if so:
    for i in range(C+1): f=le(i)
    p.kill();f=trata(f,C);Image.fromarray(np.hstack([cv2.resize(f.astype('u1'),(400,764),interpolation=cv2.INTER_AREA),cv2.resize((roc*255).astype('u1'),(400,764))[...,None].repeat(3,2)])).save(f'seg/t{k}.jpg');sys.exit()
o=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{H}','-r','30','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','ultrafast','-qp','9',f'seg/l{k}.mkv'],stdin=subprocess.PIPE)
poe=lambda f:o.stdin.write((f[:H]+.5).clip(0,255).astype('u1').tobytes());dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM);X,Y=np.meshgrid(np.arange(w,dtype='f4'),np.arange(h,dtype='f4'))
pq=lambda f:cv2.resize(cv2.cvtColor(f.astype('u1'),cv2.COLOR_RGB2GRAY),(w//4,h//4),interpolation=cv2.INTER_AREA);fora=1-roc[...,0]
def entre(A,B):
    u=pq(A),pq(B);fa,fb=[cv2.resize(cv2.GaussianBlur(dis.calc(*q,None),(0,0),1.5),(w,h))*4*fora[...,None] for q in(u,u[::-1])]
    poe(A)
    for j in range(1,V):
        e=j/V;poe((1-e)*cv2.remap(A,X-e*fa[...,0],Y-e*fa[...,1],1,borderMode=1)+e*cv2.remap(B,X-(1-e)*fb[...,0],Y-(1-e)*fb[...,1],1,borderMode=1))
ant=pri=None
for i in range(T):
    f=trata(le(i),i)
    if i<C: cab.append(f.astype('f2'));continue
    if i>=N: q=i-N;v=np.float32(.5-.5*np.cos(np.pi*(q+1)/(C+1)));f=f*(1-v)+cab[q].astype('f4')*v
    if ant is None: pri=f
    else: entre(ant,f)
    ant=f
entre(ant,pri);o.stdin.close();o.wait()
