// Widget do ecrã do telemóvel: o dia e o próximo aniversário.
// Quem o desenha é a app Android (android/fotografias, Widget.java). Aqui prepara-se o resumo dos próximos dias, cifrado com uma chave
// só do widget, e guarda-se na conta; a app vai lá buscá-lo. Por isso o widget também muda com o que se escreve no computador.
// Fica de fora tudo o que é reservado: Diário, Saúde e «O meu espaço» nunca aparecem no ecrã do telemóvel.
import { db } from './db.js';
import { loadEventos, eventosDoDia } from './eventos.js';
import { holidays } from './feriados.js';
import { getAspeto, PALETAS } from './aspeto.js';
import { syncApi, syncState, onSyncState } from './sync.js';

const DIAS = 45; // chega para o widget continuar certo mesmo que a app não seja aberta durante semanas
const APK = 'app/forty-fotografias.apk';
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const curto = (s, n = 90) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return [...t].length > n ? [...t].slice(0, n - 1).join('') + '…' : t; };
const b64 = (a) => { let s = ''; const u = new Uint8Array(a); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const b64url = (a) => b64(a).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const deB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const hex = (a) => [...new Uint8Array(a)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha = (s) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));

// ---------- cores ----------
// [fundo em degradê, texto, texto suave, destaque, caixa (ARGB)], a condizer com css/app.css.
const TEMAS = {
  vidro: [['#dbe7fd', '#f1e4f2', '#dcf0ea', '#1d1d1f', '#4b4b52', '#0071e3', '#b8ffffff'], ['#0d1b3e', '#22102e', '#07231f', '#f5f5f7', '#b4b4bc', '#5cacff', '#24ffffff']],
  nuvens: [['#c3b1ec', '#e3c0dc', '#f9d2bb', '#2a2142', '#463a61', '#5b30c0', '#a8fffcff'], ['#17143f', '#41276f', '#64317c', '#f1ecfb', '#c6bbe0', '#cbaaff', '#a82c2364']],
  atelier: [['#f6f2ea', '#f3eee5', '#efe9de', '#1f1f23', '#5d5e66', '#b14f27', '#fffdfaf4'], ['#121317', '#15171d', '#191b22', '#f0eee9', '#a9abb5', '#e58a63', '#ff1f222a']],
  prata: [['#f1f1f3', '#e7e7ea', '#dcdce1', '#17171a', '#55555c', '#3a3a40', '#c8ffffff'], ['#0c0c0e', '#17171a', '#202024', '#f2f2f4', '#a9a9b1', '#d9d9df', '#1fffffff']],
  nexus: [['#03050b', '#0a1730', '#0b2142', '#e9f1ff', '#9fb2d1', '#5aa9ff', '#1f8fbaff']],
  brasa: [['#070708', '#19080c', '#350a14', '#fff4f0', '#c9aeb0', '#ff5a3c', '#1cffffff']]
};
const cores = ([a, b, c, texto, suave, destaque, caixa]) => ({ fundo: [a, b, c], texto, suave, destaque, caixa });
const mistura = (h, n) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - n) + 255 * n).toString(16).padStart(2, '0')).join('');
/** As cores do tema escolhido. Com o modo automático vão as claras e as escuras, e o telemóvel escolhe. */
export function coresDoTema(a = getAspeto()) {
  const t = TEMAS[a.estilo] || TEMAS.vidro, claro = cores(t[0]), escuro = cores(t[t.length - 1]);
  const p = a.paleta && PALETAS.find((x) => x[0] === a.paleta);
  if (p) { claro.destaque = t.length === 1 ? mistura(p[2], .28) : p[2]; escuro.destaque = mistura(p[2], .28); }
  const nuvens = a.estilo === 'nuvens';
  if (a.modo === 'auto' && t.length > 1) return { nuvens, claro, escuro };
  const c = a.modo === 'escuro' ? escuro : claro; return { nuvens, claro: c, escuro: c, ...(a.modo === 'escuro' || t.length === 1 ? { noite: 1 } : { dia: 1 }) };
}

// ---------- o resumo ----------
/** A cara da pessoa num quadrado pequeno, com o mesmo enquadramento da Família. */
async function carinha(c) {
  if (!c.photo || c.mini) return '';
  try {
    const im = new Image(); im.src = c.photo; await im.decode(); const l = Math.min(im.naturalWidth, im.naturalHeight), t = 224; if (!l) return '';
    const x = (im.naturalWidth - l) * (c.px ?? 50) / 100, y = (im.naturalHeight - l) * (c.py ?? 30) / 100;
    const q = Object.assign(document.createElement('canvas'), { width: t, height: t }), g = q.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, x, y, l, l, 0, 0, t, t);
    return q.toDataURL('image/jpeg', .86).split(',')[1] || '';
  } catch (e) { return ''; }
}
const faltam = (c, hoje) => { const de = (y) => new Date(y, c.bMonth - 1, Math.min(c.bDay, new Date(y, c.bMonth, 0).getDate())); let d = de(hoje.getFullYear()); if (d < hoje) d = de(hoje.getFullYear() + 1); return d - hoje; };

