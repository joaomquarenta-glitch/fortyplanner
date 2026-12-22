// Família: juntar pessoas sem as escrever à mão.
// 1) Aniversários do Google Calendar: ficam à espera em planner_entrada (só o dono os lê) e a linha é apagada depois de escolher.
// 2) Contactos do telemóvel: o próprio Android mostra a lista e a app só recebe quem for escolhido.
import { db } from './db.js';
import { icon } from './icones.js';
import { syncApi, syncState } from './sync.js';
import { semAcentos } from './tabela.js';

const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const nomes = (s) => semAcentos(s).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w && !['de', 'da', 'do', 'dos', 'das', 'e'].includes(w));

// A mesma pessoa? Nome igual, ou o nome mais curto (dois nomes, pelo menos) todo dentro do mais comprido.
export function mesma(a, b) {
  const x = nomes(a), y = nomes(b); if (!x.length || !y.length) return false; if (x.join(' ') === y.join(' ')) return true;
  const [c, l] = x.length < y.length ? [x, y] : [y, x]; return c.length > 1 && c.length < l.length && c.every((w) => l.includes(w));
}
function encontra(nome, lista) {
  const igual = lista.filter((c) => nomes(c.name).join(' ') === nomes(nome).join(' ')); if (igual.length) return igual.length === 1 ? igual[0] : null;
  const perto = lista.filter((c) => mesma(c.name, nome)); return perto.length === 1 ? perto[0] : null; // havendo dúvida, não mistura duas pessoas
}

// Junta ou completa. Nunca troca o que a pessoa já escreveu: só preenche o que está vazio.
export async function juntaPessoas(gente) {
  const lista = (await db.all('familia')).map(([, c]) => c).filter((c) => c && c.name); let novos = 0, completados = 0; const agora = new Date().toISOString();
  for (const g of gente) {
    const name = String(g.name || '').trim().slice(0, 80); if (!name) continue; const c = encontra(name, lista);
    if (c) {
      const add = {}; if (!c.phone && g.phone) add.phone = g.phone; if (!c.photo && g.photo) Object.assign(add, { photo: g.photo, mini: !!g.mini }); if (!c.bDay && !c.bMonth && g.bDay && g.bMonth) Object.assign(add, { bDay: g.bDay, bMonth: g.bMonth, notify: c.notify && c.notify !== 'off' ? c.notify : '0' });
      if (Object.keys(add).length) { Object.assign(c, add, { updated: agora }); await db.set('familia', c.id, c); completados++; }
    } else {
      const n = { id: uid(), name, relation: '', phone: g.phone || '', bDay: g.bDay || null, bMonth: g.bMonth || null, bYear: null, notify: '0', notes: '', photo: g.photo || null, mini: !!g.mini, contactoCada: 0, contactoDesde: null, updated: agora };
      await db.set('familia', n.id, n); lista.push(n); novos++;
    }
  }
  return { novos, completados };
}
export const resumo = ({ novos, completados }) => [novos ? `${novos} ${novos === 1 ? 'pessoa nova' : 'pessoas novas'}` : '', completados ? `${completados} ${completados === 1 ? 'completada' : 'completadas'}` : ''].filter(Boolean).join(' e ') || 'Já cá estava tudo';

