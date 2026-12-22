import gzip,html,numpy as np,regex as re,onnxruntime as ort
from PIL import Image
P='./bpe_simple_vocab_16e6.txt.gz'
def b2u():
    bs=list(range(33,127))+list(range(161,173))+list(range(174,256)); cs=bs[:]; n=0
    for b in range(256):
        if b not in bs: bs.append(b); cs.append(256+n); n+=1
    return dict(zip(bs,map(chr,cs)))
BE=b2u(); M=[tuple(m.split()) for m in gzip.open(P).read().decode().split('\n')[1:49152-256-2+1]]
V=list(BE.values()); V+=[v+'</w>' for v in V]; V+=[''.join(m) for m in M]+['<|startoftext|>','<|endoftext|>']
E={t:i for i,t in enumerate(V)}; R={m:i for i,m in enumerate(M)}
pat=re.compile(r"'s|'t|'re|'ve|'m|'ll|'d|[\p{L}]+|[\p{N}]|[^\s\p{L}\p{N}]+",re.I)
def bpe(t):
    w=list(t[:-1])+[t[-1]+'</w>']
    while len(w)>1:
        r,i=min((R.get((w[i],w[i+1]),1e9),i) for i in range(len(w)-1))
        if r==1e9: break
        w[i:i+2]=[w[i]+w[i+1]]
    return w
def tok(ts):
    o=np.zeros((len(ts),77),np.int64)
    for k,t in enumerate(ts):
        s=[E['<|startoftext|>']]
        for x in pat.findall(t.lower()): s+=[E[b] for b in bpe(''.join(BE[c] for c in x.encode()))]
        s.append(E['<|endoftext|>']); o[k,:len(s)]=s
    return o
MU=np.array([.48145466,.4578275,.40821073],np.float32); SD=np.array([.26862954,.26130258,.27577711],np.float32)
def prep(p):
    im=p if isinstance(p,Image.Image) else Image.open(p); im.draft('RGB',(512,512)); im=im.convert('RGB'); w,h=im.size; s=224/min(w,h)
    im=im.resize((max(224,round(w*s)),max(224,round(h*s))),Image.BICUBIC); w,h=im.size; l,t=(w-224)//2,(h-224)//2
    return ((np.asarray(im.crop((l,t,l+224,t+224)),np.float32)/255-MU)/SD).transpose(2,0,1)
nz=lambda x:x/np.linalg.norm(x,axis=-1,keepdims=True)
def txt(ts):
    s=ort.InferenceSession('b32-textual.onnx',providers=['CPUExecutionProvider']); i=s.get_inputs()[0]
    t=tok(ts); t=t.astype(np.int32 if '32' in i.type else np.int64)
    return nz(np.concatenate([s.run(None,{i.name:t[k:k+64],'attention_mask':(t[k:k+64]!=0).astype(t.dtype)})[0] for k in range(0,len(t),64)]))
def imgs(ps,mod='b32-visual.onnx',b=32):
    s=ort.InferenceSession(mod,providers=['CPUExecutionProvider']); i=s.get_inputs()[0]
    from concurrent.futures import ThreadPoolExecutor
    o=[]
    with ThreadPoolExecutor(4) as ex:
        for k in range(0,len(ps),b): o.append(s.run(None,{i.name:np.stack(list(ex.map(prep,ps[k:k+b])))})[0])
    return nz(np.concatenate(o).astype(np.float32))