export async function resumo(agora = new Date()) {
  const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()), dias = Array.from({ length: DIAS }, (_, i) => keyOf(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + i)));
  // Um erro a ler não pode virar um dia vazio: nesse caso não se envia nada e fica o resumo anterior.
  const [S, fam, trab, eventos] = await Promise.all([db.all('settings').then((l) => new Map(l)), db.all('familia'), db.all('trabalho'), loadEventos()]);
  const opts = { carnaval: S.get('cal-carnaval') !== false, lisboa: S.get('cal-lisboa') !== false }, feriados = {};
  for (const y of new Set(dias.map((k) => +k.slice(0, 4)))) for (const [k, h] of Object.entries(holidays(y, opts))) feriados[k] = h.name;
  const d = {};
  for (const k of dias) {
    const x = {}, e = eventosDoDia(eventos, k).slice(0, 14).map((v) => { const dia = v.allDay || !v.start; return [dia ? '' : v.start, dia ? '' : v.end || '', curto(v.title || 'Evento'), v.color || '']; });
    if (e.length) x.e = e; if (feriados[k]) x.f = curto(feriados[k], 40);
    const top = (S.get('top3:' + k) || []).filter((t) => t && t.t && !t.done).map((t) => curto(t.t)); if (top.length) x.t = top;
    if (e.length || x.f || x.t) d[k] = x;
  }
  const prio = { Alta: 0, 'Média': 1, Baixa: 2 }, fim = dias[DIAS - 1];
  const tarefas = trab.map(([, t]) => t).filter((t) => t && t.title && t.status !== 'done').map((t) => [t.plan || t.due || t.assigned || '', curto(t.title), prio[t.priority] ?? 1]).filter(([k]) => k && k <= fim).sort((a, b) => a[2] - b[2] || a[0].localeCompare(b[0])).slice(0, 80).map(([k, t]) => [k, t]);
  const gente = fam.map(([, c]) => c).filter((c) => c && c.name && c.bDay && c.bMonth).sort((a, b) => faltam(a, hoje) - faltam(b, hoje) || String(a.name).localeCompare(b.name, 'pt')).slice(0, 80);
  const anos = []; for (const [i, c] of gente.entries()) { const f = i < 4 ? await carinha(c) : ''; anos.push({ n: curto(c.name, 40), d: c.bDay, m: c.bMonth, ...(c.bYear ? { a: c.bYear } : {}), ...(f ? { f } : {}) }); }
  return { v: 1, cores: coresDoTema(), dias: d, tarefas, anos };
}

