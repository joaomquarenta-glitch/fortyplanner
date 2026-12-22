// Religião: calendário litúrgico, leituras, Bíblia, orações de cor, terço, missa, espaço privado com código e lembretes.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mau = 0; const ok = (t, v) => { console.log((v ? '✓ ' : '✗ FALHOU ') + t); if (!v) mau = 1; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 420, height: 912 }, reducedMotion: 'reduce' }); await ctx.route(/^https:/, (r) => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(500);
  const abre = async (r) => { await p.evaluate((x) => { location.hash = '#/religiao/' + x; }, r); await p.waitForSelector('.rl[data-pronto]'); await p.waitForTimeout(250); };
  const set = (k) => p.evaluate(async (x) => (await import('./js/db.js')).db.get('settings', 'rel:' + x), k);

  // calendário, leituras e textos
  const d = await p.evaluate(async () => {
    const C = await import('./js/rel-calendario.js'), X = await import('./js/rel-comum.js'), E = await import('./js/rel-explica.js'); const L = await (await fetch('data/leituras.json')).json();
    const o = {}; for (const k of ['2026-12-25', '2027-02-10', '2027-03-28', '2027-05-13', '2027-06-13', '2027-05-09']) o[k] = C.diaLiturgico(k).nome;
    let mas = []; const refs = new Set(); for (let i = 0; i < 365; i++) { const x = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10); const r = C.leiturasDe(C.diaLiturgico(x), L); if (!r.l1 || !r.ev) mas.push(x); Object.values(r).flat().filter((y) => typeof y === 'string' && y).forEach((y) => refs.add(y)); }
    const vazias = []; for (const r of refs) { const t = await X.textoRef(r); if (!t.vs.length || t.vs.some((v) => !v.t)) vazias.push(r); }
    const cont = []; for (const l of X.LIVROS) { const j = await X.carrega(l[0]); if (j.c.length !== l[2] || !E.LIVRO[l[0]] || (E.CAPS[l[0]] && E.CAPS[l[0]].length !== l[2])) cont.push(l[0]); }
    const pas = []; for (const [, l] of E.PASSAGENS) for (const q of l) if (!(await X.textoRef(q[0])).vs.length) pas.push(q[0]);
    const pl = E.PLANOS.flatMap((q) => q[3] || []).filter((s) => { const [a, c] = s.split(' '); return !X.livro(a) || +c > X.livro(a).caps; });
    return { o, mas, n: refs.size, vazias, cont, pas, pl, sl: X.refTxt('Sl 22,1-6') };
  });
  ok('dias certos: Natal, Cinzas, Páscoa, Fátima, Ascensão ao domingo', d.o['2026-12-25'] === 'Natal do Senhor' && d.o['2027-02-10'] === 'Quarta-feira de Cinzas' && /Páscoa/.test(d.o['2027-03-28']) && /Fátima/.test(d.o['2027-05-13']) && d.o['2027-05-09'] === 'Ascensão do Senhor');
  ok('todos os dias de 2027 têm leitura e Evangelho ' + d.mas, !d.mas.length); ok(`as ${d.n} referências abrem texto ` + d.vazias.slice(0, 5), !d.vazias.length);
  ok('73 livros com capítulos e explicação ' + d.cont, !d.cont.length); ok('passagens explicadas e planos existem ' + d.pas + d.pl, !d.pas.length && !d.pl.length); ok('salmo com os dois números', d.sl === 'Sl 22 (23), 1-6');

  await abre('hoje/2027-02-12'); ok('Quaresma com contagem', /para a Páscoa/.test(await p.innerText('.rl-epoca'))); await p.click('[data-prop]'); await p.click('[data-pp]'); await p.waitForTimeout(150); await p.click('[data-cumpri]'); await p.waitForTimeout(150); ok('propósito guardado e cumprido', (await set('propositos'))['quaresma-2027'].dias.length === 1);
  await p.click('.rl-lit [data-ref]'); await p.waitForSelector('.rl-dlg .rl-v'); ok('leitura abre o texto', true); await p.click('.rl-x');

  // Bíblia
  await abre('biblia'); await p.fill('.rl-procura input', 'Jo 3,16'); await p.keyboard.press('Enter'); await p.waitForSelector('.rl-v.alvo'); ok('procura por referência', /amou Deus ao mundo/.test(await p.innerText('.rl-v.alvo')));
  await p.click('.rl-v.alvo'); await p.click('[data-m=fav]'); await p.waitForTimeout(200); ok('versículo guardado', (await set('versos')).length === 1);
  await abre('biblia/explicada'); await p.click('[data-plano=marcos]'); await p.waitForTimeout(200); await p.click('.rl-heroi [data-ir]'); await p.waitForSelector('[data-lido]'); await p.click('[data-lido]'); await p.waitForTimeout(300); ok('plano avança', (await set('plano')).feitos.length === 1);

  // orações
  await abre('oracoes/ave'); await p.click('[data-a=apr]'); for (let i = 0; i < 4; i++) await p.click('[data-a=mais]'); const tap = await p.locator('.rl-tapa').count(); await p.click('[data-a=ver]'); ok('de cor: tapa e mostra', tap > 30 && !(await p.locator('.rl-tapa').count())); await p.click('[data-a=mais]'); await p.waitForTimeout(200); ok('fica marcada como sabida', !!(await set('sei')).ave);

  // terço completo e retomar
  await abre('terco'); await p.click('[data-i]'); for (let i = 0; i < 5; i++) await p.click('[data-t=seg]'); await p.click('[data-t=sai]'); await p.waitForSelector('[data-c]'); await p.click('[data-c]'); ok('retoma onde ficou', /Ave Maria 2 de 10/.test(await p.innerText('.tc-cx')));
  for (let i = 0; i < 71; i++) await p.click('[data-t=seg]'); ok('último passo diz Terminar', (await p.innerText('[data-t=seg]')) === 'Terminar'); await p.dblclick('[data-t=seg]', { force: true }).catch(() => {}); await p.waitForTimeout(300); ok('terço até ao fim, contado uma vez', !(await p.$('.tc')) && (await set('tercos')).length === 1);

  // missa
  await abre('missa'); await p.click('[data-i="4"]'); ok('Glória sem conta mostra o texto oficial', /texto oficial/.test(await p.innerText('.rl-passo')));
  const pub = await p.evaluate(async () => (await (await fetch('js/rel-missa.js')).text())); ok('o Missal completo não está no código público', !/consubstancial|imensa glória/.test(pub));
  await p.click('[data-modo=treino]'); await p.click('[data-ver]'); await p.click('[data-s="1"]'); ok('treino avança', /2 de/.test(await p.innerText('.rl-treino')));

  // play: anda sozinho, pára na pausa e separa as vozes (voz a fingir e relógio controlado)
  const c2 = await b.newContext({ viewport: { width: 360, height: 780 }, reducedMotion: 'reduce' }); await c2.route(/^https:/, (r) => r.abort()); const q = await c2.newPage(); q.on('pageerror', (e) => errs.push(e.message));
  await q.addInitScript(() => {
    window.dito = []; window.SpeechSynthesisUtterance = function (t) { this.text = t; }; let t = 0;
    Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => (window.semVozes ? [] : [{ name: 'Raquel', lang: 'pt-PT' }, { name: 'Luciana', lang: 'pt-BR' }]), cancel: () => clearTimeout(t), speak: (u) => { window.dito.push([u.text, u.pitch, u.voice.name]); t = setTimeout(() => u.onend(), 400); }, addEventListener() {} } });
  });
  await q.clock.install(); await q.goto('http://localhost:8765/#/religiao/terco'); await q.clock.runFor(3000); await q.waitForSelector('[data-i]'); await q.click('[data-i]'); await q.waitForSelector('.tc.toca'); ok('Rezar agora começa logo a tocar', true);
  const tit = () => q.innerText('.tc-cx h2'); await q.clock.runFor(16000); ok('o terço anda sozinho', /Ave Maria/.test(await tit()));
  const fal = await q.evaluate(() => [...document.querySelectorAll('.rl-fala')].map((x) => [x.classList.contains('todos'), x.innerText])); ok('Ave Maria dividida em duas vozes', fal.length === 2 && !fal[0][0] && /Quem guia[\s\S]*Jesus\.$/.test(fal[0][1]) && fal[1][0] && /Todos[\s\S]*Santa Maria/.test(fal[1][1]));
  const dt = await q.evaluate(() => window.dito); ok('vozes diferentes, só pt-PT', dt.find((x) => /^Ave Maria/.test(x[0]))[1] < 1 && dt.find((x) => /^Santa Maria/.test(x[0]))[1] === 1 && dt.every((x) => x[2] === 'Raquel'));
  await q.click('[data-t=play]'); const t0 = await tit(); await q.clock.runFor(30000); ok('pausa pára mesmo', (await tit()) === t0 && !(await q.$('.tc.toca')));
  await q.click('[data-modo=eu]'); await q.evaluate(() => { window.dito = []; }); await q.click('[data-t=play]'); await q.clock.runFor(30000); const eu = await q.evaluate(() => window.dito.map((x) => x[0])); ok('Eu respondo: cala a parte de todos', eu.length > 1 && !eu.some((x) => /^Santa Maria/.test(x)) && /Tu respondes/.test(await q.innerText('.tc-cx')));
  await q.click('[data-modo=mudo]'); await q.evaluate(() => { window.dito = []; }); const t1 = await tit(); await q.clock.runFor(30000); ok('Sem som: anda ao ritmo e não fala', (await tit()) !== t1 && !(await q.evaluate(() => window.dito.length)));
  for (let i = 0; i < 90 && await q.$('.tc'); i++) await q.clock.runFor(30000); await q.clock.runFor(500); ok('chega ao fim sozinho e conta uma vez', !(await q.$('.tc')) && (await q.evaluate(async () => (await import('./js/db.js')).db.get('settings', 'rel:tercos'))).length === 1);
  await q.evaluate(() => { location.hash = '#/religiao/missa'; }); await q.clock.runFor(1500); await q.waitForSelector('[data-toca]'); await q.click('[data-toca]'); await q.waitForSelector('.tc.toca'); await q.clock.runFor(60000); ok('a missa anda sozinha', (await tit()) !== 'Entrada');
  ok('leitor do terço e da missa cabe a 360', await q.evaluate(() => [...document.querySelectorAll('.tc-pe *, .tc-topo *')].every((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 0.5; })));
  for (let i = 0; i < 60 && await q.$('.tc'); i++) await q.clock.runFor(30000); ok('a missa chega ao fim', !(await q.$('.tc')));
  await q.evaluate(() => { window.semVozes = true; }); await q.click('[data-toca]'); await q.click('.tc [data-modo=tudo]').catch(() => {}); await q.clock.runFor(500); ok('sem voz portuguesa passa a sem som', (await q.getAttribute('[data-modo=mudo]', 'aria-checked')) === 'true' && !!(await q.$('.tc.toca'))); await c2.close();

  // espaço privado
  await p.evaluate(() => { location.hash = '#/religiao/privado'; }); await p.waitForSelector('.keypad'); ok('espaço privado pede código', !(await p.$('.rl-exame')));
  for (let k = 0; k < 2; k++) { for (const x of '135790') await p.click(`[data-k="${x}"]`); await p.waitForTimeout(350); } await p.waitForTimeout(1200); if (await p.$('[data-of=nao]')) await p.click('[data-of=nao]'); await p.waitForSelector('.rl-exame');
  await p.check('[data-e="0.0"]'); await p.fill('[data-n]', 'segredo'); await p.waitForTimeout(600); ok('exame guardado', (await set('priv:exame')).n === 'segredo'); await p.click('[data-feito]'); await p.waitForTimeout(300); ok('depois da confissão só fica a data', !(await set('priv:exame')) && (await set('priv:confissoes')).length === 1);
  await p.click('[data-aba=int]'); await p.fill('.rl-nova input', 'Pela família'); await p.click('.rl-nova button'); await p.waitForTimeout(200); ok('intenção guardada', (await set('priv:intencoes'))[0].t === 'Pela família'); await p.click('[data-tranca]'); await p.waitForSelector('.keypad'); ok('volta a trancar', true);

  // lembretes
  const l = await p.evaluate(async () => { const E = await import('./js/eventos.js'), P = await import('./js/push.js'); const f = await E.checkLembretes(new Date(2027, 0, 12, 12, 1)); const a = await P.buildAvisos(new Date(2027, 0, 12, 8, 0)); return { f: f.map((x) => x[0].title), a: a.filter((x) => /rel-/.test(x.tag)).map((x) => x.u) }; });
  ok('Angelus toca ao meio-dia e há avisos com a app fechada', l.f.includes('Hora do Angelus') && l.a.length >= 26 && l.a.every((u) => u.startsWith('./#/religiao/')));
  await p.evaluate(() => document.querySelectorAll('.ev-toast button').forEach((x) => x.click()));

  // nada sai do ecrã
  for (const w of [360, 420, 1440]) { await p.setViewportSize({ width: w, height: 900 }); for (const r of ['hoje', 'biblia', 'biblia/explicada', 'biblia/Sl/118', 'oracoes', 'terco', 'missa']) { await abre(r); const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (x > 0) ok(`${r} a ${w}px não transborda`, false); } }
  ok('sem erros ' + errs.join(' | '), !errs.length); await b.close(); process.exit(mau);
})();
