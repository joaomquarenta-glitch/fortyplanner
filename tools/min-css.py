#!/usr/bin/env python3
"""Gera css/app.min.css a partir de css/app.css (tira comentários e espaços). Correr antes de cada publicação."""
import re, pathlib
src = pathlib.Path(__file__).resolve().parent.parent / 'css'
css = (src / 'app.css').read_text(encoding='utf-8')
css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
# protege strings
keep = []
css = re.sub(r'"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'', lambda m: keep.append(m.group(0)) or f'\x00{len(keep)-1}\x00', css)
css = re.sub(r'\s+', ' ', css)
css = re.sub(r'\s*([{};,>~])\s*', r'\1', css)
css = re.sub(r'\s*:\s*(?![^{]*\{)', ':', css)  # só dentro das declarações
css = css.replace(';}', '}')
css = re.sub(r'\x00(\d+)\x00', lambda m: keep[int(m.group(1))], css)
(src / 'app.min.css').write_text(css.strip() + '\n', encoding='utf-8')
print('app.min.css', len(css), 'bytes (era', len((src / 'app.css').read_text(encoding='utf-8')), ')')
