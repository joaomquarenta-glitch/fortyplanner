// Livros › Leitor: abre EPUB, PDF e Kindle sem proteção, recusa os protegidos, vira páginas, sublinha, guarda onde se vai e traz clássicos.
const { chromium } = require('playwright');
const zlib = require('zlib');
let mal = 0; const ok = (n, v, x) => { console.log((v ? '✓ ' : '✗ FALHOU ') + n + (v || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!v) mal++; };

// ---- ficheiros pequenos, feitos aqui ----
function zip(fs) {
  const l = [], d = []; let o = 0;
  for (const [n, t] of fs) { const b = Buffer.from(t), nm = Buffer.from(n), c = zlib.crc32 ? zlib.crc32(b) : crc(b), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(c >>> 0, 14); h.writeUInt32LE(b.length, 18); h.writeUInt32LE(b.length, 22); h.writeUInt16LE(nm.length, 26); l.push(h, nm, b); const e = Buffer.alloc(46); e.writeUInt32LE(0x02014b50, 0); e.writeUInt16LE(20, 4); e.writeUInt16LE(20, 6); e.writeUInt32LE(c >>> 0, 16); e.writeUInt32LE(b.length, 20); e.writeUInt32LE(b.length, 24); e.writeUInt16LE(nm.length, 28); e.writeUInt32LE(o, 42); d.push(e, nm); o += 30 + nm.length + b.length; }
  const cd = Buffer.concat(d), f = Buffer.alloc(22); f.writeUInt32LE(0x06054b50, 0); f.writeUInt16LE(fs.length, 8); f.writeUInt16LE(fs.length, 10); f.writeUInt32LE(cd.length, 12); f.writeUInt32LE(o, 16); return Buffer.concat([...l, cd, f]);
}
function crc(b) { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c; }
const par = (n, k) => Array.from({ length: n }, (_, i) => `<p>Frase ${k}.${i} do caso: a inspetora viu a Helena Prata junto da montra e contou tudo ao Baltazar antes de a chuva voltar à rua escura.</p>`).join('\n');
const xh = (b) => `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>x</title><style>p{color:red}</style></head><body>${b}</body></html>`;
const epub = (extra = [], tit = 'O caso da montra') => zip([['mimetype', 'application/epub+zip'], ['META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="O/c.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],
  ['O/c.opf', `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="i"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${tit}</dc:title><dc:creator>Autora de Teste</dc:creator><dc:language>pt</dc:language><dc:identifier id="i">t1</dc:identifier></metadata><manifest><item id="n" href="t.ncx" media-type="application/x-dtbncx+xml"/><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/><item id="b" href="b.xhtml" media-type="application/xhtml+xml"/></manifest><spine toc="n"><itemref idref="a"/><itemref idref="b"/></spine></package>`],
  ['O/t.ncx', '<?xml version="1.0"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><navMap><navPoint id="1"><navLabel><text>A montra</text></navLabel><content src="a.xhtml"/></navPoint><navPoint id="2"><navLabel><text>A chuva</text></navLabel><content src="b.xhtml#x"/></navPoint></navMap></ncx>'],
  ['O/a.xhtml', xh(`<h1>A montra</h1><script>window.MAU=1</script><p onclick="window.MAU=1">Primeira <b>pala</b>vra com <i>itálico</i>.</p><img src="nada.png" onerror="window.MAU=1"/>${par(40, 1)}`)], ['O/b.xhtml', xh(`<h1 id="x">A chuva</h1>${par(30, 2)}<p>Fim da história.</p>`)], ...extra]);
function kindle(cifra) {
  const t = Buffer.from('<html><head></head><body><h1>Capítulo do Kindle</h1>' + par(12, 3) + '</body></html>'), tit = Buffer.from('Livro do Kindle'), r0 = Buffer.alloc(16 + 232 + tit.length + 4); r0.writeUInt16BE(1, 0); r0.writeUInt32BE(t.length, 4); r0.writeUInt16BE(1, 8); r0.writeUInt16BE(4096, 10); r0.writeUInt16BE(cifra, 12);
  r0.write('MOBI', 16); r0.writeUInt32BE(232, 20); r0.writeUInt32BE(2, 24); r0.writeUInt32BE(65001, 28); r0.writeUInt32BE(6, 36); r0.writeUInt32BE(248, 84); r0.writeUInt32BE(tit.length, 88); r0[95] = 22; r0.writeUInt32BE(2, 108); r0.writeUInt32BE(0xffffffff, 244); tit.copy(r0, 248);
  const h = Buffer.alloc(78 + 16 + 2); h.write('Livro'); h.write('BOOK', 60); h.write('MOBI', 64); h.writeUInt16BE(2, 76); h.writeUInt32BE(96, 78); h.writeUInt32BE(96 + r0.length, 86); return Buffer.concat([h, r0, t]);
}
const mil = (w) => w + ' palavra'.repeat(45) + '.', VELHO = zip([['mimetype', 'application/epub+zip'], ['META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="c.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'], ['c.opf', '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="i"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Velho</dc:title><dc:identifier id="i">v</dc:identifier></metadata><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/></spine></package>'],
  ['a.xhtml', xh(`<h1>ROSTO</h1><h1>VOLUME I</h1><h2>I</h2><br/><br/>\n${mil('Um')}<br/>\n<br/>\n${mil('Dois')}<br/><br/>verso um<br/>\noutro verso<br/><br/>\n${mil('Tres')}<h2>II</h2><p>${mil('Quatro')}</p><h2>III</h2><p>${mil('Cinco')}</p>`)]]);
const CLASSICO = epub([], 'Texto trazido');

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const pg0 = await b.newPage(); await pg0.setContent('<h1>Livro em PDF</h1>' + par(60, 4)); const pdf = await pg0.pdf({ format: 'A5', margin: { top: '2cm', bottom: '2cm', left: '2cm', right: '2cm' } }); await pg0.close();
  for (const [nome, vp, op] of [['telemóvel', { width: 412, height: 915 }, { isMobile: true, hasTouch: true }], ['computador', { width: 1440, height: 900 }, {}]]) {
    const c = await b.newContext({ viewport: vp, locale: 'pt-PT', serviceWorkers: 'allow', ...op }), erros = []; let pedidos = [];
    await c.route(/^https:/, (r) => {
      const u = r.request().url(), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: h });
      if (/wiktionary/.test(u)) return r.fulfill({ headers: h, contentType: 'application/json', body: JSON.stringify({ query: { pages: [{ extract: '= Português =\n\n== Substantivo ==\nmon.tra, feminino\nvidro da loja onde os artigos ficam à vista\n\n= Inglês =\n== Verbo ==\nmontra\noutra coisa' }] } }) });
      if (/planner-classicos/.test(u)) { pedidos.push(r.request().postDataJSON()); return r.fulfill({ headers: h, contentType: 'application/epub+zip', body: CLASSICO }); }
      if (/planner-resumo/.test(u)) { pedidos.push(r.request().postDataJSON()); return r.fulfill({ headers: h, contentType: 'application/json', body: JSON.stringify({ texto: 'A inspetora vê a Helena junto da montra.' }) }); }
      return r.abort();
    });
    const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => erros.push(e.message)); p.on('dialog', (d) => d.accept());
    await p.addInitScript(() => { sessionStorage.setItem('fp-lv-tab', 'ler'); localStorage.setItem('fp-abertura', new Date().toDateString()); });
    await p.goto('http://localhost:8765/#/livros'); await p.waitForSelector('.ll-li');
    const mete = (name, buffer) => p.setInputFiles('[data-ler-fich]', { name, mimeType: 'application/octet-stream', buffer });
    const toque = (s) => p.evaluate((x) => document.querySelector(x).click(), s), pe = () => p.evaluate(() => document.querySelector('.le-pe').innerText.replace(/\s+/g, ' '));
    const sai = async () => { await toque('.le [data-sai]'); await p.waitForSelector('dialog.le', { state: 'detached' }); await p.waitForTimeout(250); };
    const recado = () => p.evaluate(() => document.querySelector('#lv-toast').textContent);
    ok(nome + ': o separador cabe no ecrã', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && !document.querySelector('#lv-kpis').checkVisibility()));
    ok(nome + ': o texto do botão fica ao meio', await p.evaluate(() => { const e = document.querySelector('.ll-abrir .btn'), g = document.createRange(); g.selectNodeContents(e.firstChild); const a = g.getBoundingClientRect(), r = e.getBoundingClientRect(); return Math.abs((a.top + a.bottom) / 2 - (r.top + r.bottom) / 2) < 3; }));

    // livros antigos: parágrafos só com <br><br>, versos, e folhas de rosto no índice
    const velho = await p.evaluate(async (b64) => { const { abreLivro } = await import('./js/leitor-livro.js'), L = await abreLivro(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))])); return { b: L.B.map((x) => x.c + ':' + L.W[x.a]).join(' '), t: L.toc.map((x) => x.t).join('|') }; }, VELHO.toString('base64'));
    ok(nome + ': parágrafos e versos dos livros antigos', velho.b.startsWith('h:ROSTO h:VOLUME h:I p:Um p:Dois l:verso l:outro p:Tres'), velho.b.slice(0, 120)); ok(nome + ': o índice só mostra capítulos e volumes', velho.t === 'VOLUME I|Capítulo I|Capítulo II|Capítulo III', velho.t);

    // recusas claras
    await mete('a.epub', epub([['META-INF/rights.xml', '<x/>']])); await p.waitForFunction(() => /proteção da loja/.test(document.querySelector('#lv-toast').textContent)); ok(nome + ': EPUB protegido é recusado com a razão', true);
    await mete('a.azw3', kindle(2)); await p.waitForTimeout(400); ok(nome + ': Kindle protegido também', /proteção da loja/.test(await recado()));
    await mete('a.txt', Buffer.from('olá')); await p.waitForFunction(() => /EPUB, PDF/.test(document.querySelector('#lv-toast').textContent)); ok(nome + ': ficheiro que não é livro é recusado', await p.evaluate(async () => (await (await import('./js/db.js')).db.all('livros')).length === 0));

    // EPUB
    await mete('montra.epub', epub()); await p.waitForSelector('.le-fer'); await p.waitForTimeout(500);
    ok(nome + ': o EPUB abre com as palavras inteiras e o itálico', await p.evaluate(() => /Primeira palavra com itálico\./.test(document.querySelector('.le-fl').textContent) && document.querySelector('.le-fl i.it').textContent.trim() === 'itálico.'));
    ok(nome + ': nada do que vem no livro corre na app', await p.evaluate(() => window.MAU === undefined && !document.querySelector('.le-fl script, .le-fl [onclick], .le-fl style')));
    ok(nome + ': o leitor enche o ecrã e nada passa das margens', await p.evaluate(() => { const d = document.querySelector('dialog.le').getBoundingClientRect(), j = document.querySelector('.le-jan').getBoundingClientRect(), t = document.querySelector('.le-top').getBoundingClientRect(), f = document.querySelector('.le-pe').getBoundingClientRect(); return d.width === innerWidth && Math.abs(d.height - innerHeight) < 2 && d.top === 0 && j.top >= t.bottom && j.bottom <= f.top; }));
    ok(nome + (op.isMobile ? ': uma coluna' : ': duas páginas lado a lado'), await p.evaluate(() => { const j = document.querySelector('.le-jan').getBoundingClientRect(); return new Set([...document.querySelectorAll('.le-fl p')].map((e) => Math.round(e.getClientRects()[0].left)).filter((x) => x >= j.left - 1 && x < j.right)).size; }) === (op.isMobile ? 1 : 2));
    const a0 = await pe(); if (op.isMobile) await p.touchscreen.tap(390, 400); else await p.keyboard.press('ArrowRight'); await p.waitForTimeout(400); const a1 = await pe(); ok(nome + ': vira a página', a0 !== a1, [a0, a1]);
    const vira = async (k) => { await p.keyboard.press(k); await p.waitForTimeout(320); }; for (let i = 0; i < 25 && !/A chuva/.test(await p.textContent('.le-top b')); i++) await vira('ArrowRight');
    ok(nome + ': passa sozinho para o capítulo seguinte, na primeira página', await p.evaluate(() => { const j = document.querySelector('.le-jan').getBoundingClientRect(), h = document.querySelector('.le-fl h2').getBoundingClientRect(); return h.textContent !== '' && h.left >= j.left - 1 && h.right <= j.right + 1; }));
    await vira('ArrowLeft'); ok(nome + ': e volta à última página do anterior', await p.textContent('.le-top b') === 'A montra'); await vira('ArrowRight');
    // sublinhar e nota
    const at = await p.evaluate(() => { const j = document.querySelector('.le-jan').getBoundingClientRect(), v = [...document.querySelectorAll('.le-fl i')].filter((e) => { const r = e.getClientRects(); return r.length === 1 && r[0].left >= j.left && r[0].right <= j.right && r[0].top > j.top + 120 && r[0].bottom < j.bottom && r[0].width > 20; }), x = v.find((e) => /^montra/.test(e.textContent)), k = v.indexOf(x), o = (e) => { const r = e.getBoundingClientRect(); return [r.x + 8, r.y + r.height / 2]; }; return [o(x), o(v[k + 2])]; });
    if (op.isMobile) { const s = await c.newCDPSession(p), t = (type, q) => s.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] }); await t('touchStart', at[0]); await p.waitForTimeout(450); await t('touchEnd'); } else await p.mouse.dblclick(...at[0]);
    await p.waitForSelector('.le-pop:not([hidden])'); await p.waitForFunction(() => /vidro da loja/.test(document.querySelector('.le-pop').textContent)); ok(nome + ': o dicionário explica a palavra', !/mon\.tra|outra coisa/.test(await p.textContent('.le-pop')));
    await p.click('.le-pop [data-n]'); await p.fill('.le-pop input', 'Pista importante'); await p.keyboard.press('Enter'); await p.waitForTimeout(200); ok(nome + ': sublinha com nota', await p.locator('.le-fl .h-y.nt').count() === 1);
    await toque('.le [data-f=procurar]'); await p.fill('.le [data-q]', 'inspetora viu a hel'); await p.waitForTimeout(300); ok(nome + ': procura uma frase no livro todo', /^70 resultados/.test(await p.textContent('.le [data-qr]')), await p.textContent('.le [data-qr] p')); await p.keyboard.press('Escape'); await p.waitForTimeout(150); ok(nome + ': Esc fecha só o painel', await p.locator('dialog.le').count() === 1 && await p.locator('.le-fol').isHidden());
    await toque('.le [data-f=quem]'); ok(nome + ': encontra as pessoas até esta página', /Helena Prata/.test(await p.textContent('.le-fol')) && /Baltazar/.test(await p.textContent('.le-fol')));
    await toque('.le [data-f=letra]'); await p.click('.le [data-v=noite]'); await p.locator('.le [data-r=fs]').fill('30'); await p.waitForTimeout(300); const cap = await p.textContent('.le-top b'); ok(nome + ': com letra maior fica no mesmo sítio', cap === 'A chuva' && await p.evaluate(() => document.querySelector('dialog.le').dataset.tom === 'noite')); await toque('.le [data-fe]'); await toque('.le [data-marca]');
    const antes = await pe(); await sai();
    const g = await p.evaluate(async () => { const { db } = await import('./js/db.js'), l = (await db.all('livros')).filter(([k]) => !k.includes(':'))[0][1]; return { l, e: await db.get('settings', 'leitor:' + l.id), f: !!(await db.get('livros', 'ficheiro:' + l.id)).blob }; });
    ok(nome + ': fica na estante, com a página de hoje', g.f && g.l.title === 'O caso da montra' && g.l.author === 'Autora de Teste' && g.l.status === 'a-ler' && g.l.format === 'eBook' && g.l.log.length === 1 && g.l.log[0].page > 1 && g.l.pages >= g.l.log[0].page, g.l);
    ok(nome + ': página, sublinhado, nota e marca guardados', g.e.pos > 900 && g.e.hs.length === 1 && g.e.hs[0].n === 'Pista importante' && g.e.ms.length === 1, g.e);
    await p.reload(); await p.waitForSelector('.ll-agora [data-ler]'); await p.click('.ll-b [data-ler]'); await p.waitForSelector('.le-fer'); await p.waitForTimeout(500); ok(nome + ': reabre onde ficou', await pe() === antes, [await pe(), antes]);
    // leu-se mais noutro aparelho
    await p.evaluate(async (id) => { const { db } = await import('./js/db.js'), k = 'leitor:' + id, s = await db.get('settings', k); await db.set('settings', k, { ...s, pos: 0, t: Date.now() + 5000 }); dispatchEvent(new CustomEvent('fp-sync', { detail: { stores: ['settings'] } })); }, g.l.id); await p.waitForTimeout(400); ok(nome + ': segue a página lida no outro aparelho', /Página 1 de/.test(await pe()), await pe());
    // resumo e fim
    await p.evaluate(async () => { (await import('./js/sync.js')).syncApi; }); await toque('.le [data-f=indice]'); await p.locator('.le-li', { hasText: 'A chuva' }).first().click(); await toque('.le [data-f=resumo]'); await p.waitForSelector('[data-rsmais]'); await p.click('[data-rsmais]'); await p.waitForFunction(() => /sincronização/.test(document.querySelector('.le-fol').textContent)); ok(nome + ': sem conta, o resumo diz o que falta', !pedidos.length); await toque('.le [data-fe]');
    for (let i = 0; i < 30 && await p.locator('.le [data-lido]').count() === 0; i++) await vira('ArrowRight'); await p.click('.le [data-lido]'); await p.waitForSelector('dialog.le', { state: 'detached' }); await p.waitForSelector('.lx-review'); await p.click('.lx-review [data-rv=close]'); ok(nome + ': no fim marca como lido e pede a avaliação', await p.evaluate(async (id) => (await (await import('./js/db.js')).db.get('livros', id)).status === 'lido', g.l.id));

    // Kindle e PDF
    await mete('k.mobi', kindle(0)); await p.waitForSelector('.le-fer'); await p.waitForTimeout(400); ok(nome + ': abre um livro do Kindle sem proteção', /Capítulo do Kindle/.test(await p.textContent('.le-fl')) && /Frase 3\.11/.test(await p.textContent('.le-fl')));
    ok(nome + ': o cursor não fica preso entre livros', /Página 1 de 2/.test(await pe()), await pe()); await sai();
    await mete('p.pdf', pdf); await p.waitForSelector('.le-fer'); await p.waitForTimeout(500); ok(nome + ': do PDF tira o texto por parágrafos', await p.evaluate(() => /Livro em PDF/.test(document.querySelector('.le-fl').textContent) && [...document.querySelectorAll('.le-fl p')].filter((e) => /^Frase 4\.\d+ do caso.*rua escura\.\s*$/.test(e.textContent)).length > 50), await p.evaluate(() => [...document.querySelectorAll('.le-fl p')].slice(0, 4).map((e) => e.textContent)));
    await toque('.le [data-f=letra]'); await p.click('.le [data-tal="1"]'); await toque('.le [data-fe]'); await p.waitForSelector('.le-pdf canvas'); await p.waitForTimeout(300); ok(nome + ': e mostra a página original, dentro do ecrã', await p.evaluate(() => { const r = document.querySelector('.le-pdf canvas').getBoundingClientRect(); return r.width > 250 && r.left >= 0 && r.right <= innerWidth && r.top >= 60 && r.bottom <= innerHeight - 76; })); await vira('ArrowRight'); ok(nome + ': e vira páginas do PDF', /Página 2 de/.test(await pe()), await pe()); await sai(); ok(nome + ': um PDF sem título fica com o nome do ficheiro', await p.evaluate(async () => (await (await import('./js/db.js')).db.all('livros')).some(([, v]) => v.title === 'p')));

    // clássicos
    await p.fill('[data-cl-q]', 'sherlock holmes aventuras'); await p.waitForTimeout(250); ok(nome + ': diz quando não encontra', /Não encontrei/.test(await p.textContent('[data-cl]'))); await p.fill('[data-cl-q]', 'eca maias'); await p.waitForTimeout(250);
    ok(nome + ': encontra um clássico sem acentos', /^Os Maias/.test(await p.textContent('.ll-li b'))); await p.click('.ll-li'); await p.waitForFunction(() => /sincronização/.test(document.querySelector('#lv-toast').textContent)); ok(nome + ': sem conta, explica porque não traz', !pedidos.length);
    await p.screenshot({ path: `/tmp/leitor-${op.isMobile ? 't' : 'c'}.png`, fullPage: true });

    // lojas e apagar
    await p.evaluate(async () => { const { db } = await import('./js/db.js'); await db.set('livros', 'papel', { id: 'papel', title: 'Pensa num Número', author: 'John Verdon', status: 'por-ler', tags: [], created: '2026-01-01', cover: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }); sessionStorage.setItem('fp-lv-tab', 'biblioteca'); localStorage.setItem('fp-lv-vista2', 'estante'); }); await p.addInitScript(() => sessionStorage.setItem('fp-lv-tab', 'biblioteca')); await p.reload(); await p.click('[data-report=papel]'); await p.waitForTimeout(700);
    const ls = await p.locator('.ll-lojas a').evaluateAll((x) => x.map((e) => [e.textContent, e.href])); ok(nome + ': a ficha procura na BiblioLED, na Wook e na Bertrand', ls.map((x) => x[0]).join() === 'BiblioLED,Wook,Bertrand' && ls.every(([, u]) => /Pensa(%20|\+)num/.test(u)), ls); await p.screenshot({ path: `/tmp/leitor-ficha-${op.isMobile ? 't' : 'c'}.png` });
    await p.click('[data-rclose]'); await p.click(`[data-report="${g.l.id}"]`); await p.waitForTimeout(600); ok(nome + ': um livro digital tem «Ler» na ficha', await p.locator('#lv-rbox [data-ler]').count() === 1 && await p.locator('.ll-lojas').count() === 0); await p.click('[data-redit]'); await p.click('#lv-del'); await p.waitForSelector('.an-barra'); const ha = () => p.evaluate(async (id) => { const { db } = await import('./js/db.js'); return [await db.get('livros', id), await db.get('livros', 'ficheiro:' + id), await db.get('settings', 'leitor:' + id)].map(Boolean).join(); }, g.l.id);
    ok(nome + ': apagar leva o ficheiro e os sublinhados', await ha() === 'false,false,false'); await p.click('.an-barra button'); await p.waitForTimeout(400); ok(nome + ': e anular repõe tudo', await ha() === 'true,true,true');
    ok(nome + ': sem erros ' + erros.join(' | '), !erros.length); await c.close();
  }
  await b.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
