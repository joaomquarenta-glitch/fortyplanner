const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext(); const p = await ctx.newPage();
  await ctx.route(/query\.wikidata\.org/, (r) => r.fulfill({ status: 500, body: 'err' }));
  await ctx.route(/wikidata\.org\/w\/api/, (r) => { const u = decodeURIComponent(r.request().url());
    if (/list=search/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ query: { search: /P161/.test(u) ? [{ title: 'Q500' }, { title: 'Q501' }, { title: 'Q999' }] : [] } }) });
    const E = { Q500: { labels: { en: { value: 'Sherlock' } }, claims: { P31: [{ mainsnak: { datavalue: { value: { id: 'Q5398426' } } } }], P345: [{ mainsnak: { datavalue: { value: 'tt1475582' } } }], P577: [{ mainsnak: { datavalue: { value: { time: '+2010-07-25T00:00:00Z', precision: 11 } } } }], P161: [{ mainsnak: { datavalue: { value: { id: 'Q7' } } }, qualifiers: { P4633: [{ datavalue: { value: 'Eurus Holmes' } }] } }] } }, Q501: { labels: { en: { value: 'Good Omens' } }, claims: { P31: [{ mainsnak: { datavalue: { value: { id: 'Q5398426' } } } }], P345: [{ mainsnak: { datavalue: { value: 'tt1869454' } } }] } }, Q999: { labels: { en: { value: 'Um livro' } }, claims: { P31: [{ mainsnak: { datavalue: { value: { id: 'Q571' } } } }] } } };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ entities: E }) }); });
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(500);
  const r = await p.evaluate(async () => (await import('/js/sv-pessoa.js')).filmografiaSegura('Q7'));
  console.log(JSON.stringify(r)); await b.close();
})();
