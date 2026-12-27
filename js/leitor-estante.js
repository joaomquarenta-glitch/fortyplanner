// Leitor dos Livros · o separador «Leitor»: o que se está a ler, abrir ficheiros próprios e procurar clássicos grátis.
// A pesquisa faz-se no aparelho, numa lista de livros do Projeto Gutenberg que são livres em Portugal (data/classicos.json, tools/classicos.py).
// O livro escolhido chega pela função planner-classicos. Ficheiro em 'livros' ficheiro:<id>; página, sublinhados e notas em 'settings' leitor:<id>.
import { db } from './db.js';
import { lastPage } from './livros-extra.js';
import { abreLeitor, erroLivro, chaveFicheiro, chaveEstado } from './leitor.js';
import { abreLivro } from './leitor-livro.js';
import { callFunction } from './sync.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const semA = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const LING = [['pt', 'Português'], ['en', 'Inglês'], ['es', 'Espanhol'], ['fr', 'Francês']];
const MAX = 40e6; // bytes: acima disto, a cópia para o outro aparelho falharia
// Bons para começar: em português primeiro, depois os policiais que deram origem ao género.
const MONTRA = [20574, 40409, 22015, 16425, 31971, 18220, 1661, 2852, 6133, 155, 204, 10476];
const st = { q: '', l: '' };

// ---------- lojas e biblioteca, na ficha de cada livro ----------
export const lojas = (b) => { const q = [b.title, (b.author || '').split(',')[0]].filter(Boolean).join(' ').trim(), e = encodeURIComponent(q); return [['BiblioLED', 'https://aml.biblioled.gov.pt/resources?q=' + encodeURIComponent(b.title || q), 'empréstimo grátis'], ['Wook', 'https://www.wook.pt/pesquisa?keyword=' + e, ''], ['Bertrand', 'https://www.bertrand.pt/pesquisa/' + e.replace(/%20/g, '+'), '']]; };
// o título vai também para a área de transferência: se a loja abrir sem a pesquisa feita, basta colar
document.addEventListener('click', (e) => { const l = e.target.closest?.('[data-lj]'); if (l) navigator.clipboard?.writeText(l.dataset.lj).catch(() => {}); });
export const lojasHtml = (b) => b.ebook ? '' : `<div class="ll-lojas"><span>Procurar em digital</span><div>${lojas(b).map(([n, u, d]) => `<a class="btn ghost small" href="${esc(u)}" target="_blank" rel="noopener" data-lj="${esc(b.title)}"${d ? ` title="${d}"` : ''}>${n}</a>`).join('')}</div></div>`;
export const ficheirosHtml = (b) => b.ebook ? `<button class="btn small" data-ler="${b.id}">${b.status === 'a-ler' && lastPage(b) ? 'Continuar a ler' : 'Ler'}</button>` : '';

// ---------- separador ----------
export function leitorHtml(books, coverHtml) {
  const meus = books.filter((b) => b.ebook).sort((a, b) => (b.status === 'a-ler') - (a.status === 'a-ler') || String(b.updated).localeCompare(String(a.updated))), [p, ...resto] = meus;
  const pc = (b) => b.status === 'lido' ? 100 : b.pages ? Math.min(100, Math.round(lastPage(b) / b.pages * 100)) : 0;
  const agora = p ? `<section class="card ll-agora"><button class="ll-capa" data-ler="${p.id}" aria-label="Ler ${esc(p.title)}"><span class="lv-cover">${coverHtml(p)}</span></button>
      <div><span class="ll-k">${p.status === 'lido' ? 'O último que leste' : 'A ler agora'}</span><h2>${esc(p.title)}</h2><p>${esc(p.author || '')}</p><div class="ll-pr" style="--p:${pc(p)}%"></div><p class="ll-n">${p.status === 'lido' ? 'Lido' : lastPage(p) ? `Página ${lastPage(p)} de ${p.pages} · ${pc(p)}%` : `${p.pages} páginas`}</p><div class="ll-b"><button class="btn" data-ler="${p.id}">${p.status !== 'lido' && lastPage(p) ? 'Continuar a ler' : 'Ler'}</button><button class="btn ghost" data-report="${p.id}">Ficha</button></div></div></section>` : '';
  return `<div class="ll">${agora}${resto.length ? `<section><h2 class="card-title">Os teus livros digitais <span class="lv-count">${meus.length}</span></h2><div class="lv-grid">${resto.map((b) => `<button class="lv-book" data-ler="${b.id}" title="${esc(b.title)}"><span class="lv-cover">${coverHtml(b)}</span><span class="lv-t">${esc(b.title)}</span><span class="lv-a">${esc(b.author || '')}</span>${pc(b) ? `<span class="lx-cardpg" style="--p:${pc(b)}%" aria-label="${pc(b)}% lido"></span>` : ''}</button>`).join('')}</div></section>` : ''}
    <section class="card ll-abrir"><div><h2 class="card-title">Abrir um livro teu</h2><p>EPUB, PDF ou Kindle, desde que não tenha proteção da loja.</p></div><label class="btn">Escolher ficheiro<input type="file" data-ler-fich multiple accept=".epub,.pdf,.mobi,.azw,.azw3,.prc,application/epub+zip,application/pdf,application/x-mobipocket-ebook" hidden></label></section>
    <section class="card ll-cl"><h2 class="card-title">Clássicos grátis</h2><p>Mais de 25 mil livros do Projeto Gutenberg, livres de direitos em Portugal. Tocas num e fica na tua estante.</p>
      <div class="ll-proc"><input class="lv-find" type="search" data-cl-q placeholder="Título ou autor" aria-label="Procurar clássicos" value="${esc(st.q)}"><div class="seg small" role="tablist" aria-label="Língua">${[['', 'Todas'], ...LING].map(([k, n]) => `<button role="tab" data-cl-l="${k}" aria-selected="${st.l === k}">${n}</button>`).join('')}</div></div>
      <div class="ll-lista" data-cl></div></section></div>`;
}