// ---------- a ligação ----------
const cfg = () => db.get('settings', 'widget').catch(() => null);
const pronto = () => { const s = syncState(); return s.signedIn && !!s.last; };
async function cifra(o, k) {
  const chave = await crypto.subtle.importKey('raw', deB64url(k), 'AES-GCM', false, ['encrypt']), iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, new TextEncoder().encode(JSON.stringify(o))));
  const t = new Uint8Array(12 + c.length); t.set(iv); t.set(c, 12); return b64(t);
}
async function envia(c, sempre = false) {
  const r = await resumo(), marca = hex(await sha(c.t + JSON.stringify(r))); if (!sempre && localStorage.getItem('fp-widget-h') === marca) return false;
  await syncApi('/rest/v1/planner_widget?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { codigo: hex(await sha(c.t)), dados: await cifra(r, c.k) } });
  localStorage.setItem('fp-widget-h', marca); return true;
}
let tm, aEnviar = null;
/** Mantém o widget em dia. Só envia quando alguma coisa que ele mostra mudou. */
export function manterWidget(ms = 3000) {
  clearTimeout(tm);
  tm = setTimeout(async () => {
    while (aEnviar) await aEnviar;
    aEnviar = (async () => { try { const c = await cfg(); if (c && c.on && pronto()) await envia(c); } catch (e) { /* sem rede: segue na próxima */ } })();
    await aEnviar; aEnviar = null;
  }, ms);
}
export function initWidget() {
  let ligado = false; onSyncState((s) => { const p = s.signedIn && !!s.last; if (p && !ligado) manterWidget(5000); ligado = p; });
  window.addEventListener('fp-mudou', (e) => { const { store, key } = e.detail; if (store === 'trabalho' || store === 'familia' || (store === 'settings' && /^(evento:|top3:|cal-carnaval|cal-lisboa|aspeto)/.test(key))) manterWidget(1500); });
  window.addEventListener('fp-sync', () => manterWidget(3000));
  document.addEventListener('visibilitychange', () => manterWidget(document.hidden ? 0 : 4000));
}

export const ligacao = (c) => `intent://ligar?t=${c.t}&k=${c.k}#Intent;scheme=fortywidget;package=pt.fortyplanner.fotografias;S.browser_fallback_url=${encodeURIComponent(new URL(APK, location.href.split(/[?#]/)[0]).href)};end`;

// ---------- a janela ----------
const naAndroid = () => /Android/i.test(navigator.userAgent);
let dlg = null;
export function openWidget() {
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.className = 'card ig-dialog wd-dialog'; dlg.setAttribute('aria-labelledby', 'wd-title'); document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  }
  let c = null, saiu = false;
  const pinta = (txt, botao = '', extra = '') => { dlg.innerHTML = `<h2 id="wd-title">Widget do telemóvel</h2><img class="wd-img" src="img/widget.webp" width="880" height="480" alt="O widget no ecrã do telemóvel: o dia de hoje e o próximo aniversário"><p class="wd-txt" role="status">${txt}</p><div class="wd-acts">${botao}<button class="btn ghost" type="button" data-wd="fecha">Fechar</button></div>${extra}`; };
  const BOTAO = () => `<a class="btn" id="wd-por" href="${ligacao(c)}">Pôr no ecrã do telemóvel</a>`, TIRA = () => (c?.on ? '<button class="link-btn" type="button" data-wd="desliga">Desligar o widget</button>' : '');
  const prepara = async () => {
    try {
      const s = syncState();
      if (!s.signedIn) return pinta('Primeiro liga a sincronização: é por ela que o widget recebe o teu dia.', '<button class="btn" type="button" data-wd="sync">Ligar a sincronização</button>');
      c = await cfg();
      if (!naAndroid()) return pinta(c?.on ? 'O widget está ligado. Mostra também o que escreves aqui no computador.' : 'Abre o FortyPlanner no telemóvel e toca em «Mais», «Widget do telemóvel».', '', TIRA());
      pinta('A preparar o teu dia…');
      if (!c?.t || !c?.k) c = { t: b64url(crypto.getRandomValues(new Uint8Array(32))), k: b64url(crypto.getRandomValues(new Uint8Array(32))), on: false };
      await envia(c, true); // já aqui, para o widget nascer com o dia lá dentro
      pinta('O teu dia e o próximo aniversário, sempre à vista. Atualiza-se sozinho.', BOTAO(), TIRA());
    } catch (e) { pinta('Não consegui preparar o widget. Confirma a ligação à internet e tenta outra vez.', '<button class="btn" type="button" data-wd="repete">Tentar outra vez</button>'); }
  };
  dlg.onclick = async (e) => {
    const b = e.target.closest('[data-wd], #wd-por'); if (!b) return;
    if (b.id === 'wd-por') { // a ligação abre a app Android. Se a versão com o widget ainda não estiver instalada, o Chrome descarrega-a.
      saiu = false; const viu = () => { if (document.hidden) saiu = true; }; document.addEventListener('visibilitychange', viu);
      if (!c.on) { c.on = true; db.set('settings', 'widget', c); }
      setTimeout(() => { document.removeEventListener('visibilitychange', viu); if (!saiu && dlg.open) pinta('Está a descarregar a versão nova da app de ajuda. Abre o ficheiro, toca em «Atualizar» e depois volta aqui e toca outra vez no botão.', BOTAO(), TIRA()); }, 3000);
      return;
    }
    const a = b.dataset.wd;
    if (a === 'fecha') dlg.close();
    if (a === 'repete') prepara();
    if (a === 'sync') { dlg.close(); import('./sync-ui.js').then((m) => m.openSyncDialog()); }
    if (a === 'desliga') {
      b.disabled = true;
      try { await syncApi('/rest/v1/planner_widget?codigo=eq.' + hex(await sha(c.t)), { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); await db.set('settings', 'widget', { on: false }); localStorage.removeItem('fp-widget-h'); c = null; pinta('Widget desligado. O resumo do teu dia foi apagado da conta.'); } catch (x) { b.disabled = false; dlg.querySelector('.wd-txt').textContent = 'Não consegui desligar. Confirma a ligação à internet.'; }
    }
  };
  if (!dlg.open) dlg.showModal();
  return prepara();
}
