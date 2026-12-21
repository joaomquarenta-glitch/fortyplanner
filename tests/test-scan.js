const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  const gb = { items: [{ volumeInfo: { title: 'Os Homens Que Odeiam as Mulheres', authors: ['Stieg Larsson'], pageCount: 544, publisher: 'Oceanos', imageLinks: { thumbnail: 'http://books.google.com/books/content?id=x&printsec=frontcover&img=1&zoom=1&edge=curl' } } }] };
  for (const [n, vp, withDet] of [['pc', { width: 1440, height: 900 }, false], ['mob', { width: 412, height: 915 }, true]]) {
    const ctx = await b.newContext({ viewport: vp });
    await ctx.route('https://www.googleapis.com/**', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(gb) }));
    await ctx.route('https://books.google.com/**', (r) => r.abort());
    await ctx.route('https://covers.openlibrary.org/**', (r) => r.abort());
    if (withDet) await ctx.addInitScript(() => {
      window.__photoHasCode = false;
      window.BarcodeDetector = class { static async getSupportedFormats() { return ['ean_13', 'qr_code']; } async detect(src) { if (src instanceof HTMLVideoElement) { window.__tries = (window.__tries || 0) + 1; return window.__tries > 4 ? [{ rawValue: '9789722067263' }] : []; } return window.__photoHasCode ? [{ rawValue: '9789722067263' }] : []; } };
      navigator.mediaDevices.getUserMedia = async () => { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const g = c.getContext('2d'); setInterval(() => { g.fillStyle = '#' + Math.floor(Math.random() * 999); g.fillRect(0, 0, 640, 480); }, 50); return c.captureStream(20); };
    });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(n + ' ' + e.message));
    await p.goto('http://localhost:8765/#/livros'); await p.waitForTimeout(900);
    await p.click('#lv-add').catch(async () => {});
    await p.waitForSelector('#lv-dialog[open]', { timeout: 4000 }).catch(() => console.log(n, 'dialog not open'));
    await p.click('#lv-scan'); await p.waitForTimeout(800);
    await p.screenshot({ path: `/tmp/scan-${n}.jpg`, quality: 70 });
    if (!withDet) { console.log(n, 'msg:', await p.textContent('.sc-msg')); await p.fill('.sc input', '978-972-20-6726-3'); await p.click('[data-sc=ok]'); }
    await p.waitForSelector('.sc', { state: 'detached', timeout: 5000 });
    await p.waitForTimeout(600);
    console.log(n, 'filled:', await p.inputValue('#lv-form [name=title]'), '|', await p.inputValue('#lv-form [name=author]'), '|', await p.inputValue('#lv-form [name=pages]'), '|', await p.inputValue('#lv-form [name=series]'), '| st:', await p.textContent('#lv-scan-st'));
    await p.screenshot({ path: `/tmp/scan2-${n}.jpg`, quality: 70 });
    await p.click('#lv-form button[type=submit]'); await p.waitForTimeout(500);
    console.log(n, 'saved', await p.evaluate(async () => { const { db } = await import('./js/db.js'); return (await db.all('livros')).map(([, v]) => v).filter((x) => x.isbn).map((x) => x.title + ' ' + x.isbn + ' ' + x.cover.slice(0, 40)); }));
    // foto da capa sem código
    await p.click('#lv-add').catch(() => {});
    await p.waitForSelector('#lv-dialog[open]');
    await p.setInputFiles('#lv-photo', '/tmp/capa.jpg'); await p.waitForTimeout(800);
    console.log(n, 'photo st:', await p.textContent('#lv-scan-st'), '| prev img', await p.$eval('#lv-cover-prev', (e) => (e.querySelector('img') || {}).src?.slice(0, 22)));
    await p.fill('#lv-form [name=title]', 'Livro com foto'); await p.click('#lv-form button[type=submit]'); await p.waitForTimeout(500);
    console.log(n, 'photo saved cover', await p.evaluate(async () => { const { db } = await import('./js/db.js'); const x = (await db.all('livros')).map(([, v]) => v).find((v) => v.title === 'Livro com foto'); return x && x.cover.slice(0, 22) + ' len ' + x.cover.length; }));
    await ctx.close();
  }
  console.log('ERRORS', errs.length ? errs : 'none'); await b.close();
})();
