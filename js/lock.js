import { db } from './db.js';
import * as cofre from './cofre.js';
import { caixa } from './cofre-caixa.js';
import { contaSela, contaAbre, contaConfirma, temConta } from './sync.js';

// Código comum ao Diário e à Saúde.
// - Código de 6 números (os códigos antigos de 4 continuam a funcionar e a app propõe passar a 6).
// - Guardado como PBKDF2-SHA-256 com sal (lento de propósito, para não se adivinhar à força).
// - Depois de 5 erros seguidos, espera crescente: 30 s, 1 min, 2 min… até 15 min.
// - O código não serve só de porta: abre o cofre onde os textos estão cifrados (js/cofre.js).
// - Esqueci-me do código: a palavra-passe da conta também abre o cofre e deixa escolher outro.
// - Impressão digital / rosto (telemóvel) ou Windows Hello (PC) com a chave de acesso do próprio aparelho.
const LOCK_AFTER_MS = 2 * 60 * 1000; // volta a trancar se a app ficar escondida mais de 2 minutos
const LOCKED_SECTIONS = ['#/diario', '#/saude', '#/gold', '#/pilates', '#/religiao/privado'];
const ITER = 210000;
const K_FALHAS = 'fp-pin-falhas';
const K_BIO = 'fp-bio';
const K_OFERTA = 'fp-pin-oferta';

let unlocked = false;
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > LOCK_AFTER_MS) {
    lockNow();
    if (LOCKED_SECTIONS.some((h) => location.hash.startsWith(h))) window.dispatchEvent(new HashChangeEvent('hashchange'));
  }
});

// Sair de uma secção protegida tranca logo: voltar, ou passar para outra protegida, pede sempre o código ou o dedo.
// A app avisa com «fp-rota» antes de desenhar cada ecrã. O que ainda estava a ser guardado fica cifrado na mesma (para fechar não é preciso o código).
const protegida = () => LOCKED_SECTIONS.find((s) => location.hash === s || location.hash.startsWith(s + '/')) || '';
let onde = ''; // a secção para a qual se pediu o código
window.addEventListener('fp-rota', () => { if (protegida() !== onde) { onde = ''; lockNow(); } });

export const isUnlocked = () => unlocked;
export const lockNow = () => { unlocked = false; cofre.fecha(); };
function destranca() {
  unlocked = true;
  guardaCofres();
  window.dispatchEvent(new CustomEvent('fp-aberto'));
  // O que ainda não está cifrado passa agora, em segundo plano e sem pressa.
  setTimeout(() => import('./cofre-passagem.js').then((m) => m.passa()).catch((e) => console.warn('Passagem para o cofre:', e.message)), 1200);
}

