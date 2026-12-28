const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8765/#/trabalho');
  await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
  await p.reload(); await p.waitForTimeout(1500);
  console.log('status1', await p.textContent('#settings-side .update-status'));
  // publish a new version
  const sw = fs.readFileSync(__dirname + '/../sw.js', 'utf8');
  process.on('exit', () => fs.writeFileSync(__dirname + '/../sw.js', sw)); // se isto falhar a meio, a repetição não pode começar já com a versão de teste
  fs.writeFileSync(__dirname + '/../sw.js', sw.replace(/VERSION = '[^']+'/, "VERSION = '2026.12.15-test'"));
  await p.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
  await p.waitForSelector('#update-banner.on', { timeout: 30000 }).catch(() => {}); // numa máquina ocupada, guardar os ficheiros todos passa dos 2,5 s
  console.log('banner on', await p.evaluate(() => !!document.querySelector('#update-banner.on')));
  await Promise.all([p.waitForEvent('load', { timeout: 10000 }), p.click('#update-banner button')]);
  await p.waitForTimeout(1500);
  console.log('status2', await p.textContent('#settings-side .update-status'));
  fs.writeFileSync(__dirname + '/../sw.js', sw);
  // manual button with nothing new -> reload
  await p.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
  await p.waitForTimeout(1500);
  await Promise.all([p.waitForEvent('load', { timeout: 10000 }), p.click('#settings-side .update-btn')]).catch((e) => console.log('manual err', e.message));
  await p.waitForTimeout(1500);
  console.log('status3', await p.textContent('#settings-side .update-status'));
  // mobile sheet
  const m = await b.newContext({ viewport: { width: 412, height: 915 } });
  const q = await m.newPage(); q.on('pageerror', (e) => errs.push('m ' + e.message));
  await q.goto('http://localhost:8765/#/trabalho'); await q.waitForTimeout(800);
  await q.click('#tab-more'); await q.waitForTimeout(300);
  await q.selectOption('#theme-mob', 'atelier-claro'); await q.waitForTimeout(300);
  await q.screenshot({ path: '/tmp/sheet.jpg', type: 'jpeg', quality: 70 });
  console.log('theme', await q.evaluate(() => document.documentElement.dataset.theme));
  console.log('ERRORS', errs);
  await b.close();
})();
