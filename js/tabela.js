// Lê tabelas de ficheiros (CSV, Excel .xlsx e as «folhas» .xls que são só HTML) sem bibliotecas.
// Devolve linhas = [[célula, …], …]; os números do Excel vêm como number, o resto como texto.

const HTML = (s) => /<table[\s>]/i.test(s);

// ---------- CSV ----------
export function descodifica(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1252').decode(b); }
}
function corta(txt, sep) {
  const out = []; let row = [], c = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (q) { if (ch === '"') { if (txt[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; continue; }
    if (ch === '"' && !c.trim()) { q = true; c = ''; } else if (ch === sep) { row.push(c.trim()); c = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; row.push(c.trim()); c = ''; out.push(row); row = []; } else c += ch;
  }
  if (c || row.length) { row.push(c.trim()); out.push(row); }
  return out.filter((r) => r.some((x) => x !== ''));
}
export function lerCsv(txt) {
  txt = String(txt).replace(/^\uFEFF/, '');
  const dica = txt.match(/^sep=(.)\r?\n/i); if (dica) txt = txt.slice(dica[0].length);
  // O separador certo é o que dá mais linhas com o mesmo número de colunas.
  let melhor = null, pts = -1;
  for (const s of dica ? [dica[1]] : [';', '\t', ',', '|']) {
    const rows = corta(txt, s); const n = {};
    rows.forEach((r) => { if (r.length > 1) n[r.length] = (n[r.length] || 0) + 1; });
    const [cols, vezes] = Object.entries(n).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0] || [1, 0];
    const p = vezes * Math.min(8, Number(cols));
    if (p > pts) { pts = p; melhor = rows; }
  }
  return melhor || [];
}

// ---------- Excel ----------
export async function abreZip(buf) {
  const d = new DataView(buf); const b = new Uint8Array(buf); let e = b.length - 22;
  while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('zip');
  const n = d.getUint16(e + 10, true); let p = d.getUint32(e + 16, true); const files = {};
  for (let i = 0; i < n; i++) {
    const metodo = d.getUint16(p + 10, true), tam = d.getUint32(p + 20, true), nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true), off = d.getUint32(p + 42, true);
    files[new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl)).replace(/^\//, '')] = { metodo, tam, off };
    p += 46 + nl + xl + cl;
  }
  return {
    nomes: Object.keys(files),
    async texto(nome) {
      const f = files[nome]; if (!f) return '';
      const ini = f.off + 30 + d.getUint16(f.off + 26, true) + d.getUint16(f.off + 28, true);
      const dados = b.subarray(ini, ini + f.tam);
      if (f.metodo === 0) return new TextDecoder().decode(dados);
      return new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }
  };
}
const nCol = (ref) => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
const tag = (el, nome) => [...el.getElementsByTagNameNS('*', nome)];
async function lerXlsx(buf) {
  const z = await abreZip(buf); const xml = (s) => new DOMParser().parseFromString(s, 'application/xml');
  const ss = await z.texto('xl/sharedStrings.xml');
  // O texto fonético (rPh) não faz parte da célula.
  const strs = ss ? tag(xml(ss), 'si').map((si) => tag(si, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('')) : [];
  const folhas = z.nomes.filter((n) => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  let melhor = [];
  for (const f of folhas) {
    const rows = tag(xml(await z.texto(f)), 'row').map((r) => {
      const out = []; let i = 0;
      for (const c of tag(r, 'c')) {
        const ref = c.getAttribute('r'); if (ref) i = nCol(ref);
        const t = c.getAttribute('t'); const v = tag(c, 'v')[0]?.textContent ?? '';
        out[i++] = t === 's' ? (strs[Number(v)] || '').trim() : t === 'inlineStr' ? tag(c, 't').map((x) => x.textContent).join('').trim() : t === 'str' || t === 'b' || t === 'e' || t === 'd' ? v.trim() : v === '' ? '' : Number(v);
      }
      return Array.from(out, (x) => x ?? '');
    }).filter((r) => r.some((x) => x !== ''));
    if (rows.length > melhor.length) melhor = rows;
  }
  return melhor;
}
function lerHtml(txt) {
  const doc = new DOMParser().parseFromString(txt, 'text/html');
  return [...doc.querySelectorAll('tr')].filter((r) => !r.querySelector('table')).map((r) => [...r.cells].map((c) => c.textContent.replace(/\s+/g, ' ').trim())).filter((r) => r.some((x) => x !== ''));
}

// Erros com texto para mostrar à pessoa.
export async function lerTabela(file) {
  if (file.size > 25e6) throw new Error('O ficheiro é grande demais (mais de 25 MB).');
  const buf = await file.arrayBuffer(); const b = new Uint8Array(buf);
  if (!b.length) throw new Error('O ficheiro está vazio.');
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) throw new Error('Isto é um PDF. Escolhe a opção CSV ou Excel quando descarregares o ficheiro.');
  if (b[0] === 0xd0 && b[1] === 0xcf) throw new Error('Este é um Excel antigo (.xls), que não consigo ler. Descarrega em CSV ou .xlsx, ou abre-o no Excel e guarda como .xlsx.');
  if (b[0] === 0x50 && b[1] === 0x4b) {
    try { return await lerXlsx(buf); } catch (e) { throw new Error('Não consegui abrir este ficheiro Excel. Experimenta em CSV.'); }
  }
  const txt = descodifica(buf);
  return HTML(txt) ? lerHtml(txt) : lerCsv(txt);
}

// ---------- valores ----------
export const semAcentos = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
// «1.234,56», «1,234.56», «-12.5», «12,50 EUR», «(12,50)», «12,50-» → número; senão null.
export function lerNumero(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v ?? '').replace(/[\s\u00a0\u202f€$£']|EUR|USD|GBP/gi, '').replace(/[−–]/g, '-');
  if (!s || !/^[-+(]?[\d.,]*\d[\d.,]*[-+)]?$/.test(s)) return null;
  const neg = /^[-(]|-$/.test(s); s = s.replace(/[-+()]/g, '');
  const v1 = s.lastIndexOf(','), p1 = s.lastIndexOf('.'); const dec = v1 > p1 ? ',' : '.'; const outro = dec === ',' ? '.' : ',';
  s = s.split(outro).join('');
  const partes = s.split(dec);
  // Só um tipo de separador e grupos de três algarismos: são milhares («1.234» ou «1.234.567»).
  if (partes.length > 2 || (partes.length === 2 && (v1 < 0 || p1 < 0) && partes[1].length === 3 && partes[0] !== '0')) s = partes.join(''); else s = partes.join('.');
  const n = Number(s); return Number.isFinite(n) ? (neg ? -n : n) : null;
}
const p2 = (n) => String(n).padStart(2, '0');
const MESES = { jan: 1, fev: 2, feb: 2, mar: 3, abr: 4, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, set: 9, sep: 9, out: 10, oct: 10, nov: 11, dez: 12, dec: 12 };
// Datas em qualquer formato habitual (dia antes do mês) ou número de série do Excel → AAAA-MM-DD.
export function lerData(v) {
  let y, m, d;
  if (typeof v === 'number') { if (v < 20000 || v > 80000) return null; const x = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5); return x.toISOString().slice(0, 10); }
  const s = String(v ?? '').trim(); let r;
  if ((r = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/))) [, y, m, d] = r.map(Number);
  else if ((r = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/))) [, d, m, y] = r.map(Number);
  else if ((r = semAcentos(s).match(/^(\d{1,2})[-/ ](?:de )?([a-z]{3})[a-z]*\.?[-/ ](?:de )?(\d{4}|\d{2})(?!\d)/))) { d = Number(r[1]); m = MESES[r[2]]; y = Number(r[3]); } else return null;
  if (y < 100) y += 2000;
  const x = new Date(Date.UTC(y, m - 1, d));
  if (!m || x.getUTCMonth() !== m - 1 || x.getUTCDate() !== d || y < 1950 || y > 2100) return null;
  return `${y}-${p2(m)}-${p2(d)}`;
}
