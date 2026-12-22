// Mentor e Projeto do Instagram: importa uma vez, não repõe o que foi apagado, tarefas, ideias, ganchos, rotina e conversa.
// Os dados aqui são inventados. Para ver com o projeto verdadeiro: FP_PROJETO=/caminho/projeto.json (nunca no repositório).
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
const user = { id: '11111111-2222-3333-4444-555555555555', email: 't@e.pt' };
const real = process.env.FP_PROJETO ? JSON.parse(fs.readFileSync(process.env.FP_PROJETO, 'utf8')) : null;
const falso = {
  objetivo: { de: 100, ate: 500, prazo: '3 meses', inicio: '2026-12-01', nota: 'Conta de teste.' }, essencial: [['Um', 'Dois']], storiesUrl: 'https://example.com/stories',
  pilares: [{ nome: 'Palco', cor: '#d6336c', topicos: '' }, { nome: 'Cidade', cor: '#2f7bff', topicos: '' }], ctas: ['Já lá foste?'],
  fases: [{ nome: 'Semanas 1 e 2', de: '2026-12-09', ate: '2026-12-22', foco: 'Primeira fase', itens: ['Uma coisa'] }, { nome: 'Semanas 3 a 6', de: '2026-12-23', ate: '2027-01-19', foco: 'Segunda fase', itens: ['Outra'] }],
  ritmo: 'Ritmo', grelha: 'Grelha',
  posts: [{ id: 'proj-a', date: '2026-12-22', time: '19:30', kind: 'Foto', pilar: 'Cidade', t: 'Foto A', caption: 'Uma legenda de teste bem comprida' }, { id: 'proj-b', date: '2026-12-26', time: '11:00', kind: 'Carrossel', pilar: 'Palco', t: 'Carrossel B', caption: 'Outra legenda de teste <b>x</b>' }],
  ideias: [{ id: 'i1', g: 'Reels', kind: 'Reel', t: 'Ideia um', d: 'Descrição', hook: 'Gancho um' }, { id: 'i2', g: 'Stories', kind: 'Story', t: 'Ideia dois', d: 'Descrição', falta: 'Faltam fotos' }],
  ganchos: [{ n: 1, g: 'Reels', t: 'Frase um' }, { n: 2, g: 'Stories', t: 'Frase dois', nota: 'quiz' }],
  rotina: { passos: [['2 min', 'Responder'], ['8 min', 'Comentar']], dias: ['Música', 'Música', 'Música', 'Música', 'Música', 'Música', 'Música'], contas: [['Música', ['conta_um']]], comentar: [['Top!', 'Boa frase']], publicar: ['Marca o local'] },
  visual: [['Cor', ['Natural']]], regras: { sim: ['Sim'], nao: ['Não'] }, aprendido: ['Aprendido'], pendentes: [['a1', 'Pendente um']], ferramentas: [['F', 'G']], docs: [['Doc', 'https://example.com/d'], ['Mau', 'javascript:alert(1)']],
  missoes: [['m1', 'forte', 'bastidores'], ['m2', 'valor'], ['m3', 'gancho'], ['m4', 'comunidade']].map(([id, tipo, tema]) => ({ id, tipo, tema, kind: 'Reel', t: 'Tarefa ' + id, g: 'Gancho ' + id, s: 'Passo 1\nPasso 2', l: 'Legenda' })), regrasIA: 'REGRA-X'
};
const projeto = real || falso; let versao = 'v1', pedidosProj = 0, dadosIA = '';
const legendas = ['Bastidores do festival', 'Concerto ao vivo', 'Lisboa ao fim da tarde', 'Jardim no outono'];
const media = Array.from({ length: 24 }, (_, i) => { const d = new Date(Date.UTC(2026, 10, 3 + Math.floor(i * 1.7), 19, 30)); const kind = ['Reel', 'Foto', 'Carrossel'][i % 3];
  return { id: String(i + 1), caption: legendas[i % 4] + ' n.º ' + i, kind, timestamp: d.toISOString(), permalink: 'https://www.instagram.com/p/x' + i, image: null, m: { views: 200, reach: (i % 4 ? 90 : 220) + i, likes: 9, comments: 1, saves: i % 5 ? 0 : 1, shares: 0, ...(kind === 'Reel' ? { skip: 78, watch: 4 } : {}) } }; });
