import json,numpy as np,trimesh,re,sys
from scipy.spatial import cKDTree as T
from scipy import sparse as S
from scipy.sparse.linalg import splu
D='/tmp/w/bp/BodyParts3D-HEAD/assets/BodyParts3D_data/stl/'
R=json.load(open('pecas.json')); P={r[1]:r for r in R}
ex=lambda v:np.stack([v[:,0],v[:,2],-v[:,1]],1).astype('f4')/1000   # metros, Y para cima, frente em +Z
def le(f): z=np.load(f'p/{f}.npz'); return ex(z['v']),z['t']
def normais(v,t):
    a,b,c=v[t[:,0]],v[t[:,1]],v[t[:,2]]; fn=np.cross(b-a,c-a); n=np.zeros_like(v); [np.add.at(n,t[:,i],fn) for i in range(3)]; return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
ZN=['cabeca','cervical','peito','dorsal','barriga','lombar','ombro-d','ombro-e','cotovelo-d','cotovelo-e','mao-d','mao-e','anca-d','anca-e','joelho-d','joelho-e','pe-d','pe-e']
osso=[r for r in R if r[2]=='osso']
pv,pi=[],[]
for i,r in enumerate(osso):
    v,_=le(r[0]); pv.append(v); pi.append(np.full(len(v),i))
pv=np.concatenate(pv); pi=np.concatenate(pi); tb=T(pv)
def zona(v):
    d,k=tb.query(v,workers=-1); nm=[osso[i][1] for i in pi[k]]; out=np.zeros(len(v),int)
    for j,(p,n) in enumerate(zip(v,nm)):
        x,y,z=p; s='d' if x<0 else 'e'; at=z<.055
        if re.search('cervical|atlas|axis|hyoid',n) : q='cervical'
        elif re.search('humerus',n): q='ombro-'+s if y>1.2 else 'cotovelo-'+s
        elif re.search('ulna|radius',n): q='cotovelo-'+s if y>.93 else 'mao-'+s
        elif re.search('finger|thumb|metacarp|scaph|lunat|triq|pisi|trapez|capit|hamat|hand',n): q='mao-'+s
        elif re.search('femur|patella',n): q='anca-'+s if y>.62 else 'joelho-'+s
        elif re.search('tibia|fibula',n): q='joelho-'+s if y>.28 else 'pe-'+s
        elif re.search('toe|metatars|talus|calcan|cuneif|cuboid|navicular|foot',n): q='pe-'+s
        elif re.search('clavicle',n): q='ombro-'+s if abs(x)>.09 else ('cervical' if y>1.38 else 'peito')
        elif re.search('scapula',n): q='ombro-'+s if abs(x)>.13 or y>1.33 else 'dorsal'
        elif re.search('xiphoid|thoracic|rib$|costal|stern|manub',n): q=('cervical' if y>1.4 and abs(x)<.08 else 'dorsal' if at else 'peito' if y>1.13 else 'barriga')
        elif re.search('lumbar|sacrum|coccyx',n): q='lombar' if at else 'barriga'
        elif 'hip bone' in n: q='anca-'+s if (abs(x)>.085 or at) else 'barriga'
        else: q='cabeca' if y>1.43 or not at else 'cervical'
        out[j]=ZN.index(q)
    return out
def ao(v,n,mesh,N=48,al=.35):
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    g=np.random.default_rng(1); r=RayMeshIntersector(mesh); acc=np.zeros(len(v))
    for i in range(N):
        d=g.normal(size=v.shape); d/=np.linalg.norm(d,axis=1,keepdims=True); d+=n*1.001; d/=np.linalg.norm(d,axis=1,keepdims=True)
        o=v+n*.0012; idx,ray=r.intersects_id(o,d,multiple_hits=False,return_locations=False)[:2] if False else (None,None)
        h=r.intersects_first(o,d); hit=h>=0
        if hit.any():
            c=mesh.triangles_center[h[hit]]; dist=np.linalg.norm(c-o[hit],axis=1); acc[np.where(hit)[0]]+=np.clip(1-dist/al,0,1)**.7
    return 1-acc/N
CAM={}
def poe(cam,nome,v,t,n,w,a): CAM.setdefault(cam,[]).append((nome,v,t,n,w,a))
# ---------- pele e calções ----------
q=np.load('pele_alta.npz'); sv,st=q['v'],q['t']; sn=normais(sv,st); z=zona(sv)
A=lambda v,t:(lambda e:S.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(len(v),)*2).tocsr())(trimesh.Trimesh(v,t,process=False).edges_unique)
W=A(sv,st); W.data[:]=1
cl=lambda n:np.concatenate([ex(np.asarray(trimesh.load(D+f+'.stl').vertices)) for f in n])
gd=T(cl(['FMA19618','FMA19617nsn','FMA18247','FMA7211','FMA7212'])).query(sv,workers=-1)[0]
gen=(gd<.021)&(abs(sv[:,0])<.05)&(sv[:,1]<.835)&(sv[:,2]>.0)
for _ in range(3): gen|=(W@gen.astype(float))>0
print('zona tapada',gen.sum(),sv[gen].min(0),sv[gen].max(0))
deg=np.asarray(W.sum(1)).ravel(); L=S.diags(deg)-W; I=np.where(gen)[0]; B=np.where(~gen)[0]
v=sv.copy().astype(float); sol=splu(L[I][:,I].tocsc()).solve(-(L[I][:,B]@v[B])); v[I]=sol
CI,BA=.965,.655
from trimesh.intersections import slice_faces_plane as corta
def parte(v,t,y0,y1):
    if y0 is not None: v,t,_=corta(v,t,np.array([0,1.,0]),np.array([0,y0,0]))
    if y1 is not None: v,t,_=corta(v,t,np.array([0,-1.,0]),np.array([0,y1,0]))
    return v,t
