# Lê as malhas originais, solda, simplifica e escreve um .npz por peça
import os,re,sys,numpy as np,trimesh,fast_simplification as fs
from concurrent.futures import ProcessPoolExecutor
D='/tmp/w/bp/BodyParts3D-HEAD/assets/BodyParts3D_data'
n={}
for l in open(D+'/parts_list_e.txt'):
    a=l.rstrip('\n').split('\t')
    if len(a)>1:n[a[0]]=a[1]
F={x[:-4]:n.get(x[:-4],'?') for x in os.listdir(D+'/stl') if x.endswith('.stl')}
osso=re.compile(r'vertebra$|^intervertebral disk|^atlas$|^axis$|sacrum|coccyx|\bbone\b|rib$|costal cartilage|femur|tibia$|fibula$|patella|talus|calcaneus$|humerus|radius$|ulna$|scapula$|clavicle|phalanx|scaphoid|lunate|triquetral|pisiform|trapezium|trapezoid|capitate|hamate|mandible|maxilla|sternum|manubrium|xiphoid|tooth|sesamoid|ethmoid|vomer|nasal concha|hyoid')
orgao=re.compile(r'lung$|^liver$|^stomach$|kidney$|^spleen$|^gallbladder$|colon, nsn|ileum|jejunum|duodenum|urinary bladder|prostate|^thyroid gland|pancreas, nsn|wall of|ventricle$|atrium|aorta|vena cava|trachea|bronchus|esophagus|rectum|appendix|ureter$|pulmonary artery|pulmonary vein')
fora=re.compile(r'penis|testis|epididymis|deferent|pubic hair|gyrus|lobe of thymus|ventricular|cartilages|lateral ventricle|fourth ventricle|third ventricle|papillary|veins of|mucosa')
musc=re.compile(r'muscle|pectoral|deltoid|trapezius|biceps|triceps|brachi|latissimus|oblique|rectus|gluteus|vastus|sartorius|gracilis|adductor|gastrocnemius|soleus|tibialis|fibularis|extensor|flexor|sternocleido|splenius|semi(tend|memb|spin)|serratus|teres|rhomboid|scalenus|levator|longiss|iliocost|multifid|spinalis|platysma|masseter|temporalis|orbicularis|zygomat|frontalis|occipitalis|pectineus|tensor|iliotibial|psoas|iliacus|quadratus|piriformis|supraspin|infraspin|subscap|tendon|linea alba|aponeurosis|anconeus|palmaris|popliteus|sternohyoid|omohyoid|digastric|longus|nasalis|procerus|buccinator|depressor|mentalis|risorius|abductor|opponens|lumbric|interosse|transversus|intercostal|coracobr')
def cam(nm):
    if fora.search(nm): return None
    if nm=='skin': return 'pele'
    if nm in('set of head hairs','set of eyebrows','eyeball'): return 'cara'
    if nm=='spinal cord' or nm=='brain' or 'optic nerve' in nm: return 'nervo'
    if osso.search(nm): return 'osso'
    if orgao.search(nm): return 'orgao'
    if musc.search(nm): return 'musculo'
def alvo(c,nm,k):
    if c=='pele': return 260000
    if c=='osso':
        if 'vertebra' in nm and 'disk' not in nm or nm in('atlas','axis'): return min(k,5200)
        if 'sacrum' in nm: return 8000
        if 'disk' in nm: return min(k,900)
        if 'phalanx' in nm or 'tooth' in nm: return min(k,500)
        if 'rib' in nm: return min(k,1800)
        return min(k,max(1200,int(k*.4)),9000)
    if c=='orgao': return min(k,7000)
    if c=='cara': return min(k,24000 if 'hair' in nm else 5000)
    if c=='nervo': return min(k,3500)
    return min(k,max(360,int(k*.035)),2000)
def um(a):
    f,nm,c=a; m=trimesh.load(f'{D}/stl/{f}.stl'); m.merge_vertices(); k=len(m.faces); v,t=np.asarray(m.vertices,'f4'),np.asarray(m.faces,'i4'); al=alvo(c,nm,k)
    if k>al*1.05: v,t=fs.simplify(v,t,target_count=al,agg=5)
    np.savez(f'/tmp/w/b/p/{f}.npz',v=v,t=t); return f,nm,c,k,len(t),v.min(0).round().tolist(),v.max(0).round().tolist()
if __name__=='__main__':
    os.makedirs('/tmp/w/b/p',exist_ok=True); import json
    L=[(f,nm,cam(nm)) for f,nm in F.items() if cam(nm)]
    with ProcessPoolExecutor() as ex: R=list(ex.map(um,L))
    json.dump(R,open('/tmp/w/b/pecas.json','w'))
    from collections import Counter; C=Counter();T=Counter()
    for r in R:C[r[2]]+=1;T[r[2]]+=r[4]
    print(C,T); print([r for r in R if r[2] in('pele','cara','nervo')]); print('orgao',[r[1] for r in R if r[2]=='orgao']); print('sem',[x for x in F.values() if not cam(x)])
