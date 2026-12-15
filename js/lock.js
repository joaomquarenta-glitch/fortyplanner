import { db } from './db.js';

// Código comum ao Diário e à Saúde: um só código, guardado como SHA-256 com sal.
const LOCK_AFTER_MS = 2 * 60 * 1000; // volta a trancar se a app ficar escondida mais de 2 minutos
const LOCKED_SECTIONS = ['#/diario', '#/saude'];

let unlocked = false;
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > LOCK_AFTER_MS) {
    unlocked = false;
    if (LOCKED_SECTIONS.some((h) => location.hash.startsWith(h))) window.dispatchEvent(new HashChangeEvent('hashchange'));
  }
});

export const isUnlocked = () => unlocked;
export const lockNow = () => { unlocked = false; };

async function hashPin(pin, salt) {
  const data = new TextEncoder().encode(salt + ':' + pin);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const LOCK_SVG = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3"></path></svg>';

export async function showLock(main, on, isDisposed, what, onOpen) {
  const stored = await db.get('settings', 'diarioPin');
  if (isDisposed()) return;
  const creating = !stored;
  let first = null;
  let pin = '';
  main.innerHTML = `
    <div class="lock">
      <section class="card lock-card" aria-labelledby="lock-title">
        <div class="lock-icon">${LOCK_SVG}</div>
        <h2 id="lock-title">${creating ? 'Cria o teu código' : what + ' protegido'}</h2>
        <p id="lock-sub">${creating ? 'Escolhe 4 números. Serve para o Diário e para a Saúde.' : 'Escreve o teu código para abrir.'}</p>
        <div class="pin-dots" role="img" aria-label="0 de 4 números"><span></span><span></span><span></span><span></span></div>
        <div class="keypad">
          ${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((k) => k === '' ? '<button class="empty" tabindex="-1" aria-hidden="true"></button>' : `<button data-k="${k}" aria-label="${k === 'del' ? 'Apagar' : 'Número ' + k}">${k === 'del' ? '⌫' : k}</button>`).join('')}
        </div>
        <div class="lock-msg" role="status"></div>
      </section>
    </div>`;
  const dots = main.querySelector('.pin-dots');
  const msg = main.querySelector('.lock-msg');
  const title = main.querySelector('#lock-title');
  const sub = main.querySelector('#lock-sub');
  const paint = () => {
    dots.querySelectorAll('span').forEach((s, i) => s.classList.toggle('on', i < pin.length));
    dots.setAttribute('aria-label', pin.length + ' de 4 números');
  };
  const fail = (text) => {
    msg.textContent = text;
    dots.classList.remove('shake'); void dots.offsetWidth; dots.classList.add('shake');
    if (navigator.vibrate) navigator.vibrate(80);
    pin = ''; paint();
  };
  const complete = async () => {
    if (creating) {
      if (!first) { first = pin; pin = ''; paint(); title.textContent = 'Confirma o código'; sub.textContent = 'Escreve os mesmos 4 números outra vez.'; msg.textContent = ''; return; }
      if (pin !== first) { first = null; title.textContent = 'Cria o teu código'; sub.textContent = 'Escolhe 4 números.'; fail('Os códigos não eram iguais. Tenta de novo.'); return; }
      const salt = crypto.getRandomValues(new Uint32Array(4)).join('-');
      await db.set('settings', 'diarioPin', { salt, hash: await hashPin(pin, salt) });
      unlocked = true; onOpen(); return;
    }
    if ((await hashPin(pin, stored.salt)) === stored.hash) { unlocked = true; onOpen(); } else fail('Código errado.');
  };
  const press = (k) => {
    if (k === 'del') { pin = pin.slice(0, -1); paint(); return; }
    if (pin.length >= 4) return;
    pin += k; paint();
    if (pin.length === 4) setTimeout(complete, 120);
  };
  main.querySelectorAll('[data-k]').forEach((b) => on(b, 'click', () => press(b.dataset.k)));
  on(document, 'keydown', (e) => {
    if (!main.querySelector('.keypad')) return;
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('del');
  });
}

