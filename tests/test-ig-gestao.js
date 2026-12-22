// Instagram · Projeto: publicar, aprovar, editar e documentos, tudo dentro da app.
// Dados inventados. Com o projeto verdadeiro: FP_PROJETO=/caminho/projeto.json FP_FICHEIROS=/pasta (nunca no repositório).
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const user = { id: '11111111-2222-3333-4444-555555555555', email: 't@e.pt' };
const real = process.env.FP_PROJETO ? JSON.parse(fs.readFileSync(process.env.FP_PROJETO, 'utf8')) : null;
const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64');
const falso = {
  objetivo: { de: 100, ate: 500, prazo: '3 meses', inicio: '2026-12-01', nota: 'Conta de teste.' }, essencial: [['Um', 'Dois']], pilares: [{ nome: 'Palco', cor: '#d6336c', topicos: '' }], ctas: ['Já lá foste?'],
  fases: [{ nome: 'Semanas 1 e 2', de: '2026-12-09', ate: '2026-12-22', foco: 'Primeira fase', itens: ['Uma coisa'] }], ritmo: 'Ritmo', grelha: 'Grelha',
  posts: [{ id: 'proj-a', pag: 'foto-a', date: '2026-12-22', time: '19:30', kind: 'Foto', pilar: 'Palco', t: 'Foto A', caption: 'Uma legenda de teste bem comprida', ficheiros: ['a/foto.jpg'] }, { id: 'proj-b', pag: 'reel-b', date: '2026-12-23', time: '19:00', kind: 'Reel', teste: true, pilar: 'Palco', t: 'Reel B', caption: 'Outra legenda qualquer', ficheiros: ['b-hd.mp4'] }, { id: 'proj-c', pag: 'a-escolher', date: '2027-01-07', time: '19:30', kind: 'Foto', pilar: '', t: 'A escolher', caption: '', status: 'Ideia' }],
  ideias: [{ id: 'i1', g: 'Reels', kind: 'Reel', t: 'Ideia um', d: 'Descrição', hook: 'Gancho um' }, { id: 'i2', g: 'Stories', kind: 'Story', t: 'Ideia dois', d: 'Descrição' }],
  ganchos: [{ n: 1, g: 'Reels', t: 'Frase um' }, { n: 2, g: 'Stories', t: 'Frase dois' }],
  rotina: { passos: [['2 min', 'Responder']], dias: ['A', 'A', 'A', 'A', 'A', 'A', 'A'], contas: [['A', ['conta_um']]], comentar: [['Top!', 'Boa frase']], publicar: ['Marca o local'] },
  visual: [['Cor', ['Natural']]], regras: { sim: ['Regra um', 'Regra dois'], nao: ['Não'] }, aprendido: ['Aprendido'], pendentes: [['a1', 'Pendente um']], ferramentas: [['F', 'G']], missoes: [], regrasIA: '',
  docs: [['Guia', 'https://example.com/d', '## Parte um\n\nTexto **forte** <img src=x onerror=alert(1)>\n\n- um\n- dois\n\n| A | B |\n| --- | --- |\n| 1 | 2 |'], ['Mau', 'javascript:alert(1)']],
  efeitos: [{ t: 'Primeiros', itens: [{ n: '01', t: 'Fumo' }, { n: '02', t: 'Zoom' }] }],
  publicar: { dia: '2026-12-22', hoje: [{ id: 'story-x', t: 'Story do dia', tipo: 'Story', linhas: [['Autocolante', 'Pergunta']], ver: [{ f: 's.jpg', th: 'th/s.jpg', alt: 'Uma foto' }], guardar: [{ fs: ['s.jpg'], t: 'Guardar versão story' }], ficheiros: ['s.jpg'] }],
    plano: [{ id: 'foto-a', t: 'Foto A', kind: 'Foto', date: '2026-12-22', time: '19:30', legenda: 'Uma legenda', ver: [{ f: 'a/foto.jpg', th: 'th/a-foto.jpg' }], guardar: [{ fs: ['a/foto.jpg'], t: 'Guardar foto' }], ficheiros: ['a/foto.jpg'] }, { id: 'reel-b', t: 'Reel B', kind: 'Reel', teste: true, date: '2026-12-23', time: '19:00', legenda: 'Outra', ver: [{ f: 'b.jpg', video: 'b.mp4', th: 'th/b.jpg' }], guardar: [{ fs: ['b-hd.mp4'], t: 'Guardar Reel' }], ficheiros: ['b-hd.mp4'] }, { id: 'a-escolher', t: 'A escolher', kind: 'Foto', date: '2027-01-07', time: '19:30' }],
    aprovar: [{ id: 'novo-reel', t: 'Reel novo', tipo: 'Reel de 6 s', legenda: 'Legenda nova', ver: [{ f: '', video: 'n.mp4', th: 'th/n.jpg' }], guardar: [{ fs: ['n.mp4'], t: 'Guardar Reel' }], ficheiros: ['n.mp4'] }, { id: 'foto-nova', t: 'Foto nova', tipo: 'Foto 4:5', ver: [{ f: 'n.jpg', th: 'th/n2.jpg' }], ficheiros: ['n.jpg'], falta: ['n.jpg'] }],
    destaques: [{ id: 'dq', t: 'Destaque Palco', ver: [{ f: 'd.jpg', th: 'th/d.jpg' }], guardar: [{ fs: ['d.jpg'], t: 'Guardar capa' }], ficheiros: ['d.jpg'] }] },
};
const projeto = real || falso; let versao = 'v1'; const pedidos = [];
async function mock(route) {
  const req = route.request(), u = new URL(req.url()), p = u.pathname;
  const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
  if (p === '/auth/v1/token') return json({ access_token: 'tok', refresh_token: 'r', expires_in: 3600, user });
  if (p.startsWith('/priv/')) {
    const f = process.env.FP_FICHEIROS && path.join(process.env.FP_FICHEIROS, decodeURIComponent(p.slice(6))); const tem = f && fs.existsSync(f);
    if (f && !tem) console.log('  sem ficheiro', p);
    return route.fulfill({ status: 200, contentType: p.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg', headers: { 'access-control-allow-origin': '*', ...(u.searchParams.get('download') ? { 'content-disposition': `attachment; filename="${u.searchParams.get('download')}"` } : {}) }, body: tem ? fs.readFileSync(f) : gif });
  }
  if (p === '/rest/v1/planner_items') return req.method() === 'POST' ? route.fulfill({ status: 201 }) : json([]);
  if (p === '/functions/v1/planner-instagram') {
    const b = req.postDataJSON();
    if (b.action === 'config') return json({ ready: true, connected: true, via: 'metricool', username: 'teste', dados_de: '2026-12-21T22:34:00Z', projeto_de: versao });
    if (b.action === 'projeto') return json({ projeto, at: versao });
    if (b.action === 'ficheiros') { pedidos.push(...b.nomes); return json({ urls: Object.fromEntries(b.nomes.map((n) => [n, `https://wciykayydkunczegjenz.supabase.co/priv/${n}?token=x`])) }); }
    return json({ username: 'teste', followers: null, historico: {}, media: [], dados_de: '2026-12-21T22:34:00Z' });
  }
  return json([]);
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1300, height: 900 }, timezoneId: 'Europe/Lisbon', locale: 'pt-PT', permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true });
  await ctx.route('https://wciykayydkunczegjenz.supabase.co/**', mock);
  await ctx.clock.install({ time: new Date('2026-12-22T14:00:00Z') });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  const ok = (n, c) => { console.log(c ? '✓' : '✗ FALHOU', n); if (!c) process.exitCode = 1; };
  const ler = () => p.evaluate(async () => { const { db } = await import('./js/db.js'); return Object.fromEntries(await db.all('instagram')); });
  const reabrir = async () => { await p.evaluate(() => { location.hash = '#/inicio'; }); await p.waitForTimeout(500); await p.evaluate(() => { location.hash = '#/instagram'; }); await p.waitForTimeout(1200); };
  const vista = async (v) => { await p.click(`[data-pvista=${v}]`); await p.waitForTimeout(250); };
  const guarda = async () => { await p.click('.ip-dlg [type=submit]'); await p.waitForTimeout(350); };
  await p.goto('http://localhost:8765/#/instagram'); await p.waitForSelector('.im-hero'); await p.click('[data-tab=projeto]');
  if (!await p.isVisible('#settings-side')) await p.click('#tp-tudo'); await p.click('#settings-side .sync-btn'); await p.fill('#sync-form [name=email]', 't@e.pt'); await p.fill('#sync-form [name=password]', 'palavra-forte-1'); await p.click('#sync-form [type=submit]');
  await p.waitForTimeout(2500); await p.click('[data-act=fechar]'); await p.waitForTimeout(1000); await reabrir(); await p.waitForSelector('.ip-pub');
  // publicar
  const P = projeto.publicar, A = P.plano[0], ap = P.aprovar;
  ok('abre em Publicar', (await p.getAttribute('[data-pvista=publicar]', 'aria-selected')) === 'true');
  ok('todas as publicações por ordem', (await p.$$('.ip-n2')).length === P.plano.filter((x) => x.date).length);
  await p.waitForFunction(() => { const x = document.querySelector('.ip-pub.hoje img'); return x && x.src; }); ok('as fotos vêm por ligação privada', /token=/.test(await p.getAttribute('.ip-pub.hoje img', 'src')));
  await p.click(`#ip-${A.id} [data-pcopia]`); ok('copia a legenda', (await p.evaluate(() => navigator.clipboard.readText())) === projeto.posts[0].caption);
  const [desc] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.click(`#ip-${A.id} [data-pguarda]`)]);
  ok('guarda o ficheiro com o nome certo', desc && desc.suggestedFilename() === A.ficheiros[0].split('/').pop());
  await p.click('.ip-pub.hoje [data-pstory]'); await p.waitForTimeout(300); ok('story marcada como publicada', (await p.getAttribute('.ip-pub.hoje [data-pstory]', 'aria-pressed')) === 'true');
  const video = await p.$('.ip-pub [data-pvideo]'); await video.click(); await p.waitForTimeout(400); ok('o vídeo abre na app', !!(await p.$('.ip-pub video')));
  let d = await ler(); const s0 = projeto.posts.find((x) => x.status === 'Ideia'); ok('sem foto nem texto fica como ideia', !s0 || d[s0.id].status === 'Ideia');
  await p.click(`[data-ppubl="${projeto.posts[0].id}"]`); await p.waitForTimeout(400); d = await ler(); ok('marcar como publicada', d[projeto.posts[0].id].status === 'Publicado' && (await p.$$('.ip-n2')).length === P.plano.filter((x) => x.date).length - 1);
  await p.evaluate(() => document.querySelectorAll('.ip-mais').forEach((x) => { x.open = true; })); await p.click(`[data-ppubl="${projeto.posts[0].id}"]`); await p.waitForTimeout(400);
  // aprovar
  await p.click(`[data-psim="${ap[0].id}"]`); await p.waitForTimeout(500); d = await ler(); const novo = d['pag-' + ap[0].id];
  ok('sim entra na agenda num dia livre: ' + (novo && novo.date), novo && !projeto.posts.some((x) => x.date === novo.date) && novo.ficheiros.length === ap[0].ficheiros.length && !(await p.$(`[data-psim="${ap[0].id}"]`)));
  await p.click(`[data-pnao="${ap[1].id}"]`); await p.waitForTimeout(400); ok('não sai da lista', !(await p.$(`[data-pnao="${ap[1].id}"]`)));
  await p.evaluate(() => document.querySelectorAll('.ip-mais').forEach((x) => { x.open = true; })); await p.click(`[data-pvolta="${ap[1].id}"]`); await p.waitForTimeout(400); ok('voltar atrás', !!(await p.$(`[data-pnao="${ap[1].id}"]`)));
  // mudar a publicação na agenda guarda os ficheiros; a versão nova não a repõe
  const B = projeto.posts[1]; await p.click(`#ip-${B.pag} [data-id]`); ok('a janela dá os ficheiros', (await p.$$('#ig-fich [data-pguarda]')).length > 0);
  await p.fill('#ig-form [name=date]', '2026-12-30'); await p.click('#ig-form [type=submit]'); await p.waitForTimeout(400); d = await ler();
  ok('mudar o dia não perde os ficheiros', d[B.id].date === '2026-12-30' && d[B.id].ficheiros.length === B.ficheiros.length && d[B.id].pag === B.pag);
  // editar
  await vista('guia'); await p.click('[data-ped="regras.sim|"]'); const meia = projeto.regras.sim.slice(1); await p.fill('.ip-dlg textarea', [...meia, 'Regra minha'].join('\n')); await guarda();
  await vista('ideias'); await p.click('[data-ped="ideias|novo"]'); await p.fill('.ip-dlg [name=ct]', 'Ideia <b>minha</b>'); await p.fill('.ip-dlg [name=cg]', 'Reels'); await guarda();
  ok('ideia nova aparece', (await p.innerText('.ip-corpo')).includes('Ideia <b>minha</b>'));
  await p.click('[data-ped="ideias|0"]'); await p.click('.ip-dlg .danger'); await p.waitForTimeout(400); ok('ideia apagada', !(await p.innerText('.ip-corpo')).includes(projeto.ideias[0].d + '\n' + projeto.ideias[0].hook));
  await vista('ganchos'); await p.click('[data-ped="ganchos|novo"]'); await p.fill('.ip-dlg [name=ct]', 'Gancho meu'); await p.fill('.ip-dlg [name=cg]', 'Reels'); await guarda();
  await p.click('.ip-gt:has-text("Gancho meu")'); ok('gancho novo cria ideia', (await p.inputValue('#ig-idea-form [name=hook]')) === 'Gancho meu'); await p.click('#ig-idea-cancel');
  await p.click('[data-ped="objetivo|"]'); await p.fill('.ip-dlg [name=cate]', '777'); await guarda(); ok('objetivo mudado', /777/.test(await p.innerText('.ip-hero')));
  // versão nova do projeto: junta o que é novo e respeita o que a pessoa mudou
  projeto.regras.sim.push('Regra do projeto'); projeto.ideias.push({ id: 'zz', g: 'Reels', kind: 'Reel', t: 'Ideia do projeto', d: 'x' }); projeto.objetivo.nota = 'Nota nova.';
  B.date = '2027-02-01'; const C = projeto.posts[projeto.posts.length - 1]; C.date = '2027-02-03'; versao = 'v2'; await reabrir(); d = await ler();
  ok('a que mudaste fica, as outras seguem o projeto', d[B.id].date === '2026-12-30' && d[C.id].date === '2027-02-03');
  await vista('guia'); const rs = await p.$$eval('.ip-sim li', (x) => x.map((y) => y.textContent)); ok('regras juntas: ' + rs.length, rs.includes('Regra minha') && rs.includes('Regra do projeto') && !rs.includes(projeto.regras.sim[0]));
  await vista('ideias'); const it = await p.innerText('.ip-corpo'); ok('ideias juntas', it.includes('Ideia do projeto') && it.includes('minha') && (await p.$$('.ip-id article')).length === projeto.ideias.length);
  const hero = await p.innerText('.ip-hero'); ok('objetivo junto', /777/.test(hero) && /Nota nova/.test(hero));
  // efeitos e documentos
  await vista('efeitos'); await p.click('.ip-ef [data-pefeito]'); await p.waitForTimeout(300); ok('efeito escolhido', (await p.$$('.chip[data-pefeito]')).length === 1);
  await p.click('.ip-ef [data-pvideo]'); await p.waitForTimeout(400); ok('efeito a mexer', !!(await p.$('.ip-ef video')));
  await vista('docs'); await p.click('[data-pdoc="0"]'); ok('documento lido na app, sem código à solta', (await p.$$('.ip-doc li, .ip-doc p')).length > 2 && !(await p.$('.ip-doc img')) && !(await p.$('a[href^="javascript"]')));
  // imagens
  const larga = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  for (const [nome, w, h] of [['pc', 1300, 900], ['tel', 390, 844]]) {
    await p.setViewportSize({ width: w, height: h });
    for (const v of ['publicar', 'plano', 'ideias', 'ganchos', 'rotina', 'guia', 'efeitos', 'docs']) {
      await vista(v); if (v === 'docs') await p.click('[data-pdoc="0"]'); await p.waitForTimeout(300); const l = await larga(); ok(`${nome} ${v} cabe`, l <= 0);
      const peq = await p.$$eval('.ip-corpo button, .ip-corpo a', (xs) => xs.filter((x) => { const r = x.getBoundingClientRect(); return r.height && r.height < 36 && !x.closest('.ip-doc') && !x.classList.contains('ip-gu'); }).length); if (peq) console.log('  botões pequenos:', v, peq);
      await p.evaluate(() => document.querySelectorAll('.ip-corpo img').forEach((x) => { x.loading = 'eager'; })); await p.waitForTimeout(real ? 900 : 50);
      await p.screenshot({ path: `/tmp/gest-${nome}-${v}.png`, fullPage: true });
    }
  }
  ok('sem erros ' + errs.join('|'), !errs.length); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
