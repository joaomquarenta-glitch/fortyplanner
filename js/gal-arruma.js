// Arruma as fotografias que vieram do telemóvel: categorias a partir do que o modelo viu nelas (js/gal-ve.js) e lugares a partir das coordenadas.
// Tudo é feito no aparelho. As terras são do GeoNames (CC BY 4.0), em data/lugares.txt, feito por tools/lugares.js.

// Categorias que a app junta sozinha às que já existem na Fotografia.
export const AUTO = [
  { id: 'praia', name: 'Praia', color: '#00c2b8' }, { id: 'animais', name: 'Animais', color: '#f25cc1' },
  { id: 'cidade', name: 'Cidade e monumentos', color: '#5b7cfa' }, { id: 'desporto', name: 'Desporto', color: '#8bc34a' },
  { id: 'documentos', name: 'Documentos', color: '#b0a8ff' }, { id: 'capturas', name: 'Capturas de ecrã', color: '#6f7a90' }
];

/** Categorias de uma fotografia: `cabecas` vêm de ve/categorias.json e `f.v` é o que o modelo viu nela.
 *  Só entra numa categoria quando a certeza passa o limite medido; na dúvida, fica em «Outras». */
export function categorias(f, casa, cabecas) {
  if (/screenshot|captura/i.test((f.pasta || '') + ' ' + (f.nome || ''))) return ['capturas'];
  const r = f.v && cabecas ? cabecas.map((c) => { let s = c.b; for (let i = 0; i < c.w.length; i++) s += c.w[i] * f.v[i]; return [c.id, s]; }).filter((x) => x[1] >= 0).sort((x, y) => y[1] - x[1]).map((x) => x[0]) : [];
  if (casa && f.la != null && km(casa[0], casa[1], f.la, f.lo) > 100) r.push('viagens');
  return r.length ? r : ['outras'];
}

export function km(a, b, c, d) {
  const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(x)));
}

/** Onde a pessoa vive: a zona com fotografias em mais dias diferentes. Longe dela é viagem. */
export function acharCasa(fotos) {
  const z = new Map();
  for (const f of fotos) { if (f.la == null) continue; const k = Math.round(f.la * 4) + '|' + Math.round(f.lo * 4); if (!z.has(k)) z.set(k, { dias: new Set(), la: 0, lo: 0, n: 0 }); const x = z.get(k); x.dias.add(f.date); x.la += f.la; x.lo += f.lo; x.n++; }
  const [m] = [...z.values()].sort((a, b) => b.dias.size - a.dias.size);
  return m && m.dias.size >= 5 ? [m.la / m.n, m.lo / m.n] : null;
}

let grelha = null;
async function carrega() {
  if (grelha) return grelha;
  const r = await fetch('data/lugares.txt'); if (!r.ok) throw new Error('lugares ' + r.status);
  const g = new Map(); let pais = '';
  for (const l of (await r.text()).split('\n')) {
    if (!l) continue; if (l[0] === '=') { pais = l.slice(1); continue; }
    const [la, lo, p, nome] = l.split('|'); const t = [Number(la), Number(lo), Number(p), nome, pais]; const k = Math.floor(t[0]) + '|' + Math.floor(t[1]);
    if (g.has(k)) g.get(k).push(t); else g.set(k, [t]);
  }
  return (grelha = g);
}
/** Devolve a função que dá [terra, código do país] a umas coordenadas, ou null longe de tudo. */
export async function lugares() {
  const g = await carrega();
  return (la, lo) => {
    const c = [];
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const t of g.get((Math.floor(la) + i) + '|' + (((Math.floor(lo) + j + 540) % 360) - 180)) || []) { const d = km(la, lo, t[0], t[1]); if (d < 80) c.push([d, t]); }
    if (!c.length) return null;
    const perto = c.reduce((a, b) => (b[0] < a[0] ? b : a));
    // Em Portugal cada terra já traz o nome do concelho. Lá fora, a maior cidade até 10 km: um bairro de Paris é Paris.
    const grandes = perto[1][4] === 'PT' ? [] : c.filter((x) => x[0] < 10 && x[1][4] === perto[1][4]);
    const t = grandes.length ? grandes.reduce((a, b) => (b[1][2] > a[1][2] ? b : a))[1] : perto[1];
    return [t[3], t[4]];
  };
}
let nomes; const VOLTA = new Map();
export const pais = (c) => { if (!c) return ''; if (!VOLTA.has(c)) { nomes ||= new Intl.DisplayNames('pt-PT', { type: 'region' }); let n = c; try { n = nomes.of(c); } catch (e) { /* código desconhecido */ } VOLTA.set(c, n); } return VOLTA.get(c); };
