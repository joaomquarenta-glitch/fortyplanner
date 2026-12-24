// Cópias de segurança com anexos: guardados uma só vez, som das reuniões incluído, ficheiro grande, cópia estragada e falhas à vista.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
let mal = 0; const ok = (t, c, x = '') => { console.log((c ? 'ok   ' : 'FALHOU ') + t, x); if (!c) mal++; };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const nova = async () => { const c = await b.newContext({ viewport: { width: 1300, height: 860 } }); await c.route(/^https:/, (r) => r.fulfill({ contentType: 'application/json', body: '{}' })); const p = await c.newPage(); p.on('pageerror', (e) => ok('sem erros: ' + e.message, false)); await p.goto('http://localhost:8765/'); await p.waitForSelector('.in-hero'); return p; };
  const p = await nova();
  const r = await p.evaluate(async () => {
    const { db } = await import('./js/db.js'); const m = await import('./js/copias.js');
    const som = new Uint8Array(3e6).map((x, i) => i * 7 % 251);
    await db.setQuiet('audio', 'r1', new Blob([som], { type: 'audio/webm' }));
    await db.set('reunioes', 'r:r1', { id: 'r1', title: 'Teste', partes: [] });
    await db.set('livros', 'l1', { id: 'l1', title: 'Livro', capa: new Blob(['capa'], { type: 'image/webp' }), capas: [new Blob(['capa'], { type: 'image/webp' })] });
    const pasta = await (await navigator.storage.getDirectory()).getDirectoryHandle('copias', { create: true });
    const poe = async (n, t) => { const w = await (await pasta.getFileHandle(n, { create: true })).createWritable(); await w.write(t); await w.close(); };
    const anexos = async () => { const o = []; for await (const [n, h] of (await pasta.getDirectoryHandle('anexos')).entries()) o.push((await h.getFile()).size); return o.sort((x, y) => x - y); };
    const a = await m.copiaAutomatica(true); const um = await anexos(); const t1 = (await m.listarCopias())[0];
    // outra cópia, de ontem, com os mesmos anexos, e um anexo que já ninguém usa
    const ontem = new Date(Date.now() - 864e5).toISOString().slice(0, 10); await poe(ontem + '.json', JSON.stringify(await m.lerCopia(t1.name)));
    const lixo = await pasta.getDirectoryHandle('anexos'); const w = await (await lixo.getFileHandle('f'.repeat(64), { create: true })).createWritable(); await w.write('lixo'); await w.close();
    await db.del('livros', 'l1'); await m.copiaAutomatica(true); const dois = await anexos();
    // repor a de ontem: volta o livro, com as capas, e o som que faltava
    await db.delQuiet('audio', 'r1'); const n = await m.repor(await m.lerCopia(ontem + '.json'));
    const l = await db.get('livros', 'l1'), s = await db.get('audio', 'r1');
    return { a, um, dois, tam: t1.size, n, falhas: m.repor.falhas, capa: l && await l.capa.text() + l.capa.type + await l.capas[0].text(), som: s && s.type + s.size + new Uint8Array(await s.arrayBuffer()).every((x, i) => x === som[i]), estado: m.estadoCopias() };
  });
  ok('a cópia faz-se e o estado fica bom', r.a === 'local' && r.estado.em && !r.estado.erro);
  ok('cada anexo fica uma só vez, fora do texto', r.um.join() === '4,3000000' && r.tam < 1e6, r.um.join() + ' · ' + r.tam);
  ok('sai o que já ninguém usa e fica o que a cópia de ontem precisa', r.dois.join() === '4,3000000', r.dois.join());
  ok('repor traz os ficheiros iguais', r.capa === 'capaimage/webpcapa' && r.som === 'audio/webm3000000true' && !r.falhas, r.capa + ' ' + r.som);

  // o ficheiro que sai daqui, pequeno (.json) e grande (.fpcopia), abre noutro aparelho
  for (const [ext, lim] of [['json', 100e6], ['fpcopia', 1000]]) {
    const f = await p.evaluate(async (lim) => { const m = await import('./js/copias.js'); const f = await m.ficheiroCopia(lim); return { ext: f.ext, d: await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.readAsDataURL(f.blob); }) }; }, lim);
    const q = await nova();
    const x = await q.evaluate(async (d) => {
      const { db } = await import('./js/db.js'); const m = await import('./js/copias.js'); const bytes = Uint8Array.from(atob(d), (c) => c.charCodeAt(0));
      const { data, anexo } = await m.abreFicheiro(new File([bytes], 'x')); await m.repor(data, anexo);
      const l = await db.get('livros', 'l1'), s = await db.get('audio', 'r1');
      let cortado = ''; try { await m.abreFicheiro(new File([bytes.slice(0, -10)], 'x')); } catch (e) { cortado = e.message; }
      return [l && await l.capa.text(), s && s.type + s.size, m.repor.falhas, cortado];
    }, f.d);
    ok('ficheiro .' + ext + ' abre noutro aparelho', f.ext === ext && x[0] === 'capa' && x[1] === 'audio/webm3000000' && !x[2], f.ext + ' ' + x);
    ok('ficheiro .' + ext + ' cortado não se repõe', !!x[3], x[3]);
    await q.context().close();
  }

  // muitos anexos: antes a cópia rebentava por o texto passar de 512 MB
  const g = await p.evaluate(async () => {
    const { db } = await import('./js/db.js'); const m = await import('./js/copias.js');
    for (let i = 0; i < 42; i++) { const u = new Uint8Array(10485760); u[0] = i; await db.setQuiet('audio', 'g' + i, new Blob([u], { type: 'audio/webm' })); }
    const a = await m.copiaAutomatica(true); const f = await m.ficheiroCopia(); const l = await m.abreFicheiro(new File([f.blob], 'x'));
    return [a, f.ext, Math.round(f.blob.size / 1048576), l.data.stores.audio.length, m.estadoCopias().erro];
  });
  ok('420 MB de anexos', g[0] === 'local' && g[1] === 'fpcopia' && g[2] >= 420 && g[3] === 43 && !g[4], g.join(' '));

  // anexo em falta: o registo fica de fora e diz-se; uma falha fica assinalada e a hora seguinte não insiste
  const e = await p.evaluate(async () => {
    const m = await import('./js/copias.js'); const { db } = await import('./js/db.js'); await db.del('livros', 'l1');
    await m.repor({ app: 'FortyPlanner', stores: { livros: [['l1', { id: 'l1', capa: { anexo: 'a'.repeat(64), type: 'image/webp' } }]] } }); const falta = [m.repor.falhas, await db.get('livros', 'l1')];
    const era = FileSystemFileHandle.prototype.createWritable; FileSystemFileHandle.prototype.createWritable = async () => { throw new DOMException('cheio', 'QuotaExceededError'); };
    const quantas = (await m.listarCopias()).length; const a = await m.copiaAutomatica(true); FileSystemFileHandle.prototype.createWritable = era;
    localStorage.removeItem('fp-copia-ultima'); const logo = await m.copiaAutomatica(); const est = m.estadoCopias().erro, depois = (await m.listarCopias()).length;
    const boa = await m.copiaAutomatica(true); return { falta, a, est, logo, quantas, depois, boa, fim: m.estadoCopias().erro };
  });
  ok('anexo em falta: registo de fora, e contado', e.falta[0] === 1 && e.falta[1] === undefined, JSON.stringify(e.falta));
  ok('sem espaço: fica assinalado e as cópias boas ficam', e.a === null && e.est === 'sem espaço' && e.logo === null && e.quantas === e.depois, JSON.stringify(e));
  ok('a seguinte corre bem e limpa o aviso', e.boa === 'local' && !e.fim);
  await b.close(); if (mal) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
