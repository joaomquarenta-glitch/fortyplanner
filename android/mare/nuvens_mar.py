"""Mar de nuvens, primeiro passo. A filmagem 763625714 (Adobe Stock, gratuita) vai do sol da tarde ao anoitecer, com uma panorâmica lenta.
  python3 nuvens_mar.py K      K de 0 a 7: tira 88 imagens à volta de cada hora, com a rocha parada, para seg/K.mkv
Lê palma.mov na pasta onde corre. O segundo passo é nuvens_laco.py."""
import cv2,numpy as np,subprocess,sys
k=int(sys.argv[1]);N,C=66,22;T=N+C;i0=round(k*(727-T)/7);W,H=2304,4096;q=W/432
s,tx,ty=-4.66236626e-04,-4.73312570e-01*q,3.37919312e-01*q
M=lambda i:np.array([[1+s*i,0,tx*i],[0,1+s*i,ty*i],[0,0,1.]])
mid=i0+T/2;R=np.linalg.inv(M(mid))
# zona comum a todas as imagens, nas medidas da do meio
xs=[];ys=[]
for i in(i0,i0+T-1):
    a=M(mid)@np.linalg.inv(M(i));c=a@np.array([[0,W],[0,H],[1,1.]]);xs.append(c[0]);ys.append(c[1])
x0,x1=max(x[0] for x in xs)+3,min(x[1] for x in xs)-3;y0,y1=max(y[0] for y in ys)+3,min(y[1] for y in ys)-3
w,h=1600,3054;e=min((x1-x0)/w,(y1-y0)/h);xc=(x0+x1)/2;yc=y0+h*e/2
print(k,i0,'util',round(x1-x0),round(y1-y0),'escala',round(e,3))
V=np.array([[e,0,xc-w*e/2],[0,e,yc-h*e/2],[0,0,1]])
p=subprocess.Popen(['ffmpeg','-v','error','-ss',str(i0/30-.001 if i0 else 0),'-i','palma.mov','-an','-frames:v',str(T),'-f','rawvideo','-pix_fmt','bgr48le','-'],stdout=subprocess.PIPE,bufsize=1<<24)
o=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr48le','-s',f'{w}x{h}','-r','30','-i','-','-c:v','libx264','-preset','ultrafast','-qp','6','-pix_fmt','yuv444p10le',f'seg/{k}.mkv'],stdin=subprocess.PIPE)
for i in range(i0,i0+T):
    f=np.frombuffer(p.stdout.read(W*H*6),'u2').reshape(H,W,3)
    A=M(i)@R@V;f=cv2.warpAffine(f,A[:2],(w,h),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE);o.stdin.write(f.tobytes())
    if i==i0+T//2: cv2.imwrite(f'seg/{k}.jpg',cv2.resize((f>>8).astype('u1'),(400,764),interpolation=cv2.INTER_AREA))
o.stdin.close();o.wait()
