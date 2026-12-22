// Código comum da secção Religião: livros da Bíblia, referências, voz, definições e janela de leitura.
import { db } from './db.js';
import { icon } from './icones.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const p2 = (n) => String(n).padStart(2, '0');
export const hojeK = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export const dataTxt = (k, sem = true) => { const [y, m, d] = k.split('-').map(Number); return (sem ? SEMANA[new Date(y, m - 1, d).getDay()] + ', ' : '') + `${d} de ${MESES[m - 1]}`; };
export const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const ler = (k, def) => db.get('settings', 'rel:' + k).then((v) => (v === undefined || v === null ? def : v)).catch(() => def);
export const guarda = (k, v) => db.set('settings', 'rel:' + k, v);
export const apaga = (k) => db.del('settings', 'rel:' + k);

export function toast(t) {
  const e = document.createElement('div'); e.className = 'toast'; e.setAttribute('role', 'status'); e.textContent = t;
  (document.querySelector('dialog[open]:last-of-type') || document.body).appendChild(e);
  requestAnimationFrame(() => e.classList.add('on')); setTimeout(() => { e.classList.remove('on'); setTimeout(() => e.remove(), 300); }, 2600);
}

// ---------- voz: só português de Portugal ----------
export function vozPT() {
  const pt = (window.speechSynthesis?.getVoices?.() || []).filter((v) => /^pt[-_]PT/i.test(v.lang));
  const g = localStorage.getItem('fp-voz-voz');
  return pt.find((v) => v.name === g) || pt.find((v) => /raquel|fernanda|helia|hélia|joana|catarina|inês|female|feminin/i.test(v.name)) || pt[0] || null;
}
let falaN = 0;
export const cala = () => { falaN++; try { speechSynthesis.cancel(); } catch (e) { /* sem voz */ } };
// Lê uma lista de frases; chama passo(i) ao começar cada uma e fim() no fim.
export function fala(frases, { passo, fim, rate = 0.92 } = {}) {
  const v = vozPT(); if (!v) return false;
  cala(); const n = falaN; const l = [].concat(frases).filter(Boolean); let i = 0;
  const diz = () => {
    if (n !== falaN) return;
    if (i >= l.length) { if (fim) fim(); return; }
    if (passo) passo(i);
    const u = new SpeechSynthesisUtterance(l[i]); u.voice = v; u.lang = v.lang; u.rate = rate;
    u.onend = () => { i++; diz(); }; u.onerror = () => { if (n === falaN && fim) fim(); };
    speechSynthesis.speak(u);
  };
  diz(); return true;
}
export const semVoz = () => toast('Este aparelho não tem uma voz de português de Portugal instalada.');

