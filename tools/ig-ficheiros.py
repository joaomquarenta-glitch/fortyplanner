#!/usr/bin/env python3
"""Leva as fotos, os vídeos e o plano do Instagram para a app, em privado.

O conteúdo nunca fica neste repositório: vai para o balde privado «planner-projeto»
e para planner_ig_snapshot.projeto, com um bilhete de curta duração.

Variáveis: IG_URL (função planner-instagram), IG_ANON (chave anónima), IG_BILHETE (bilhete).

  1. python3 -I tools/ig-ficheiros.py faltam publicar.json lista.json
     Diz que ficheiros da página mudaram ou são novos (lista.json = resposta de list_files).
  2. python3 -I tools/ig-ficheiros.py casar lista.json pasta/ descargas/
     Copia as descargas para pasta/ com o nome certo, pelo sha256.
  3. python3 -I tools/ig-ficheiros.py enviar publicar.json pasta/ lista.json [--extra extra.json] [--sem-guardar]
     Faz as miniaturas, envia só o que mudou e, no fim, guarda o plano (a app recebe-o sozinha).
"""
import base64
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request

LARGO = 540
TIPOS = {'.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.mov': 'video/quicktime'}


def le(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def lista(p):
    """{nome sem «m/»: {sha256, size}}; aceita a resposta de list_files ou {nome: sha256}."""
    d = le(p)
    if isinstance(d, list):
        d = json.loads(d[0]['text'])
    if 'files' in d:
        return {re.sub('^m/', '', x['path']): {'sha256': x['sha256'], 'size': x.get('size', 0)} for x in d['files'] if x.get('sha256')}
    return {k: {'sha256': v, 'size': 0} for k, v in d.items()}


def pede(corpo):
    r = urllib.request.Request(os.environ['IG_URL'], json.dumps(corpo).encode(), {
        'content-type': 'application/json', 'apikey': os.environ['IG_ANON'],
        'authorization': 'Bearer ' + os.environ['IG_ANON'], 'x-bilhete': os.environ['IG_BILHETE']})
    with urllib.request.urlopen(r, timeout=120) as resp:
        return json.load(resp)


def itens(pub):
    return [x for s in ('hoje', 'plano', 'aprovar', 'destaques') for x in pub.get(s, [])]


def usados(pub):
    out = {}
    for x in itens(pub):
        for v in x.get('ver', []):
            for k in ('f', 'video'):
                if v.get(k):
                    out[v[k]] = 1
        for f in x.get('ficheiros', []):
            out[f] = 1
    return list(out)


def mini(f):
    return 'th/' + re.sub(r'[^\w.-]+', '-', os.path.splitext(f)[0]) + '.jpg'


def fotograma(video, largo, s='0.4'):
    with tempfile.TemporaryDirectory() as t:
        o = t + '/p.jpg'
        for ss in (s, '0'):
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', ss, '-i', video, '-frames:v', '1', '-vf', f"scale='min({largo},iw)':-2", '-q:v', '4', o], check=False)
            if os.path.exists(o):
                with open(o, 'rb') as f:
                    return f.read()
    return None


def reduz(foto, w, h=None):
    from PIL import Image, ImageOps
    im = ImageOps.exif_transpose(Image.open(foto)).convert('RGB')
    im = ImageOps.fit(im, (w, h), Image.LANCZOS) if h else im
    if not h and im.width > w:
        im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    return im


def capa(foto):
    """A imagem leve que acompanha a publicação na agenda (AVIF de 3 a 6 KB, ou JPEG)."""
    im, b = reduz(foto, 220, 275), io.BytesIO()
    try:
        im.save(b, 'AVIF', quality=45)
        t = 'avif'
    except Exception:
        b = io.BytesIO()
        im.save(b, 'JPEG', quality=60)
        t = 'jpeg'
    return f'data:image/{t};base64,' + base64.b64encode(b.getvalue()).decode()


def faz_posts(pub, antes, pasta, extra):
    """As publicações do plano, com o mesmo id de sempre (campo «pag» = nome na página)."""
    por, out = {p.get('pag') or p['id'].removeprefix('proj-'): p for p in antes}, []
    ids = {p['id']: p for p in antes}
    for x in pub.get('plano', []):
        if not x.get('date'):
            continue
        e = extra.get(x['id'], {})
        a = ids.get(e.get('id')) or por.get(x['id']) or {}
        p = {'id': a.get('id') or e.get('id') or 'proj-' + x['id'], 'pag': x['id'], 'date': x['date'], 'time': x.get('time') or '19:30',
             'kind': x.get('kind') or 'Foto', 'pilar': e.get('pilar') or a.get('pilar') or '', 't': x['t'][:1].upper() + x['t'][1:], 'caption': x.get('legenda', '')}
        if x.get('teste'):
            p['teste'] = True
        if x.get('ficheiros'):
            p['ficheiros'] = x['ficheiros']
        elif not x.get('legenda'):
            p['status'] = 'Ideia'  # ainda sem foto nem texto: não deve pedir para publicar
        v = (x.get('ver') or [{}])[0]
        fonte = os.path.join(pasta, v.get('f') or '_')
        if v.get('f') and os.path.exists(fonte):
            p['image'] = capa(fonte)
        elif a.get('image'):
            p['image'] = a['image']
        out.append(p)
    return out


def enviar(pub_f, pasta, lista_f, extra, guardar):
    pub, L, atual = le(pub_f), lista(lista_f), pede({'action': 'ler'})['projeto']
    man = dict(atual.get('ficheiros') or {})
    subir = {}  # nome no balde -> (bytes ou caminho, sha da página)
    falta = []
    for f in usados(pub) + extra.get('ficheiros', []):
        p, h = os.path.join(pasta, f), L.get(f, {}).get('sha256')
        if os.path.exists(p):
            h = h or sha(p)
            if man.get(f, {}).get('h') != h:
                subir[f] = (p, h)
        elif f not in man or (h and man[f].get('h') != h):
            falta.append(f)
    # miniaturas: uma por imagem ou vídeo mostrado
    for x in itens(pub):
        for v in x.get('ver', []):
            f = v.get('f') or v.get('video')
            if not f:
                continue
            v['th'] = mini(f)
            p, h = os.path.join(pasta, f), L.get(f, {}).get('sha256') or f
            if man.get(v['th'], {}).get('h') == h or not os.path.exists(p):
                continue
            if v.get('f'):
                b = io.BytesIO()
                reduz(p, LARGO).save(b, 'JPEG', quality=78, optimize=True, progressive=True)
                subir[v['th']] = (b.getvalue(), h)
            else:
                b = fotograma(p, LARGO)
                if b:
                    subir[v['th']] = (b, h)
    for g in extra.get('efeitos', []):
        for e in g['itens']:
            v, th = f"efeitos/{e['n']}.mp4", f"efeitos/{e['n']}.jpg"
            p = os.path.join(pasta, v)
            if os.path.exists(p):
                h = sha(p)
                if man.get(v, {}).get('h') != h:
                    subir[v] = (p, h)
                if man.get(th, {}).get('h') != h:
                    subir[th] = (fotograma(p, 300, '1'), h)
    nomes = [n for n in subir if subir[n][0]]
    for i in range(0, len(nomes), 40):
        lote = nomes[i:i + 40]
        urls = pede({'action': 'subir', 'nomes': lote})['urls']
        for n in lote:
            dados, h = subir[n]
            if isinstance(dados, str):
                with open(dados, 'rb') as f:
                    dados = f.read()
            r = urllib.request.Request(urls[n], dados, {'content-type': TIPOS.get(os.path.splitext(n)[1].lower(), 'application/octet-stream'), 'cache-control': 'max-age=86400', 'x-upsert': 'true'}, method='PUT')
            with urllib.request.urlopen(r, timeout=300) as resp:
                resp.read()
            man[n] = {'s': len(dados), 'h': h}
        print('enviados', min(i + 40, len(nomes)), 'de', len(nomes), flush=True)
    for x in itens(pub):  # o que não chegou fica marcado, e a app não o oferece
        f = [n for n in x.get('ficheiros', []) if n not in man]
        if f:
            x['falta'] = f
    partes = {'publicar': pub, 'ficheiros': man, 'posts': faz_posts(pub, atual.get('posts') or [], pasta, extra.get('posts', {}))}
    for k in ('docs', 'efeitos', 'pendentes'):
        if k in extra:
            partes[k] = extra[k]
    if falta:
        print('FALTAM', *falta, sep='\n  ')
    igual = all(atual.get(k) == v for k, v in partes.items())
    if guardar and not igual:
        print('guardado', pede({'action': 'guardar', 'partes': partes})['mudou'])
    else:
        print('nada mudou' if igual else 'por guardar')
    return partes


def main(a):
    if a[:1] == ['faltam']:
        pub, L, man = le(a[1]), lista(a[2]), pede({'action': 'ler'})['projeto'].get('ficheiros') or {}
        for f in usados(pub):
            if f not in L:
                print('fora da página:', f)
            elif man.get(f, {}).get('h') != L[f]['sha256']:
                print('m/' + f, L[f]['size'])
    elif a[:1] == ['casar']:
        L, por = lista(a[1]), {}
        for r, _, fs in os.walk(a[3]):
            for f in fs:
                p = os.path.join(r, f)
                por.setdefault(os.path.getsize(p), []).append(p)
        for n, x in L.items():
            for p in por.get(x['size'], []):
                if sha(p) == x['sha256'] and '..' not in n:
                    o = os.path.join(a[2], n)
                    os.makedirs(os.path.dirname(o) or '.', exist_ok=True)
                    shutil.copy(p, o)
                    print('ok', n)
                    break
    elif a[:1] == ['enviar']:
        extra = le(a[a.index('--extra') + 1]) if '--extra' in a else {}
        partes = enviar(a[1], a[2], a[3], extra, '--sem-guardar' not in a)
        if '--saida' in a:
            with open(a[a.index('--saida') + 1], 'w', encoding='utf-8') as f:
                json.dump(partes, f, ensure_ascii=False)
    else:
        sys.exit(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