faixa=(v[:,1]>BA-.05)&(v[:,1]<CI+.05); fk=faixa[st].any(1); ft=np.where(fk)[0]
lab=trimesh.graph.connected_component_labels(trimesh.Trimesh(v,st[ft],process=False).face_adjacency,node_count=len(ft)); g=np.bincount(lab); tr=np.zeros(len(st),bool); tr[ft[lab==g.argmax()]]=1
tv=np.zeros(len(v),bool); tv[st[tr]]=1
z[tv&np.isin(z,[ZN.index('mao-d'),ZN.index('cotovelo-d')])]=ZN.index('anca-d'); z[tv&np.isin(z,[ZN.index('mao-e'),ZN.index('cotovelo-e')])]=ZN.index('anca-e')
P_=S.diags(1/deg)@W; w=v.copy(); inn=tv.copy()
for _ in range(45): w[inn]=w[inn]*.4+(P_@w)[inn]*.6
m=trimesh.Trimesh(w,st[tr],process=True); m.fill_holes(); wn=normais(np.asarray(m.vertices),np.asarray(m.faces))
y=m.vertices[:,1]; f=np.clip(np.minimum(CI-y,y-BA)/.014,0,1); m.vertices=m.vertices+wn*(.0036+.0034*f)[:,None]
cv,ct=parte(np.asarray(m.vertices),np.asarray(m.faces),BA,CI); mm=trimesh.Trimesh(cv,ct,process=True); lab=trimesh.graph.connected_component_labels(mm.face_adjacency,node_count=len(mm.faces)); cv,ct=np.asarray(mm.vertices),np.asarray(mm.faces)[lab==np.bincount(lab).argmax()]
u,inv=np.unique(ct,return_inverse=True); cv=cv[u]; ct=inv.reshape(-1,3); cn=normais(cv,ct)
# a pele por baixo dos calções sai, com folga nas bainhas
a,b=parte(v,st[tr],CI-.012,None),parte(v,st[tr],None,BA+.012); V=np.concatenate([v,a[0],b[0]]); F=np.concatenate([st[~tr],a[1]+len(v),b[1]+len(v)+len(a[0])])
mm=trimesh.Trimesh(V,F,process=True); pv2,pt2=np.asarray(mm.vertices),np.asarray(mm.faces); k=T(v).query(pv2,workers=-1)[1]; pn2,pz=normais(v,st)[k],z[k]
np.savez('pele_pronta.npz',v=pv2.astype('f4'),t=pt2,n=pn2,z=pz,cv=cv,ct=ct,cn=cn)
print('pele',len(pt2),'calções',len(ct))
# ---------- juntar tudo por camadas ----------
def un(L):
    V=[];N=[];F=[];W_=[];k=0;info=[]
    for nm,v,t,n,w in L:
        info.append([nm,int(k),len(v)]); V.append(v);N.append(n);F.append(t+k);W_.append(np.broadcast_to(w,len(v)));k+=len(v)
    return np.concatenate(V).astype('f4'),np.concatenate(N).astype('f4'),np.concatenate(F).astype('u4'),np.concatenate(W_).astype('i4'),info
def peca(f): v,t=le(f); return v,t,normais(v,t)
e=np.load('pele_alta.npz'); import fast_simplification as fs
ev,et=fs.simplify(e['ev'],e['et'],target_count=9000,agg=4); C={}
# peso w na pele: 0..17 = zona; noutras camadas = número da peça
C['pele']=un([('pele',pv2,pt2,pn2,pz),('orelhas',ev,et,normais(ev,et),0)])
C['cara']=un([(nm,*peca(f),i) for i,(nm,f) in enumerate([('cabelo','FMA70751'),('sobrancelhas','FMA71098'),('olhos','FMA12513')])]+[('calcoes',cv,ct,cn,3)])
for c,ks in(('ossos',('osso','nervo')),('musculos',('musculo',)),('orgaos',('orgao',))):
    L=[r for r in R if r[2] in ks and 'optic' not in r[1]]
    C[c]=un([(r[1],*peca(r[0]),i) for i,r in enumerate(L)])
corpo=trimesh.Trimesh(np.concatenate([C['pele'][0],C['cara'][0]]),np.concatenate([C['pele'][2],C['cara'][2]+len(C['pele'][0])]),process=False)
import struct,os; os.makedirs('raw',exist_ok=True); lo=np.array([-.36,-.03,-.1]); hi=np.array([.36,1.71,.26]); es=float((hi-lo).max())
for c,(v,n,t,w,info) in C.items():
    oc=ao(v,n,corpo if c in('pele','cara') else trimesh.Trimesh(v,t,process=False),40,{'pele':.3,'cara':.3,'ossos':.05,'musculos':.03,'orgaos':.05}[c])
    b=np.zeros((len(v),6),'u2'); b[:,:3]=np.round((v-lo)/es*65535); b[:,3]=w; nn=np.round(n*127).astype('i1'); bb=b.view('u1').reshape(len(v),12); bb[:,8:11]=nn.view('u1'); bb[:,11]=np.round(np.clip(oc,0,1)*255)
    bb.tofile(f'raw/{c}.v'); t.tofile(f'raw/{c}.i')
    P_=[]
    for i,(nm,a,k) in enumerate(info): q=v[a:a+k]; P_.append([nm,*np.round(q.min(0),4).tolist(),*np.round(q.max(0),4).tolist()])
    json.dump({'n':len(v),'i':int(t.size),'lo':lo.tolist(),'es':es,'pecas':P_},open(f'raw/{c}.json','w')); print(c,len(v),len(t),'ao',oc.min().round(2),oc.mean().round(2))
