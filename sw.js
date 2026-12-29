// Funciona sem internet: guarda a app no aparelho.
// Muda VERSION a cada publicação: a app avisa que há uma versão nova.
const VERSION = '2026.12.29-190';
const CACHE = 'fortyplanner-' + VERSION;
const BIBLIA = 'fortyplanner-biblia-1'; // os livros da Bíblia não mudam: ficam guardados entre versões (muda o número se o texto mudar)
const VE = 'fortyplanner-ve-1'; // o modelo que vê as fotografias (js/gal-ve.js): 100 MB, não se descarregam outra vez a cada versão
const REAIS = 'fortyplanner-reais-2'; // as fotografias de img/real e as nuvens que já se viram: ficam entre versões (muda o número se uma fotografia mudar)
const VIDEOS = 'fortyplanner-videos-1'; // os vídeos de img/real que já se viram: também ficam entre versões (muda o número se um vídeo mudar)
const CORPO = 'fortyplanner-corpo-1'; // o corpo em 3D da Saúde (img/corpo, 7 MB): fica entre versões (muda o número se o modelo mudar)
const SONS = 'fortyplanner-sons-1'; // as gravações do Relaxar: ficam entre versões (muda o número se um som mudar)
const EDITOR = 'fortyplanner-editor-1'; // a inteligência do editor de fotografias (lib/editor, até 170 MB): cada peça descarrega-se uma só vez, quando é usada (muda o número aqui e em js/ed-ia.js e js/ed-ia-w.js se um modelo mudar)
const PARTILHA = 'fortyplanner-partilha'; // PDF acabados de partilhar com a app: a Saúde apaga-os daqui assim que os recebe (js/partilha.js)
const FILES = ['./', 'index.html', 'css/app.min.css', 'js/app.js', 'js/topo.js', 'js/ritmo.js', 'js/ceu.js', 'fonts/forty-display.woff2', 'fonts/literata.woff2', 'fonts/literata-i.woff2', 'fonts/source-serif.woff2', 'fonts/source-serif-i.woff2', 'fonts/atkinson.woff2', 'fonts/atkinson-i.woff2', 'fonts/atkinson-b.woff2', 'js/leitor.js', 'js/leitor-livro.js', 'js/leitor-resumo.js', 'js/leitor-estante.js', 'lib/livros/epub.js', 'lib/livros/epubcfi.js', 'lib/livros/zip.js', 'lib/livros/mobi.js', 'lib/livros/fflate.js', 'js/inicio-pc.js', 'js/passos.js', 'js/som-ecra.js', 'js/db.js', 'js/cofre.js', 'js/cofre-caixa.js', 'js/segredo.js', 'js/jogos-agenda.js', 'js/vg-memoria.js', 'js/vg-quando.js', 'js/vg-falhas.js', 'js/vg-consulta.js', 'js/vg-pedido.js', 'js/vg-valores.js', 'js/cofre-passagem.js', 'js/diario.js', 'js/instagram.js', 'js/trabalho.js', 'js/xlsx.js', 'js/familia.js', 'js/fam-importar.js', 'js/saude.js', 'js/saude-fichas.js', 'js/saude-juntar.js', 'js/partilha.js', 'js/saude-ler.js', 'js/tabela.js', 'js/din-extrato.js', 'js/livros-importar.js', 'js/cal-ligacao.js', 'js/episodios.js', 'js/tarefas-modelo.js', 'js/gold.js', 'js/pilates.js', 'js/pilates-aula.js', 'js/pilates-dados.js', 'js/pilates-mov.js', 'js/pilates-regras.js', 'js/pilates-video.js', 'js/pilates-voz.js', 'js/gold-regras.js', 'js/gold-equipa.js', 'js/gold-leitura.js', 'js/gold-valores.js', 'js/gold-pratos.js', 'js/vg-corpo.js', 'js/vg-filmes.js', 'js/vg-paises.js', 'js/vg-jogos.js', 'js/vg-sair.js', 'js/vg-gosto.js', 'js/vg-varios.js', 'js/vg-mudar.js', 'js/vg-modal.js', 'js/vg-clube.js', 'js/vg-conversa.js', 'js/saude-valores.js', 'js/lock.js', 'js/inicio.js', 'js/update.js', 'js/sync.js', 'js/ig-extra.js', 'js/ig-meta.js', 'js/ig-mentor.js', 'js/ig-projeto.js', 'js/ig-publicar.js', 'js/ig-editar.js', 'js/ig-estudio.js', 'js/ig-quadro.js', 'js/ig-semana.js', 'js/aspeto.js', 'js/calendario.js', 'js/foco.js', 'js/voz.js', 'js/livros.js', 'js/capas-pt.js', 'js/livros-extra.js', 'js/livros-ordem.js', 'js/dinheiro.js', 'js/ecra.js', 'js/scan.js', 'js/eventos.js', 'js/sync-ui.js', 'js/push.js', 'js/feriados.js', 'js/dia.js', 'js/metas.js', 'js/revisao.js', 'js/rev-dados.js', 'js/atalhos.js', 'js/pesquisa.js', 'js/estado.js', 'js/vazio.js', 'js/erros.js', 'js/copias.js', 'js/icones.js', 'js/toque.js', 'js/nuvens.js', 'js/fluidez.js', 'js/abas.js', 'js/nv-palco.js', 'js/mente.js', 'js/bento.js', 'js/filas.js', 'js/menu.js', 'js/ilustra.js', 'js/podcast.js', 'js/herois.js', 'js/her-dados.js', 'js/her-som.js', 'js/her-som-w.js', 'js/midia.js', 'js/anular.js', 'js/her-escrita.js', 'js/her-livro.js', 'js/qr.js', 'js/fotografia.js', 'js/galeria.js', 'js/gal-nuvem.js', 'js/gal-arruma.js', 'js/gal-ve.js', 'js/gal-ve-w.js', 've/categorias.json', 've/ort.wasm.min.mjs', 've/ort-wasm-simd-threaded.mjs', 'js/cinema.js', 'js/filmes.js', 'js/stremio.js', 'js/sv-sugere.js', 'js/sv-generos.js', 'js/sv-pessoa.js', 'js/musica.js', 'js/reunioes.js', 'js/sons.js', 'js/relaxar.js', 'js/rel-biblia.js', 'js/rel-calendario.js', 'js/rel-comum.js', 'js/rel-explica.js', 'js/rel-hoje.js', 'js/rel-lembretes.js', 'js/rel-missa.js', 'js/rel-play.js', 'js/rel-oracoes-txt.js', 'js/rel-oracoes.js', 'js/rel-privado.js', 'js/rel-santos.js', 'js/rel-terco.js', 'js/religiao.js', 'data/leituras.json', 'js/festivais.js', 'js/viagens.js', 'js/vg-plano.js', 'js/vg-assist.js', 'js/fs-net.js', 'js/paisagem.js', 'js/reais.js', 'js/sonhos.js', 'js/livros-painel.js', 'js/casa.js', 'js/casa-receitas.js', 'data/festivais.json', 'icons/sc-evento.png', 'icons/sc-despesa.png', 'icons/sc-angel.png', 'manifest.webmanifest', 'icons/fav-64.png', 'icons/badge-96.png', 'js/grafico.js', 'icons/forty-192.png', 'icons/forty-512.png', 'js/corpo.js', 'js/corpo-cena.js', 'js/corpo-dados.js', 'js/corpo-ler.js', 'js/corpo-conselhos.js', 'js/corpo-equipa.js', 'js/corpo-som.js', 'lib/corpo/three.js', 'css/editor.css', 'js/editor.js', 'js/ed-motor.js', 'js/ed-filtros.js', 'js/ed-mascaras.js', 'js/ed-camadas.js', 'js/ed-exporta.js', 'js/ed-colagem.js', 'js/ed-ia.js', 'js/ed-ia-w.js', 'css/video.css', 'js/video.js', 'js/vd-projeto.js', 'js/vd-gl.js', 'js/vd-media.js', 'js/vd-toca.js', 'lib/video/mediabunny.mjs', 'css/estudio.css', 'js/estudio.js', 'css/guiao.css', 'fonts/courier-prime.woff2', 'fonts/courier-prime-b.woff2', 'fonts/courier-prime-i.woff2', 'js/criar.js', 'js/guiao.js', 'js/gu-texto.js', 'js/gu-planos.js', 'js/gu-planta.js', 'js/gu-quadro.js', 'js/gu-voz.js', 'js/gu-exemplo.js', 'js/es-doc.js', 'js/es-conta.js', 'js/es-w.js', 'lib/som/mp3.mjs', 'js/oppo.js', 'js/oppo-dados.js', 'js/op-cinema.js', 'js/op-som.js', 'js/op-camara.js', 'js/op-ecra.js', 'js/op-imagem.js', 'js/op-audio.js', 'js/op-janela.js', 'js/op-sol.js', 'css/astro.css', 'js/astro.js', 'js/as-conta.js', 'js/as-gl.js', 'lib/ceu/estrelas.bin', 'lib/ceu/linhas.json', 'lib/ceu/lua.webp'];

