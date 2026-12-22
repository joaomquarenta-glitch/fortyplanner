import os,io,sys,urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
L=open('oi.txt').read().split(); os.makedirs('oi/test',exist_ok=True); os.makedirs('oi/validation',exist_ok=True)
def f(x):
    o=f'oi/{x}.jpg'
    if os.path.exists(o): return 1
    for _ in range(2):
        try:
            im=Image.open(io.BytesIO(urllib.request.urlopen(f'https://open-images-dataset.s3.amazonaws.com/{x}.jpg',timeout=20).read())); im.draft('RGB',(800,800)); im=im.convert('RGB'); im.thumbnail((640,640)); im.save(o+'.t','JPEG',quality=88); os.rename(o+'.t',o); return 1
        except Exception: pass
    return 0
with ThreadPoolExecutor(48) as ex: r=list(ex.map(f,L))
print(sum(r),len(r))