// ---------- livros da Bíblia ----------
export const GRUPOS = ['Pentateuco', 'Livros históricos', 'Livros sapienciais', 'Profetas', 'Evangelhos e Atos', 'Cartas de São Paulo', 'Outras cartas e Apocalipse'];
export const LIVROS = [
['Gn','Génesis',50,0],['Ex','Êxodo',40,0],['Lv','Levítico',27,0],['Nm','Números',36,0],['Dt','Deuteronómio',34,0],
['Js','Josué',24,1],['Jz','Juízes',21,1],['Rt','Rute',4,1],['1Sm','1 Samuel',31,1],['2Sm','2 Samuel',24,1],['1Rs','1 Reis',22,1],['2Rs','2 Reis',25,1],['1Cr','1 Crónicas',29,1],['2Cr','2 Crónicas',36,1],['Esd','Esdras',10,1],['Ne','Neemias',13,1],['Tb','Tobias',14,1],['Jt','Judite',16,1],['Est','Ester',16,1],['1Mac','1 Macabeus',16,1],['2Mac','2 Macabeus',15,1],
['Job','Job',42,2],['Sl','Salmos',150,2],['Pr','Provérbios',31,2],['Ecl','Eclesiastes',12,2],['Ct','Cântico dos Cânticos',8,2],['Sb','Sabedoria',19,2],['Sir','Eclesiástico',51,2],
['Is','Isaías',66,3],['Jr','Jeremias',52,3],['Lm','Lamentações',5,3],['Br','Baruc',6,3],['Ez','Ezequiel',48,3],['Dn','Daniel',14,3],['Os','Oseias',14,3],['Jl','Joel',3,3],['Am','Amós',9,3],['Abd','Abdias',1,3],['Jn','Jonas',4,3],['Mq','Miqueias',7,3],['Na','Naum',3,3],['Hab','Habacuc',3,3],['Sf','Sofonias',3,3],['Ag','Ageu',2,3],['Zc','Zacarias',14,3],['Ml','Malaquias',4,3],
['Mt','São Mateus',28,4],['Mc','São Marcos',16,4],['Lc','São Lucas',24,4],['Jo','São João',21,4],['At','Atos dos Apóstolos',28,4],
['Rm','Romanos',16,5],['1Cor','1 Coríntios',16,5],['2Cor','2 Coríntios',13,5],['Gl','Gálatas',6,5],['Ef','Efésios',6,5],['Fl','Filipenses',4,5],['Cl','Colossenses',4,5],['1Ts','1 Tessalonicenses',5,5],['2Ts','2 Tessalonicenses',3,5],['1Tm','1 Timóteo',6,5],['2Tm','2 Timóteo',4,5],['Tt','Tito',3,5],['Flm','Filémon',1,5],
['Heb','Hebreus',13,6],['Tg','São Tiago',5,6],['1Pe','1 São Pedro',5,6],['2Pe','2 São Pedro',3,6],['1Jo','1 São João',5,6],['2Jo','2 São João',1,6],['3Jo','3 São João',1,6],['Jd','São Judas',1,6],['Ap','Apocalipse',22,6]
];
export const livro = (ab) => { const l = LIVROS.find((x) => x[0] === ab); return l && { ab: l[0], nome: l[1], caps: l[2], grupo: l[3] }; };
const mem = {};
export function carrega(ab) {
  return mem[ab] || (mem[ab] = fetch(`data/biblia/${ab}.json`).then((r) => { if (!r.ok) throw new Error('livro'); return r.json(); }).catch((e) => { delete mem[ab]; throw e; }));
}
// Traz os 73 livros para o aparelho aos poucos: a Bíblia fica disponível sem internet.
let aTrazer = null;
export function trazTudo(prog) {
  if (!aTrazer) {
    aTrazer = (async () => { let n = 0; for (let i = 0; i < LIVROS.length; i += 6) { await Promise.all(LIVROS.slice(i, i + 6).map((l) => carrega(l[0]))); n = Math.min(i + 6, LIVROS.length); aTrazer.n = n; (aTrazer.ouve || []).forEach((f) => f(n)); } return true; })();
    aTrazer.ouve = []; aTrazer.catch(() => { aTrazer = null; });
  }
  if (prog) { aTrazer.ouve.push(prog); prog(aTrazer.n || 0); }
  return aTrazer;
}

// Salmos: a Figueiredo segue a contagem da Vulgata; as Bíblias de hoje, a hebraica. Mostram-se os dois números.
export function salmoOutro(n) {
  if (n <= 8 || n >= 147) return '';
  if (n === 9) return '9 e 10'; if (n === 113) return '114 e 115'; if (n === 114 || n === 115) return '116'; if (n === 146) return '147';
  return String(n + 1);
}
export const capTxt = (ab, c) => (ab === 'Sl' ? `Salmo ${c}${salmoOutro(c) ? ` (${salmoOutro(c)})` : ''}` : `${livro(ab).nome} ${c}`);

