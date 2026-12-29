# peixes.py nome p|d pasta_das_filmagens saida [so_imagem] : os peixes do Fundo do mar (Adobe Stock gratuito, números em sons/CREDITOS.md), já ao tamanho do ecrã.
# Segue o peixe, anda mais devagar com imagens a 60 por segundo por fluxo ótico, continua o azul para lá da filmagem e desfaz o fim no princípio.
import sys,subprocess,numpy as np,cv2
from fractions import Fraction
cv2.setNumThreads(1); nome,modo,pasta,o=sys.argv[1:5]; so=len(sys.argv)>5
# t0, t1, velocidade, segundos de passagem; altura da filmagem no ecrã, topo; onde está o peixe na filmagem (instante, x) e onde deve ficar no ecrã
R={('cardume','p'):(0,10,.75,1.5,2765,-700,None,0),('cardume','d'):(0,10,.75,1.5,4928,-1700,None,0),
('baleia','p'):(5,10.5,.62,1.2,2262,0,None,0),('baleia','d'):(5,8.9,.52,1.1,2840,-190,None,0),
('galapagos','p'):(.3,10.9,.72,1.3,1620,60,[(0,.52),(1,.52),(2.5,.58),(3.5,.52),(4.5,.52),(5.5,.47),(6.5,.42),(7.5,.35),(8.5,.27),(9.5,.22),(11,.5)],636),
('galapagos','d'):(.3,10.9,.72,1.3,1570,-120,[(0,.52),(1,.52),(2.5,.6),(3.5,.6),(4.5,.56),(5.5,.47),(6.5,.42),(7.5,.35),(8.5,.3),(9.5,.3),(11,.5)],1080),
('martelo','p'):(0,11.9,.72,1.6,1700,0,[(0,.5),(2,.52),(4,.56),(6,.6),(8,.64),(10,.64),(12,.62)],636),
('martelo','d'):(0,11.9,.72,1.6,1600,-270,None,0)}
t0,t1,vel,cruza,FH,oy,pista,alvo=R[nome,modo]; L,A=(1272,2772) if modo=='p' else (2772,1272); f=f'{pasta}/{nome}.mov'
w,h,fr=subprocess.run(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width,height,r_frame_rate','-of','csv=p=0',f],capture_output=True,text=True).stdout.strip().strip(',').split(',')[:3]
FW=round(int(w)*FH/int(h)/2)*2; fps=Fraction(fr); n=FW*FH*6; i0=int(t0*fps)
a=subprocess.Popen(['ffmpeg','-v','error','-threads','2','-ss',str(float(max(0,i0-.4)/fps)),'-i',f,'-an','-vf',('hflip,' if (nome,modo)==('martelo','d') else '')+f'scale={FW}:{FH}:flags=lanczos:in_color_matrix=bt709,format=gbrp10le,format=rgb48le','-f','rawvideo','-'],stdout=subprocess.PIPE,bufsize=1<<26)
def le():
    b=a.stdout.read(n); return np.frombuffer(b,'<u2').reshape(FH,FW,3) if len(b)==n else None
P=4; dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); dis.setFinestScale(0); dis.setPatchSize(12); dis.setPatchStride(4)
def peq(x):
    g=cv2.resize(x,(FW//P,FH//P),interpolation=cv2.INTER_AREA).max(2).astype('f4')/65535
    return (np.clip(cv2.GaussianBlur(g,(0,0),1.0)**.6*1.4,0,1)*255).astype('u1')
def grande(v): return cv2.resize(cv2.GaussianBlur(v,(0,0),2),(FW,FH),interpolation=cv2.INTER_LINEAR)*P
def suave(t):
    # a câmara segue o peixe sem solavancos: média da pista em 1,6 s
    s=np.linspace(t-.8,t+.8,33); return float(np.interp(s,*zip(*pista)).mean())
def canto(t):
    if pista is None: return 0. if FW>=L or modo=='p' else 0.
    x=alvo-suave(t)*FW; return min(0.,max(x,L-FW)) if modo=='p' else min(0.,x)
Y,X=np.mgrid[0:A,0:L].astype('f4')
# o azul da água em cada altura, medido na filmagem longe do peixe e da rocha: é com ele que ela continua para os lados e para baixo
c0,c1,s1={'cardume':(0,1,99),'baleia':(.75,1,8.5),'galapagos':(0,1,99),'martelo':(0,.4,6)}[nome]
z=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-ss',str(t0),'-t',str(min(t1,s1)-t0),'-i',f,'-an','-vf','fps=2,scale=160:200:flags=area:in_color_matrix=bt709,format=gbrp10le,format=rgb48le','-f','rawvideo','-'],capture_output=True).stdout,'<u2').reshape(-1,200,160,3)
z=np.median(z[:,:,int(c0*160):int(c1*160)].transpose(1,0,2,3).reshape(200,-1,3),1).astype('f4'); z[196:]=z[195]; z=cv2.GaussianBlur(z,(1,0*2+31),7,borderType=cv2.BORDER_REPLICATE)
ys=np.arange(A,dtype='f4'); v=np.clip((ys-oy)/FH,0,1)*199; AZUL=np.stack([np.interp(v,np.arange(200),z[:,c]) for c in range(3)],1)
AZUL*=(1-.45*np.clip((ys-oy-FH*.96)/1100,0,1))[:,None]; AZUL=AZUL[:,None].astype('f4')
def rampa(v,fim,larg): return np.clip((fim-v)/larg,0,1)
def compoe(x,y,fa,fb,k,t):
    ox=canto(t); mx=X-ox; my=np.minimum(Y-oy,FH*.985)
    B=cv2.BORDER_REPLICATE; le2=lambda im,p,q: cv2.remap(im,p,q,cv2.INTER_CUBIC if ox%1 else cv2.INTER_LINEAR,borderMode=B)
    if y is None: r=le2(x,mx,my)
    else:
        u=cv2.remap(fa,mx,my,cv2.INTER_LINEAR,borderMode=B); v=cv2.remap(fb,mx,my,cv2.INTER_LINEAR,borderMode=B)
        r=cv2.addWeighted(le2(x,mx-u[...,0]*k,my-u[...,1]*k),1-k,le2(y,mx-v[...,0]*(1-k),my-v[...,1]*(1-k)),k,0)
    m=np.ones((A,L),'f4')
    if oy+FH<A: m*=rampa(Y,oy+FH*.98,340.)
    if oy>0: m*=rampa(-Y,-oy-4,160.)
    if ox+FW<L: m*=rampa(X,ox+FW-4,240. if nome=='baleia' else 420.)
    if m.min()<1:
        m=m*m*(3-2*m); q=AZUL
        r=np.clip(r*m[...,None]+q*(1-m[...,None])+np.random.random((A,L,1)).astype('f4')*64-32,0,65535).astype('<u2')
    return r
x=le(); y=le(); i=i0; feito=None; px,py=peq(x),peq(y); N=int((t1-t0)/vel*60); C=round(cruza*60); V=N-C
s=None if so else subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb48le','-s',f'{L}x{A}','-r','60','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd,format=yuv420p10le','-c:v','libx265','-preset','veryfast','-crf',{'cardume':'18','baleia':'18'}.get(nome,'14'),'-x265-params','log-level=error:pools=2:keyint=240:min-keyint=30:aq-mode=1:colorprim=bt709:transfer=bt709:colormatrix=bt709:range=limited','-tag:v','hvc1','-movflags','+faststart',o],stdin=subprocess.PIPE)
ini=[]
for k in range(N):
    t=t0+k/60*vel; p=t*float(fps)
    while p>=i+1-1e-9:
        x,px=y,py; z=le(); i+=1; y=z if z is not None else x
        py=peq(y); feito=None
    if so:
        if k%(N//5): continue
        cv2.imwrite(f'{o}-{k//(N//5)}.jpg',(cv2.resize(compoe(x,None,None,None,0,t),None,fx=.4,fy=.4,interpolation=cv2.INTER_AREA)[...,::-1]//257).astype('u1')); continue
    g=p-i
    if g<.02: r=compoe(x,None,None,None,0,t)
    elif g>.98: r=compoe(y,None,None,None,0,t)
    else:
        if feito is None: feito=grande(dis.calc(px,py,None)),grande(dis.calc(py,px,None))
        r=compoe(x,y,*feito,g,t)
    if k<C: ini.append(r.copy()); continue
    if k>=V: q=(k-V+1)/(C+1); q=q*q*(3-2*q); r=cv2.addWeighted(r,1-q,ini[k-V],q,0)
    s.stdin.write(r.tobytes())
if s: s.stdin.close(); s.wait()
a.kill(); print('feito',o,N-C,flush=True)
