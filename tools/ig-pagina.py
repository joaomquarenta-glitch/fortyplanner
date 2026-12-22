#!/usr/bin/env python3
"""Lê a página «Stories do dia» e escreve o que a app precisa em JSON.

Uso: python3 -I tools/ig-pagina.py pagina.html AAAA-MM-DD > publicar.json
A data é o dia da página (serve para saber o ano das datas curtas, como «Sáb 2 jan»).
O resultado é privado: nunca o guardes neste repositório.
"""
import json
import re
import sys
from datetime import date
from html.parser import HTMLParser

SECCOES = ('hoje', 'plano', 'aprovar', 'destaques')
MESES = 'jan fev mar abr mai jun jul ago set out nov dez'.split()
VAZIAS = {'img', 'br', 'meta', 'link', 'input', 'source', 'hr'}


class Pagina(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.sec, self.art, self.dados = None, None, {s: [] for s in SECCOES}
        self.onde, self.txt = None, ''
        self.rotulo = None
        self.titulo_sec = {}

    def handle_starttag(self, tag, a):
        a = dict(a)
        cls = (a.get('class') or '').split()
        if tag == 'section':
            self.sec = a.get('id') if a.get('id') in SECCOES else None
        elif tag == 'article' and self.sec:
            self.art = {'t': '', 'tipo': '', 'desc': [], 'linhas': [], 'legenda': '', 'ver': [], 'guardar': []}
        elif tag == 'br':
            self.txt += '\n'
        elif self.art is None:
            if tag == 'p' and 'secp' in cls and self.sec:
                self._abre('sec', tag)
        elif tag == 'h2':
            self._abre('t', tag)
        elif tag == 'p' and 'type' in cls:
            self._abre('tipo', tag)
        elif tag == 'p':
            self._abre('desc', tag)
        elif tag == 'pre':
            self._abre('legenda', tag)
        elif tag in ('dt', 'dd', 'figcaption', 'h3'):
            self._abre(tag, tag)
        elif tag == 'img' and a.get('src', '').startswith('m/'):
            self.art['ver'].append({'f': a['src'][2:], 'alt': a.get('alt', '')})
        elif tag == 'video':
            src = a.get('src', '')
            self.art['ver'].append({'f': (a.get('poster') or '')[2:], 'video': src[2:]})
        elif tag == 'source' and self.art['ver'] and not self.art['ver'][-1].get('video'):
            self.art['ver'][-1]['video'] = a.get('src', '')[2:]
        elif tag == 'button':
            fs = [f.strip() for f in (a.get('data-files') or a.get('data-file') or '').split(',') if f.strip()]
            if fs:
                self.art['guardar'].append({'fs': fs})
                self._abre('botao', tag)

    def _abre(self, onde, tag):
        self.onde, self.txt, self.fecha = onde, '', tag

    def handle_data(self, d):
        if self.onde:
            self.txt += d

    def handle_endtag(self, tag):
        if self.onde and tag == self.fecha:
            pre = self.onde == 'legenda'
            v = self.txt.strip() if pre else re.sub(r'[ \t\r\f]*\n[ \t\r\f]*', '\n', re.sub(r'[ \t]+', ' ', self.txt)).strip()
            o, self.onde = self.onde, None
            if o == 'sec':
                self.titulo_sec.setdefault(self.sec, v)
            elif o == 'desc':
                if v:
                    self.art['desc'].append(v)
            elif o == 'dt':
                self.rotulo = v
            elif o == 'dd':
                self.art['linhas'].append([self.rotulo or '', v])
            elif o == 'botao':
                self.art['guardar'][-1]['t'] = v
            elif o in ('figcaption', 'h3'):
                if o == 'figcaption' and self.art['ver']:
                    self.art['ver'][-1]['nota'] = v
            elif o == 'legenda' and self.art['legenda']:
                self.art['legenda'] += '\n\n' + v
            else:
                self.art[o] = v
        if tag == 'article' and self.art is not None:
            self.dados[self.sec].append(self.art)
            self.art = None
        elif tag == 'section':
            self.sec = None


def chave(t):
    import unicodedata
    s = unicodedata.normalize('NFD', t.lower()).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')[:48]


def main(ficheiro, dia):
    base = date.fromisoformat(dia)
    p = Pagina()
    p.feed(open(ficheiro, encoding='utf-8').read())
    out = {'dia': dia, 'notas': p.titulo_sec, 'hoje': [], 'plano': [], 'aprovar': [], 'destaques': []}
    for sec in SECCOES:
        for a in p.dados[sec]:
            for l in list(a['linhas']):  # a legenda também pode vir numa linha
                if l[0].lower().startswith('legenda') and not a['legenda']:
                    a['legenda'] = l[1]
                    a['linhas'].remove(l)
            a['desc'] = '\n'.join(a['desc'])
            a['ficheiros'] = [f for g in a['guardar'] for f in g['fs']]
            if sec == 'plano':
                m = re.match(r'\w+ (\d+) (\w{3}),? (\d\d:\d\d) · ([^:]+): (.+)', a['t'])
                if not m:
                    continue
                mes = MESES.index(m[2].lower()) + 1
                ano = base.year + (1 if mes < base.month - 6 else -1 if mes > base.month + 6 else 0)
                f = m[4].strip().lower()
                a.update(date=date(ano, mes, int(m[1])).isoformat(), time=m[3], t=m[5].strip(),
                         kind={'post': 'Foto', 'carrossel': 'Carrossel', 'reel': 'Reel'}.get(f, 'Foto'),
                         teste='reel de teste' in a['tipo'].lower())
            a['id'] = chave(a['t'])
            out[sec].append({k: v for k, v in a.items() if v not in ('', [], None)})
    print(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
