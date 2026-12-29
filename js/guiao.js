// O guião e a filmagem: escrever, dividir em planos, marcar o dia, desenhar a planta e juntar ideias. Um «filme» guarda tudo isto.
//   gu-texto  formatos, páginas e PDF     gu-planos  planos e dia de rodagem     gu-planta  planta e vista da câmara em 3D
//   gu-quadro  o quadro de ideias         gu-voz  leitura em voz alta e teleponto
// Guarda em db «settings»: `filme:<id>` (tudo menos imagens) e `filme-f:<id>` (cada imagem), por isso vai na cópia de segurança e na sincronização.
import { db } from './db.js';
import { vibra } from './toque.js';
import { descarrega } from './ed-exporta.js';
import * as G from './gu-texto.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const I = { fechar: 'M6 6l12 12M18 6L6 18', desfaz: 'M9 7L4 12l5 5M4.500 12H14a6 6 0 0 1 6 6', refaz: 'M15 7l5 5-5 5M19.500 12H10a6 6 0 0 0-6 6', certo: 'M5 12.500l4.500 4.500L19 7.500', lixo: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', abrir: 'M4 7h6l2 2h8v10H4z', mais: 'M12 5v14M5 12h14', texto: 'M6 3h9l4 4v14H6zM9 10h7M9 14h7M9 18h4', planos: 'M4 8h16v12H4zM4 8l2-4 3 4M9 8l2-4 3 4M14 8l2-4 3 4', dia: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4', planta: 'M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14', quadro: 'M4 4h7v9H4zM14 4h6v6h-6zM14 13h6v7h-6zM4 16h7v4H4z', toca: 'M7 4.500v15l13-7.500z', pausa: 'M6 4.500h4v15H6zM14 4.500h4v15h-4z', pega: 'M8 6h.01M8 12h.01M8 18h.01M16 6h.01M16 12h.01M16 18h.01', camara: 'M3 8h4l2-3h6l2 3h4v11H3zM12 17a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z', olho: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', copia: 'M9 9h11v11H9zM5 15H4V4h11v1', roda: 'M20 12a8 8 0 1 1-3-6.200M20 3v4h-4', seta: 'M5 19L19 5M10 5h9v9', nota: 'M5 4h14v11l-5 5H5zM14 20v-5h5', lista: 'M4 6l1.500 1.500L8 5M11 6h9M4 13l1.500 1.500L8 12M11 13h9M4 19h3M11 19h9', lapis: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', ajusta: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', liga: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1', espelho: 'M12 3v18M9 7L3 17h6zM15 7l6 10h-6z', pes: 'M12 4a2 2 0 1 0 0-.01M12 8v7M8 11h8M12 15l-3 6M12 15l3 6', cor: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z' };
export const ic = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
export const clona = (o) => JSON.parse(JSON.stringify(o)), lim = (v, a, b) => Math.min(b, Math.max(a, v)), plural = (n, a, b) => `${n.toLocaleString('pt-PT')} ${n === 1 ? a : b}`;
const ABAS = [['texto', 'Guião'], ['planos', 'Planos'], ['dia', 'Dia'], ['planta', 'Planta'], ['quadro', 'Quadro']];
const TIPOS = [['cena', 'Cena'], ['acao', 'Ação'], ['pers', 'Personagem'], ['fala', 'Fala'], ['paren', 'Indicação'], ['trans', 'Transição'], ['centro', 'Centrado'], ['nota', 'Nota'], ['parte', 'Parte']], SEGUE = { cena: 'acao', acao: 'acao', pers: 'fala', paren: 'fala', fala: 'acao', trans: 'cena', centro: 'acao', nota: 'acao', parte: 'cena' };
let aberto = null;

/** Arrastar para trocar a ordem. `alca` = onde se pega; no fim chama `fim(ids)`. */
export function ordena(cx, sel, alca, fim) {
  cx.addEventListener('pointerdown', (e) => {
    const h = e.target.closest(alca), it = h?.closest(sel); if (!it || e.button) return; e.preventDefault(); h.setPointerCapture(e.pointerId); vibra('leve'); it.classList.add('leva'); let y0 = e.clientY, y = y0, vai = true; const rola = it.closest('[data-rola]') || cx;
    const anda = () => { it.style.transform = `translateY(${y - y0}px)`; for (const [viz, antes] of [[it.previousElementSibling, 1], [it.nextElementSibling, 0]]) { if (!viz?.matches(sel)) continue; const r = viz.getBoundingClientRect(), m = r.top + r.height / 2, me = it.getBoundingClientRect(); if (antes ? me.top < m : me.bottom > m) { const t = it.offsetTop; antes ? viz.before(it) : viz.after(it); y0 += it.offsetTop - t; it.style.transform = `translateY(${y - y0}px)`; vibra('leve'); break; } } };
    const passo = () => { if (!vai) return; const r = rola.getBoundingClientRect(), v = y < r.top + 60 ? -8 : y > r.bottom - 60 ? 8 : 0; if (v) { const s = rola.scrollTop; rola.scrollTop += v; y0 -= rola.scrollTop - s; anda(); } requestAnimationFrame(passo); }; requestAnimationFrame(passo);
    const mv = (x) => { y = x.clientY; anda(); }, up = () => { vai = false; h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); it.classList.remove('leva'); it.style.transform = ''; fim([...it.parentElement.querySelectorAll(':scope > ' + sel)].map((q) => q.dataset.id), it.parentElement); };
    h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
  });
}

