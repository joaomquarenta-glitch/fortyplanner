// Código QR em SVG, sem bibliotecas (modo byte, correção M, versões 1 a 10: até 213 bytes).
// Serve para as páginas impressas do livro «Heróis» abrirem o vídeo de uma entrevista.
const EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const mul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
// [bytes de correção por bloco, [nº de blocos, bytes de dados], …] para o nível M
const VERS = [null, [10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]], [16, [4, 27]], [18, [4, 31]], [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]], [26, [4, 43], [1, 44]]];
const ALINHA = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const nDados = (v) => VERS[v].slice(1).reduce((s, [n, d]) => s + n * d, 0);

function correcao(dados, n) {
  let g = [1];
  for (let i = 0; i < n; i++) { const r = new Array(g.length + 1).fill(0); g.forEach((c, j) => { r[j] ^= c; r[j + 1] ^= mul(c, EXP[i]); }); g = r; }
  const resto = [...dados, ...new Array(n).fill(0)];
  for (let i = 0; i < dados.length; i++) { const f = resto[i]; if (f) for (let j = 0; j < g.length; j++) resto[i + j] ^= mul(g[j], f); }
  return resto.slice(dados.length);
}

export function qrMatriz(texto) {
  const bytes = [...new TextEncoder().encode(texto)];
  let v = 1;
  while (v <= 10 && bytes.length + (v < 10 ? 2 : 3) > nDados(v)) v++;
  if (v > 10) return null;
  let bits = '0100' + bytes.length.toString(2).padStart(v < 10 ? 8 : 16, '0') + bytes.map((b) => b.toString(2).padStart(8, '0')).join('');
  const cap = nDados(v) * 8;
  bits += '0'.repeat(Math.min(4, cap - bits.length));
  bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, '0');
  const dados = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  for (let i = 0; dados.length < cap / 8; i++) dados.push(i % 2 ? 17 : 236);
  const [nc, ...grupos] = VERS[v]; const blocos = []; let k = 0;
  grupos.forEach(([n, d]) => { for (let i = 0; i < n; i++) { const b = dados.slice(k, k += d); blocos.push([b, correcao(b, nc)]); } });
  const fluxo = [];
  for (let i = 0; i < Math.max(...blocos.map((b) => b[0].length)); i++) blocos.forEach(([d]) => { if (i < d.length) fluxo.push(d[i]); });
  for (let i = 0; i < nc; i++) blocos.forEach(([, c]) => fluxo.push(c[i]));

  const N = 17 + 4 * v; const m = Array.from({ length: N }, () => new Array(N).fill(null));
  const poe = (y, x, on) => { if (y >= 0 && x >= 0 && y < N && x < N) m[y][x] = on ? 1 : 0; };
  [[0, 0], [0, N - 7], [N - 7, 0]].forEach(([y0, x0]) => { for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) poe(y0 + y, x0 + x, x >= 0 && x < 7 && y >= 0 && y < 7 && Math.max(Math.abs(x - 3), Math.abs(y - 3)) !== 2); });
  const al = ALINHA[v];
  al.forEach((cy) => al.forEach((cx) => { if (m[cy][cx] !== null) return; for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) poe(cy + y, cx + x, Math.max(Math.abs(x), Math.abs(y)) !== 1); }));
  for (let i = 8; i < N - 8; i++) { if (m[6][i] === null) m[6][i] = i % 2 ? 0 : 1; if (m[i][6] === null) m[i][6] = i % 2 ? 0 : 1; }
  // Lugares da informação de formato e de versão
  const fmt = (dadosF) => {
    for (let i = 0; i < 15; i++) {
      const b = (dadosF >> i) & 1;
      if (i < 6) m[i][8] = b; else if (i < 8) m[i + 1][8] = b; else m[N - 15 + i][8] = b;
      if (i < 8) m[8][N - 1 - i] = b; else if (i < 9) m[8][7] = b; else m[8][14 - i] = b;
    }
    m[N - 8][8] = 1;
  };
  fmt(0);
  if (v >= 7) { let r = v << 12; for (let i = 17; i > 11; i--) if (r >> i & 1) r ^= 0x1f25 << (i - 12); const inf = v << 12 | r; for (let i = 0; i < 18; i++) { const b = inf >> i & 1, a = Math.floor(i / 3), c = N - 11 + i % 3; m[a][c] = b; m[c][a] = b; } }
  const fixo = m.map((l) => l.map((c) => c !== null));
  let i = 0, y = N - 1, d = -1;
  for (let x = N - 1; x > 0; x -= 2) {
    if (x === 6) x--;
    for (;;) {
      for (const xx of [x, x - 1]) if (!fixo[y][xx]) { m[y][xx] = i < fluxo.length * 8 ? fluxo[i >> 3] >> (7 - i % 8) & 1 : 0; i++; }
      y += d; if (y < 0 || y >= N) { y -= d; d = -d; break; }
    }
  }
  // Máscara 0 (xadrez): válida para qualquer conteúdo
  for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (!fixo[a][b] && (a + b) % 2 === 0) m[a][b] ^= 1;
  let f = 0, r = f << 10; for (let q = 14; q > 9; q--) if (r >> q & 1) r ^= 0x537 << (q - 10);
  fmt((f << 10 | r) ^ 0x5412);
  return m;
}
export function qrSvg(texto) {
  const m = qrMatriz(texto); if (!m) return '';
  const N = m.length + 8; let d = '';
  m.forEach((l, y) => l.forEach((c, x) => { if (c) d += `M${x + 4} ${y + 4}h1v1h-1z`; }));
  return `<svg viewBox="0 0 ${N} ${N}" role="img" aria-label="Código QR para o vídeo" shape-rendering="crispEdges"><rect width="${N}" height="${N}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