// «Jo 6,51-59» ou «Is 2,1-5.7;3,1–4,2» -> { ab, segs: [[c1, v1, c2, v2]] }. «Sir 39|Sir 39,8-14» abre o capítulo inteiro.
export function leRef(ref) {
  const [abre, mostra] = ref.split('|'); const m = abre.match(/^(\S+) (.*)$/); const ab = m[1]; const segs = []; let c = 0;
  for (const parte of m[2].split(';')) {
    let r = parte; const i = parte.indexOf(',');
    if (i < 0) { segs.push([+parte, 1, +parte, 999]); continue; }
    c = +parte.slice(0, i); r = parte.slice(i + 1);
    for (const t of r.split('.')) {
      const x = t.match(/^(\d+)(?:–(\d+),(\d+)|-(\d+))?$/); if (!x) continue;
      if (x[2]) { segs.push([c, +x[1], +x[2], +x[3]]); c = +x[2]; } else segs.push([c, +x[1], c, +(x[4] || x[1])]);
    }
  }
  return { ab, segs, mostra: mostra || abre, inteiro: !!mostra };
}
export function refTxt(ref) {
  const r = leRef(ref); const t = r.mostra;
  if (r.ab !== 'Sl') return t.replace(/,/g, ', ');
  return 'Sl ' + t.slice(3).replace(/(^|;)(\d+),/g, (_, a, n) => `${a}${n}${salmoOutro(+n) ? ` (${salmoOutro(+n)})` : ''}, `);
}
export const nomeRef = (ref) => { const r = leRef(ref); return r.ab === 'Sl' ? 'Salmo' : livro(r.ab).nome; };
export async function textoRef(ref) {
  const r = leRef(ref); const L = await carrega(r.ab); const out = [];
  for (const [c1, v1, c2, v2] of r.segs) for (let c = c1; c <= c2; c++) {
    const vs = L.c[c - 1] || []; const a = c === c1 ? v1 : 1, z = c === c2 ? Math.min(v2, vs.length) : vs.length;
    for (let v = a; v <= z; v++) if (!out.some((o) => o.c === c && o.v === v)) out.push({ c, v, t: vs[v - 1] });
  }
  return { ...r, vs: out };
}
export const versosHtml = (vs) => { let c = 0; return vs.map((x) => { const novo = x.c !== c && vs[0].c !== vs[vs.length - 1].c; c = x.c; return `${novo ? `<span class="rl-capn">Capítulo ${x.c}</span>` : ''}<p class="rl-v"><sup>${x.v}</sup>${esc(x.t)}</p>`; }).join(''); };

export const CREDITO = 'Bíblia Figueiredo, edição <a href="https://tomaele.com.br" target="_blank" rel="noopener">Toma e Lê (tomaele.com.br)</a>. Tradução do Pe. António Pereira de Figueiredo, estabelecida pelo Toma e Lê a partir das edições de 1782, 1828, 1885 e 1950. Licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt" target="_blank" rel="noopener">CC BY 4.0</a>. Texto adaptado aqui ao português de Portugal.';

// ---------- janelas ----------
export function janela(html, cls = '') {
  const d = document.createElement('dialog'); d.className = 'ig-dialog rl-dialog ' + cls;
  d.innerHTML = `<div class="rl-dlg"><button class="rl-x" type="button" aria-label="Fechar">${icon('fechar')}</button>${html}</div>`;
  document.body.appendChild(d);
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('.rl-x')) d.close(); });
  d.addEventListener('close', () => { cala(); d.remove(); });
  d.showModal(); return d;
}
export async function abreRef(ref, titulo = '') {
  const d = janela(`<p class="rl-olho">${esc(titulo || nomeRef(ref))}</p><h2>${esc(refTxt(ref))}</h2><div class="rl-texto" aria-busy="true"><p class="hint">A abrir…</p></div>
    <div class="rl-acoes"><button class="btn ghost small" data-ouve type="button">${icon('som')}Ouvir</button><a class="btn ghost small" data-cap href="#">${icon('livro')}Ler o capítulo</a></div>`);
  const cx = d.querySelector('.rl-texto'); const r0 = leRef(ref);
  d.querySelector('[data-cap]').href = `#/religiao/biblia/${r0.ab}/${r0.segs[0][0]}`;
  d.querySelector('[data-cap]').addEventListener('click', () => d.close());
  try {
    const r = await textoRef(ref);
    cx.innerHTML = (r.inteiro ? '<p class="hint">Neste livro a tradução antiga conta os versículos de outra forma, por isso vês o capítulo inteiro.</p>' : '') + versosHtml(r.vs);
    let a = false; const b = d.querySelector('[data-ouve]');
    b.addEventListener('click', () => {
      if (a) { cala(); a = false; b.innerHTML = icon('som') + 'Ouvir'; return; }
      const ps = [...cx.querySelectorAll('.rl-v')];
      a = fala(r.vs.map((x) => x.t), { passo: (i) => ps.forEach((p, j) => p.classList.toggle('le', i === j)), fim: () => { a = false; b.innerHTML = icon('som') + 'Ouvir'; ps.forEach((p) => p.classList.remove('le')); } });
      if (a) b.innerHTML = icon('pausa') + 'Parar'; else semVoz();
    });
  } catch (e) { cx.innerHTML = '<p>Não foi possível abrir este texto. Verifica a ligação à internet.</p>'; }
  cx.removeAttribute('aria-busy'); return d;
}