// ---------- contactos do telemóvel ----------
export const temContactos = () => 'contacts' in navigator && 'ContactsManager' in window;
const telemovel = (ts) => { const xs = [...new Set((ts || []).map((t) => String(t).trim()).filter(Boolean))]; return xs.find((t) => /^(\+351|00351)?9\d{8}$/.test(t.replace(/[^\d+]/g, ''))) || xs[0] || ''; };
// O Android só dá uma miniatura achatada (cerca de 100 px), que fica feia: não entra. As grandes vêm pela app de ajuda (trazFotos).
async function fotoDe(x, reduz) {
  try { const b = x.icon && x.icon[0]; if (!b) return {}; const im = await createImageBitmap(b); const mini = Math.min(im.width, im.height) < 240; im.close(); return mini ? {} : { photo: await reduz(b), mini }; } catch (e) { return {}; }
}
const nomeDe = (x) => (x.name || []).find((n) => n && n.trim()) || '';
async function pede() {
  const pode = await navigator.contacts.getProperties().catch(() => ['name', 'tel']);
  return navigator.contacts.select(['name', 'tel', 'icon'].filter((p) => pode.includes(p)), { multiple: true });
}
export async function escolheContactos(reduz) {
  const xs = await pede(); if (!xs.length) return null; const gente = [];
  for (const x of xs) gente.push({ name: nomeDe(x), phone: telemovel(x.tel), ...await fotoDe(x, reduz) });
  return juntaPessoas(gente);
}
// Completa só quem já está na Família, mesmo que se escolham os contactos todos: os outros não são guardados.
export const porCompletar = (lista) => lista.filter((c) => !c.phone);
export async function completaContactos(reduz) {
  const xs = (await pede()).filter((x) => nomeDe(x)); if (!xs.length) return null;
  const lista = porCompletar((await db.all('familia')).map(([, c]) => c).filter((c) => c && c.name)); const agora = new Date().toISOString(); let fotos = 0, numeros = 0; const usados = new Set();
  const iguais = (c) => xs.filter((x) => nomes(nomeDe(x)).join(' ') === nomes(c.name).join(' '));
  const pares = lista.map((c) => [c, iguais(c)]); pares.forEach(([, l]) => l.forEach((x) => usados.add(x)));
  for (const [c, l] of pares) {
    const perto = l.length ? l : xs.filter((x) => !usados.has(x) && mesma(nomeDe(x), c.name)); const nums = [...new Set(perto.map((x) => telemovel(x.tel)).filter(Boolean).map((t) => t.replace(/[^\d+]/g, '').replace(/^(\+|00)351/, '')))];
    if (!perto.length || nums.length > 1) continue; // havendo dúvida entre duas pessoas, não mistura
    const add = {}; if (!c.phone) { const t = perto.map((x) => telemovel(x.tel)).find(Boolean); if (t) { add.phone = t; numeros++; } }
    if (!c.photo) { const x = perto.find((y) => y.icon && y.icon[0]); const f = x ? await fotoDe(x, reduz) : {}; if (f.photo) { Object.assign(add, f); fotos++; } }
    if (Object.keys(add).length) await db.set('familia', c.id, { ...c, ...add, updated: agora });
  }
  return { fotos, numeros };
}
export const resumoCompleta = ({ fotos, numeros }) => [fotos ? `${fotos} ${fotos === 1 ? 'fotografia' : 'fotografias'}` : '', numeros ? `${numeros} ${numeros === 1 ? 'número' : 'números'}` : ''].filter(Boolean).join(' e ') || 'Não encontrei números para estas pessoas';
export const cartaoCompleta = () => `<div class="card fam-alert fi-card"><span class="fam-alert-icon" aria-hidden="true">${icon('telefone')}</span><div class="fam-alert-text"><b>Juntar números de telemóvel</b><span>Escolhe todos os contactos do telemóvel. Só entra quem já está aqui.</span></div><button class="btn small" id="fi-comp">Juntar</button></div>`;

