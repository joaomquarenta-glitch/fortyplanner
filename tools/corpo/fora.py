# fica só a superfície de fora da pele (o original é uma casca com o lado de dentro)
import numpy as np,trimesh,fast_simplification as fs,time
from trimesh.ray.ray_pyembree import RayMeshIntersector
D='/tmp/w/bp/BodyParts3D-HEAD/assets/BodyParts3D_data/stl/'
o=trimesh.load(D+'FMA7163.stl'); o.merge_vertices(); V=np.asarray(o.vertices); V=np.stack([V[:,0],V[:,2],-V[:,1]],1)/1000; F=np.asarray(o.faces)
e=trimesh.load(D+'FMA52780.stl'); e.merge_vertices(); ev=np.asarray(e.vertices); ev=np.stack([ev[:,0],ev[:,2],-ev[:,1]],1)/1000; print('orelhas',len(e.faces),ev.min(0),ev.max(0))
m=trimesh.Trimesh(V,F,process=False); r=RayMeshIntersector(m); n=m.face_normals; c=m.triangles_center+n*2e-4; vis=np.zeros(len(F),bool); g=np.random.default_rng(3); t=time.time()
for i in range(26):
    q=np.where(~vis)[0]; d=g.normal(size=(len(q),3)); d/=np.linalg.norm(d,axis=1,keepdims=True); d+=n[q]; d/=np.linalg.norm(d,axis=1,keepdims=True); vis[q]=r.intersects_first(c[q],d)<0
print('visiveis',vis.sum(),len(F),time.time()-t)
vv=np.zeros(len(V),bool); vv[F[vis]]=1
for _ in range(2): k=vv[F].any(1); vv[F[k]]=1
k=vv[F].sum(1)>=3; G=F[k]; s=trimesh.Trimesh(V,G,process=False); lab=trimesh.graph.connected_component_labels(s.face_adjacency,node_count=len(G)); b=np.bincount(lab).argmax(); G=G[lab==b]; u,inv=np.unique(G,return_inverse=True); v=V[u].astype('f4'); f=inv.reshape(-1,3).astype('i4'); print('fora',len(f))
np.savez('pele_alta.npz',v=v,t=f,ev=ev.astype('f4'),et=np.asarray(e.faces,'i4'))
v2,f2=fs.simplify(v,f,target_count=150000,agg=3); print(len(f2)); np.savez('pele_fora.npz',v=v2,t=f2)
