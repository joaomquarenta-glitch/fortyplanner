// As filas do Início (js/filas.js): setas, nomes, a caixa à vista que não se perde quando o Início se redesenha, caixas escondidas.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mal = 0; const ok = (t, v) => { console.log((v ? '✓ ' : '✗ FALHOU ') + t); if (!v) mal = 1; };
(async () => {
  const b = await chromium.launch();
  const corre = async (w, h) => {
    const tel = w < 861, c = await b.newContext({ viewport: { width: w, height: h }, locale: 'pt-PT', reducedMotion: 'reduce', ...(tel ? { hasTouch: true, isMobile: true } : {}) }); await c.route(/^https:/, (r) => r.abort());
    const p = await c.newPage(), errs = [], as = async (h) => { const d = new Date(); d.setHours(h, 30, 0, 0); await p.clock.setFixedTime(d); }; await as(9); p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
    await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.in-fila .dia-mov', { state: 'attached' }); await p.waitForTimeout(1200);
    const toca = (q) => (tel ? p.tap(q) : p.click(q)), T = (t, v) => ok(w + ' ' + t, v);
    // [nome marcado, nome no meio, seta da esquerda, seta da direita]
    const est = (f) => p.evaluate((f) => { const F = document.querySelector(`[data-fila=${f}]`), R = F.querySelector('.fx-rolo').getBoundingClientRect(), m = (R.left + R.right) / 2, v = (q) => getComputedStyle(F.querySelector(q)).visibility === 'visible' && F.querySelector(q).getClientRects().length > 0;
      const meio = [...F.querySelectorAll('.card')].filter((e) => e.getClientRects().length).find((e) => { const r = e.getBoundingClientRect(); return Math.abs((r.left + r.right) / 2 - m) < 3; });
      return [[...F.querySelectorAll('.fx-pts [aria-current=true]')].map((x) => x.textContent).join('+'), meio && meio.className.match(/dia-(?:sono|agua|mov)|in-(?:kpi-fam|pulse|habits|kpi-ig|kpi-sd|year|balance)|mt-rev/)?.[0], v('.fx-seta.e'), v('.fx-seta.d')].join(); }, f);
    const espera = async (f, q) => { let v; for (let i = 0; i < 40; i++) { v = await est(f); if (v === q) break; await p.waitForTimeout(100); } return v; };
    const e = async (t, f, q) => { const v = await espera(f, q); T(t + ' ' + v, v === q); };

    T('três filas, com os nomes por ordem', await p.evaluate(() => [...document.querySelectorAll('.in-fila')].map((f) => [...f.querySelectorAll('.fx-pts button')].map((x) => x.textContent).join()).join(' / ')) === `Sono,Água,Movimento / Família,Diário,Hábitos,Instagram,Saúde / ${new Date().getFullYear()},Equilíbrio,Revisão`);
    await e('começa na primeira, só com a seta da direita', 'corpo', 'Sono,dia-sono,false,true');
    await p.locator('[data-fila=corpo]').scrollIntoViewIfNeeded(); await toca('[data-fila=corpo] .fx-seta.d'); await e('a seta passa à seguinte', 'corpo', 'Água,dia-agua,true,true');
    await toca('[data-fila=corpo] .fx-seta.d'); await e('na última some a seta da direita', 'corpo', 'Movimento,dia-mov,true,false');
    await toca('[data-fila=corpo] .fx-seta.e'); await e('e volta atrás', 'corpo', 'Água,dia-agua,true,true');
    await toca('[data-fila=vida] [data-fl=ig]'); await e('o nome vai logo para a caixa', 'vida', 'Instagram,in-kpi-ig,true,true'); await e('as outras filas ficam onde estavam', 'corpo', 'Água,dia-agua,true,true');
    // mexer na água redesenha as caixas do corpo; a sincronização redesenha o Início todo
    await toca('.cx-agua .btn >> nth=0'); await p.waitForTimeout(400); T('o botão da caixa à vista funciona', /^0,25 L de 2 L/.test(await p.textContent('.cx-agua .cx-p'))); await e('depois de mais um copo, a mesma caixa', 'corpo', 'Água,dia-agua,true,true');
    await p.evaluate(() => { document.querySelector('.in-fila').marca = 1; window.dispatchEvent(new Event('fp-sync')); }); await p.waitForFunction(() => !document.querySelector('.in-fila').marca, null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(300);
    T('o Início foi mesmo redesenhado', await p.evaluate(() => !document.querySelector('.in-fila').marca)); await e('e cada fila fica na mesma caixa', 'corpo', 'Água,dia-agua,true,true'); await e('também a da família', 'vida', 'Instagram,in-kpi-ig,true,true');
    // escrever numa caixa que não está à vista (chega-se lá com o teclado) traz a caixa toda, e guardar não a tira dali
    await p.fill('[data-qt=passos] input', '3200'); await e('escrever nos passos traz o Movimento', 'corpo', 'Movimento,dia-mov,true,false'); await p.press('[data-qt=passos] input', 'Enter'); await p.waitForTimeout(400); T('os passos ficam guardados', /3 200 passos/.test((await p.textContent('.dia-mov')).replace(/\s+/g, ' '))); await e('e a caixa continua ali', 'corpo', 'Movimento,dia-mov,true,false');
    // carregar na caixa que espreita ao lado só a traz para o meio
    { const r = await p.evaluate(() => { const F = document.querySelector('[data-fila=vida]'); F.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = F.querySelector('.fx-rolo').getBoundingClientRect(); return [r.right - 4, r.top + 40]; }); await (tel ? p.touchscreen.tap(...r) : p.mouse.click(...r)); await e('a caixa que espreita vem para o meio', 'vida', 'Saúde,in-kpi-sd,true,false'); T('sem sair do Início', await p.evaluate(() => location.hash === '#/inicio')); }
    await p.setViewportSize({ width: w - 60, height: h }); await p.waitForTimeout(500); await e('mudar o tamanho da janela deixa a mesma caixa no meio', 'vida', 'Saúde,in-kpi-sd,true,false'); await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500);
    // as setas não tapam o que está escrito nem os botões da caixa à vista
    const tapa = () => p.evaluate(() => [...document.querySelectorAll('.in-fila .fx-seta:not(:disabled)')].flatMap((a) => { const s = a.getBoundingClientRect(), x = s.left + s.width / 2, y = s.top + s.height / 2, F = a.closest('.in-fila');
      return [...F.querySelectorAll('.card :is(button, a, input, textarea, h2, h3, p, label, b, dd, dt, .cx-copos i)')].filter((q) => { const k = q.closest('.card').getBoundingClientRect(); return q.getClientRects().length && k.left >= 0 && k.right <= innerWidth; }).filter((q) => { const g = document.createRange(); g.selectNodeContents(q); return (q.matches('button, a, input, textarea, i') ? [q.getBoundingClientRect()] : [...g.getClientRects()]).some((r) => r.width && Math.hypot(Math.max(r.left - x, x - r.right, 0), Math.max(r.top - y, y - r.bottom, 0)) < s.width / 2); }).map((q) => q.tagName + ' ' + q.textContent.trim().slice(0, 20)); }));
    const maus = []; for (const f of ['corpo', 'vida', 'balanco']) for (const id of await p.evaluate((f) => [...document.querySelectorAll(`[data-fila=${f}] [data-fl]`)].map((x) => x.dataset.fl), f)) { await p.evaluate((id) => document.querySelector(`[data-fl=${id}]`).click(), id); await p.waitForTimeout(250); maus.push(...(await tapa()).map((x) => id + ': ' + x)); }
    T('as setas não tapam nada ' + [...new Set(maus)], !maus.length);
    // esconder: a caixa e o nome saem; com uma só não há setas nem nomes; sem nenhuma, a fila desaparece
    const vis = (q) => p.isVisible(q), org = async (...ids) => { await p.evaluate(() => scrollTo(0, 0)); await toca('#in-org'); await p.waitForTimeout(300); for (const id of ids) await toca(`[data-bt-vis=${id}]`); await toca('[data-bt-fim]'); await p.waitForTimeout(500); };
    await org('agua'); T('caixa escondida: sai ela e o nome', !await vis('.dia-agua') && !await vis('[data-fl=agua]') && await vis('[data-fl=mov]'));
    await org('mov'); T('uma caixa só: sem setas nem nomes', await vis('.dia-sono') && !await vis('[data-fila=corpo] .fx-pts') && !await vis('[data-fila=corpo] .fx-seta.d'));
    await org('sono'); T('nenhuma: a fila desaparece sem deixar espaço', !await vis('[data-fila=corpo]'));
    await org('sono', 'agua', 'mov'); await e('mostrar outra vez', 'corpo', 'Sono,dia-sono,false,true');
    // a fila do corpo abre na caixa certa para a hora
    const abre = async () => { await p.reload(); await p.waitForSelector('.in-fila .dia-mov', { state: 'attached' }); };
    for (const [h, q] of [[0, 'Sono,dia-sono,false,true'], [11, 'Sono,dia-sono,false,true'], [12, 'Água,dia-agua,true,true'], [17, 'Água,dia-agua,true,true'], [18, 'Movimento,dia-mov,true,false'], [23, 'Movimento,dia-mov,true,false']]) { await as(h); await abre(); await e('às ' + h + ' h', 'corpo', q); }
    await e('as outras filas abrem na primeira', 'vida', 'Família,in-kpi-fam,false,true');
    const redesenha = async () => { await p.evaluate(() => { document.querySelector('.in-fila').marca = 1; window.dispatchEvent(new Event('fp-sync')); }); await p.waitForFunction(() => !document.querySelector('.in-fila').marca, null, { timeout: 8000 }); };
    await p.locator('[data-fila=corpo]').scrollIntoViewIfNeeded(); await toca('[data-fl=sono]'); await e('quem escolhe outra', 'corpo', 'Sono,dia-sono,false,true'); await redesenha(); await e('fica com a que escolheu', 'corpo', 'Sono,dia-sono,false,true');
    await as(13); await redesenha(); await e('com a app aberta, muda com a parte do dia', 'corpo', 'Água,dia-agua,true,true');
    await org('agua'); await abre(); await e('se a da hora está escondida, abre na primeira', 'corpo', 'Sono,dia-sono,false,true'); await org('agua');
    T('sem erros ' + errs, !errs.length); await c.close();
  };
  await Promise.all([corre(412, 900), corre(1440, 900)]);
  await b.close(); process.exit(mal);
})().catch((e) => { console.error(e); process.exit(1); });
