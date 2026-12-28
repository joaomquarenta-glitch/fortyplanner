// Do editor para um ficheiro: tamanho, formato e, se for para manter, a data e o local da original.
/** Os dados EXIF da original (o segmento APP1 inteiro), com a orientação a «normal». `sitio` = false tira o local. */
export async function exif(f, sitio = true) {
  try {
    const b = new Uint8Array(await f.slice(0, 512 * 1024).arrayBuffer()), v = new DataView(b.buffer); if (v.getUint16(0) !== 0xffd8) return null; let o = 2;
    while (o < b.length - 10 && b[o] === 0xff) {
      const n = v.getUint16(o + 2) + 2; if (b[o + 1] === 0xe1 && v.getUint32(o + 4) === 0x45786966) {
        const s = b.slice(o, o + n), d = new DataView(s.buffer), t = 10, le = d.getUint16(t) === 0x4949, i0 = t + d.getUint32(t + 4, le), q = d.getUint16(i0, le);
        for (let i = 0; i < q; i++) { const e = i0 + 2 + i * 12, tag = d.getUint16(e, le); if (tag === 0x112) d.setUint16(e + 8, 1, le); if (tag === 0x8825 && !sitio) { const g = t + d.getUint32(e + 8, le), m = d.getUint16(g, le); for (let j = 0; j < m; j++) { const p = g + 2 + j * 12, tp = d.getUint16(p + 2, le), z = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8][tp] * d.getUint32(p + 4, le); if (z > 4) { const k = t + d.getUint32(p + 8, le); s.fill(0, k, k + z); } } s.fill(0, g, g + 2 + m * 12); d.setUint32(e + 8, 0, le); d.setUint16(e, 0xea1c, le); d.setUint16(e + 2, 4, le); } }
        d.setUint32(i0 + 2 + q * 12, 0, le); // a miniatura antiga já não corresponde
        return s;
      }
      o += n;
    }
  } catch (e) { /* sem dados */ }
  return null;
}
export async function comExif(jpg, x) { if (!x) return jpg; const c = new Uint8Array(await jpg.slice(0, 4).arrayBuffer()); let o = 2; if (c[2] === 0xff && c[3] === 0xe0) o = 4 + new DataView(await jpg.slice(4, 6).arrayBuffer()).getUint16(0); return new Blob([jpg.slice(0, 2), x, jpg.slice(o)], { type: 'image/jpeg' }); }
export const TIPOS = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
export async function ficheiro(tela, tipo, q, x) { const b = await tela.convertToBlob({ type: TIPOS[tipo], quality: q }); if (!b || b.type !== TIPOS[tipo]) throw new Error('memoria'); return tipo === 'jpg' ? comExif(b, x) : b; }
export function descarrega(b, nome) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
export function reduz(t, max, cs) { const k = Math.min(1, max / Math.max(t.width, t.height)), c = new OffscreenCanvas(Math.max(1, Math.round(t.width * k)), Math.max(1, Math.round(t.height * k))), x = c.getContext('2d', { colorSpace: cs || 'srgb' }); x.imageSmoothingQuality = 'high'; x.drawImage(t, 0, 0, c.width, c.height); return c; }