// Endereços que fazem parte desta versão: são servidos da cópia guardada (ver o 'fetch').
const DA_VERSAO = new Set(FILES.map((f) => new URL(f, location.href).href));
const GUARDADA = './__guardada'; // hora a que esta versão foi guardada; apaga-se depois de conferida

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))).then(() => c.put(GUARDADA, new Response(String(Date.now()))))));
});
// Uma vez por versão, com a publicação já assente: confirma que a cópia é mesmo a publicada e corrige o que não for.
// Só mexe se o servidor ainda tiver esta versão; se já houver outra, essa traz os ficheiros dela.
async function confere(espera) {
  const c = await caches.open(CACHE); const m = await c.match(GUARDADA);
  if (!m || Date.now() - Number(await m.text()) < espera) return;
  const pede = (u) => fetch(u, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(u); return r; });
  const mesma = async () => (await (await pede('sw.js')).text()).includes(`VERSION = '${VERSION}'`);
  if (!await mesma()) return;
  const mudar = [];
  for (const u of DA_VERSAO) {
    const nova = await pede(u); const velha = await c.match(u);
    const [x, y] = [new Uint8Array(await nova.clone().arrayBuffer()), velha ? new Uint8Array(await velha.arrayBuffer()) : null];
    if (!y || x.length !== y.length || x.some((v, i) => v !== y[i])) mudar.push([u, nova]);
  }
  if (!await mesma()) return;
  await Promise.all(mudar.map(([u, r]) => c.put(u, r)));
  await c.delete(GUARDADA);
}
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== BIBLIA && k !== VE && k !== REAIS && k !== SONS && k !== VIDEOS && k !== CORPO && k !== EDITOR && k !== PARTILHA).map((k) => caches.delete(k)))).then(() => self.clients.claim()).then(() => largaPesados().catch(() => {})));
});
// Até 28 de dezembro de 2026 muitos vídeos estavam em H.264 com cor 4:4:4, que os telemóveis não leem no processador de vídeo. Os do site já mudaram, com o mesmo nome: as cópias antigas saem, só essas.
async function largaPesados() {
  const c = await caches.open(VIDEOS);
  for (const k of await c.keys()) {
    const r = await c.match(k), b = r && new Uint8Array(await (await r.blob()).slice(0, 65536).arrayBuffer()); if (!b) continue;
    for (let i = 0; i < b.length - 5; i++) if (b[i] === 97 && b[i + 1] === 118 && b[i + 2] === 99 && b[i + 3] === 67) { if (b[i + 5] === 244) await c.delete(k); break; } // «avcC», versão, perfil: 244 é o 4:4:4
  }
}
self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
  // Ao abrir: se só há esta janela, a versão nova entra já. Com outra janela aberta fica o aviso, para não apagar o que lá se escreve.
  if (e.data === 'ENTRA_SE_SOZINHA') e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => { if (l.length < 2) return self.skipWaiting(); }));
  if (e.data === 'CONFERE') e.waitUntil(confere(15 * 60 * 1000).catch(() => {})); // sem rede fica para a próxima abertura
  if (e.data === 'VERSION' && e.source) e.source.postMessage({ version: VERSION });
});
// O leitor pede os vídeos aos bocados. Da primeira vez vem o ficheiro inteiro, que começa logo a tocar e fica guardado; depois cada bocado sai da cópia.
async function video(e) {
  const url = e.request.url.split('#')[0], pede = /^bytes=(\d+)-(\d*)$/.exec(e.request.headers.get('range') || '');
  const c = await caches.open(VIDEOS), g = await c.match(url).catch(() => null);
  if (g) {
    const b = await g.blob(), de = pede ? +pede[1] : 0, ate = pede && pede[2] ? Math.min(+pede[2], b.size - 1) : b.size - 1, t = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes' };
    if (!pede) return new Response(b, { headers: { ...t, 'Content-Length': b.size } });
    if (de > ate) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${b.size}` } });
    return new Response(b.slice(de, ate + 1), { status: 206, headers: { ...t, 'Content-Range': `bytes ${de}-${ate}/${b.size}`, 'Content-Length': ate - de + 1 } });
  }
  if (pede && +pede[1] > 0) return fetch(e.request);
  const r = await fetch(url);
  if (r.status === 200) e.waitUntil(c.put(url, r.clone()).catch(() => {})); // sem espaço: vê-se na mesma
  return r;
}
// «Partilhar» no telemóvel: os PDF ficam à espera no aparelho e a Saúde abre com eles; texto e ligações seguem como dantes.
async function partilhado(req) {
  const vai = (q) => Response.redirect(new URL('./?' + new URLSearchParams(q), location.href).href, 303);
  try {
    const f = await req.formData(), todos = f.getAll('ficheiros').filter((x) => x instanceof File && x.size), filme = todos.some((x) => /^(video|audio)\//.test(x.type)), fotos = todos.filter((x) => (filme ? /^(image|video|audio)\// : /^image\//).test(x.type)), pdf = fotos.length ? fotos : todos;
    if (!pdf.length) return vai({ partilha: '1', ...Object.fromEntries(['title', 'text', 'url'].map((k) => [k, String(f.get(k) || '')]).filter(([, v]) => v)) });
    await caches.delete(PARTILHA); const c = await caches.open(PARTILHA), hora = Date.now();
    await Promise.all(pdf.map((x, i) => c.put('./__partilha/' + i, new Response(x, { headers: { 'Content-Type': x.type || 'application/pdf', 'X-Nome': encodeURIComponent(x.name || 'Relatório.pdf'), 'X-Hora': String(hora) } }))));
    return vai({ partilha: filme ? (todos.every((x) => /^audio\//.test(x.type)) ? 'som' : 'video') : fotos.length ? 'foto' : 'pdf' });
  } catch (err) { await caches.delete(PARTILHA).catch(() => {}); return vai({ partilha: 'erro' }); }
}
self.addEventListener('fetch', (e) => {
  if (e.request.method === 'POST' && e.request.url.split('?')[0] === new URL('./partilha', location.href).href) { e.respondWith(partilhado(e.request)); return; }
  if (e.request.method !== 'GET') return;
  const same = new URL(e.request.url).origin === location.origin;
  if (!same) return; // pedidos à conta (Supabase) e ao tempo vão diretos à rede
  if (/\/data\/biblia\/[^/]+\.json$/.test(new URL(e.request.url).pathname)) {
    e.respondWith(caches.open(BIBLIA).then((c) => c.match(e.request).then((r) => r || fetch(e.request).then((res) => { if (res.ok) c.put(e.request, res.clone()); return res; }))));
    return;
  }
  // Os vídeos e as fotografias guardam-se à medida que se veem: cada um gasta dados uma só vez.
  if (/\/img\/real\/[^/]+\.mp4$/.test(new URL(e.request.url).pathname)) { e.respondWith(video(e)); return; }
  if (/\/img\/(?:real\/|ceu-)[^/]+\.webp$/.test(new URL(e.request.url).pathname)) {
    e.respondWith(caches.open(REAIS).then((c) => c.match(e.request).then((r) => r || fetch(e.request).then((res) => { if (res.ok) c.put(e.request, res.clone()); return res; }))));
    return;
  }
  if (/\/sons\/[^/]+\.mp3$/.test(new URL(e.request.url).pathname)) {
    e.respondWith(caches.open(SONS).then((c) => c.match(e.request).then((r) => r || fetch(e.request).then((res) => { if (res.status === 200) c.put(e.request, res.clone()); return res; }))));
    return;
  }
  if (/\/img\/corpo\/[^/]+\.bin$/.test(new URL(e.request.url).pathname)) {
    e.respondWith(caches.open(CORPO).then((c) => c.match(e.request).then((r) => r || fetch(e.request).then((res) => { if (res.status === 200) c.put(e.request, res.clone()); return res; }))));
    return;
  }
  // Os modelos (.bin) guarda-os js/ed-ia.js, com a barra de progresso.
  if (/\/lib\/editor\/[^/]+\.(bin|wasm|mjs|js)$/.test(new URL(e.request.url).pathname)) {
    e.respondWith(caches.open(EDITOR).then((c) => c.match(e.request.url).then((r) => r || fetch(e.request).then((res) => { if (res.ok && !/bin$/.test(e.request.url)) c.put(e.request.url, res.clone()).catch(() => {}); return res; }))));
    return;
  }
  if (/\/ve\/[^/]+\.(bin|wasm)$/.test(new URL(e.request.url).pathname)) {
    e.respondWith(caches.open(VE).then((c) => c.match(e.request).then((r) => r || fetch(e.request).then((res) => { if (res.ok && /wasm$/.test(e.request.url)) c.put(e.request, res.clone()); return res; }))));
    return;
  }
  // Os ficheiros da app vêm sempre da cópia guardada, inteira e da mesma versão: abre logo, haja ou não rede.
  // A versão nova chega pelo próprio sw.js, que a app procura ao abrir (js/update.js).
  const url = new URL(e.request.url); url.hash = '';
  const pagina = e.request.mode === 'navigate' && (url.pathname === new URL('./', location.href).pathname || url.pathname === new URL('index.html', location.href).pathname);
  if (pagina || DA_VERSAO.has(url.href)) {
    e.respondWith(caches.open(CACHE).then((c) => c.match(pagina ? 'index.html' : e.request, { ignoreVary: true })).catch(() => null).then((r) => r || fetch(e.request)));
    return;
  }
  // O resto: primeiro a rede; sem internet, a cópia guardada.
  e.respondWith(fetch(e.request, same ? { cache: 'no-cache' } : undefined).then((res) => {
    if (res.ok && same) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});

// Tocar no aviso de aniversário abre a app na Família.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => 'focus' in c);
    if (open) { open.navigate(url).catch(() => {}); return open.focus(); }
    return self.clients.openWindow(url);
  }));
});

// Avisos com a app fechada: o servidor manda um bloco cifrado; decifra-se aqui com a chave da conta.
function syncKey() {
  return new Promise((resolve) => {
    const r = indexedDB.open('fortyplanner-sync');
    r.onerror = () => resolve(null);
    r.onsuccess = () => {
      try {
        const g = r.result.transaction('kv', 'readonly').objectStore('kv').get('cryptoKey');
        g.onsuccess = () => resolve(g.result || null); g.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    };
  });
}
async function openPush(data) {
  let n = { t: 'FortyPlanner', b: 'Tens um lembrete. Abre a app para o veres.', u: './' };
  try {
    const key = await syncKey();
    if (key && data && data.c) {
      const bytes = Uint8Array.from(atob(data.c), (c) => c.charCodeAt(0));
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12) }, key, bytes.subarray(12));
      n = Object.assign(n, JSON.parse(new TextDecoder().decode(plain)));
    }
  } catch (e) { /* fica o texto genérico */ }
  return self.registration.showNotification(n.t, { body: n.b, tag: (data && data.tag) || undefined, renotify: true, icon: 'icons/forty-192.png', badge: 'icons/badge-96.png', vibrate: [250, 120, 250], data: { url: n.u || './' } });
}
self.addEventListener('push', (e) => {
  let data = null;
  try { data = e.data ? e.data.json() : null; } catch (err) { data = null; }
  e.waitUntil(openPush(data));
});