let lista = null;
const catalogo = () => (lista ||= fetch('data/classicos.json').then((r) => { if (!r.ok) throw new Error('lista'); return r.json(); }).then((xs) => xs.map(([id, l, t, a, p]) => ({ id, l, t, a, p, k: semA(t + ' ' + a) }))).catch((e) => { lista = null; throw e; }));
export function acha(xs, q, l) {
  const ks = semA(q).split(' ').filter(Boolean), li = l ? LING.findIndex(([k]) => k === l) : -1, ok = (b) => li < 0 || b.l === li;
  if (!ks.length) { const m = MONTRA.map((id) => xs.find((b) => b.id === id)).filter((b) => b && ok(b)); return m.length > 5 ? m : [...m, ...xs.filter((b) => ok(b) && b.p && !m.includes(b)).slice(0, 12 - m.length)]; }
  return xs.filter((b) => ok(b) && ks.every((w) => (' ' + b.k).includes(' ' + w))).map((b) => ({ b, n: (b.k.startsWith(ks.join(' ')) ? 0 : 2) + (b.l ? 1 : 0) - (b.p ? .5 : 0) - (MONTRA.includes(b.id) ? 3 : 0) })).sort((x, y) => x.n - y.n || x.b.id - y.b.id).map((x) => x.b);
}
export async function pintaClassicos(raiz) {
  const c = raiz.querySelector('[data-cl]'), i = raiz.querySelector('[data-cl-q]'); if (!c) return;
  const poe = async () => {
    let xs; try { xs = await catalogo(); } catch (e) { c.innerHTML = '<p class="hint">Preciso de internet para mostrar a lista.</p>'; return; }
    if (!c.isConnected) return; const tenho = new Set((await db.all('livros')).map(([, v]) => v?.ebook?.gut).filter(Boolean)), r = acha(xs, st.q, st.l);
    c.innerHTML = r.length ? r.slice(0, 40).map((b) => `<button class="ll-li" data-cl-id="${b.id}"><span class="ll-ic" style="--h:${[214, 262, 322, 165][b.l]}" aria-hidden="true">${esc(b.t.replace(/^(O|A|Os|As|The|An|Le|La|Les|El|Los|Las|L['’])\s*(?=\S)/, '').slice(0, 1).toUpperCase())}</span><span><b>${esc(b.t)}</b><em>${esc(b.a)} · ${LING[b.l][1].toLowerCase()}</em></span><i>${tenho.has(b.id) ? 'Ler' : 'Trazer'}</i></button>`).join('') + (r.length > 40 ? `<p class="hint">Há mais ${(r.length - 40).toLocaleString('pt-PT')}. Escreve mais um pouco para os encontrar.</p>` : '') : `<p class="hint">Não encontrei nenhum clássico com esse nome${st.l ? ' nesta língua' : ''}. Os livros recentes não estão aqui, porque ainda têm direitos de autor.</p>`;
  };
  let t = 0; i.addEventListener('input', () => { st.q = i.value; clearTimeout(t); t = setTimeout(poe, 140); });
  raiz.querySelectorAll('[data-cl-l]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); st.l = b.dataset.clL; raiz.querySelectorAll('[data-cl-l]').forEach((x) => x.setAttribute('aria-selected', x === b)); poe(); }));
  poe();
}

// ---------- juntar um livro ----------
async function capaDe(blob) {
  if (!blob) return ''; try { const b = await createImageBitmap(blob), f = Math.min(1, 600 / b.width), c = document.createElement('canvas'); c.width = Math.round(b.width * f); c.height = Math.round(b.height * f); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close(); return c.toDataURL('image/jpeg', .84); } catch (e) { return ''; }
}
export async function juntaLivro(blob, { nome = '', gut = 0, t = '', a = '', lingua = '', p = 0 } = {}) {
  if (blob.size > MAX) throw Object.assign(new Error('grande'), { cod: 'grande' });
  const L = await abreLivro(blob); L.pdf?.fecha(); const agora = new Date().toISOString();
  const titulo = t || L.titulo || nome.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim() || 'Livro sem título', autor = a || L.autor;
  const livros = (await db.all('livros')).filter(([k]) => !String(k).includes(':')).map(([, v]) => v).filter(Boolean);
  // Se o livro já está na estante sem ficheiro, junta-se a esse em vez de criar outro.
  const igual = livros.find((x) => !x.ebook && x.status !== 'lido' && semA(x.title) === semA(titulo) && (!autor || !x.author || semA(x.author).split(' ').at(-1) === semA(autor.split(',')[0]).split(' ').at(-1)));
  const b = igual || { id: uid(), created: agora, title: titulo.slice(0, 200), author: autor.slice(0, 120), series: '', seriesNo: null, hero: '', status: 'por-ler', tags: gut ? ['clássico', ...(p ? ['policial'] : [])] : [], rating: 0, start: null, end: null, cover: '', notes: gut ? 'Texto do Projeto Gutenberg.' : '' };
  Object.assign(b, { ebook: { tipo: L.tipo, lingua: (L.lingua || lingua || '').slice(0, 5), ...(gut ? { gut } : {}) }, format: 'eBook', desejo: false, updated: agora, pages: L.paginas }); if (!b.cover && !gut) b.cover = await capaDe(L.capa); // as capas do Gutenberg são desenhos automáticos: a app procura uma a sério
  await db.set('livros', chaveFicheiro(b.id), { nome, tipo: L.tipo, blob, t: agora }); await db.set('livros', b.id, b); return b;
}
const recado = (e) => e?.cod === 'grande' ? 'Este ficheiro passa dos 40 MB. É demasiado grande para o leitor.' : e?.status === 401 ? 'Para trazer livros, entra primeiro na sincronização.' : e?.cod ? erroLivro(e) : navigator.onLine ? 'Não consegui trazer o livro agora. Tenta daqui a um bocado.' : 'Sem ligação à internet.';
async function traz(id) { const xs = await catalogo(), c = xs.find((x) => x.id === id), r = await callFunction('planner-classicos', { id }, { raw: true }); return juntaLivro(new Blob([await r.arrayBuffer()], { type: 'application/epub+zip' }), { gut: id, t: c?.t, a: c?.a, lingua: LING[c?.l]?.[0], p: c?.p }); }

async function ler(id, eu) {
  const sai = (b, fim) => { if (!b) return; eu.muda(b); if (fim) eu.acabou(b); };
  try { await abreLeitor(id, { aoSair: sai }); } catch (e) {
    const b = eu.livros().find((x) => x.id === id);
    if (e.cod !== 'falta') { eu.toast(recado(e)); return; }
    // O ficheiro ainda não chegou do outro aparelho: um clássico vai-se buscar outra vez.
    if (!b?.ebook?.gut) { eu.toast('O ficheiro ainda não chegou a este aparelho. Espera pela sincronização.'); return; }
    eu.toast('A trazer o livro…');
    try { const r = await callFunction('planner-classicos', { id: b.ebook.gut }, { raw: true }); await db.set('livros', chaveFicheiro(id), { nome: '', tipo: 'epub', blob: new Blob([await r.arrayBuffer()], { type: 'application/epub+zip' }), t: new Date().toISOString() }); await abreLeitor(id, { aoSair: sai }); } catch (er) { eu.toast(recado(er)); }
  }
}
let ocupado = false;
/** Trata dos botões do leitor. Devolve true quando o botão era dele. */
export async function acaoLeitor(b, eu) {
  const d = b.dataset;
  if (d.ler) { ler(d.ler, eu); return true; }
  if ('lerFich' in d) {
    const fs = [...(b.files || [])]; b.value = ''; let ult = null, falhou = '';
    for (const f of fs) { eu.toast(fs.length > 1 ? `A abrir ${fs.indexOf(f) + 1} de ${fs.length}…` : 'A abrir o livro…'); try { ult = await juntaLivro(f, { nome: f.name }); eu.muda(ult); } catch (e) { falhou = recado(e); } }
    if (falhou) eu.toast(falhou); else if (ult && fs.length === 1 && eu.vivo()) ler(ult.id, eu); else if (ult) eu.toast(`${fs.length} livros na estante.`); return true;
  }
  if (d.clId) {
    if (ocupado) return true; const id = Number(d.clId), ja = eu.livros().find((x) => x.ebook?.gut === id); if (ja) { ler(ja.id, eu); return true; }
    ocupado = true; const i = b.querySelector('i'); i.textContent = 'A trazer…'; b.setAttribute('aria-busy', 'true');
    try { const x = await traz(id); if (eu.vivo()) { eu.muda(x); eu.capas(); await ler(x.id, eu); } } catch (e) { eu.toast(recado(e)); i.textContent = 'Trazer'; b.removeAttribute('aria-busy'); } finally { ocupado = false; } return true;
  }
  return false;
}
/** Apaga o livro com o ficheiro, a página e os sublinhados. Corre dentro de comAnular. */
export async function limpaLivro(id) { await db.del('livros', id); if (await db.get('livros', chaveFicheiro(id))) await db.del('livros', chaveFicheiro(id)); if (await db.get('settings', chaveEstado(id))) await db.del('settings', chaveEstado(id)); }
