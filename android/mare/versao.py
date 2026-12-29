#!/usr/bin/env python3
"""Anuncia uma versão do Maré, para o botão «Atualizar» a encontrar.
  python3 -I versao.py junta VELHO.apk NOVO.apk SAIDA.bin     só o que mudou entre os dois
  python3 -I versao.py anuncia NOVO.apk CODIGO NOME COMMIT mare.json [CODIGO_VELHO=ficheiro.bin …]
Com o APK fora da pasta do mare.json só se anuncia o que mudou: poupa 87 MB de histórico por versão.
COMMIT é onde o APK e os .bin já estão publicados: a morada fixa evita apanhar uma cópia antiga."""
import gzip, hashlib, json, os, struct, sys, zipfile

def pedacos(f):
    """{(tamanho, resumo): posição} dos conteúdos grandes de um APK, tal como estão no ficheiro."""
    b = open(f, 'rb').read(); d = {}
    for i in zipfile.ZipFile(f).infolist():
        n, x = struct.unpack('<HH', b[i.header_offset + 26:i.header_offset + 30]); de = i.header_offset + 30 + n + x
        if i.compress_size >= 4096: d.setdefault((i.compress_size, hashlib.sha256(b[de:de + i.compress_size]).digest()), de)
    return b, d

def junta(velho, novo, saida):
    v, dv = pedacos(velho); n, dn = pedacos(novo); partes = []; em = 0
    for (tam, res), de in sorted(dn.items(), key=lambda k: k[1]):
        if (tam, res) not in dv: continue
        if de > em: partes.append((False, em, de - em))
        partes.append((True, dv[(tam, res)], tam)); em = de + tam
    if em < len(n): partes.append((False, em, len(n) - em))
    o = bytearray(struct.pack('>i', len(partes))); feito = bytearray()
    for igual, de, tam in partes:
        o += struct.pack('>?', igual) + (struct.pack('>q', de) if igual else b'') + struct.pack('>q', tam)
        if not igual: o += n[de:de + tam]
        feito += (v if igual else n)[de:de + tam]
    if feito != n: sys.exit('erro: as partes não refazem o APK novo')
    open(saida, 'wb').write(gzip.compress(bytes(o), 9, mtime=0)); print(saida, os.path.getsize(saida), 'bytes')

def anuncia(apk, codigo, nome, commit, saida, *mudou):
    aqui = os.path.abspath(apk).startswith(os.path.dirname(os.path.abspath(saida)) + os.sep)
    if aqui and os.path.getsize(apk) > 99_000_000: sys.exit('erro: o GitHub recusa ficheiros de 100 MB')
    def moradas(f): return [f'https://raw.githubusercontent.com/joaomquarenta-glitch/fortyplanner/{commit}/app/{f}']
    j = {'codigo': int(codigo), 'nome': nome, 'bytes': os.path.getsize(apk), 'sha256': hashlib.sha256(open(apk, 'rb').read()).hexdigest(), 'url': moradas(os.path.basename(apk)) if aqui else [], 'mudou': {}}
    for m in mudou:
        k, f = m.split('=', 1); j['mudou'][k] = {'bytes': os.path.getsize(f), 'url': moradas(os.path.basename(f))}
    # quem salta versões ficava sem caminho: a 1.19 saiu sem o ficheiro da 1.16 e o telemóvel dizia que não chegava inteira
    falta = [k for k in range(14, int(codigo)) if str(k) not in j['mudou']]
    if falta and not j['url']: sys.exit(f'erro: falta o caminho a partir dos códigos {falta}')
    open(saida, 'w').write(json.dumps(j, ensure_ascii=False, indent=1) + '\n')

{'junta': junta, 'anuncia': anuncia}[sys.argv[1]](*sys.argv[2:])
