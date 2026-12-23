const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  for (const [w, h, name] of [[1440, 1000, 'pc'], [412, 900, 'mob']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: name === 'pc' ? 1 : 2 });
    await ctx.route(/open-meteo|googleapis|gstatic|supabase/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
    await ctx.addInitScript(() => { if (!localStorage.getItem('fp-aspeto')) localStorage.setItem('fp-aspeto', JSON.stringify({ estilo: 'brasa', modo: 'escuro', paleta: null, letra: 'estilo', cantos: 'estilo' })); });
    const p = await ctx.newPage(); await p.addInitScript(() => { if (!localStorage.getItem('fp-inicio-layout')) localStorage.setItem('fp-inicio-layout', '{\"dobra\":[]}'); }); /* todos os cartões abertos também no telemóvel */
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message)); p.on('dialog', (d) => d.accept());
    await p.goto('http://localhost:8765/'); await p.waitForSelector('.dia-agua, .cx-agua');
    console.log(name, 'theme', await p.evaluate(() => document.documentElement.dataset.theme));
    for (let i = 0; i < 3; i++) await p.click('[data-corpo=agua][data-d="1"]');
    const bebe = async (v) => { await p.fill('[data-qt=agua] input', v); await p.press('[data-qt=agua] input', 'Enter'); await p.waitForTimeout(250); return (await p.textContent('.dia-agua')).replace(/\s+/g, ' '); };
    const dizer = (n, c) => { console.log(name, c ? 'ok' : 'FALHOU', n); if (!c) errs.push(name + ': ' + n); };
    dizer('330 ml somam-se aos três copos', /1,08 L de 2 L/.test(await bebe('330'))); dizer('meio litro também', /1,58 L de 2 L/.test(await bebe('500')));
    dizer('não passa dos 7,5 L', /1,58 L de 2 L/.test(await bebe('9000')));
    await p.click('[data-a=agua-undo]'); await p.waitForTimeout(250); dizer('desfazer tira o meio litro', /1,08 L de 2 L/.test((await p.textContent('.dia-agua')).replace(/\s+/g, ' ')));
    for (let i = 0; i < 15; i++) await p.click('[data-corpo=sono][data-d="0.5"]');
    const mov = () => p.evaluate(async () => { const { db } = await import('./js/db.js'), d = new Date(), z = (n) => String(n).padStart(2, '0'); return (await db.get('settings', `corpo:${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`))?.mov || 0; });
    const junta = async (h, m) => { await p.fill('[data-mov] [name=h]', h); await p.fill('[data-mov] [name=m]', m); await p.press('[data-mov] [name=m]', 'Enter'); await p.waitForTimeout(250); };
    const certo = (n, c) => { console.log(name, c ? 'ok' : 'FALHOU', n); if (!c) errs.push(name + ': ' + n); };
    await junta('', ''); certo('campo vazio não junta nada', await mov() === 0);
    await junta('5', ''); certo('cinco horas de uma vez', await mov() === 300 && /5 h/.test(await p.textContent('.dia-mov')));
    await p.click('[data-a=mov-undo]'); await p.waitForTimeout(250); certo('desfazer tira as cinco horas', await mov() === 0);
    await junta('1', '5a'); certo('horas e minutos, só com algarismos', await mov() === 65 && /1 h 05 min/.test(await p.textContent('.dia-mov')));
    await junta('23', '0'); certo('um dia não passa das 24 horas', await mov() === 65); await p.click('[data-a=mov-undo]'); await p.waitForTimeout(250);
    await junta('', '20'); await p.fill('[data-mov] [name=h]', '2'); await p.click('[data-corpo=agua][data-d="1"]'); certo('o que se escreveu não se perde', await p.inputValue('[data-mov] [name=h]') === '2' && await mov() === 20);
    await p.click('[data-roda=eu]'); await p.waitForSelector('.in-roda-eu');
    await p.$eval('[data-rodaeu=dinheiro]', (el) => { el.value = 2; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(700);
    console.log(name, 'vals', ...(name === 'pc' ? [await p.$$eval('.cx-agua .cx-p, .cx-sono .cx-p, .cx-mov .cx-p', (n) => n.map((x) => x.textContent)), await p.textContent('.cx-mov svg')] : [await p.$$eval('.dia-big', (n) => n.map((x) => x.textContent)), await p.textContent('.dia-ring b')]), await p.textContent('.in-roda-low'));
    console.log(name, 'overflow', await p.evaluate(() => document.documentElement.scrollWidth));
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.screenshot({ path: `/tmp/dia-${name}.jpg`, type: 'jpeg', quality: 82, fullPage: true });
    await ctx.close();
  }
  console.log('ERRORS', errs.length ? errs : 'none');
  await b.close(); if (errs.length) process.exit(1);
})();
