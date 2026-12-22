import json; from fit import *; from cats import *
o={**json.load(open('ro1.json')),**json.load(open('ro2.json'))}
print('Open Images, no navegador',len(o)); bad=[]
for k,c in enumerate(cs):
    tp=fp=fn=tn=0
    for f,(v,ca) in o.items():
        y=rot(pos[f[:-4]],0)[k]
        if y<0: continue
        h=c in ca
        if h and y: tp+=1
        elif h: fp+=1; bad.append((c,f))
        elif y: fn+=1
        else: tn+=1
    print(f'{c:11} certas {tp}/{tp+fp} = {tp/max(1,tp+fp):.3f}  apanha {tp/max(1,tp+fn):.2f}  erradas em {fp}/{fp+tn}')
d=json.load(open('annotations/instances_val2017.json')); an={c['id'] for c in d['categories'] if c['supercategory']=='animal'}; A={}
for a in d['annotations']:
    if a['category_id'] in an: A[a['image_id']]=max(A.get(a['image_id'],0),a['area'])
r=json.load(open('rc.json')); t=[f for f,(v,ca) in r.items() if 'animais' in ca]; fp=[f for f in t if int(f[:-4]) not in A]; big=[f for f in r if A.get(int(f[:-4]),0)>30000]
print('COCO',len(r),'em animais',len(t),'sem animal anotado',fp,'apanha grandes',sum('animais' in r[f][1] for f in big),len(big))
print('sem categoria',sum(ca==['outras'] for _,ca in o.values())/len(o)); json.dump(bad,open('bad.json','w'))
