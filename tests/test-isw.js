const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const w = +(process.argv[2]||1440), asp = process.argv[3]||'{"estilo":"vidro","modo":"claro","paleta":"girassol"}', out = process.argv[4]||'/tmp/iq.png';
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
  await ctx.route(/open-meteo/, (r) => r.fulfill({ contentType: 'application/json', body: '{}' }));
  await ctx.addInitScript((a) => { localStorage.setItem('fp-aspeto', a); }, asp);
  const p = await ctx.newPage(); const errs=[]; p.on('pageerror', e=>errs.push(e.message));
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForTimeout(800);
  await p.evaluate(async () => {
    const { db } = await import('/js/db.js');
    const cv = (h1, h2) => { const c = document.createElement('canvas'); c.width = 80; c.height = 100; const g = c.getContext('2d'); const gr = g.createLinearGradient(0,0,80,100); gr.addColorStop(0, `hsl(${h1} 70% 65%)`); gr.addColorStop(1, `hsl(${h2} 70% 45%)`); g.fillStyle = gr; g.fillRect(0,0,80,100); g.fillStyle='rgba(255,255,255,.6)'; g.beginPath(); g.arc(40,42,16,0,7); g.fill(); return c.toDataURL('image/jpeg', .8); };
    const d = (n) => { const x = new Date(); x.setDate(x.getDate()+n); return x.toISOString().slice(0,10); };
    const K = ['Reel','Carrossel','Foto','Reel','Story','Reel','Carrossel','Foto'];
    for (let i=0;i<8;i++) await db.set('instagram','p'+i,{ id:'p'+i, date:d(i-6), time:'18:00', kind:K[i], status: i<6?'Publicado':(i===6?'Agendado':'Rascunho'), caption:['3 erros no meu primeiro reel','Bastidores do estúdio','Pôr do sol em Lisboa','Como organizo a semana','Pergunta do dia','O meu setup de luz','5 dicas de fotografia','Rascunho: café da manhã'][i], image: i===5?'':cv(i*40, i*40+60), m:{views:1000+i*350} });
    await db.set('instagram','cfg:marca',{ desafio:{ inicio:d(-6), dias:30 } });
    const I = [['Story: pergunta do dia','Story','ideia','','',''],['Story bastidores','Story','pronto','','',''],['Carrossel 5 erros','Carrossel','legenda','','','5 erros que cometi'],['Foto Lisboa ao entardecer','Foto','pronto','','',''],['Reel transição','Reel','pronto','','','Antes e depois'],['Reel dos bastidores','Reel','ideia','Ninguém mostra isto…','',''],['Carrossel de dicas','Carrossel','guiao','','Slide 1: problema\nSlide 2…',''],['Antes e depois','Reel','legenda','','','Do caos à calma em 30 dias ✨'],['Dia na minha vida','Reel','gancho','Acordei às 5h e…','','']];
    let j=0; for (const x of I) { j++; await db.set('instagram','ideia:i'+j,{id:'i'+j, created:'2026-12-1'+j, title:x[0], kind:x[1], stage:x[2], hook:x[3], script:x[4], caption:x[5]}); }
    await db.set('settings','nome','João');
  });
  await p.evaluate(() => sessionStorage.setItem('fp-ig-tab','semana'));
  await p.goto('http://localhost:8765/#/instagram'); await p.waitForTimeout(1500);
  await p.screenshot({ path: out.replace('.png','-0.png'), fullPage: true });
  const c0 = await p.textContent('.isw-cont');
  await p.click('[data-splan]'); await p.waitForTimeout(350); await p.screenshot({ path: out.replace('.png','-anim.png') });
  await p.waitForTimeout(1500); await p.screenshot({ path: out.replace('.png','-1.png'), fullPage: true });
  const c1 = await p.textContent('.isw-cont');
  const usadas = await p.evaluate(async () => { const { db } = await import('/js/db.js'); return (await db.all('instagram')).filter(([k,v]) => String(k).startsWith('ideia:') && v.usada).length; });
  // arrastar
  let moved='sem vazio'; const nz = await p.locator('.isw-vazio').count();
  if (nz) { await p.locator('.isw-post[data-sdrag]').first().dragTo(p.locator('.isw-vazio').last()); await p.waitForTimeout(600); moved = 'ok'; }
  await p.click('[data-sritmo]'); await p.waitForTimeout(300); await p.screenshot({ path: out.replace('.png','-ritmo.png') });
  await p.click('dialog.isw-dlg [data-a=x]');
  await p.click('.isw-vazio'); await p.waitForTimeout(300); const k = await p.evaluate(() => [document.querySelector('#ig-form').kind.value, document.querySelector('#ig-form').time.value]);
  const ov = await p.evaluate(() => document.documentElement.scrollWidth);
  console.log(JSON.stringify({ c0, c1, usadas, moved, k, ov, errs }));
  await b.close();
})();
