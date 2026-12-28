"""Junta os ficheiros de um cenário que se descarrega. Uso: python3 pacote.py cenas/lareira ../../app/cenas
Escreve lareira.zip, sem comprimir (o vídeo e o som já o estão), e diz a linha para PACOTES em Cena.java, onde falta só o commit em que o ficheiro foi publicado."""
import hashlib, pathlib, sys, zipfile
de, para = map(pathlib.Path, sys.argv[1:3]); para.mkdir(parents=True, exist_ok=True); z = para / (de.name + '.zip')
with zipfile.ZipFile(z, 'w', zipfile.ZIP_STORED) as o:
    for f in sorted(de.iterdir()): i = zipfile.ZipInfo(f.name, (2026, 1, 1, 0, 0, 0)); i.external_attr = 0o644 << 16; o.writestr(i, f.read_bytes())
b = z.read_bytes(); print(f'new Pacote("{de.name}", "COMMIT", {len(b)}, "{hashlib.sha256(b).hexdigest()}")')