const hex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
async function hashV1(pin, salt) { return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin))); }
async function hashV2(pin, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode('fp-pin:' + salt), iterations: ITER, hash: 'SHA-256' }, base, 256));
}
async function registoPin(pin) {
  const salt = crypto.getRandomValues(new Uint32Array(4)).join('-');
  return ['diarioPin', { v: 2, len: pin.length, salt, hash: await hashV2(pin, salt) }];
}
// Guarda o código e, na mesma escrita, volta a embrulhar com ele todos os cofres abertos (ou cria o primeiro).
async function guardaPin(pin) {
  const rows = [await registoPin(pin)];
  const cs = await db.cofres();
  if (!cs.length) { const c = await cofre.criaCofre(pin, contaSela); rows.push(['cofre:' + c.id, c]); }
  for (const c of cs) if (cofre.aberto(c.id)) rows.push(['cofre:' + c.id, await cofre.comConta(await cofre.mudaPin(c, pin), contaSela, contaAbre)]);
  await db.setVarios('settings', rows);
  await bioLembra(pin);
}
// Abre com o código. 'ok', 'errado', ou 'antigo' (o código está certo, mas os textos foram fechados com outro).
async function abreCodigo(pin) {
  const st = await db.get('settings', 'diarioPin');
  const cs = await db.cofres();
  const certo = !!st && await confere(pin, st);
  if (!cs.length) { if (!certo) return 'errado'; await guardaPin(pin); return 'ok'; }
  const faltam = await cofre.abreComPin(cs, pin);
  if (faltam.length === cs.length && !certo) return 'errado';
  // O código mudou noutro aparelho: a conta abre o que falta, sem perguntar nada.
  const fechados = faltam.length ? await cofre.abreComConta(faltam, contaAbre) : [];
  if (!cofre.temAbertos()) return 'antigo';
  if (!st || (certo && (faltam.length > fechados.length || st.v !== 2))) await guardaPin(pin);
  else {
    const rows = [];
    for (const c of cs) if (cofre.aberto(c.id)) { const n = await cofre.comConta(c, contaSela, contaAbre); if (n !== c) rows.push(['cofre:' + c.id, n]); }
    if (rows.length) await db.setVarios('settings', rows);
    await bioLembra(pin);
  }
  return fechados.length && certo ? 'antigo' : 'ok';
}
async function confere(pin, st) { return st.v === 2 ? (await hashV2(pin, st.salt)) === st.hash : (await hashV1(pin, st.salt)) === st.hash; }

// ---------- tentativas ----------
const falhas = () => { try { return JSON.parse(localStorage.getItem(K_FALHAS) || '{"n":0,"ate":0}'); } catch (e) { return { n: 0, ate: 0 }; } };
function regista(ok) {
  if (ok) { localStorage.removeItem(K_FALHAS); return 0; }
  const f = falhas(); f.n++;
  if (f.n >= 5) f.ate = Date.now() + Math.min(15 * 60, 30 * 2 ** (f.n - 5)) * 1000;
  localStorage.setItem(K_FALHAS, JSON.stringify(f));
  return f.ate;
}

