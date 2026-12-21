const { chromium, devices } = require('/opt/node-tools/node_modules/playwright');
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const ctx = await b.newContext({ viewport: { width: 412, height: 915 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://localhost:8765/?atalho=despesa'); await p.waitForTimeout(2500);
console.log(location = await p.evaluate(() => location.hash), await p.evaluate(() => { const c = document.querySelector('#din-q'); if (!c) return 'no card'; const r = c.getBoundingClientRect(); return Math.round(r.top) + ' ' + Math.round(r.height); }));
await p.screenshot({ path: '/tmp/at.jpg', type: 'jpeg', quality: 70 }); console.log(errs); await b.close(); })();