/** Abre o guião. `ficheiros` = guiões para começar. */
export async function abreGuiao({ ficheiros = null, id = null } = {}) {
  if (aberto) return; for (const [i, f] of [['ed-css', 'editor.css'], ['gu-css', 'guiao.css']]) if (!document.getElementById(i)) await new Promise((ok) => { const l = Object.assign(document.createElement('link'), { id: i, rel: 'stylesheet', href: new URL('../css/' + f, import.meta.url).href }); l.onload = l.onerror = ok; document.head.append(l); });
  const d = document.createElement('dialog'); d.className = 'ed gu'; d.setAttribute('aria-label', 'Guião e filmagem'); document.body.append(d); aberto = d;
  d.innerHTML = `<header class="ed-topo"><button data-f="fechar" aria-label="Fechar">${ic('fechar')}</button><button class="gu-nome" data-f="ficha"></button><button data-f="desfaz" aria-label="Desfazer" disabled>${ic('desfaz')}</button><button data-f="refaz" aria-label="Refazer" disabled>${ic('refaz')}</button><button class="ed-guarda" data-f="guardar">Guardar</button></header>
    <main class="gu-meio"></main><nav class="gu-abas" aria-label="Partes do filme">${ABAS.map(([k, n]) => `<button data-aba="${k}">${ic(k)}<span>${n}</span></button>`).join('')}</nav>
    <div class="ed-folha" hidden></div><div class="ed-aviso" role="status" aria-live="polite"></div><input type="file" class="gu-f" hidden>`;
  const $ = (s) => d.querySelector(s), meio = $('.gu-meio'), folha = $('.ed-folha'), escF = $('.gu-f');
  let P = null, aba = 'texto', vista = null, hist = [], hi = -1, gravaT = 0, histT = 0, vivo = true, papel = localStorage.getItem('fp-gu-papel') || 'claro', corpo = +(localStorage.getItem('fp-gu-corpo') || 16); const urls = new Map();
  const aviso = (t, anula) => { const a = $('.ed-aviso'); a.innerHTML = esc(t) + (anula ? ' <button>Anular</button>' : ''); a.classList.toggle('com-b', !!anula); if (anula) a.querySelector('button').onclick = () => { a.classList.remove('on'); vibra('leve'); anula(); }; a.classList.add('on'); clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('on'), anula ? 6500 : 3200); };
  const pede = (accept, varios = false) => new Promise((ok) => { escF.accept = accept; escF.multiple = varios; escF.value = ''; escF.onchange = () => ok([...escF.files]); escF.oncancel = () => ok([]); escF.click(); });
  const abreFolha = (h, liga) => { folha.innerHTML = `<div class="gu-fl" role="dialog" aria-modal="true"><div data-rola>${h}</div></div>`; folha.hidden = false; const f = folha.firstElementChild; f.querySelectorAll('.gu-op .on').forEach((o) => { const g = o.parentElement; g.scrollLeft = o.offsetLeft - g.offsetLeft - g.clientWidth / 2 + o.offsetWidth / 2; }); liga?.(f); f.querySelector('[data-foca]')?.focus(); return f; }, fechaFolha = () => { if (folha.hidden) return; folha.hidden = true; const f = folha.aoFechar; folha.aoFechar = null; folha.innerHTML = ''; f?.(); };
  folha.addEventListener('click', (e) => { if (e.target === folha || e.target.closest('[data-f=fecha]')) fechaFolha(); });

  // ---------- guardar e desfazer ----------
  async function grava() { clearTimeout(gravaT); gravaT = 0; if (!P) return; if (aba === 'texto') vista?.le?.(); P.mexido = Date.now(); await db.set('settings', 'filme:' + P.id, clona(P)).catch(() => aviso('O telemóvel está sem espaço para guardar.')); }
  const botoes = () => { $('[data-f=desfaz]').disabled = hi <= 0; $('[data-f=refaz]').disabled = hi >= hist.length - 1; };
  const nota = () => { clearTimeout(histT); histT = 0; const j = JSON.stringify({ ...P, mexido: 0 }); if (j === hist[hi]) return; hist.length = hi + 1; hist.push(j); if (hist.length > 60) hist.shift(); hi = hist.length - 1; botoes(); };
  /** Alguma coisa mudou. `devagar` junta letras seguidas num só passo do «Desfazer». */
  function marca(devagar = false) { if (devagar) { clearTimeout(histT); histT = setTimeout(nota, 700); } else nota(); clearTimeout(gravaT); gravaT = setTimeout(grava, 800); }
  function anda(passo) { if (histT) { vista?.le?.(); nota(); } const n = hi + passo; if (n < 0 || n >= hist.length) return; hi = n; P = JSON.parse(hist[n]); vista?.sai?.(); vista = null; vibra('leve'); botoes(); titulo(); mostra(aba, true); clearTimeout(gravaT); gravaT = setTimeout(grava, 800); }

  // ---------- imagens do filme ----------
  async function foto(idF) { if (!idF) return ''; if (urls.has(idF)) return urls.get(idF); const b = await db.get('settings', 'filme-f:' + idF).catch(() => null), u = b instanceof Blob ? URL.createObjectURL(b) : ''; if (u) urls.set(idF, u); return u; }
  async function guardaFoto(b, max = 1400) { const im = await createImageBitmap(b, { imageOrientation: 'from-image' }), k = Math.min(1, max / Math.max(im.width, im.height)), c = new OffscreenCanvas(Math.round(im.width * k), Math.round(im.height * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im.close(); const o = await c.convertToBlob({ type: 'image/webp', quality: .84 }), i = G.novoId(); await db.set('settings', 'filme-f:' + i, o); return { id: i, l: c.width, a: c.height }; }
  const enche = (el) => el.querySelectorAll('[data-foto]').forEach(async (q) => { const u = await foto(q.dataset.foto); if (u) q.style.backgroundImage = `url(${u})`; });
  async function jpeg(idF, max = 900) { const b = await db.get('settings', 'filme-f:' + idF).catch(() => null); if (!(b instanceof Blob)) return null; const im = await createImageBitmap(b), k = Math.min(1, max / Math.max(im.width, im.height)), c = new OffscreenCanvas(Math.round(im.width * k), Math.round(im.height * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return { jpg: new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: .85 })).arrayBuffer()), w: c.width, h: c.height }; }

  const x = { d, meio, aviso, pede, abreFolha, fechaFolha, marca, foto, guardaFoto, enche, jpeg, vai: (a) => mostra(a), cenas: () => G.cenas(P.b), get P() { return P; }, get vivo() { return vivo; } };

  // ---------- início ----------
  async function lista() { return (await db.all('settings')).filter(([k]) => String(k).startsWith('filme:')).map(([, v]) => v).sort((a, b) => b.mexido - a.mexido); }
  async function inicio() {
    if (P) { await grava(); vista?.sai?.(); vista = null; } P = null; hist = []; hi = -1; d.classList.remove('com'); d.dataset.aba = ''; const l = await lista(); if (!vivo) return;
    meio.innerHTML = `<div class="gu-ini${l.length ? ' cheio' : ''}" data-rola><h2>Guião</h2>${l.length ? '' : '<p>Escreve a história, divide-a em planos e filma com tudo marcado.</p>'}<div class="gu-dois"><button class="ed-b forte" data-f="novo">${ic('mais')}Novo guião</button><button class="ed-b" data-f="abrir">${ic('abrir')}Abrir ficheiro</button></div>
      ${l.length ? `<ul class="gu-filmes">${l.map((p) => { const c = G.cenas(p.b), n = G.paginas(p.b).n; return `<li><button data-filme="${p.id}"><b>${esc(p.nome || 'Sem título')}</b><span>${[n ? plural(n, 'página', 'páginas') : 'Ainda em branco', c.length ? plural(c.length, 'cena', 'cenas') : '', p.planos.length ? plural(p.planos.length, 'plano', 'planos') : ''].filter(Boolean).join(', ')}</span></button><button data-apaga="${p.id}" aria-label="Apagar ${esc(p.nome || 'guião')}">${ic('lixo')}</button></li>`; }).join('')}</ul>` : ''}<button class="gu-exe" data-f="exemplo">Ver um filme de exemplo</button></div>`;
  }
  const vazio = () => ({ id: G.novoId() + G.novoId(), nome: '', autor: '', contacto: '', b: [{ t: 'cena', x: '', id: G.novoId() }], planos: [], dias: [], plantas: {}, q: { i: [], l: [] }, criado: Date.now(), mexido: Date.now() });
  async function abre(p, a = 'texto') { P = p; for (const k of ['planos', 'dias', 'b']) P[k] ||= []; P.plantas ||= {}; P.q ||= { i: [], l: [] }; d.classList.add('com'); hist = []; hi = -1; nota(); titulo(); await mostra(a, true); }
  async function importa(fs) { let u = null, mal = ''; for (const f of fs) { try { const r = await G.deFicheiro(f); u = { ...vazio(), ...r }; await db.set('settings', 'filme:' + u.id, u); } catch (e) { mal = f.name; } } if (mal) aviso(`Não consegui ler «${mal}».`); if (u) { await abre(u); aviso(`${plural(G.cenas(u.b).length, 'cena lida', 'cenas lidas')}.`); } }
  async function apagaFilme(i) { const p = await db.get('settings', 'filme:' + i); if (!p) return; const fs = [...p.planos.map((q) => q.foto), ...p.q.i.map((q) => q.foto)].filter(Boolean), bl = await Promise.all(fs.map((f) => db.get('settings', 'filme-f:' + f))); await db.del('settings', 'filme:' + i); for (const f of fs) await db.del('settings', 'filme-f:' + f); await inicio(); aviso('Guião apagado.', async () => { await db.set('settings', 'filme:' + i, p); for (let n = 0; n < fs.length; n++) if (bl[n]) await db.set('settings', 'filme-f:' + fs[n], bl[n]); if (!P) inicio(); }); }
  const titulo = () => { $('.gu-nome').textContent = P?.nome || 'Sem título'; };

  // ---------- partes ----------
  async function mostra(a, refaz = false) {
    if (a === aba && !refaz && vista) return; if (vista) { vista.le?.(); vista.sai?.(); } vista = null; aba = a; d.dataset.aba = a; d.querySelectorAll('[data-aba]').forEach((b) => b.setAttribute('aria-current', b.dataset.aba === a)); meio.innerHTML = '';
    const novo = a === 'texto' ? guiao : a === 'planos' || a === 'dia' ? (await import('./gu-planos.js'))[a] : a === 'planta' ? (await import('./gu-planta.js')).planta : (await import('./gu-quadro.js')).quadro; if (!vivo || !P || aba !== a) return; vista = novo(x);
  }

  // ---------- o texto ----------
  function guiao() {
    meio.innerHTML = `<div class="gu-extra ed-seg"><button data-g="cenas"></button><button data-g="vozes">Personagens</button><button data-g="ler">Ouvir</button><button data-g="tele">Teleponto</button><button data-g="aa" aria-label="Aspeto da folha">Aa</button></div>
      <div class="gu-rolo" data-rola><div class="gu-folha" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Texto do guião" lang="pt-PT" spellcheck="true" autocapitalize="sentences"></div></div><div class="gu-tec"><div class="gu-sug ed-seg"></div><div class="gu-tipos ed-seg" role="group" aria-label="Tipo de linha">${TIPOS.map(([k, n]) => `<button data-tipo="${k}">${n}</button>`).join('')}</div></div>`;
    const fl = meio.querySelector('.gu-folha'), sug = meio.querySelector('.gu-sug'), rolo = meio.querySelector('.gu-rolo'); let conta = 0;
    const txt = (el) => { let s = ''; const anda = (n) => { for (const c of n.childNodes) if (c.nodeType === 3) s += c.data; else if (c.tagName === 'BR') s += '\n'; else anda(c); }; anda(el); return s.replace(/\n$/, '').replace(/\u00a0/g, ' '); }, poe = (el, s) => { el.textContent = ''; s.split('\n').forEach((l, i) => { if (i) el.append(document.createElement('br')); if (l) el.append(l); }); if (!s || s.endsWith('\n')) el.append(document.createElement('br')); };
    const cria = (b) => { const e = document.createElement('div'); e.dataset.t = b.t; if (b.t === 'cena') e.dataset.id = b.id || G.novoId(); poe(e, b.x); return e; };
    const veste = () => { fl.classList.toggle('noite', papel === 'escuro'); rolo.classList.toggle('noite', papel === 'escuro'); fl.style.fontSize = corpo + 'px'; };
    const enche = () => { fl.replaceChildren(...(P.b.length ? P.b : [{ t: 'cena', x: '' }]).map(cria)); vazias(); };
    const vazias = () => { const u = fl.children.length === 1 && !txt(fl.firstChild); fl.classList.toggle('nada', u); };
    /** Põe a folha em ordem (o teclado do telemóvel às vezes deixa texto solto) e passa-a para o filme. */
    function le() { const vis = new Set(); for (const n of [...fl.childNodes]) { if (n.nodeType === 3 || n.tagName === 'BR') { if (n.nodeType === 3 && !n.data.trim()) { n.remove(); continue; } const e = document.createElement('div'); e.dataset.t = 'acao'; n.replaceWith(e); e.append(n); } } if (!fl.children.length) fl.append(cria({ t: 'cena', x: '' })); for (const e of fl.children) { e.dataset.t ||= 'acao'; e.removeAttribute('style'); if (e.dataset.t === 'cena') { if (!e.dataset.id || vis.has(e.dataset.id)) e.dataset.id = G.novoId(); vis.add(e.dataset.id); } else delete e.dataset.id; }
      P.b = [...fl.children].map((e) => { const t = e.dataset.t, s = txt(e), b = { t, x: t === 'cena' || t === 'trans' ? s.toLocaleUpperCase('pt-PT') : s }; if (t === 'cena') b.id = e.dataset.id; return b; }); }
    const actual = () => { let n = getSelection().focusNode; if (!n || !fl.contains(n)) return null; if (n === fl) return fl.children[Math.min(getSelection().focusOffset, fl.children.length - 1)]; while (n.parentNode !== fl) n = n.parentNode; return n.nodeType === 1 ? n : null; };
    const cursor = (el, fim = true) => { const r = document.createRange(); r.selectNodeContents(el); r.collapse(!fim); if (fim && el.lastChild?.tagName === 'BR') { r.setStartBefore(el.lastChild); r.collapse(true); } const s = getSelection(); s.removeAllRanges(); s.addRange(r); const q = el.getBoundingClientRect(), k = rolo.getBoundingClientRect(); if (q.bottom > k.bottom - 20) rolo.scrollTop += q.bottom - k.bottom + 60; else if (q.top < k.top + 10) rolo.scrollTop -= k.top - q.top + 60; };
    const muda = (el, t) => { el.dataset.t = t; if (t === 'cena') el.dataset.id ||= G.novoId(); };
    function mudou(dev = true) { le(); vazias(); marca(dev); clearTimeout(conta); conta = setTimeout(contas, 400); barra(); }
    function contas() { const n = G.cenas(P.b, {}).length, p = G.paginas(P.b); const b = meio.querySelector('[data-g=cenas]'); if (b) b.innerHTML = `<b>${n ? plural(n, 'cena', 'cenas') : 'Cenas'}</b>${p.n ? `, ${plural(p.n, 'página', 'páginas')}, ${p.dec < .75 ? 'menos de 1' : Math.round(p.dec)} min` : ''}`; }

    // ---------- sugestões ----------
    function sugere(el) {
      const t = el.dataset.t, s = txt(el), S = s.toLocaleUpperCase('pt-PT'); const nomes = () => { const l = []; for (let e = el.previousElementSibling, n = 0; e && n < 80; e = e.previousElementSibling, n++) if (e.dataset.t === 'pers') { const k = G.nomeLimpo(txt(e)); if (k && !l.includes(k)) l.push(k); } if (l.length > 1) l.unshift(...l.splice(1, 1)); for (const v of G.vozes(P.b)) if (!l.includes(v.n)) l.push(v.n); return l; };
      if (t === 'pers') return nomes().filter((n) => n.startsWith(S.trim()) && n !== S.trim()).slice(0, 8).map((n) => ['pers', n, n]);
      if (t === 'cena') { if (!G.eCena(s + ' ')) return ['INT. ', 'EXT. ', 'INT./EXT. '].filter((k) => k.startsWith(S)).map((k) => ['poe', k, k.trim()]); const c = G.partesCena(s); if (/ - \S/.test(s)) return []; const l = [...new Set(P.b.filter((b) => b.t === 'cena' && b.id !== el.dataset.id).map((b) => G.partesCena(b.x).lugar))].filter((k) => k && k.startsWith(c.lugar) && k !== c.lugar).slice(0, 5).map((k) => ['poe', s.slice(0, s.toLocaleUpperCase('pt-PT').lastIndexOf(c.lugar) < 0 || !c.lugar ? s.length : S.lastIndexOf(c.lugar)).replace(/\s*$/, ' ') + k, k]); return [...l, ...(c.lugar ? ['DIA', 'NOITE', 'MANHÃ', 'FIM DE TARDE'].map((h) => ['hora', s.replace(/\s*-?\s*$/, '') + ' - ' + h, h]) : [])]; }
      if (t === 'acao' && !s) { const a = el.previousElementSibling?.dataset.t; return a === 'fala' || a === 'paren' || a === 'acao' ? nomes().slice(0, 5).map((n) => ['pers', n, n]) : []; }
      if (t === 'trans' && !s) return ['CORTA PARA:', 'FUNDE PARA:', 'FUNDE A NEGRO.'].map((k) => ['hora', k, k]); return [];
    }
    let lst = []; function barra() { const el = actual(); meio.querySelectorAll('[data-tipo]').forEach((b) => b.classList.toggle('on', b.dataset.tipo === el?.dataset.t)); lst = el ? sugere(el) : []; sug.innerHTML = lst.map((l, i) => `<button data-sug="${i}">${esc(l[2])}</button>`).join(''); sug.hidden = !lst.length; const on = meio.querySelector('.gu-tipos .on'); if (on) { const p = on.parentElement; p.scrollLeft = on.offsetLeft - p.offsetLeft - p.clientWidth / 2 + on.offsetWidth / 2; } }
    const novaLinha = (el, t) => { const n = cria({ t, x: '' }); el.after(n); cursor(n); };
    const naoFoge = (e) => { if (e.target.closest('button')) e.preventDefault(); }; sug.addEventListener('pointerdown', naoFoge); sug.addEventListener('mousedown', naoFoge); const tp = meio.querySelector('.gu-tipos'); tp.addEventListener('mousedown', naoFoge);
    sug.addEventListener('click', (e) => { const l = lst[e.target.closest('[data-sug]')?.dataset.sug], el = actual(); if (!l || !el) return; vibra('leve'); if (l[0] === 'pers') { muda(el, 'pers'); poe(el, l[1]); novaLinha(el, 'fala'); } else { poe(el, l[1]); if (l[0] === 'hora') novaLinha(el, SEGUE[el.dataset.t]); else cursor(el); } mudou(false); });
    tp.addEventListener('click', (e) => { const t = e.target.closest('[data-tipo]')?.dataset.tipo; if (!t) return; let el = actual(); if (!el) { el = fl.lastElementChild; fl.focus({ preventScroll: true }); cursor(el); } vibra('leve'); muda(el, t); mudou(false); });

    // ---------- teclas ----------
    fl.addEventListener('beforeinput', (e) => {
      if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') { e.preventDefault(); anda(e.inputType === 'historyUndo' ? -1 : 1); return; } if (/^format/.test(e.inputType)) { e.preventDefault(); return; }
      if (e.inputType === 'insertParagraph') { const el = actual(); if (el && !txt(el) && e.cancelable) { e.preventDefault(); if (el.dataset.t !== 'acao') { muda(el, 'acao'); mudou(false); } } }
    });
    fl.addEventListener('input', (e) => {
      const el = actual(); if (el && e.inputType === 'insertParagraph') { const a = el.previousElementSibling; if (a && !txt(el)) muda(el, SEGUE[a.dataset.t] || 'acao'); if (el.dataset.t === 'cena') el.dataset.id = G.novoId(); mudou(false); return; }
      if (el && !e.isComposing) { const s = txt(el); if (el.dataset.t === 'acao' && /^(int|ext|est|int\.?\/ext)\. ?$/i.test(s)) muda(el, 'cena'); else if (el.dataset.t === 'fala' && s === '(') { muda(el, 'paren'); } }
      mudou();
    });
    fl.addEventListener('keydown', (e) => { const el = actual(); if (e.key === 'Tab') { e.preventDefault(); if (!el) return; const c = ['acao', 'pers', 'cena', 'trans'], i = c.indexOf(el.dataset.t); if (el.dataset.t === 'fala') muda(el, 'paren'); else if (el.dataset.t === 'paren') muda(el, 'fala'); else muda(el, c[(i + (e.shiftKey ? 3 : 1)) % 4]); mudou(false); } else if ((e.ctrlKey || e.metaKey) && /^[1-6]$/.test(e.key) && el) { e.preventDefault(); muda(el, TIPOS[e.key - 1][0]); mudou(false); } });
    fl.addEventListener('paste', (e) => { e.preventDefault(); const s = e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n'); if (!s) return; if (!s.trim().includes('\n')) { document.execCommand('insertText', false, s); return; } const el = actual() || fl.lastElementChild, nv = G.deFountain(s).b.map(cria); if (!nv.length) return; el.after(...nv); if (!txt(el)) el.remove(); cursor(nv[nv.length - 1]); mudou(false); });
    fl.addEventListener('drop', (e) => e.preventDefault());
    const selm = () => { if (actual()) barra(); }; document.addEventListener('selectionchange', selm);
    fl.addEventListener('focus', () => d.classList.add('escreve')); fl.addEventListener('blur', () => d.classList.remove('escreve'));

    // ---------- botões de cima ----------
    meio.querySelector('.gu-extra').addEventListener('click', async (e) => {
      const g = e.target.closest('[data-g]')?.dataset.g; if (!g) return; le();
      if (g === 'cenas') folhaCenas(); else if (g === 'vozes') folhaVozes(); else if (g === 'aa') folhaAa(); else { if (!P.b.some((b) => b.x.trim())) { aviso('Escreve primeiro alguma coisa.'); return; } const v = await import('./gu-voz.js'); fl.blur(); g === 'ler' ? v.ouvir(x, { fl, rolo }) : v.teleponto(x); }
    });
    const irA = (el) => { rolo.scrollTo({ top: el.offsetTop - 24, behavior: 'smooth' }); };
    function folhaCenas() {
      const c = G.cenas(P.b); if (!c.length) { aviso('Ainda não há cenas. Começa por INT. ou EXT.'); return; }
      abreFolha(`<h3>Cenas</h3><ol class="gu-cenas">${c.map((q) => `<li data-id="${q.id}"><button data-ir><b>${q.n}</b><span><i>${esc(q.x)}</i><small>${esc(q.diz || (q.pers.length ? q.pers.join(', ') : 'Ainda sem texto'))}</small></span><em>${G.oitavos(q.l)}</em></button><button class="gu-pega" aria-label="Arrasta para mudar a ordem">${ic('pega')}</button></li>`).join('')}</ol><p class="gu-dica">Os números à direita são a duração em páginas. Uma página é cerca de um minuto.</p>`, (f) => {
        ordena(f, 'li', '.gu-pega', (ids) => { const g = new Map(), ant = []; let k = null; for (const b of P.b) { if (b.t === 'cena' && ids.includes(b.id)) g.set(k = b.id, []); (k ? g.get(k) : ant).push(b); } P.b = [...ant, ...ids.flatMap((i) => g.get(i))]; enche(); marca(); f.querySelectorAll('li [data-ir] > b').forEach((n, i) => { n.textContent = i + 1; }); });
        f.addEventListener('click', (e) => { if (!e.target.closest('[data-ir]')) return; const i = e.target.closest('li').dataset.id; fechaFolha(); irA(fl.querySelector(`[data-id="${i}"]`)); }); });
    }
    function folhaVozes() {
      const v = G.vozes(P.b); if (!v.length) { aviso('Ainda não há personagens com falas.'); return; } const c = G.cenas(P.b), m = v[0].falas, mx = Math.max(...v.map((q) => q.pal), 1);
      abreFolha(`<h3>Personagens</h3><ul class="gu-vozes">${v.map((q) => `<li><b>${esc(q.n)}</b><span>${plural(q.falas, 'fala', 'falas')} em ${plural(c.filter((z) => z.pers.includes(q.n)).length, 'cena', 'cenas')}</span><i><u style="width:${(q.pal / mx * 100).toFixed(1)}%"></u></i><button data-n="${esc(q.n)}">Mudar o nome</button></li>`).join('')}</ul>`, (f) => f.addEventListener('click', (e) => {
        const n = e.target.closest('[data-n]')?.dataset.n; if (!n) return; const li = e.target.closest('li'); li.innerHTML = `<input value="${esc(n)}" maxlength="40" aria-label="Novo nome" autocapitalize="characters"><button class="ed-b forte" data-ok>Mudar</button>`; const i = li.querySelector('input'); i.select(); const ok = () => { const z = i.value.trim().toLocaleUpperCase('pt-PT'); if (z && z !== n) { const tit = (s) => s.toLocaleLowerCase('pt-PT').replace(/(^|[\s-])\p{L}/gu, (q) => q.toLocaleUpperCase('pt-PT')), re = new RegExp(`(?<![\\p{L}\\d])(?:${[n, tit(n)].map((q) => q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}\\d])`, 'gu'); for (const b of P.b) if (b.t === 'pers') { if (G.nomeLimpo(b.x) === n) b.x = z + b.x.slice(b.x.replace(/\s*[(^].*$/, '').length); } else b.x = b.x.replace(re, (q) => (q === n ? z : tit(z))); enche(); marca(); } folhaVozes(); }; li.querySelector('[data-ok]').onclick = ok; i.onkeydown = (k) => { if (k.key === 'Enter') ok(); }; }));
    }
    function folhaAa() { abreFolha(`<h3>Aspeto da folha</h3><div class="gu-dois"><button class="ed-b${papel === 'claro' ? ' forte' : ''}" data-p="claro">Papel branco</button><button class="ed-b${papel === 'escuro' ? ' forte' : ''}" data-p="escuro">Papel escuro</button></div><label class="gu-reg"><span>Tamanho da letra</span><input type="range" min="13" max="24" value="${corpo}"></label>`, (f) => { f.addEventListener('click', (e) => { const p = e.target.closest('[data-p]')?.dataset.p; if (!p) return; papel = p; localStorage.setItem('fp-gu-papel', p); f.querySelectorAll('[data-p]').forEach((b) => b.classList.toggle('forte', b.dataset.p === p)); veste(); }); f.querySelector('input').oninput = (e) => { corpo = +e.target.value; localStorage.setItem('fp-gu-corpo', corpo); veste(); }; }); }
    enche(); veste(); contas(); barra(); return { le, sai: () => { clearTimeout(conta); document.removeEventListener('selectionchange', selm); d.classList.remove('escreve'); } };
  }

  // ---------- ficha e guardar ----------
  function ficha() { vista?.le?.(); abreFolha(`<h3>Ficha do filme</h3><div class="gu-ficha"><label>Título<input name="nome" value="${esc(P.nome)}" maxlength="80" placeholder="Sem título"></label><label>Escrito por<input name="autor" value="${esc(P.autor)}" maxlength="80"></label><label>Contacto (aparece na capa do PDF)<textarea name="contacto" rows="2" maxlength="200">${esc(P.contacto)}</textarea></label></div><button class="ed-b" data-f="todos">Ver todos os guiões</button>`, (f) => f.addEventListener('input', (e) => { P[e.target.name] = e.target.value; titulo(); marca(true); })); }
  function guardar() {
    vista?.le?.(); const nome = (P.nome || 'Guião').replace(/[\\/:*?"<>|]+/g, ' ').trim(), t = P.b.some((b) => b.x.trim());
    abreFolha(`<h3>Guardar no telemóvel</h3><p class="gu-dica">O filme já fica guardado na app a cada mudança. Aqui levas uma cópia para enviar ou imprimir.</p><div class="gu-sai">
      ${[['pdf', 'Guião em PDF', 'Com capa e folhas no formato do cinema', t], ['pdfn', 'Guião em PDF, com as cenas numeradas', 'Para levar para a filmagem', t], ['planos', 'Lista de planos em PDF', 'Com as fotografias de cada plano', P.planos.length], ['dia', 'Folha do dia em PDF', 'Horas, planos e pausas', P.planos.length], ['fdx', 'Final Draft', 'Ficheiro .fdx', t], ['fountain', 'Fountain', 'Ficheiro de texto que as outras apps de guião abrem', t]].map(([k, n, q, ha]) => `<button data-sai="${k}"${ha ? '' : ' disabled'}><b>${n}</b><span>${q}</span></button>`).join('')}</div>`, (f) => f.addEventListener('click', async (e) => {
      const k = e.target.closest('[data-sai]')?.dataset.sai; if (!k) return; vibra('leve'); let b, n; try { if (k === 'pdf' || k === 'pdfn') { b = G.pdfGuiao(P, { numeros: k === 'pdfn' }); n = nome + '.pdf'; } else if (k === 'fdx') { b = new Blob([G.paraFdx(P)], { type: 'application/xml' }); n = nome + '.fdx'; } else if (k === 'fountain') { b = new Blob([G.paraFountain(P)], { type: 'text/plain' }); n = nome + '.fountain'; } else { const m = await import('./gu-planos.js'); b = await (k === 'planos' ? m.pdfPlanos : m.pdfDia)(x); n = `${nome} - ${k === 'planos' ? 'planos' : 'dia'}.pdf`; } descarrega(b, n); fechaFolha(); aviso('Guardado nas transferências.'); } catch (er) { console.warn(er); aviso('Não consegui fazer o ficheiro. Tenta outra vez.'); } }));
  }

  // ---------- comandos ----------
  async function fecha() { if (!folha.hidden) { fechaFolha(); return; } if (P) { await inicio(); return; } sai(); }
  function sai() { if (!vivo) return; vivo = false; vista?.sai?.(); visualViewport?.removeEventListener('resize', cabe); visualViewport?.removeEventListener('scroll', cabe); removeEventListener('pagehide', jaGrava); document.removeEventListener('visibilitychange', jaGrava); urls.forEach((u) => URL.revokeObjectURL(u)); d.close(); d.remove(); aberto = null; }
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; const f = b.dataset.f;
    if (b.dataset.aba) { vibra('leve'); mostra(b.dataset.aba); } else if (b.dataset.filme) { const p = await db.get('settings', 'filme:' + b.dataset.filme); if (p) abre(p); } else if (b.dataset.apaga) apagaFilme(b.dataset.apaga);
    else if (f === 'fechar') fecha(); else if (f === 'desfaz') anda(-1); else if (f === 'refaz') anda(1); else if (f === 'ficha') ficha(); else if (f === 'guardar') guardar(); else if (f === 'novo') { await abre(vazio()); meio.querySelector('.gu-folha')?.focus(); }
    else if (f === 'abrir') importa(await pede('.fountain,.txt,.md,.fdx,.pdf,.docx,.highland,.spmd,text/plain,application/pdf,application/octet-stream,application/vnd.openxmlformats-officedocument.wordprocessingml.document')); else if (f === 'exemplo') abre((await import('./gu-exemplo.js')).exemplo(vazio())); else if (f === 'todos') { fechaFolha(); inicio(); }
  });
  d.addEventListener('cancel', (e) => { e.preventDefault(); fecha(); }); d.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && P && !e.target.closest('input, textarea')) { e.preventDefault(); anda(e.shiftKey ? 1 : -1); } });
  const cabe = () => { const v = visualViewport, t = v && innerHeight - v.height > 120 && v.scale < 1.05; d.classList.toggle('teclado', !!t); d.style.height = t ? v.height + 'px' : ''; d.style.top = t ? v.offsetTop + 'px' : ''; }, jaGrava = () => { if (P && (document.hidden || !vivo)) grava(); };
  visualViewport?.addEventListener('resize', cabe); visualViewport?.addEventListener('scroll', cabe); addEventListener('pagehide', jaGrava); document.addEventListener('visibilitychange', jaGrava);
  d.showModal(); await inicio(); if (ficheiros?.length) await importa(ficheiros); else if (id) { const p = await db.get('settings', 'filme:' + id); if (p) await abre(p); }
  return { d, abre, inicio, sai, mostra, get P() { return P; }, get vista() { return vista; } };
}
