const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mal = 0; const ok = (t, v) => { console.log((v ? '✓ ' : '✗ FALHOU ') + t); if (!v) mal = 1; };
(async () => { const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const mob of [false, true]) {
const tag = mob ? 'mob' : 'pc';
const ctx = await b.newContext(mob ? { viewport: { width: 412, height: 900 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 } : { viewport: { width: 1440, height: 900 } });
await ctx.route(/open-meteo|googleapis|supabase/, (r) => r.fulfill({ status: 404, body: '' }));
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
await p.goto('http://localhost:8765/#/inicio'); await p.waitForTimeout(1800);
const order = () => p.evaluate(() => [...document.querySelectorAll('#in .in-dash .card')].filter((c) => getComputedStyle(c).display !== 'none').map((c) => ({ c: c.className.split(' ').find((x) => /^(dia|in)-(?!a$|kpi$|kpi-invert$)/.test(x) && x !== 'dia-card'), o: +getComputedStyle(c).order, top: Math.round(c.getBoundingClientRect().top + scrollY), w: Math.round(c.getBoundingClientRect().width) })).sort((a, b) => a.o - b.o));
const o0 = await order(); console.log(tag, 'tiles', o0.length, o0.slice(0, 4).map((x) => x.c + ':' + x.w).join(' '));
await p.click('#in-org'); await p.waitForTimeout(400);
console.log(tag, 'rows', await p.locator('.bt-row').count(), 'editing', await p.evaluate(() => document.getElementById('in').classList.contains('in-editing')));
// clicking a habit/link in edit mode must not navigate
await p.evaluate(() => document.querySelector('.in-kpi-ig').click()); await p.waitForTimeout(200); console.log(tag, 'no nav', await p.evaluate(() => location.hash));
// hide revisao
await p.click('[data-bt-vis="revisao"]'); await p.waitForTimeout(200);
// a mesma fila: o movimento passa para antes da água
await p.click('[data-bt-up="mov"]'); await p.waitForTimeout(200);
// move hero up 7 times to top
for (let i = 0; i < 7 && await p.isEnabled('[data-bt-up="hero"]'); i++) { await p.click('[data-bt-up="hero"]'); await p.waitForTimeout(60); }
await p.waitForTimeout(400);
await p.screenshot({ path: `/tmp/bento-${tag}.jpg`, type: 'jpeg', quality: 60 });
if (!mob) { // drag sono onto hero on the grid
  await p.click('[data-fl=sono]'); await p.waitForTimeout(900); // a fila abre na caixa da hora: primeiro traz-se o sono
  await p.evaluate(() => scrollTo({ top: document.querySelector('.in-hero').getBoundingClientRect().bottom + scrollY - 450, behavior: 'instant' })); await p.waitForTimeout(300); // as duas à vista
  const src = await p.locator('#in .dia-sono').boundingBox(); const dst = await p.locator('#in .in-hero').boundingBox();
  await p.mouse.move(src.x + 40, src.y + 40); await p.mouse.down(); await p.mouse.move(src.x + 60, src.y + 60, { steps: 3 }); await p.mouse.move(dst.x + 40, dst.y + dst.height - 60, { steps: 8 }); await p.waitForTimeout(300); await p.mouse.up(); await p.waitForTimeout(400);
}
{ // arrastar na lista, para baixo e para cima, sem voltar atrás a meio do caminho
  const ids = () => p.evaluate(() => [...document.querySelectorAll('.bt-row')].map((r) => r.dataset.bt).join()), antes = await ids();
  const leva = async (id, alvo) => { const c = async (q) => { await p.locator(q).scrollIntoViewIfNeeded(); }; await c('[data-bt=hero]'); const a = await p.locator(`[data-bt=${id}] .bt-handle`).boundingBox(), z = await p.locator(`[data-bt=${alvo}]`).boundingBox(); await p.mouse.move(a.x + 6, a.y + 8); await p.mouse.down(); await p.mouse.move(a.x + 8, z.y + z.height / 2, { steps: 25 }); await p.mouse.up(); await p.waitForTimeout(200); };
  const [um, dois] = antes.startsWith('hero') ? ['hero', 'mov'] : ['sono', 'hero'];
  await leva(um, dois); const meio = await ids(); ok(tag + ' arrastar na lista leva a fila para baixo ' + meio.slice(0, 24), meio.startsWith(um === 'hero' ? 'sono,mov,agua,hero' : 'hero,mov,agua,sono'));
  await leva(um, um === 'hero' ? 'sono' : 'hero'); ok(tag + ' e outra vez para cima', await ids() === antes); }
await p.click('[data-bt-fim]'); await p.waitForTimeout(300);
const o1 = await order(); console.log(tag, 'after', o1.slice(0, 4).map((x) => x.c + ':' + x.w).join(' '), 'revisao shown', await p.isVisible('.mt-rev'), 'agua w', o1.find((x) => x.c === 'dia-agua').w);
ok(tag + ' 13 caixas, a revisão escondida e nada mais', o0.length === 13 && o1.length === 12 && !await p.isVisible('.mt-rev'));
{ const c = o1.map((x) => x.c), i = c.indexOf('dia-sono'); ok(tag + ' a fila anda junta e o movimento passou para antes da água ' + c.slice(0, 4), c.slice(i, i + 3).join() === 'dia-sono,dia-mov,dia-agua' && (mob ? c[0] === 'in-hero' : i === 0 && c[3] === 'in-hero')); }
await p.reload(); await p.waitForTimeout(1800);
const o2 = await order(); console.log(tag, 'reload same', JSON.stringify(o2.map((x) => x.c)) === JSON.stringify(o1.map((x) => x.c)), 'saved', await p.evaluate(async () => { const { db } = await import('./js/db.js'); const v = await db.get('settings', 'inicio-layout'); return v && v.pcOrdem.slice(0, 3).join(',') + ' hidden ' + v.hidden; }));
await p.screenshot({ path: `/tmp/bento2-${tag}.jpg`, type: 'jpeg', quality: 60, fullPage: false });
const ov = await p.evaluate(() => document.documentElement.scrollWidth); console.log(tag, 'overflow', ov);
await p.click('#in-org'); await p.click('[data-bt-repor]'); await p.waitForTimeout(300); await p.click('[data-bt-fim]');
const o3 = await order(); ok(tag + ' depois de abrir outra vez fica igual', JSON.stringify(o2.map((x) => x.c)) === JSON.stringify(o1.map((x) => x.c))); ok(tag + ' repor volta à ordem de origem', JSON.stringify(o3.map((x) => x.c)) === JSON.stringify(o0.map((x) => x.c))); ok(tag + ' nada sai do ecrã', ov === (mob ? 412 : 1440));
ok(tag + ' sem erros ' + errs, !errs.length); await ctx.close(); }
await b.close(); process.exit(mal); })().catch((e) => { console.error(e); process.exit(1); });
