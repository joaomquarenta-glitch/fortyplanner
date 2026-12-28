// Saúde > Corpo: corpo em 3D, operações e limites cifrados, especialistas virtuais. Tudo inventado; sem internet.
const { chromium } = require('playwright');
const ficha = Buffer.from(JSON.stringify({ op: { zona: 'cervical', titulo: 'Operação <b>inventada</b>', problema: 'Hérnia discal', montagem: 'placa', material: 'Placa de teste', niveis: ['C4-C5', 'x'] }, limites: { pesoMax: 7, exercicio: 'nao', quem: 'Dra. Fictícia', autorizado: true, outro: { quem: 'Dr. Suposto', diz: 'Algum exercício era possível.' } } })).toString('base64url');
async function corre(b, nome, viewport) {
  let mal = 0; const ok = (n, c, x) => { console.log((c ? 'OK   ' : 'FALHA ') + nome + ': ' + n, c ? '' : JSON.stringify(x)); if (!c) mal++; };
  const errs = [], fora = [], ctx = await b.newContext({ viewport, locale: 'pt-PT', timezoneId: 'Europe/Lisbon', reducedMotion: 'reduce' });
  await ctx.route(/^https:/, (r) => { fora.push(r.request().url() + ' ' + (r.request().postData() || '')); return r.abort(); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  const pin = async () => { for (const k of '123456') await p.click(`[data-k="${k}"]`); await p.waitForTimeout(400); };
  const lidos = () => p.evaluate(async () => { const { db } = await import('./js/db.js'), o = {}; for (const [k, v] of await db.all('saude')) if (String(k).startsWith('corpo:')) o[k] = v; return o; });

  // A ligação preenche a ficha, sai do endereço e não guarda nada sozinha.
  await p.goto('http://localhost:8765/#/saude/corpo?' + ficha); await p.waitForSelector('.keypad');
  ok('os dados saem logo do endereço', await p.evaluate(() => location.hash) === '#/saude'); await pin(); await pin();
  await p.waitForSelector('.cp-dlg[open] [name=titulo]'); ok('ficha preenchida', await p.inputValue('.cp-dlg [name=titulo]') === 'Operação <b>inventada</b>' && await p.isChecked('.cp-dlg [value="C4-C5"]') && await p.isChecked('.cp-dlg [value=placa]'));
  ok('nada guardado antes de confirmar', !Object.keys(await lidos()).length);
  ok('a janela não sai do ecrã', await p.evaluate(() => { const d = document.querySelector('.cp-dlg'); return d.scrollWidth <= d.clientWidth + 1; }));
  await p.click('.cp-dlg [data-junta=estado] >> nth=1'); await p.click('.cp-dlg [type=submit]');
  await p.waitForSelector('.cp-dlg[open] [name=pesoMax]'); ok('a autorização nunca vem marcada', !(await p.isChecked('.cp-dlg [name=autorizado]'))); await p.fill('.cp-dlg [name=pesoMax]', '7,5'); await p.click('.cp-dlg [type=submit]'); await p.waitForSelector('.cp-lim');
  const g = await lidos(), op = Object.entries(g).find(([k]) => k.startsWith('corpo:op:'))?.[1], L = g['corpo:limites'];
  ok('operação guardada', op?.zona === 'cervical' && op.type === 'corpo' && op.niveis.join() === 'C4-C5' && op.estado === 'Dor às vezes', op); ok('limites guardados', L?.pesoMax === 7.5 && L.exercicio === 'nao' && L.autorizado === false, L);
  ok('cifrado no aparelho', await p.evaluate(() => new Promise((s) => { const r = indexedDB.open('fortyplanner'); r.onsuccess = () => { const q = r.result.transaction('saude').objectStore('saude').getAll(); q.onsuccess = () => s(!/inventada|Fictícia|Suposto/.test(JSON.stringify(q.result))); }; })));

  // O corpo aparece, o ponto abre a zona e a ficha fica ao lado.
  await p.waitForSelector('.cp-palco.pronto', { timeout: 60000 }); await p.waitForSelector('.cp-ponto'); ok('um ponto na zona operada', await p.locator('.cp-ponto').count() === 1);
  await p.evaluate(() => document.querySelector('.cp-ponto').click()); await p.waitForSelector('.cp-ficha h2'); const t = await p.textContent('.cp-ficha');
  ok('problema e como ficou', /Hérnia discal/.test(t) && /Dor às vezes/.test(t) && /7,5 kg/.test(t), t); ok('o texto não vira código', await p.textContent('.cp-ficha h2') === 'Operação <b>inventada</b>');
  await p.waitForSelector('.cp-nome', { timeout: 60000 }); const nomes = await p.locator('.cp-nome').allTextContents(); ok('peças com nome', ['Cilindro', 'Placa', 'C4', 'C5'].every((n) => nomes.includes(n)), nomes);
  const cx = await p.evaluate(() => { const a = document.querySelector('.cp-ficha').getBoundingClientRect(), b = document.querySelector('.cp-palco').getBoundingClientRect(), c = document.querySelector('.cp-topo').getBoundingClientRect(); return a.left >= b.left && a.right <= b.right + 1 && a.bottom <= b.bottom + 1 && a.top >= c.bottom - 1; }); ok('ficha dentro do palco e sem tapar os botões', cx);
  await p.click('.cp-ficha [data-cp=fecha]'); ok('fecha', await p.locator('.cp-ficha').isHidden());
  ok('camadas', await p.evaluate(async () => { const b = document.querySelector('[data-cp=camada][data-v=ossos]'); b.click(); for (let i = 0; i < 60 && document.querySelector('.cp-palco.espera'); i++) await new Promise((r) => setTimeout(r, 200)); return b.getAttribute('aria-pressed'); }) === 'true');
  ok('a página não sai para o lado', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  ok('separadores e cadeado não se tapam', await p.evaluate(() => { const l = document.querySelector('#sd-lock').getBoundingClientRect(); return [...document.querySelectorAll('.sd .seg [data-tab]')].every((x) => { const r = x.getBoundingClientRect(); return r.right <= l.left + 1 || r.bottom <= l.top || r.top >= l.bottom; }); }));

  // Especialistas: respostas prontas com fontes, perigo tratado no aparelho.
  ok('duas opiniões lado a lado', /Dra\. Fictícia/.test(await p.textContent('.cp-duas')) && /Dr\. Suposto/.test(await p.textContent('.cp-duas'))); ok('cinco especialistas', await p.locator('[data-cp=esp]').count() === 5);
  await p.click('[data-e=neurologia]'); ok('sinais de alarme com fonte', /112/.test(await p.textContent('.gd-qs')) && await p.locator('.gd-qs a[href^="https://"]').count() > 0);
  await p.click('[data-cp=ia]'); await p.fill('.im-cx input', 'Não consigo urinar desde ontem'); await p.click('.im-env'); await p.waitForSelector('.im-msg.ele a[href="tel:112"]'); ok('perigo responde sem IA', true);
  await p.fill('.im-cx input', 'O que é a placa?'); await p.click('.im-env'); await p.waitForTimeout(600); ok('sem conta não envia nada', !fora.some((x) => /planner-gold/.test(x)), fora);

  // Apagar anula-se; mudar de separador e trancar não deixam restos.
  await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); document.querySelector('.cp-baixo [data-cp=abre]').click(); }); await p.waitForSelector('.cp-ficha [data-cp=edita]'); await p.evaluate(() => document.querySelector('.cp-ficha [data-cp=edita]').click()); await p.click('.cp-dlg [data-d=apaga]');
  await p.waitForSelector('.an-barra button'); ok('apagada', !Object.keys(await lidos()).some((k) => k.startsWith('corpo:op:'))); await p.click('.an-barra button'); await p.waitForTimeout(700); ok('anular repõe', Object.keys(await lidos()).some((k) => k.startsWith('corpo:op:')));
  await p.click('.sd [data-tab=resumo]'); ok('sai limpo', await p.locator('.cp-tela').count() === 0 && await p.locator('.cp-porta').count() === 1);
  await p.click('.cp-porta'); await p.waitForSelector('.cp-palco'); await p.click('#sd-lock'); await p.waitForSelector('.keypad'); ok('trancar fecha o corpo', await p.locator('.cp, .cp-dlg').count() === 0);
  ok('nada da ficha saiu do aparelho', !fora.some((x) => /inventada|Fict|Suposto|cervical/i.test(x)), fora); ok('sem erros', !errs.length, errs); await ctx.close(); return mal;
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let mal = 0; for (const [n, v] of [['telemóvel', { width: 412, height: 915 }], ['computador', { width: 1440, height: 900 }]]) mal += await corre(b, n, v);
  // Sem placa gráfica há uma lista de zonas em vez do desenho.
  const c = await b.newContext({ viewport: { width: 412, height: 915 } }), p = await c.newPage(); await c.route(/^https:/, (r) => r.abort()); await p.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await p.goto('http://localhost:8765/#/saude/corpo'); await p.waitForSelector('.keypad'); for (let i = 0; i < 2; i++) { for (const k of '123456') await p.click(`[data-k="${k}"]`); await p.waitForTimeout(400); }
  await p.waitForSelector('.cp-palco.sem .chip', { timeout: 30000 }); await p.click('.cp-palco.sem [data-z=lombar]'); const x = /Fundo das costas/.test(await p.textContent('.cp-ficha')); console.log(x ? 'OK    sem 3D' : 'FALHA sem 3D'); if (!x) mal++;
  await b.close(); console.log(mal ? mal + ' falhas' : 'tudo certo'); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('FALHA', e.message); process.exit(1); });