// ---------- fotografias grandes (app Android em android/fotografias, que as entrega em 127.0.0.1) ----------
export const temApp = () => /Android/i.test(navigator.userAgent);
export const semGrande = (lista) => lista.filter((c) => !c.photo || c.mini);
const APK = 'app/forty-fotografias.apk';
// Com a app já instalada, o botão abre-a; sem ela, o Android recebe o ficheiro para a instalar.
export const ligaApp = () => (localStorage.getItem('fp-fam-app') ? `intent://trazer#Intent;scheme=fortyfotos;package=pt.fortyplanner.fotografias;S.browser_fallback_url=${encodeURIComponent(new URL(APK, location.href.split(/[?#]/)[0]).href)};end` : APK);
const ESTADOS = { vem: ['A trazer as fotografias…', 'Se o Chrome perguntar, toca em «Permitir». Pode demorar meio minuto.'], nao: ['As fotografias não chegaram', 'Toca no botão e, quando o Chrome perguntar, escolhe «Permitir».'] };
export const cartaoFotos = (n, estado) => {
  const [t, s] = ESTADOS[estado] || ['Trazer as fotografias do telemóvel', localStorage.getItem('fp-fam-app') ? `Para ${n === 1 ? 'uma pessoa' : n + ' pessoas'}, em ecrã inteiro.` : 'Só da primeira vez: instala a app de ajuda e toca em «Abrir». O resto é automático.'];
  return `<div class="card fam-alert fi-card fi-fotos"><span class="fam-alert-icon" aria-hidden="true">${icon('foto')}</span><div class="fam-alert-text"><b>${t}</b><span>${s}</span></div>${estado === 'vem' ? '' : `<a class="btn small" id="fi-app" href="${esc(ligaApp())}">Trazer as fotografias</a>`}</div>`;
};
const lista3 = (xs) => { const l = xs.length > 5 ? [...xs.slice(0, 4), `mais ${xs.length - 4} pessoas`] : xs; return (l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' : '') + l[l.length - 1]; };
export const cartaoFeito = ({ fotos, semFoto, soMini }) => {
  const s = [soMini.length ? `O telemóvel só tem a miniatura de ${lista3(soMini)}.` : '', semFoto.length ? `Não encontrei fotografia nos contactos para ${lista3(semFoto)}.` : ''].filter(Boolean).join(' ');
  return `<div class="card fam-alert fi-card"><span class="fam-alert-icon" aria-hidden="true">${icon('foto')}</span><div class="fam-alert-text"><b>${!fotos ? 'Nenhuma fotografia nova' : fotos === 1 ? '1 fotografia juntada' : `${fotos} fotografias juntadas`}</b><span>${esc(s) || 'Toda a gente tem fotografia em ecrã inteiro.'}</span></div><button class="btn ghost small" id="fi-ok">Fechar</button></div>`;
};
const so9 = (t) => String(t || '').replace(/[^\d+]/g, '').replace(/^(\+|00)351/, '');
// Quem é quem: nome igual, nome parecido ou o mesmo número (ex.: «Mãe»). Só fica de fora quando podem ser duas pessoas diferentes.
export function casaContactos(lista, xs) {
  const igual = (x, c) => nomes(x.n).join(' ') === nomes(c.name).join(' '); const usados = new Set(xs.filter((x) => lista.some((c) => igual(x, c)))); const pares = [];
  for (const c of lista) {
    const num = so9(c.phone), comNum = num ? xs.filter((x) => x.t.some((t) => so9(t) === num)) : []; const iguais = xs.filter((x) => igual(x, c));
    let l = iguais; if (!l.length) l = xs.filter((x) => !usados.has(x) && mesma(x.n, c.name)); if (!l.length && comNum.length === 1) l = comNum;
    if (l.length > 1) { const m = l.filter((x) => comNum.includes(x)); if (m.length) l = m; }
    const pessoas = new Set(l.map((x) => x.t.map(so9).sort().join())); const certo = pessoas.size === 1 || (l === iguais && nomes(c.name).length > 1); // o mesmo nome completo, repetido nos contactos, é a mesma pessoa
    pares.push([c, l.length && certo ? l : []]);
  }
  return pares;
}
// A app abre a Família com ?fotos=porta-código. A Família diz de quem quer as fotografias e só recebe essas. Nada sai do telemóvel.
// Troca só miniaturas e espaços vazios: uma fotografia escolhida pela pessoa fica como está.
export async function trazFotos(ligacao) {
  const [porta, codigo] = ligacao.split('-'); localStorage.setItem('fp-fam-app', '1');
  const pede1 = async (q) => { const r = await fetch(`http://127.0.0.1:${porta}/${codigo}/${q}`, { cache: 'no-store', credentials: 'omit', targetAddressSpace: 'loopback' }); if (!r.ok) { localStorage.removeItem('fp-fam-app'); throw new Error(r.status); } return r.json(); }; // app antiga: volta a oferecer a instalação
  try {
    const xs = (await pede1('lista')).filter((x) => x && Number.isInteger(x.i) && typeof x.n === 'string' && Array.isArray(x.t)).map((x) => ({ ...x, t: x.t.map(String) }));
    const pares = casaContactos(semGrande((await db.all('familia')).map(([, c]) => c).filter((c) => c && c.name)), xs); const ids = [...new Set(pares.flatMap(([, l]) => l.map((x) => x.i)))];
    const fs = await pede1('fotos/' + ids.join('-')); const boa = (f) => f && Math.min(f.w, f.h) >= 240 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(f.f);
    const agora = new Date().toISOString(), semFoto = [], semIds = [], soMini = []; let fotos = 0;
    for (const [c, l] of pares) {
      if (!l.length) { semFoto.push(c.name); semIds.push(c.id); continue; } const cand = l.map((x) => ({ x, f: fs.find((f) => f && f.i === x.i) })).filter((k) => boa(k.f)); if (!cand.length) { soMini.push(c.name); continue; }
      const k = cand.reduce((a, b) => (Math.min(b.f.w, b.f.h) > Math.min(a.f.w, a.f.h) ? b : a)); const tel = c.phone ? {} : { phone: telemovel(k.x.t) };
      await db.set('familia', c.id, { ...c, ...tel, photo: k.f.f, mini: false, px: 50, py: 30, updated: agora }); fotos++;
    }
    return { fotos, semFoto, semIds, soMini };
  } catch (e) { return null; }
}

// ---------- aniversários do Google Calendar ----------
let espera = null;
export async function aEspera() {
  if (!syncState().signedIn) return null; if (espera) return espera;
  try { const [l] = (await syncApi('/rest/v1/planner_entrada?select=dados')) || []; const xs = ((l && l.dados && l.dados.anos) || []).filter((x) => x && x.n && x.d >= 1 && x.d <= 31 && x.m >= 1 && x.m <= 12); espera = xs.length ? xs : null; } catch (e) { espera = null; }
  return espera;
}
async function limpa() { espera = null; try { await syncApi('/rest/v1/planner_entrada?dados=not.is.null', { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); } catch (e) { /* sem rede: volta a perguntar mais tarde */ } }

export const cartaoEspera = (n) => `<div class="card fam-alert fi-card"><span class="fam-alert-icon" aria-hidden="true">${icon('calendario')}</span><div class="fam-alert-text"><b>Tens ${n} aniversários no Google Calendar</b><span>Escolhe quem queres ter aqui, com aviso no dia.</span></div><button class="btn small" id="fi-ver">Escolher</button></div>`;

export function openAniversarios(xs, { onDone } = {}) {
  const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog fi-dlg'; d.setAttribute('aria-label', 'Aniversários do Google Calendar');
  const h = new Date(); const ord = (x) => ((x.m * 32 + x.d) - ((h.getMonth() + 1) * 32 + h.getDate()) + 416) % 416; const L = xs.map((x) => ({ ...x, on: x.g !== 2 })).sort((a, b) => ord(a) - ord(b));
  const li = (x) => `<label class="fi-l"><input type="checkbox" data-i="${L.indexOf(x)}" ${x.on ? 'checked' : ''}><b>${esc(x.n)}</b><span>${x.d} ${MES3[x.m - 1]}</span></label>`; const a = L.filter((x) => x.g !== 2), b = L.filter((x) => x.g === 2);
  const grupo = (t, s, l, g) => (l.length ? `<section><div class="fi-h"><div><h3>${t}</h3><p class="hint">${s}</p></div><button type="button" class="btn ghost small" data-g="${g}"></button></div><div class="fi-ls">${l.map(li).join('')}</div></section>` : '');
  d.innerHTML = `<form class="lx-cf"><h2>Quem queres na Família?</h2><div class="fi-corpo">${grupo('Dos teus contactos Google', 'Tira o visto a quem não queres.', a, 1)}${grupo('De um calendário mais antigo', 'Põe o visto em quem ainda queres.', b, 2)}</div>
    <div class="ig-dlg-actions"><button type="button" class="btn ghost" data-nao>Não quero nenhum</button><span class="spacer"></span><button type="button" class="btn ghost" data-fecha>Agora não</button><button type="submit" class="btn"></button></div></form>`;
  document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); const de = (g) => (g === 2 ? b : a);
  const pinta = () => { const n = L.filter((x) => x.on).length; const s = d.querySelector('[type=submit]'); s.textContent = n === 1 ? 'Juntar 1 pessoa' : `Juntar ${n} pessoas`; s.disabled = !n; d.querySelectorAll('[data-g]').forEach((t) => { t.textContent = de(Number(t.dataset.g)).every((x) => x.on) ? 'Nenhum' : 'Todos'; }); };
  d.addEventListener('change', (e) => { if (e.target.dataset.i) { L[e.target.dataset.i].on = e.target.checked; pinta(); } });
  d.addEventListener('click', async (e) => {
    const t = e.target.closest('button'); if (!t) return; if ('fecha' in t.dataset) d.close();
    if (t.dataset.g) { const l = de(Number(t.dataset.g)); const v = !l.every((x) => x.on); l.forEach((x) => { x.on = v; d.querySelector(`[data-i="${L.indexOf(x)}"]`).checked = v; }); pinta(); }
    if ('nao' in t.dataset && confirm('Deixar de mostrar estes aniversários? No Google Calendar continuam iguais.')) { d.close(); await limpa(); onDone?.(null); }
  });
  d.querySelector('form').addEventListener('submit', async (e) => { e.preventDefault(); d.querySelector('[type=submit]').disabled = true; const r = await juntaPessoas(L.filter((x) => x.on).map((x) => ({ name: x.n, bDay: x.d, bMonth: x.m }))); await limpa(); d.close(); onDone?.(r); });
  pinta(); d.showModal();
}