// ---------- impressão digital (WebAuthn, sem servidor: a assinatura é verificada aqui) ----------
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
export async function bioPossivel() {
  try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (e) { return false; }
}
export const bioAtiva = () => { try { return !!JSON.parse(localStorage.getItem(K_BIO) || 'null')?.id; } catch (e) { return false; } };
export function bioDesliga() { localStorage.removeItem(K_BIO); }
// O dedo guarda o código cifrado com uma chave que só existe neste aparelho e que não se consegue copiar daqui.
async function chaveDedo() {
  let k = await caixa.le('kv', 'dedo');
  if (!k) { k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await caixa.poe('kv', 'dedo', k); }
  return k;
}
async function bioLembra(pin) {
  try {
    const r = JSON.parse(localStorage.getItem(K_BIO) || 'null'); if (!r) return;
    r.c = b64u(await cofre.cifra(await chaveDedo(), new TextEncoder().encode(pin))); localStorage.setItem(K_BIO, JSON.stringify(r));
  } catch (e) { /* sem isto, o dedo pede o código uma vez */ }
}
export async function bioLiga(pin) {
  const cred = await navigator.credentials.create({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    rp: { name: 'FortyPlanner', id: location.hostname },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'Diário e Saúde', displayName: 'Diário e Saúde' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
    timeout: 60000, attestation: 'none'
  } });
  const spki = cred.response.getPublicKey && cred.response.getPublicKey();
  if (!spki || cred.response.getPublicKeyAlgorithm?.() !== -7) throw new Error('Este aparelho não deixa usar a impressão digital aqui.');
  localStorage.setItem(K_BIO, JSON.stringify({ id: b64u(cred.rawId), pk: b64u(spki) }));
  if (pin) await bioLembra(pin);
}
// Depois de o dedo ser aceite: abre o cofre com o código guardado ou, se ele mudou noutro aparelho, com a conta.
async function abreComDedo() {
  const cs = await db.cofres(); if (!cs.length) return 'sem-cofre';
  try {
    const r = JSON.parse(localStorage.getItem(K_BIO) || 'null');
    if (r.c && (await abreCodigo(new TextDecoder().decode(await cofre.decifra(await chaveDedo(), unb64u(r.c))))) !== 'errado' && cofre.temAbertos()) return 'ok';
  } catch (e) { /* tenta pela conta */ }
  await cofre.abreComConta(cs, contaAbre);
  return cofre.temAbertos() ? 'ok' : 'codigo';
}
function derParaRaw(der) {
  // ECDSA DER (SEQUENCE{INTEGER r, INTEGER s}) -> r||s de 32 bytes cada
  let i = 2; if (der[1] & 0x80) i += der[1] & 0x7f;
  const int = () => { i++; const len = der[i++]; let v = der.subarray(i, i + len); i += len; while (v.length > 32 && v[0] === 0) v = v.subarray(1); const o = new Uint8Array(32); o.set(v, 32 - v.length); return o; };
  const r = int(), s = int(); const out = new Uint8Array(64); out.set(r); out.set(s, 32); return out;
}
async function bioAbre() {
  const b = JSON.parse(localStorage.getItem(K_BIO) || 'null'); if (!b) return false;
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const a = await navigator.credentials.get({ publicKey: { challenge, allowCredentials: [{ type: 'public-key', id: unb64u(b.id) }], userVerification: 'required', timeout: 60000, rpId: location.hostname } });
  const cd = JSON.parse(new TextDecoder().decode(a.response.clientDataJSON));
  if (cd.type !== 'webauthn.get' || cd.challenge !== b64u(challenge)) return false;
  const ad = new Uint8Array(a.response.authenticatorData);
  if (!(ad[32] & 0x04)) return false; // a pessoa tem de ter sido verificada (dedo, rosto ou código do aparelho)
  const key = await crypto.subtle.importKey('spki', unb64u(b.pk), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', a.response.clientDataJSON));
  const dados = new Uint8Array(ad.length + h.length); dados.set(ad); dados.set(h, ad.length);
  return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, derParaRaw(new Uint8Array(a.response.signature)), dados);
}

export const LOCK_SVG = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3"></path></svg>';
const DEDO_SVG = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 18.5c1-2 1.5-4.2 1.5-6.5a4 4 0 0 1 8 0c0 1.2-.1 2.4-.3 3.5 M12 12c0 3.2-.8 6-2.3 8.3 M15 19.5c.5-1 .9-2.1 1.2-3.3 M4.5 15.5c.3-1.1.5-2.3.5-3.5a7 7 0 0 1 12.2-4.7 M19 10.5c.1.5.1 1 .1 1.5 0 .8 0 1.6-.1 2.4"/></svg>';

// Segunda cópia dos cofres, numa base à parte: se um dia faltarem nas definições, voltam daqui.
async function guardaCofres() { try { await caixa.poe('kv', 'cofres', await db.cofres()); } catch (e) { /* sem espaço */ } }
async function repoeCofres() {
  try {
    const ca = new Set((await db.cofres()).map((c) => c.id)); const falta = ((await caixa.le('kv', 'cofres')) || []).filter((c) => !ca.has(c.id));
    if (falta.length) await db.setVarios('settings', falta.map((c) => ['cofre:' + c.id, c]));
  } catch (e) { /* segue com os que há */ }
}

