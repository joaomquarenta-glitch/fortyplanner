#!/usr/bin/env python3
"""Faz data/classicos.json: os livros do Projeto Gutenberg que a app deixa ler no leitor dos Livros.
   python3 -I tools/classicos.py pg_catalog.csv.gz     (o ficheiro vem da função planner-classicos com {"catalogo": true})
Só entram os que são livres em Portugal: todos os autores e tradutores conhecidos e mortos há mais de 70 anos."""
import csv, gzip, io, json, pathlib, re, sys
from datetime import date

csv.field_size_limit(10 ** 9)
LIMITE = date.today().year - 71
LINGUAS = ['pt', 'en', 'es', 'fr']
SEM_CONTA = re.compile(r'\[(Illustrator|Printer|Publisher|Unknown role|Engraver)\]')
FORA = re.compile(r'^(Index of the Project Gutenberg|The Project Gutenberg)', re.I)

def pessoas(a):
    return [p.strip() for p in a.split(';') if p.strip() and not SEM_CONTA.search(p)]
def livre(ps):
    for p in ps:
        if re.match(r'(Anonymous|Unknown)\b', p) and len(ps) > 1: continue
        m = re.findall(r'-\s*(\d{3,4})(\??)(\s*BCE)?', p)
        if not m or (not m[-1][2] and int(m[-1][0]) > LIMITE): return False
    return bool(ps)
def nome(p):
    p = re.sub(r'\s*\[[^\]]*\]', '', p)
    p = re.sub(r',?\s*(active\s*)?\d{3,4}\??(\s*BCE)?\s*-.*$', '', p)
    m = re.search(r'\(([^)]*)\)', p); cheio = m[1] if m else ''
    p = re.sub(r'\s*\([^)]*\)', '', p); x = [y.strip() for y in p.split(',')]
    if len(x) < 2: return x[0]
    proprio = x[1]
    return f'{proprio} {x[0]}'.strip() if proprio else x[0]

saida = []
for r in csv.DictReader(io.TextIOWrapper(gzip.open(sys.argv[1]), 'utf-8')):
    l = r['Language'].split(';')[0].strip()
    if r['Type'] != 'Text' or l not in LINGUAS or FORA.match(r['Title']): continue
    if l in ('en', 'fr') and not re.match(r'P[ANQRSTZ]', r['LoCC']): continue  # só literatura: nas outras línguas entra tudo
    ps = pessoas(r['Authors'])
    if not livre(ps): continue
    t = re.sub(r'\s*\r?\n\s*', ': ', r['Title'].strip(), count=1); t = re.sub(r'\s+', ' ', t)[:110]
    policial = 1 if re.search(r'Detective and mystery|Mystery|Crime|Murder|Thriller', r['Subjects'] + r['Bookshelves']) else 0
    saida.append([int(r['Text#']), LINGUAS.index(l), t, nome(ps[0]), policial])
saida.sort(key=lambda x: (x[1], -x[4], x[0]))
p = pathlib.Path(__file__).resolve().parent.parent / 'data' / 'classicos.json'
p.write_text('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in saida) + '\n]\n', encoding='utf-8')
print(len(saida), 'livros,', p.stat().st_size, 'bytes', {LINGUAS[i]: sum(x[1] == i for x in saida) for i in range(4)}, sum(x[4] for x in saida), 'policiais')
