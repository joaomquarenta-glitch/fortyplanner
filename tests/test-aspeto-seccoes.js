// O interior das secções a condizer com o Início: tarefas logo no topo do Trabalho, destinos nas Viagens, topos de um lado ao outro e nada repetido.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mau = 0; const ok = (t, v, x = '') => { console.log((v ? '✓ ' : '✗ FALHOU ') + t + (v ? '' : ' ' + JSON.stringify(x))); if (!v) mau = 1; };
(async () => {
  const b = await chromium.launch();
  const corre = async (tag, w, h, tema) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 861, locale: 'pt-PT', timezoneId: 'Europe/Lisbon' });
    await ctx.route(/^https:/, (r) => r.abort());
    await ctx.addInitScript((t) => localStorage.setItem('fp-theme', t), tema);
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
    const ir = async (s) => { await p.evaluate((x) => { location.hash = '#/' + x; }, s); await p.waitForTimeout(900); await p.evaluate(() => scrollTo(0, 0)); };
    const foto = async (n) => { if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/${tag}-${n}.png` }); };
    await p.goto('http://localhost:8765/'); await p.waitForTimeout(900);

    // Sem nada guardado
    const largo = [];
    for (const s of ['trabalho', 'viagens', 'festivais', 'familia', 'reunioes', 'musica', 'fotografia', 'criar', 'filmes', 'relaxar', 'casa', 'dinheiro', 'livros', 'saude', 'gold', 'pilates', 'oppo', 'religiao', 'sonhos', 'herois', 'podcast', 'calendario', 'revisao', 'mente', 'instagram']) {
      await ir(s); const m = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (m > 0) largo.push(s + ' ' + m);
      if (['viagens', 'festivais', 'familia'].includes(s)) {
        const t = await p.evaluate(() => { const h = document.querySelector('#main .page-head.vz'), r = h && h.getBoundingClientRect(); return h && { w: r.width, h: r.height, foto: !!h.querySelector('.re'), h1: document.querySelectorAll('#main h1').length, t: h.querySelector('h1').textContent, bt: [...h.querySelectorAll('.btn')].filter((x) => x.offsetParent).map((x) => x.offsetHeight) }; });
        ok(`${tag} ${s}: sem nada, o topo é uma fotografia grande com um botão`, t && t.w >= w - 20 && t.h > 400 && t.foto && t.h1 === 1 && t.bt.length && t.bt.every((x) => x >= 48), t); await foto(s);
      }
      if (['reunioes', 'musica', 'fotografia'].includes(s)) { const n = await p.locator('#main .vz-caixa .re').count(); ok(`${tag} ${s}: caixa por preencher com fotografia`, n === 1, n); await foto(s); }
      if (['filmes', 'relaxar'].includes(s)) {
        await p.waitForFunction((q) => Math.abs(document.querySelector(q).getBoundingClientRect().left) < 1, s === 'filmes' ? '.sv-hero' : '.rx-hero', { timeout: 5000 }).catch(() => {}); // a entrada anima o tamanho
        const t = await p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { l: r.left, w: r.width, raio: getComputedStyle(document.querySelector(q)).borderRadius }; }, s === 'filmes' ? '.sv-hero' : '.rx-hero');
        ok(`${tag} ${s}: o topo vai de um lado ao outro`, Math.abs(t.l) < 1 && t.w >= w - 20 && t.raio === '0px', t); await foto(s);
      }
      if (s === 'filmes') { const n = await p.evaluate(() => { const r = {}; [...document.querySelectorAll('#main button')].filter((e) => e.offsetParent).forEach((e) => { const t = e.textContent.trim(); r[t] = (r[t] || 0) + 1; }); return r; }); ok(`${tag} filmes: «Ligar ao Stremio» e «Juntar à mão» só uma vez`, n['Ligar ao Stremio'] === 1 && n['Juntar à mão'] === 1, n); }
    }
    // Com a conta ligada e sem filmes, a conta continua à mão na barra
    await ir('filmes'); const lig = await p.evaluate(() => { document.querySelector('.sv-bar').classList.add('ligado'); return [!!document.querySelector('#sv-conta').offsetParent, !!document.querySelector('.sv-hero [data-ligar]').offsetParent]; }); ok(`${tag} filmes: ligada, a conta fica na barra`, lig[0] && !lig[1], lig);
    ok(`${tag}: nenhuma secção passa da largura do ecrã`, !largo.length, largo);

    // Um destino abre a viagem já com o nome e o país
    await ir('viagens'); const d = await p.locator('.vg-dest button').count(); ok(`${tag} viagens: seis destinos`, d === 6, d);
    await p.locator('.vg-dest button', { hasText: 'Roma' }).click(); await p.waitForTimeout(400);
    const f = await p.evaluate(() => { const x = document.querySelector('dialog[open] form'); return x && { d: x.destino.value, p: x.pais.value, foco: document.activeElement.name }; });
    ok(`${tag} viagens: tocar em Roma abre a viagem preenchida`, f && f.d === 'Roma' && f.p === 'Itália' && f.foco === 'inicio', f);
    await p.evaluate(() => document.querySelector('dialog[open]').close());

    // Trabalho com tarefas
    await p.evaluate(async () => { const { db } = await import('./js/db.js'); const dia = (n) => { const x = new Date(Date.now() + n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
      const T = [['Preparar a apresentação', 'Alta', 'todo', 'Projeto', 2], ['Responder aos e-mails', 'Média', 'todo', 'Escritório', 1], ['Marcar a reunião de janeiro', 'Baixa', 'todo', 'Equipa', -1], ['Rever o relatório do mês', 'Alta', 'doing', 'Projeto', 0], ['Arquivar as faturas', 'Baixa', 'done', 'Escritório', 0]];
      for (const [i, [title, priority, status, tag, due]] of T.entries()) await db.set('trabalho', 'x' + i, { id: 'x' + i, title, priority, status, tag, due: dia(due), assigned: dia(0), plan: dia(0), doneDate: status === 'done' ? dia(0) : null, notes: '', created: new Date().toISOString(), updated: new Date().toISOString() }); });
    await ir('inicio'); await ir('trabalho'); await p.waitForFunction(() => document.querySelectorAll('.wk-card').length === 5, null, { timeout: 8000 }).catch(() => {});
    await p.evaluate(() => Promise.all([...document.querySelectorAll('.wk-col')].flatMap((c) => c.getAnimations()).map((x) => x.finished.catch(() => {})))); // as colunas entram a crescer: mede-se no fim
    const t = await p.evaluate(() => { const Y = (q) => document.querySelector(q).getBoundingClientRect(), cor = (q) => getComputedStyle(document.querySelector(q)).backgroundColor;
      return { quadro: Y('.wk-card').top, energia: Y('#wk-energy').top, fim: Y('#wk-board').bottom, linha: document.querySelector('#wk-lin').innerText.replace(/\s+/g, ' ').trim(), cores: [cor('.wk-card .p-0'), cor('.wk-card .p-1'), cor('.wk-card .p-2')], larg: [...document.querySelectorAll('.wk-col')].map((e) => Math.round(e.getBoundingClientRect().width)) }; });
    ok(`${tag} trabalho: a primeira tarefa aparece no primeiro ecrã`, t.quadro < h * .75, t); ok(`${tag} trabalho: energia e foco vêm depois das tarefas`, t.energia >= t.fim, t);
    ok(`${tag} trabalho: os números numa linha`, t.linha === '3 para fazer 1 em curso 1 finalizada 3 prazos em 7 dias 1 atrasada', t.linha);
    ok(`${tag} trabalho: cada prioridade tem a sua cor`, new Set(t.cores).size === 3 && t.cores[0] === 'rgb(242, 109, 125)', t.cores); ok(`${tag} trabalho: as três colunas são iguais`, Math.max(...t.larg) - Math.min(...t.larg) <= 1, t.larg);
    await foto('trabalho'); await p.evaluate(() => scrollTo(0, innerHeight * .8)); await p.waitForTimeout(300); await foto('trabalho2');
    await p.evaluate(() => scrollTo(0, 0)); await p.click('.wk-nav [data-nova]'); ok(`${tag} trabalho: «Nova tarefa» abre o formulário`, await p.locator('#wk-dialog[open]').count() === 1);
    ok(`${tag}: sem erros`, !errs.length, errs); await ctx.close();
  };
  await Promise.all([corre('tel', 412, 915, 'vidro-claro'), corre('pc', 1440, 900, 'vidro-escuro'), corre('pequeno', 360, 740, 'nexus'), corre('tablet', 1000, 760, 'nuvens-claro')]);
  await b.close(); process.exit(mau);
})().catch((e) => { console.log('ERRO', e); process.exit(1); });