export async function showLock(main, on, isDisposed, what, aoAbrir) {
  const aqui = onde = protegida();
  const saiu = () => isDisposed() || protegida() !== aqui;
  const onOpen = () => { if (!saiu()) aoAbrir(); };
  await repoeCofres();
  const stored = await db.get('settings', 'diarioPin');
  const cs = await db.cofres();
  const podeBio = stored || cs.length ? await bioPossivel() : false;
  if (isDisposed()) return;
  const creating = !stored && !cs.length;
  const len = creating ? 6 : stored ? (stored.len || (stored.v === 2 ? 6 : 4)) : cs[0].len || 6;
  let first = null;
  let pin = '';
  const modo = creating ? 'criar' : 'abrir'; // 'criar' | 'abrir' | 'mudar'
  const bio = !creating && podeBio && bioAtiva();
  const pontos = () => Array.from({ length: len }, () => '<span></span>').join('');
  main.innerHTML = `
    <div class="lock">
      <section class="card lock-card" aria-labelledby="lock-title" ${creating ? '' : 'data-abrir'}>
        <div class="lock-icon">${LOCK_SVG}</div>
        <h2 id="lock-title">${creating ? 'Cria o teu código' : what + (what === 'Saúde' ? ' protegida' : ' protegido')}</h2>
        <p id="lock-sub">${creating ? 'Escolhe 6 números. Abre o Diário, a Saúde e o teu espaço na Religião, que ficam cifrados com ele.' : 'Escreve o teu código para abrir.'}</p>
        <div class="pin-dots" role="img" aria-label="0 de ${len} números">${pontos()}</div>
        <div class="keypad">
          ${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'].map((k) => k === 'bio' ? (bio ? `<button data-bio aria-label="Abrir com a impressão digital" class="kp-bio">${DEDO_SVG}</button>` : '<button class="empty" tabindex="-1" aria-hidden="true"></button>') : `<button data-k="${k}" aria-label="${k === 'del' ? 'Apagar' : 'Número ' + k}">${k === 'del' ? '⌫' : k}</button>`).join('')}
        </div>
        <div class="lock-msg" role="status"></div>
        ${creating ? '' : '<button type="button" class="link-btn lock-esq" data-esqueci>Esqueci-me do código</button>'}
      </section>
    </div>`;
  const card = main.querySelector('.lock-card');
  const dots = main.querySelector('.pin-dots');
  const msg = main.querySelector('.lock-msg');
  const title = main.querySelector('#lock-title');
  const sub = main.querySelector('#lock-sub');
  const paint = () => {
    dots.querySelectorAll('span').forEach((s, i) => s.classList.toggle('on', i < pin.length));
    dots.setAttribute('aria-label', pin.length + ' de ' + len + ' números');
  };
  const fail = (text) => {
    msg.textContent = text;
    dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake');
    if (navigator.vibrate) navigator.vibrate(80);
    pin = ''; paint();
  };
  // espera depois de muitos erros
  let relogio = null;
  let provado = false; // o dedo já confirmou quem és
  const bloqueado = () => falhas().ate > Date.now();
  const mostraEspera = () => {
    clearInterval(relogio);
    const tick = () => {
      if (!main.contains(dots)) { clearInterval(relogio); return; }
      const s = Math.ceil((falhas().ate - Date.now()) / 1000);
      if (s <= 0) { clearInterval(relogio); card.classList.remove('espera'); msg.textContent = 'Podes tentar outra vez.'; return; }
      card.classList.add('espera');
      msg.textContent = `Muitos códigos errados. Espera ${s >= 60 ? Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0') + ' s' : s + ' s'}.`;
    };
    tick(); relogio = setInterval(tick, 1000);
  };
  if (bloqueado()) mostraEspera();

  // depois de abrir: propor 6 números e a impressão digital (uma de cada vez, sem insistir)
  const ofertas = async (pinAtual) => {
    const o = (() => { try { return JSON.parse(localStorage.getItem(K_OFERTA) || '{}'); } catch (e) { return {}; } })();
    const recente = (k) => o[k] && Date.now() - o[k] < 30 * 864e5;
    const quer6 = len === 4 && !recente('seis');
    const querBio = podeBio && !bioAtiva() && !recente('bio');
    if (!quer6 && !querBio) return false;
    const adia = (k) => { o[k] = Date.now(); localStorage.setItem(K_OFERTA, JSON.stringify(o)); };
    card.innerHTML = `<div class="lock-icon">${quer6 ? LOCK_SVG : DEDO_SVG}</div>
      <h2>${quer6 ? 'Código mais seguro' : 'Abrir com o dedo'}</h2>
      <p>${quer6 ? 'O teu código tem 4 números. Com 6 é 100 vezes mais difícil de adivinhar. Queres mudar agora?' : 'Neste aparelho podes abrir o Diário, a Saúde e o teu espaço na Religião com a impressão digital ou o rosto, sem escrever o código.'}</p>
      <div class="lock-acts"><button class="btn ghost" data-of="nao">Agora não</button><button class="btn" data-of="sim">${quer6 ? 'Mudar para 6 números' : 'Ativar'}</button></div>
      <div class="lock-msg" role="status"></div>`;
    on(card, 'click', async (e) => {
      const b = e.target.closest('[data-of]'); if (!b) return;
      if (b.dataset.of === 'nao') { adia(quer6 ? 'seis' : 'bio'); onOpen(); return; }
      if (quer6) { mudar(); return; }
      try { await bioLiga(pinAtual); onOpen(); } catch (err) { adia('bio'); card.querySelector('.lock-msg').textContent = err.name === 'NotAllowedError' ? 'Cancelado.' : (err.message || 'Não foi possível.'); setTimeout(onOpen, 1400); }
    });
    return true;
  };
  const abre = async (pinAtual) => {
    if (saiu()) { lockNow(); return; } // saiu enquanto o código estava a ser confirmado
    destranca();
    if (!(await ofertas(pinAtual))) onOpen();
  };
  // volta a desenhar o teclado para escolher o código novo
  const mudar = () => pedeCodigo(main, on, isDisposed, { titulo: 'Código novo', sub: 'Escolhe 6 números.', confirma: true, feito: async (p) => { await guardaPin(p); regista(true); if (saiu()) { lockNow(); return; } destranca(); onOpen(); } });
  // Há textos fechados com um código anterior que a conta não abre: pede-o uma vez e junta tudo ao atual.
  const pedeAntigo = async (atual) => {
    const f = (await db.cofres()).filter((c) => !cofre.aberto(c.id)); if (!f.length) { await abre(atual); return; }
    pedeCodigo(main, on, isDisposed, { titulo: 'Código anterior', sub: 'Há textos guardados com um código que usaste antes. Escreve-o uma vez para juntar tudo.', len: f[0].len || 6, saltar: cofre.temAbertos() ? () => abre(atual) : null, feito: async (p) => {
      if (bloqueado()) return 'Muitos códigos errados. Espera um pouco e tenta outra vez.';
      if ((await cofre.abreComPin(f, p)).length === f.length) { regista(false); return 'Não é esse. Tenta outro.'; }
      regista(true); await guardaPin(atual); await abre(atual); return '';
    } });
  };
  // Sem o código: a palavra-passe da conta de sincronização abre o cofre e escolhe-se outro.
  const esqueci = async () => {
    if (provado && !(await db.cofres()).length) { mudar(); return; }
    const conta = await temConta(); if (isDisposed() || !main.contains(card)) return;
    clearInterval(relogio); card.classList.remove('espera');
    card.innerHTML = `<div class="lock-icon">${LOCK_SVG}</div><h2>Escolher outro código</h2>
      <p>${conta ? 'Escreve a palavra-passe da tua conta de sincronização. Não perdes nada do que está guardado.' : 'Neste aparelho não há conta de sincronização ligada. Liga-a em «Sincronizar aparelhos» e volta aqui.'}</p>
      ${conta ? `<form class="lock-conta"><input type="password" name="p" autocomplete="current-password" required aria-label="Palavra-passe da conta" placeholder="Palavra-passe da conta"><div class="lock-acts"><button type="button" class="btn ghost" data-volta>Voltar</button><button class="btn">Continuar</button></div></form>` : '<div class="lock-acts"><button type="button" class="btn ghost" data-volta>Voltar</button></div>'}
      <div class="lock-msg" role="status"></div>`;
    const m = card.querySelector('.lock-msg'), form = card.querySelector('form');
    on(card.querySelector('[data-volta]'), 'click', () => showLock(main, on, isDisposed, what, aoAbrir));
    if (!form) return;
    form.p.focus();
    on(form, 'submit', async (e) => {
      e.preventDefault(); const bt = form.querySelector('.btn:not(.ghost)'); bt.disabled = true; m.textContent = 'A confirmar…';
      const certa = await contaConfirma(form.p.value); if (isDisposed()) return;
      bt.disabled = false;
      if (!certa) { m.textContent = 'Palavra-passe errada.'; return; }
      const cs2 = await db.cofres(); await cofre.abreComConta(cs2, contaAbre);
      if (cs2.length && !cofre.temAbertos()) { m.textContent = 'Os textos deste aparelho foram fechados antes de ligares a conta. Só o código os abre.'; return; }
      mudar();
    });
  };

  const complete = async () => {
    if (modo === 'criar') {
      if (!first) { first = pin; pin = ''; paint(); title.textContent = 'Confirma o código'; sub.textContent = `Escreve os mesmos ${len} números outra vez.`; msg.textContent = ''; return; }
      if (pin !== first) { first = null; title.textContent = 'Cria o teu código'; sub.textContent = `Escolhe ${len} números.`; fail('Os códigos não eram iguais. Tenta de novo.'); return; }
      const novo = pin;
      await guardaPin(novo);
      await abre(novo);
      return;
    }
    if (bloqueado()) { mostraEspera(); pin = ''; paint(); return; }
    const p = pin;
    let r; try { r = await abreCodigo(p); } catch (e) { fail('Não abriu. Tenta outra vez.'); return; }
    if (r !== 'errado') { regista(true); if (r === 'antigo') await pedeAntigo(p); else await abre(p); }
    else { const ate = regista(false); const n = falhas().n; if (ate > Date.now()) { pin = ''; paint(); dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake'); mostraEspera(); } else fail(n >= 3 ? `Código errado. Mais ${5 - n} ${5 - n === 1 ? 'tentativa' : 'tentativas'} antes de teres de esperar.` : 'Código errado.'); }
  };
  const press = (k) => {
    if (!main.contains(dots)) return;
    if (bloqueado()) { mostraEspera(); return; }
    if (k === 'del') { pin = pin.slice(0, -1); paint(); return; }
    if (pin.length >= len) return;
    pin += k; paint();
    if (pin.length === len) setTimeout(complete, 120);
  };
  const tentaBio = async (auto) => {
    if (bloqueado()) { mostraEspera(); return; }
    try {
      if (await bioAbre()) {
        provado = true;
        const r = await abreComDedo();
        if (r === 'ok') { regista(true); await abre(null); }
        // O dedo já estava ligado antes de haver cofre: o código, uma vez, para o criar.
        else msg.textContent = r === 'sem-cofre' ? 'Escreve o código só desta vez, para cifrar o que está guardado. Depois o dedo volta a chegar.' : 'O código mudou. Escreve-o uma vez e o dedo volta a abrir.';
      } else msg.textContent = 'Não foi possível confirmar. Usa o código.';
    } catch (err) { if (auto === true) return; msg.textContent = err.name === 'NotAllowedError' ? 'Cancelado. Usa o código ou tenta outra vez.' : 'A impressão digital não está disponível. Usa o código.'; }
  };
  main.querySelectorAll('[data-k]').forEach((b) => on(b, 'click', () => press(b.dataset.k)));
  const esq = main.querySelector('[data-esqueci]'); if (esq) on(esq, 'click', esqueci);
  const bb = main.querySelector('[data-bio]'); if (bb) {
    on(bb, 'click', () => tentaBio(false));
    // Pede o dedo sozinho uma vez: já, ou assim que a app voltar a estar à vista.
    let pediu = false;
    const sozinho = () => setTimeout(() => { if (pediu || document.hidden || !main.contains(bb) || bloqueado()) return; pediu = true; tentaBio(true); }, 350);
    sozinho(); on(document, 'visibilitychange', sozinho);
  }
  // O código mudou noutro aparelho e tem outro tamanho: desenha o teclado certo, se ainda não começaste a escrever.
  if (!creating) on(window, 'fp-sync', async () => {
    const n = await db.get('settings', 'diarioPin');
    if (n && (n.len || (n.v === 2 ? 6 : 4)) !== len && !pin && !saiu() && main.contains(dots)) showLock(main, on, isDisposed, what, aoAbrir);
  });
  on(document, 'keydown', (e) => {
    if (!main.contains(dots) || !main.querySelector('.keypad')) return;
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('del');
  });
}

// Teclado simples: escolher um código novo (com confirmação) ou escrever um anterior.
// feito(código) devolve um texto se não servir; `saltar` mostra «Agora não».
function pedeCodigo(main, on, isDisposed, { titulo, sub: ajuda, len = 6, confirma = false, saltar = null, feito }) {
  let first = null; let pin = ''; let ocupado = false;
  main.innerHTML = `
    <div class="lock"><section class="card lock-card" aria-labelledby="lock-title" data-abrir>
      <div class="lock-icon">${LOCK_SVG}</div>
      <h2 id="lock-title">${titulo}</h2><p id="lock-sub">${ajuda}</p>
      <div class="pin-dots" role="img" aria-label="0 de ${len} números">${'<span></span>'.repeat(len)}</div>
      <div class="keypad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((k) => k === '' ? '<button class="empty" tabindex="-1" aria-hidden="true"></button>' : `<button data-k="${k}" aria-label="${k === 'del' ? 'Apagar' : 'Número ' + k}">${k === 'del' ? '⌫' : k}</button>`).join('')}</div>
      <div class="lock-msg" role="status"></div>${saltar ? '<button type="button" class="link-btn lock-esq" data-saltar>Agora não</button>' : ''}</section></div>`;
  const dots = main.querySelector('.pin-dots'), msg = main.querySelector('.lock-msg'), title = main.querySelector('#lock-title'), sub = main.querySelector('#lock-sub');
  const paint = () => { dots.querySelectorAll('span').forEach((s, i) => s.classList.toggle('on', i < pin.length)); dots.setAttribute('aria-label', pin.length + ' de ' + len + ' números'); };
  const falha = (t) => { pin = ''; paint(); msg.textContent = t; dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake'); };
  const press = async (k) => {
    if (isDisposed() || ocupado || !main.contains(dots)) return;
    if (k === 'del') { pin = pin.slice(0, -1); paint(); return; }
    if (pin.length >= len) return;
    pin += k; paint();
    if (pin.length < len) return;
    ocupado = true;
    try {
      await new Promise((r) => setTimeout(r, 120));
      if (confirma && !first) { first = pin; pin = ''; paint(); title.textContent = 'Confirma o código'; sub.textContent = `Escreve os mesmos ${len} números outra vez.`; msg.textContent = ''; return; }
      if (confirma && pin !== first) { first = null; title.textContent = titulo; sub.textContent = ajuda; falha('Os códigos não eram iguais. Tenta de novo.'); return; }
      const erro = await feito(pin); if (erro) falha(erro);
    } catch (e) { falha('Não ficou guardado. Tenta outra vez.'); } finally { ocupado = false; }
  };
  main.querySelectorAll('[data-k]').forEach((b) => on(b, 'click', () => press(b.dataset.k)));
  if (saltar) on(main.querySelector('[data-saltar]'), 'click', saltar);
  on(document, 'keydown', (e) => { if (!main.contains(dots)) return; if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); });
}
