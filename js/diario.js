import { db } from './db.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const LOCK_AFTER_MS = 2 * 60 * 1000; // volta a trancar se a app ficar escondida mais de 2 minutos

let unlocked = false;
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > LOCK_AFTER_MS) { unlocked = false; if (location.hash.startsWith('#/diario') || !location.hash) window.dispatchEvent(new HashChangeEvent('hashchange')); }
});

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const longDate = (k) => { const d = fromKey(k); return d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear(); };
const todayKey = () => keyOf(new Date());
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };

async function hashPin(pin, salt) {
  const data = new TextEncoder().encode(salt + ':' + pin);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

const LOCK_SVG = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3"></path></svg>';

export function renderDiario(main) {
  let disposed = false;
  const offs = [];
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); offs.push(() => el.removeEventListener(ev, fn, opt)); };

  async function showLock() {
    const stored = await db.get('settings', 'diarioPin');
    if (disposed) return;
    const creating = !stored;
    let first = null;
    let pin = '';
    main.innerHTML = `
      <div class="lock">
        <section class="card lock-card" aria-labelledby="lock-title">
          <div class="lock-icon">${LOCK_SVG}</div>
          <h2 id="lock-title">${creating ? 'Cria o código do Diário' : 'Diário protegido'}</h2>
          <p id="lock-sub">${creating ? 'Escolhe 4 números. Vais precisar deles sempre que abrires o Diário.' : 'Escreve o teu código para abrir.'}</p>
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
        if (pin !== first) { first = null; title.textContent = 'Cria o código do Diário'; sub.textContent = 'Escolhe 4 números.'; fail('Os códigos não eram iguais. Tenta de novo.'); return; }
        const salt = crypto.getRandomValues(new Uint32Array(4)).join('-');
        await db.set('settings', 'diarioPin', { salt, hash: await hashPin(pin, salt) });
        unlocked = true; showBook(); return;
      }
      if ((await hashPin(pin, stored.salt)) === stored.hash) { unlocked = true; showBook(); } else fail('Código errado.');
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

  async function showBook() {
    let day = todayKey();
    let spread = 0;
    let pagesBefore = 0;
    let saveTimer = null;
    let dirty = false;

    main.innerHTML = `
      <div class="diary">
        <div class="page-head">
          <h1 class="title">Diário</h1>
          <div class="diary-head-actions">
            <span class="saved" role="status" aria-live="polite"></span>
            <button class="icon-btn" id="lock-btn" aria-label="Trancar o Diário">${LOCK_SVG}</button>
          </div>
        </div>
        <div class="book">
          <div class="book-date" aria-hidden="true"><span></span><span></span></div>
          <button class="edge prev" aria-label="Página anterior"></button>
          <div class="book-view">
            <div class="book-text" role="textbox" aria-multiline="true" aria-label="Escrever no Diário" spellcheck="true" lang="pt-PT" data-placeholder="Escreve aqui o teu dia…"></div>
          </div>
          <button class="edge next" aria-label="Página seguinte"></button>
          <div class="book-nums" aria-hidden="true"><span></span><span></span></div>
        </div>
      </div>`;

    const text = main.querySelector('.book-text');
    const view = main.querySelector('.book-view');
    const dateEls = main.querySelectorAll('.book-date span');
    const numEls = main.querySelectorAll('.book-nums span');
    const saved = main.querySelector('.saved');
    try { text.contentEditable = 'plaintext-only'; } catch (e) { text.contentEditable = 'true'; }
    if (text.contentEditable !== 'plaintext-only') text.contentEditable = 'true';

    const perSpread = () => (getComputedStyle(text).columnCount === '1' ? 1 : 2);
    const pageCount = () => {
      const w = view.clientWidth / perSpread();
      return Math.max(perSpread(), Math.ceil((text.scrollWidth - 1) / w));
    };
    const spreads = () => Math.max(1, Math.ceil(pageCount() / perSpread()));

    function paint() {
      const n = perSpread();
      spread = Math.min(spread, spreads() - 1);
      text.style.transform = `translateX(${-spread * view.clientWidth}px)`;
      const label = longDate(day);
      dateEls.forEach((el) => { el.textContent = label; });
      numEls.forEach((el, i) => { el.textContent = i < n ? '— ' + (pagesBefore + spread * n + i + 1) + ' —' : ''; });
    }

    function followCaret() {
      const sel = window.getSelection();
      if (!sel.rangeCount || !text.contains(sel.anchorNode)) return;
      const r = sel.getRangeAt(0).cloneRange();
      r.collapse(true);
      let rect = r.getClientRects()[0];
      if (!rect) { const span = document.createElement('span'); span.textContent = '​'; r.insertNode(span); rect = span.getBoundingClientRect(); span.remove(); sel.removeAllRanges(); sel.addRange(r); }
      if (!rect) return;
      const x = rect.left - text.getBoundingClientRect().left;
      const target = Math.max(0, Math.floor(x / view.clientWidth));
      if (target !== spread) { spread = target; paint(); }
    }

    async function computeBefore() {
      const all = await db.all('diario');
      pagesBefore = all.filter(([k]) => k < day).reduce((s, [, v]) => s + (v.pages || 0), 0);
    }

    async function save() {
      if (!dirty) return;
      dirty = false;
      const body = text.innerText.replace(/\n$/, '');
      if (body.trim()) await db.set('diario', day, { text: body, pages: pageCount(), updated: new Date().toISOString() });
      else await db.del('diario', day);
      saved.textContent = 'Guardado';
      setTimeout(() => { if (saved.textContent === 'Guardado') saved.textContent = ''; }, 1600);
    }

    async function load(k, atEnd) {
      await save();
      day = k;
      const entry = await db.get('diario', day);
      await computeBefore();
      if (disposed) return;
      text.textContent = entry ? entry.text : '';
      spread = atEnd ? spreads() - 1 : 0;
      paint();
    }

    const goPrev = () => { if (spread > 0) { spread--; paint(); } else load(addDays(day, -1), true); };
    const goNext = () => {
      if (spread < spreads() - 1) { spread++; paint(); }
      else if (day < todayKey()) load(addDays(day, 1), false);
    };

    on(text, 'input', () => {
      dirty = true; saved.textContent = '';
      clearTimeout(saveTimer); saveTimer = setTimeout(save, 700);
      requestAnimationFrame(() => { paint(); followCaret(); });
    });
    on(text, 'paste', (e) => {
      if (text.contentEditable === 'plaintext-only') return;
      e.preventDefault();
      document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
    });
    on(text, 'keyup', (e) => { if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') followCaret(); });
    on(text, 'click', followCaret);
    on(main.querySelector('.edge.prev'), 'click', goPrev);
    on(main.querySelector('.edge.next'), 'click', goNext);
    on(document, 'keydown', (e) => {
      if (e.key === 'PageUp' || (e.altKey && e.key === 'ArrowLeft')) { e.preventDefault(); goPrev(); }
      if (e.key === 'PageDown' || (e.altKey && e.key === 'ArrowRight')) { e.preventDefault(); goNext(); }
    });
    let sx = null;
    on(view, 'touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
    on(view, 'touchend', (e) => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 70) (dx > 0 ? goPrev : goNext)();
    });
    on(window, 'resize', () => requestAnimationFrame(paint));
    on(window, 'pagehide', save);
    on(document, 'visibilitychange', () => { if (document.hidden) save(); });
    on(main.querySelector('#lock-btn'), 'click', async () => { await save(); unlocked = false; teardown(); showLock(); });

    offs.push(() => { clearTimeout(saveTimer); save(); });
    await load(day, false);
    if (document.fonts) document.fonts.ready.then(() => !disposed && paint());
    text.focus();
  }

  function teardown() { offs.splice(0).forEach((f) => f()); }

  if (unlocked) showBook(); else showLock();
  return () => { disposed = true; teardown(); };
}
