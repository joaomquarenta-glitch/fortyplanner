import onnx, numpy as np, os, onnxruntime as o
from onnx import numpy_helper as H, helper as h, TensorProto as T
from PIL import Image
def q(a,b,pula):
    m=onnx.load(a); g=m.graph; uso={}
    for n in g.node:
        for i,x in enumerate(n.input): uso.setdefault(x,[]).append((n.op_type,i))
    novos=[]
    for t in list(g.initializer):
        u=uso.get(t.name,[])
        if not u or not all(k in('Conv','ConvTranspose') and i==1 for k,i in u) or np.prod(t.dims)<2000: continue
        w=H.to_array(t).astype('f4'); nm=t.name; g.initializer.remove(t)
        if pula(nm,w):
            g.initializer.append(H.from_array(w.astype('f2'),nm+'_h')); novos.append(h.make_node('Cast',[nm+'_h'],[nm],to=T.FLOAT,name='c_'+nm)); continue
        ax=1 if u[0][0]=='ConvTranspose' else 0
        s=np.maximum(np.abs(w).max(axis=tuple(i for i in range(w.ndim) if i!=ax)),1e-8)/127; sh=[1]*w.ndim; sh[ax]=-1
        g.initializer.extend([H.from_array(np.clip(np.round(w/s.reshape(sh)),-127,127).astype('i1'),nm+'_q'),H.from_array(s.astype('f4'),nm+'_s')])
        novos.append(h.make_node('DequantizeLinear',[nm+'_q',nm+'_s'],[nm],axis=ax,name='dq_'+nm))
    for n in reversed(novos): g.node.insert(0,n)
    onnx.save(m,b)
im=Image.open('/home/user/fortyplanner/img/real/familia.webp').convert('RGB'); w,h_=im.size;s=h_
b=im.crop((int(w*.6)-s//2-s//4,0,int(w*.6)-s//4+s//2,s)).resize((512,512),3); x=np.asarray(b).astype('f4').transpose(2,0,1)/255
m=np.zeros((1,512,512),'f4'); m[:,205:365,300:415]=1; m[:,365:500,300:470]=1; X=np.concatenate([x*(1-m),m])[None]
r=o.InferenceSession('lama.onnx').run(None,{'x':X})[0][0]
import re
ini=[t.name for t in onnx.load('lama.onnx').graph.initializer]; print([n for n in ini if 'weight' in n][:6], len(ini))
for nome,p in {'fu':lambda n,w:w.shape[-1]==1,'pontas':lambda n,w:w.shape[0]!=128 and w.shape[0]!=384 or w.shape[1] in(256,64,4),'ambos':lambda n,w:w.shape[-1]==1 or w.shape[1] in(256,64,4,128) and w.shape[0] in(128,64,256,3,512),'g2':lambda n,w:w.shape[-1]==1 or w.shape[0] not in(384,),'f16':lambda n,w:True}.items():
    q('lama.onnx','l-%s.onnx'%nome,p); y=o.InferenceSession('l-%s.onnx'%nome).run(None,{'x':X})[0][0]; d=np.abs(y-r)*m
    print(nome,os.path.getsize('l-%s.onnx'%nome)//1000000,'MB erro medio',d.sum()/m.sum()/3,'max',d.max())
    Image.fromarray(((y*m+x*(1-m)).transpose(1,2,0)*255).astype('u1')).save('l-%s.png'%nome)
