"""Tira as nuvens finas de uma fotografia do céu para res/raw/sol_nuvens.webp (branco é nuvem); a cor é a da hora, em sol_luz.glsl.
Uso: python3 nuvens.py <fotografia 67222773 do Adobe Stock>. A licença é a gratuita do Adobe Stock."""
import pathlib, sys
import numpy as np
from PIL import Image, ImageFilter
im = Image.open(sys.argv[1]).convert('RGB').filter(ImageFilter.GaussianBlur(4)); a = np.stack([np.asarray(c.convert('F').resize((2048, 1168), Image.LANCZOS)) for c in im.split()], 2)
q = np.log(a[..., 0] + 12) - np.log(a[..., 2] + 12)                       # a nuvem é menos azul do que o céu à volta
base = np.percentile(q, 12, 1); base = np.convolve(np.pad(base, 90, 'edge'), np.ones(181) / 181, 'valid'); q = q - base[:, None]
cima = np.percentile(q, 97, 1); cima = np.convolve(np.pad(cima, 90, 'edge'), np.ones(181) / 181, 'valid'); m0 = np.clip(q / cima[:, None], 0, None)
m = np.tanh(np.clip(m0 - .16, 0, None) * 1.25)
Image.fromarray((m * 255).astype('u1')).save(pathlib.Path(__file__).resolve().parent / 'res/raw/sol_nuvens.webp', quality=82, method=6)