const historico = Object.fromEntries(Array.from({ length: 48 }, (_, i) => [new Date(Date.UTC(2026, 10, 3 + i)).toISOString().slice(0, 10), 161 + i]));
async function mock(route) {
  const req = route.request(); const p = new URL(req.url()).pathname;
  const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
  if (p === '/auth/v1/token') return json({ access_token: 'tok', refresh_token: 'r', expires_in: 3600, user });
  if (p === '/rest/v1/planner_items') return req.method() === 'POST' ? route.fulfill({ status: 201 }) : json([]);
  if (p.startsWith('/storage') || p.startsWith('/rest')) return json([]);
  if (p === '/functions/v1/planner-mentor') { dadosIA = req.postDataJSON().dados; return json({ texto: 'Publica bastidores.\n- Um\n- Dois\nPróximo passo: escolhe a foto <img src=x>.', modelo: 't' }); }
  if (p === '/functions/v1/planner-instagram') {
    const a = req.postDataJSON().action;
    if (a === 'config') return json({ ready: true, connected: true, via: 'metricool', username: 'teste', dados_de: '2026-12-21T22:34:00Z', projeto_de: versao });
    if (a === 'projeto') { pedidosProj++; return json({ projeto, at: versao }); }
    return json({ username: 'teste', followers: null, historico, media, dados_de: '2026-12-21T22:34:00Z' });
  }
  return json({ msg: 'x' }, 404);
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1300, height: 900 }, timezoneId: 'Europe/Lisbon', locale: 'pt-PT' });
  await ctx.route('https://wciykayydkunczegjenz.supabase.co/**', mock);
  await ctx.clock.install({ time: new Date('2026-12-21T22:00:00Z') });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  const ok = (n, c) => { console.log(c ? '✓' : '✗ FALHOU', n); if (!c) process.exitCode = 1; };
  const ler = () => p.evaluate(async () => { const { db } = await import('./js/db.js'); return Object.fromEntries(await db.all('instagram')); });
  const reabrir = async () => { await p.evaluate(() => { location.hash = '#/inicio'; }); await p.waitForTimeout(500); await p.evaluate(() => { location.hash = '#/instagram'; }); await p.waitForTimeout(1200); };
  await p.goto('http://localhost:8765/#/instagram'); await p.waitForSelector('.im-hero');
  await p.click('[data-tab=projeto]'); ok('sem sessão diz como entrar', /Sincronização/.test(await p.innerText('.ip-vazio')) || (await p.waitForTimeout(500), /Sincronização/.test(await p.innerText('.ip-vazio'))));
  if (!await p.isVisible('#settings-side')) await p.click('#tp-tudo'); await p.click('#settings-side .sync-btn'); await p.fill('#sync-form [name=email]', 't@e.pt'); await p.fill('#sync-form [name=password]', 'palavra-forte-1'); await p.click('#sync-form [type=submit]');
  await p.waitForTimeout(2500); await p.click('[data-act=fechar]'); await p.waitForTimeout(1200); await reabrir();
  let d = await ler(); const n = projeto.posts.length;
  ok('publicações na agenda', projeto.posts.every((x) => d[x.id] && d[x.id].status === 'Agendado' && !('t' in d[x.id])));
  ok('pilares do projeto na Marca', d['cfg:marca'].pilares[0].nome === projeto.pilares[0].nome);
  await p.waitForSelector('.ip-hero'); ok('nada do projeto manda para fora da app', !(await p.$('.ip-hero a')));
  // apagar uma publicação, nova versão do projeto: não volta e não duplica
  await p.evaluate(async (id) => { const { db } = await import('./js/db.js'); await db.del('instagram', id); }, projeto.posts[1].id);
  versao = 'v2'; await reabrir(); d = await ler();
  ok('nova versão entra e a apagada não volta', d['cfg:projeto'].at === 'v2' && !d[projeto.posts[1].id] && projeto.posts.filter((x) => d[x.id]).length === n - 1 && pedidosProj === 2);
  // as fotos chegam numa versão seguinte: entram na publicação que já existia, e não ficam em duplicado no projeto
  const fotoT = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
  projeto.posts[0].image = projeto.posts[0].image || fotoT; versao = 'v3'; await reabrir(); d = await ler();
  ok('a foto entra na publicação já importada', d[projeto.posts[0].id].image === projeto.posts[0].image && !d[projeto.posts[1].id]);
  ok('o projeto guardado não repete fotos', d['cfg:projeto'].d.posts.every((x) => !('image' in x)));
  // quem importou com a versão antiga da app (sem v) também as recebe
  await p.evaluate(async (id) => { const { db } = await import('./js/db.js'); const c = await db.get('instagram', 'cfg:projeto'); delete c.v; await db.set('instagram', 'cfg:projeto', c); const x = await db.get('instagram', id); await db.set('instagram', id, { ...x, image: null }); }, projeto.posts[0].id);
  await reabrir(); d = await ler(); ok('quem já tinha importado recebe a foto', d[projeto.posts[0].id].image === projeto.posts[0].image && d['cfg:projeto'].v === 3);
  // o leque mostra primeiro o que tem imagem
  await p.click('[data-tab=quadro]'); const lq = () => p.$$eval('.iq-leque .iq-card', (xs) => xs.map((x) => x.dataset.id));
  ok('publicação com foto no leque', (await lq()).includes(projeto.posts[0].id));
  await p.evaluate(async (gif) => { const { db } = await import('./js/db.js'); for (let i = 1; i <= 7; i++) { await db.set('instagram', 'semfoto' + i, { id: 'semfoto' + i, date: '2027-01-0' + i, time: '10:00', kind: 'Foto', status: 'Agendado', caption: 'Sem foto ' + i, image: null }); await db.set('instagram', 'comfoto' + i, { id: 'comfoto' + i, date: '2026-11-0' + i, time: '10:00', kind: 'Foto', status: 'Publicado', caption: 'Com foto ' + i, image: gif }); } }, fotoT);
  await reabrir(); await p.click('[data-tab=quadro]'); const l7 = await lq(); ok('leque só com fotos quando há 7: ' + l7.join(','), l7.length === 7 && !l7.some((x) => x.startsWith('semfoto')));
  const tapa = await p.evaluate(() => { const c = document.querySelector('.iq-card.meio').getBoundingClientRect(), t = [...document.querySelectorAll('h1,h2,h3')].find((x) => /Boa noite|Bom dia|Boa tarde/.test(x.textContent) && x.getBoundingClientRect().height).getBoundingClientRect(); return c.bottom - t.top; });
  ok('a carta do meio não tapa a saudação (' + Math.round(tapa) + ')', tapa <= 0);
  await p.evaluate(async () => { const { db } = await import('./js/db.js'); for (let i = 1; i <= 7; i++) { await db.del('instagram', 'semfoto' + i); await db.del('instagram', 'comfoto' + i); } }); await reabrir(); await p.click('[data-tab=projeto]');
  // ideias e ganchos
  await p.click('[data-pvista=ideias]'); ok('todas as ideias', (await p.$$('.ip-id article')).length === projeto.ideias.length);
  const i0 = projeto.ideias[0]; await p.click(`[data-pideia="${i0.id}"]`); await p.click('#ig-idea-form [type=submit]'); await p.waitForTimeout(400);
  d = await ler(); ok('usar uma ideia guarda-a nas Ideias', Object.values(d).filter((x) => x && x.proj === i0.id).length === 1);
  ok('depois só abre, não duplica', (await p.innerText(`[data-pideia="${i0.id}"]`)) === 'Abrir');
  await p.click('[data-pvista=ganchos]'); await p.click('[data-pusado="1"]'); await p.waitForTimeout(300);
  ok('gancho usado', (await p.getAttribute('[data-pusado="1"]', 'aria-pressed')) === 'true' && await p.evaluate(() => document.activeElement.dataset.pusado === '1'));
  await p.click('[data-pgancho="2"]'); ok('gancho abre uma ideia', (await p.inputValue('#ig-idea-form [name=hook]')) === projeto.ganchos[1].t); await p.click('#ig-idea-cancel');
  await p.click('[data-pvista=rotina]'); await p.click('[data-prot="0"]'); await p.waitForTimeout(300); ok('rotina de hoje', /^1\//.test(await p.innerText('.ip-n')));
  await p.click('[data-pvista=guia]'); await p.click('[data-pvista=docs]'); ok('só ligações https', !(await p.$('a[href^="javascript"]')) && (await p.$$('.ip-px > *')).length === 1);
  // mentor
  await p.click('[data-tab=mentor]'); await p.waitForSelector('.im-m');
  const titulos = await p.$$eval('.im-m h4', (xs) => xs.map((x) => x.textContent)); const meus = projeto.missoes.map((x) => x.t);
  ok('3 tarefas do projeto: ' + titulos.join(', '), titulos.length === 3 && titulos.every((t) => meus.includes(t)));
  d = await ler(); const pl = d['cfg:mentor:2026-12-21']; const marc = Object.values(d).filter((x) => x && x.status === 'Agendado').map((x) => x.date);
  ok('tarefas em dias livres, fora do Natal, das 18 às 21: ' + pl.missoes.map((m) => m.date + ' ' + m.time).join(', '), pl.missoes.every((m) => !marc.includes(m.date) && !/12-2[45]/.test(m.date) && m.time >= '18:00' && m.time <= '21:00'));
  ok('destaque é o que já está marcado', /Já marcado/.test(await p.innerText('.im-prox')));
  await p.click('.im-m [data-mprep]'); await p.click('#ig-idea-form [type=submit]'); await p.waitForTimeout(300); await p.click('.im-m [data-mfeita]'); await p.waitForTimeout(300);
  ok('tarefa feita', (await p.$$('.im-m.ok')).length === 1);
  await p.fill('#im-txt', 'O que publico a seguir?'); await p.press('#im-txt', 'Enter'); await p.waitForSelector('.im-passo');
  ok('conversa com o projeto e os números', dadosIA.includes(projeto.regrasIA.slice(0, 20)) && /Seguidores: 2/.test(dadosIA) && dadosIA.length <= 11000 && !(await p.$('.im-msg img')));
  console.log('  dados para a IA:', dadosIA.length); if (real) fs.writeFileSync('/root/priv/dados-ia.txt', dadosIA);
  // imagens: PC e telemóvel
  const tira = async (nome) => { for (const v of ['publicar', 'plano', 'ideias', 'ganchos', 'rotina', 'guia', 'efeitos', 'docs']) { await p.click('[data-tab=projeto]'); await p.click(`[data-pvista=${v}]`); await p.waitForTimeout(250); await p.screenshot({ path: `/tmp/ip-${nome}-${v}.png`, fullPage: true }); }
    await p.click('[data-tab=mentor]'); await p.waitForTimeout(300); await p.screenshot({ path: `/tmp/ip-${nome}-mentor.png`, fullPage: true }); };
  const larga = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await tira('pc'); ok('PC sem scroll lateral', (await larga()) <= 0);
  await p.setViewportSize({ width: 390, height: 844 }); await tira('tel'); ok('telemóvel sem scroll lateral', (await larga()) <= 0);
  for (const v of ['publicar', 'plano', 'ideias', 'ganchos', 'rotina', 'guia', 'efeitos', 'docs']) { await p.click('[data-tab=projeto]'); await p.click(`[data-pvista=${v}]`); const l = await larga(); if (l > 0) ok(v + ' cabe no telemóvel', false); }
  await p.setViewportSize({ width: 1300, height: 900 });
  for (const [estilo, modo] of [['vidro', 'escuro'], ['brasa', 'escuro']]) { await p.evaluate(async ([e, m]) => { const a = await import('./js/aspeto.js'); a.applyAspeto({ ...a.getAspeto(), estilo: e, modo: m }); }, [estilo, modo]); await p.waitForTimeout(400); await tira(estilo); }
  ok('sem erros ' + errs.join('|'), !errs.length); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
