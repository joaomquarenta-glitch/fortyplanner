import { db } from './db.js';
import { showLock as lockScreen, isUnlocked, lockNow, LOCK_SVG } from './lock.js';

const K_RASCUNHO = 'fp-diario-rascunho';
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const longDate = (k) => { const d = fromKey(k); return d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear(); };
const todayKey = () => keyOf(new Date());
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return keyOf(d); };

export function renderDiario(main) {
  let disposed = false;
  const offs = [];
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); offs.push(() => el.removeEventListener(ev, fn, opt)); };

  const showLock = () => lockScreen(main, on, () => disposed, 'Diário', showBook);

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
    const editavel = text.contentEditable;
    let pedido = 0;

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
      const all = await db.all('diario').catch(() => []); // trancou entretanto
      pagesBefore = all.filter(([k]) => k < day).reduce((s, [, v]) => s + (v.pages || 0), 0);
    }

    // A cada letra, o texto fica logo cifrado e gravado (uma vez de cada vez, sem atrasar a escrita).
    let pronto = null, aPreparar = false, outraVez = false;
    async function prepara() {
      if (aPreparar) { outraVez = true; return; }
      aPreparar = true;
      try {
        do {
          outraVez = false;
          const body = text.innerText.replace(/\n$/, ''), d = day, v = { text: body, pages: pageCount(), updated: new Date().toISOString() };
          pronto = { day: d, body, v, fechado: await db.prepara('diario', d, v) };
          // Rascunho: fica já no aparelho, para fechar a app a meio de uma frase não a perder. O save() trata do resto.
          if (body.trim() && dirty && day === d && text.innerText.replace(/\n$/, '') === body) { localStorage.setItem(K_RASCUNHO, d); await db.setQuiet('diario', d, pronto.fechado); }
        } while (outraVez && !disposed);
      } catch (e) { pronto = null; } finally { aPreparar = false; }
    }

    async function save() {
      if (!dirty) return;
      dirty = false;
      const body = text.innerText.replace(/\n$/, '');
      try {
        const p = pronto && pronto.day === day && pronto.body === body ? pronto : null;
        const v = p ? p.v : { text: body, pages: pageCount(), updated: new Date().toISOString() };
        if (body.trim()) await db.set('diario', day, p ? p.fechado : v, v);
        else await db.del('diario', day);
        if (!dirty) localStorage.removeItem(K_RASCUNHO);
      } catch (e) { dirty = true; saved.textContent = 'Ainda não ficou guardado'; if (!disposed) { clearTimeout(saveTimer); saveTimer = setTimeout(save, 3000); } return; }
      saved.textContent = 'Guardado';
      setTimeout(() => { if (saved.textContent === 'Guardado') saved.textContent = ''; }, 1600);
    }

    async function load(k, atEnd) {
      // Primeiro lê, só depois muda de dia. Se não abrir, a folha fica fechada para ninguém escrever por cima.
      const ped = ++pedido;
      let entry = null, falhou = false;
      try { entry = await db.get('diario', k); } catch (e) { falhou = true; }
      await save();
      if (disposed || ped !== pedido) return;
      if (dirty) return; // o texto do dia aberto ainda não ficou guardado: não sai daqui
      day = k; text.contentEditable = falhou ? 'false' : editavel;
      text.textContent = falhou ? 'O texto deste dia está guardado, mas não abriu. Tranca o Diário e abre-o outra vez com o teu código.' : entry ? entry.text : '';
      await computeBefore();
      if (disposed || ped !== pedido) return;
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
      prepara();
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
    // Mudar de aplicação também é sair do Diário: guarda e tranca logo.
    on(document, 'visibilitychange', () => { if (document.hidden) { save(); lockNow(); teardown(); showLock(); } });
    on(main.querySelector('#lock-btn'), 'click', async () => { await save(); lockNow(); teardown(); showLock(); });

    offs.push(() => { clearTimeout(saveTimer); save(); });
    // A app fechou a meio de uma frase da última vez: o texto está cá, falta avisar a sincronização.
    const r = localStorage.getItem(K_RASCUNHO);
    if (r) try { const v = await db.get('diario', r); if (v) await db.set('diario', r, v); localStorage.removeItem(K_RASCUNHO); } catch (e) { /* fica para a próxima */ }
    await load(day, false);
    if (document.fonts) document.fonts.ready.then(() => !disposed && paint());
    text.focus();
  }

  function teardown() { offs.splice(0).forEach((f) => f()); }

  if (isUnlocked()) showBook(); else showLock();
  return () => { disposed = true; teardown(); };
}
