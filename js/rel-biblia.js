// Bíblia: leitor, procura, favoritos, planos de leitura e a Bíblia explicada.
import { comAnular } from './anular.js';
import { icon } from './icones.js';
import { vibra } from './toque.js';
import { esc, norm, ler, guarda, GRUPOS, LIVROS, livro, carrega, trazTudo, capTxt, refTxt, abreRef, janela, fala, cala, semVoz, toast, hojeK, CREDITO, salmoOutro } from './rel-comum.js';
import { LIVRO, CAPS, PASSAGENS, PLANOS, COMO, GLOSSARIO } from './rel-explica.js';

const passosPlano = (p) => p[3] || LIVROS.filter((l) => l[3] >= 4).flatMap((l) => Array.from({ length: l[2] }, (_, i) => `${l[0]} ${i + 1}`));
export async function planoAtual() {
  const st = await ler('plano', null); if (!st) return null; const p = PLANOS.find((x) => x[0] === st.id); if (!p) return null;
  const l = passosPlano(p); return { p, l, st, n: st.feitos.length, prox: l[st.feitos.length] };
}
export async function marcaPlano(ab, c) {
  const a = await planoAtual(); if (!a || a.prox !== `${ab} ${c}`) return false;
  a.st.feitos.push(hojeK()); await guarda('plano', a.st); return true;
}
const TAM = [16, 18, 20, 23];

export async function tabBiblia(el, { on, arg, vai }) {
  if (arg[0] && livro(arg[0])) return leitor(el, { on, vai, ab: arg[0], cap: Math.min(Math.max(1, +arg[1] || 1), livro(arg[0]).caps), v: +arg[2] || 0 });
  let modo = arg[0] === 'explicada' ? 'explicada' : arg[0] === 'guardados' ? 'guardados' : 'livros'; let q = ''; let busca = 0;
  const [ult, fav] = await Promise.all([ler('ultimo', null), ler('versos', [])]); let favs = fav; let plano = await planoAtual();
  const livros = () => GRUPOS.map((g, k) => `<section class="rl-sec"><h2 class="rl-h">${g}</h2><div class="rl-livros">${LIVROS.filter((l) => l[3] === k).map((l) => `<button type="button" class="card rl-livro" data-l="${l[0]}"><b>${l[1]}</b><small>${l[2]} ${l[2] === 1 ? 'capítulo' : l[0] === 'Sl' ? 'salmos' : 'capítulos'}</small></button>`).join('')}</div></section>`).join('');
  const planoHtml = () => (plano ? `<section class="card rl-heroi"><div><p class="rl-olho">${esc(plano.p[1])}</p><h2>${plano.prox ? esc(refTxtCap(plano.prox)) : 'Plano acabado'}</h2><div class="rl-barra" role="progressbar" aria-valuemin="0" aria-valuemax="${plano.l.length}" aria-valuenow="${plano.n}"><i style="scale:${plano.n / plano.l.length} 1"></i></div><p class="hint">${plano.n} de ${plano.l.length} leituras</p><div class="rl-acoes">${plano.prox ? `<button class="btn" type="button" data-ir="${plano.prox}">Ler agora</button>` : ''}<button class="btn ghost" type="button" data-largar>${plano.prox ? 'Mudar de plano' : 'Escolher outro'}</button></div></div></section>`
    : `<section class="rl-sec"><h2 class="rl-h">Por onde começar</h2><div class="rl-grelha">${PLANOS.map((p) => `<button type="button" class="card rl-item" data-plano="${p[0]}"><b>${p[1]}</b><span>${p[2]}</span></button>`).join('')}</div></section>`);
  const explicada = () => `${planoHtml()}
    <section class="rl-sec"><h2 class="rl-h">Como ler</h2><div class="card rl-lista">${COMO.map((c) => `<div class="rl-fila"><span><b>${c[0]}</b><small>${c[1]}</small></span></div>`).join('')}</div></section>
    ${PASSAGENS.map(([g, l], a) => `<section class="rl-sec"><h2 class="rl-h">${g}</h2><div class="rl-grelha">${l.map((p, b) => `<button type="button" class="card rl-item" data-pas="${a},${b}"><b>${p[1]}</b><span>${refTxt(p[0])}</span></button>`).join('')}</div></section>`).join('')}
    <section class="rl-sec"><h2 class="rl-h">Os 73 livros, um a um</h2><div class="card rl-lista">${LIVROS.map((l) => `<details class="rl-det"><summary>${l[1]}</summary><p>${LIVRO[l[0]][0]}</p><p class="hint">${LIVRO[l[0]][1]}</p><p><b>Porque vale a pena.</b> ${LIVRO[l[0]][3]}</p><button type="button" class="btn ghost small" data-ir="${l[0]} ${LIVRO[l[0]][2]}">Começar por ${esc(capTxt(l[0], LIVRO[l[0]][2]))}</button></details>`).join('')}</div></section>
    <section class="rl-sec"><h2 class="rl-h">Palavras difíceis</h2><div class="card rl-lista">${GLOSSARIO.map((g) => `<div class="rl-fila"><span><b>${g[0]}</b><small>${g[1]}</small></span></div>`).join('')}</div></section>
    <p class="hint">As explicações foram escritas para esta app, em palavras simples. Para estudar a fundo, usa uma Bíblia católica com notas.</p>`;
  const guardados = () => (favs.length ? `<div class="card rl-lista">${favs.slice().reverse().map((f) => `<div class="rl-fila"><button type="button" class="rl-fav" data-ir="${f.ab} ${f.c} ${f.v}"><b>${esc(capTxt(f.ab, f.c))}, ${f.v}</b><small>${esc(f.t)}</small></button><button type="button" class="icon-btn sm" data-tira="${f.ab} ${f.c} ${f.v}" aria-label="Tirar dos guardados">${icon('fechar')}</button></div>`).join('')}</div>` : '<p class="card rl-vazio">Ainda não guardaste nenhum versículo. Ao ler, toca num versículo e escolhe Guardar.</p>');
  const refTxtCap = (s) => { const [a, c] = s.split(' '); return capTxt(a, +c); };
  const pinta = () => {
    el.innerHTML = `<div class="rl-linha"><div class="seg rl-seg2" role="radiogroup" aria-label="Bíblia">${[['livros', 'Ler'], ['explicada', 'Explicada'], ['guardados', 'Guardados']].map((m) => `<button type="button" role="radio" data-modo="${m[0]}" aria-checked="${m[0] === modo}">${m[1]}</button>`).join('')}</div>${modo === 'livros' ? '<form class="rl-procura" role="search"><input class="rl-campo" type="search" placeholder="Procura: Jo 3,16 ou uma palavra" aria-label="Procurar na Bíblia" enterkeyhint="search"></form>' : ''}</div><div data-corpo>${modo === 'livros' ? (ult && livro(ult.ab) ? `<button type="button" class="card rl-item forte" data-ir="${ult.ab} ${ult.c}"><b>Continuar em ${esc(capTxt(ult.ab, ult.c))}</b><span>Onde ficaste da última vez.</span></button>` : '') + livros() + `<p class="hint">${CREDITO}</p><p class="hint">É uma tradução antiga, por isso algumas palavras soam a outro tempo. As traduções modernas têm direitos de autor e não podem ser copiadas para aqui.</p>` : modo === 'explicada' ? explicada() : guardados()}</div>`;
    if (q && modo === 'livros') el.querySelector('.rl-campo').value = q;
  };
  const abreLivro = (ab) => {
    const l = livro(ab), i = LIVRO[ab]; const d = janela(`<p class="rl-olho">${GRUPOS[l.grupo]}</p><h2>${l.nome}</h2><p class="rl-corpo">${i[0]}</p><p class="hint">${i[1]}</p><div class="rl-caps">${Array.from({ length: l.caps }, (_, k) => `<button type="button" data-c="${k + 1}"${CAPS[ab] ? ` title="${esc(CAPS[ab][k])}"` : ''}>${k + 1}</button>`).join('')}</div>${CAPS[ab] ? `<details class="rl-mais"><summary>O que há em cada capítulo</summary>${CAPS[ab].map((t, k) => `<button type="button" class="rl-capl" data-c="${k + 1}"><i>${k + 1}</i>${esc(t)}</button>`).join('')}</details>` : ''}`);
    d.addEventListener('click', (e) => { const c = e.target.closest('[data-c]'); if (c) { d.close(); vai(`biblia/${ab}/${c.dataset.c}`); } });
  };
  const abrePas = (a, b) => {
    const p = PASSAGENS[a][1][b]; const d = janela(`<p class="rl-olho">${esc(refTxt(p[0]))}</p><h2>${p[1]}</h2><p class="rl-corpo">${p[2]}</p><p class="rl-perg">${p[3]}</p><div class="rl-acoes"><button class="btn small" type="button" data-le>${icon('livro')}Ler o texto</button></div>`);
    d.querySelector('[data-le]').addEventListener('click', () => { d.close(); abreRef(p[0], p[1]); });
  };
  async function procura() {
    const alvo = el.querySelector('[data-corpo]'); const n = ++busca;
    const m = q.trim().match(/^((?:[1-3]\s*)?[\p{L}.\s]+?)\s*(\d+)(?:\s*[,:.]\s*(\d+))?$/u);
    if (m) { const s = norm(m[1]).replace(/[.\s]|^sao\s/g, ''); const l = LIVROS.find((x) => norm(x[0]) === s) || LIVROS.find((x) => norm(x[1]).replace(/\s|sao\s/g, '').startsWith(s)); if (l) { vai(`biblia/${l[0]}/${Math.min(+m[2], l[2])}${m[3] ? '/' + m[3] : ''}`); return; } }
    const pal = norm(q).split(/\s+/).filter((w) => w.length > 1); if (!pal.length) return;
    alvo.innerHTML = '<p class="card rl-vazio" role="status">A abrir a Bíblia…</p>';
    try { await trazTudo((k) => { if (n === busca && alvo.isConnected && k < LIVROS.length) alvo.firstElementChild.textContent = `A abrir a Bíblia… ${k} de ${LIVROS.length} livros`; }); } catch (e) { alvo.innerHTML = '<p class="card rl-vazio">Não foi possível abrir a Bíblia. Verifica a ligação à internet.</p>'; return; }
    if (n !== busca || !alvo.isConnected) return; const re = pal.map((w) => new RegExp('(^|[^a-z])' + w.replace(/[^a-z0-9]/g, '.'))); const r = []; let tot = 0;
    for (const l of [...LIVROS.filter((x) => x[3] >= 4), ...LIVROS.filter((x) => x[3] < 4)]) { const L = await carrega(l[0]); L.c.forEach((c, i) => c.forEach((t, j) => { const x = norm(t); if (re.every((w) => w.test(x))) { tot++; if (r.length < 60) r.push([l[0], i + 1, j + 1, t]); } })); }
    if (n !== busca || !alvo.isConnected) return;
    alvo.innerHTML = tot ? `<p class="hint">${tot} ${tot === 1 ? 'versículo' : 'versículos'}${tot > 60 ? ', aqui ficam os primeiros 60' : ''}. A procura começa pelo Novo Testamento.</p><div class="card rl-lista">${r.map((x) => `<button type="button" class="rl-fila" data-ir="${x[0]} ${x[1]} ${x[2]}"><span><b>${esc(capTxt(x[0], x[1]))}, ${x[2]}</b><small>${esc(x[3])}</small></span></button>`).join('')}</div>` : '<p class="card rl-vazio">Não apareceu nada. Esta tradução é antiga: experimenta outra palavra, por exemplo «caridade» em vez de «amor».</p>';
  }
  pinta(); if ('requestIdleCallback' in window) requestIdleCallback(() => setTimeout(() => trazTudo().catch(() => {}), 1500));
  on(el, 'submit', (e) => { e.preventDefault(); q = e.target.querySelector('input').value; if (q.trim()) procura(); });
  on(el, 'input', (e) => { if (e.target.matches('.rl-campo') && !e.target.value) { q = ''; busca++; pinta(); } });
  on(el, 'click', async (e) => {
    const g = (s) => e.target.closest(s); let x;
    if ((x = g('[data-modo]'))) { modo = x.dataset.modo; q = ''; pinta(); } else if ((x = g('[data-l]'))) abreLivro(x.dataset.l);
    else if ((x = g('[data-ir]'))) vai('biblia/' + x.dataset.ir.split(' ').join('/')); else if ((x = g('[data-pas]'))) abrePas(...x.dataset.pas.split(','));
    else if ((x = g('[data-plano]'))) { await guarda('plano', { id: x.dataset.plano, inicio: hojeK(), feitos: [] }); plano = await planoAtual(); vibra('feito'); pinta(); scrollTo({ top: 0 }); }
    else if (g('[data-largar]')) { await guarda('plano-antigo', plano.st); await guarda('plano', null); plano = null; pinta(); }
    else if ((x = g('[data-tira]'))) { favs = favs.filter((f) => `${f.ab} ${f.c} ${f.v}` !== x.dataset.tira); await comAnular('Versículo tirado', () => guarda('versos', favs)); pinta(); }
  });
}

async function leitor(el, { on, vai, ab, cap, v }) {
  const l = livro(ab); let L; let tam = +(localStorage.getItem('fp-rel-tam') || 1); let aOuvir = false;
  try { L = await carrega(ab); } catch (e) { el.innerHTML = '<p class="card rl-vazio">Não foi possível abrir este livro. Verifica a ligação à internet.</p>'; return; }
  const favs = await ler('versos', []); const pl = await planoAtual(); const noPlano = pl?.prox === `${ab} ${cap}`; const vs = L.c[cap - 1]; const dub = new Set(L.p?.[cap] || []);
  const titulo = ab === 'Sl' ? `Salmo ${cap}` : `${l.nome} ${cap}`; const eFav = (n) => favs.some((f) => f.ab === ab && f.c === cap && f.v === n);
  el.innerHTML = `<div class="rl-linha rl-lebar"><button type="button" class="btn ghost small" data-vai="biblia">${icon('voltar')}Livros</button><label class="rl-escolhe"><span class="sr-only">Capítulo</span><select data-cap>${Array.from({ length: l.caps }, (_, i) => `<option value="${i + 1}"${i + 1 === cap ? ' selected' : ''}>${ab === 'Sl' ? 'Salmo' : 'Capítulo'} ${i + 1}</option>`).join('')}</select></label><div class="rl-fer"><button type="button" class="icon-btn" data-tam aria-label="Tamanho da letra">Aa</button><button type="button" class="icon-btn" data-ouve aria-label="Ouvir o capítulo">${icon('som')}</button></div></div>
    <article class="card rl-pagina" style="--rl-t:${TAM[tam]}px"><p class="rl-olho">${GRUPOS[l.grupo]}</p><h2>${titulo}</h2>${CAPS[ab] ? `<p class="rl-corpo">${esc(CAPS[ab][cap - 1])}</p>` : ab === 'Sl' && salmoOutro(cap) ? `<p class="hint">Nas Bíblias de hoje é o Salmo ${salmoOutro(cap)}.</p>` : cap === 1 ? `<p class="rl-corpo">${LIVRO[ab][0]}</p>` : ''}
      <div class="rl-texto">${vs.map((t, i) => `<p class="rl-v${eFav(i + 1) ? ' fav' : ''}${v === i + 1 ? ' alvo' : ''}" data-v="${i + 1}" role="button" tabindex="0"><sup>${i + 1}</sup>${esc(t)}${dub.has(i + 1) ? '<span class="rl-dub" title="Versículo ainda em revisão na edição digital">*</span>' : ''}</p>`).join('')}</div>
      ${dub.size ? '<p class="hint">* Versículo ainda em conferência na edição digital desta tradução.</p>' : ''}
      <div class="rl-acoes centro">${cap > 1 ? `<button type="button" class="btn ghost" data-vai="biblia/${ab}/${cap - 1}">Anterior</button>` : ''}${noPlano ? '<button type="button" class="btn" data-lido>Marcar como lido</button>' : ''}${cap < l.caps ? `<button type="button" class="btn${noPlano ? ' ghost' : ''}" data-vai="biblia/${ab}/${cap + 1}">Seguinte</button>` : ''}</div></article><p class="hint rl-cred">${CREDITO}</p>`;
  guarda('ultimo', { ab, c: cap });
  const p0 = v && el.querySelector('.alvo'); if (p0) setTimeout(() => p0.scrollIntoView({ block: 'center' }), 60);
  const menu = (n) => {
    const t = vs[n - 1]; const nome = `${titulo}, ${n}`;
    const d = janela(`<p class="rl-olho">${esc(nome)}</p><p class="rl-cita">${esc(t)}</p><div class="rl-acoes"><button class="btn ghost small" type="button" data-m="fav">${icon('estrela')}${eFav(n) ? 'Tirar dos guardados' : 'Guardar'}</button><button class="btn ghost small" type="button" data-m="copia">Copiar</button><button class="btn small" type="button" data-m="ia">${icon('brilho')}Explica-me</button></div><div data-ia aria-live="polite"></div>`);
    d.addEventListener('click', async (e) => {
      const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return;
      if (m === 'copia') { try { await navigator.clipboard.writeText(`«${t}» (${nome})`); toast('Copiado.'); } catch (x) { toast('Não foi possível copiar.'); } }
      if (m === 'fav') { const k = favs.findIndex((f) => f.ab === ab && f.c === cap && f.v === n); if (k >= 0) favs.splice(k, 1); else favs.push({ ab, c: cap, v: n, t, d: hojeK() }); await guarda('versos', favs); el.querySelector(`[data-v="${n}"]`)?.classList.toggle('fav', k < 0); vibra('feito'); d.close(); toast(k < 0 ? 'Versículo guardado.' : 'Tirado dos guardados.'); }
      if (m === 'ia') {
        const cx = d.querySelector('[data-ia]'); const b = e.target.closest('button'); b.disabled = true; cx.innerHTML = '<p class="hint">A pensar…</p>';
        try {
          const { callFunction } = await import('./sync.js');
          const q = `Explica em português de Portugal, em 4 frases simples e segundo a fé católica, este versículo (${nome}): «${t.slice(0, 380)}». Diz o contexto e uma ideia para a vida. Não inventes citações.`;
          const r = await callFunction('planner-angel', { q: q.slice(0, 600), hist: [], hoje: hojeK() }); const x = String(r?.texto || '').trim(); if (!x) throw new Error('vazio');
          cx.innerHTML = `<div class="rl-nota"><p>${esc(x).replace(/\*\*/g, '').replace(/\n+/g, '</p><p>')}</p><p class="hint">Escrito por inteligência artificial. Pode enganar-se: confirma o que for importante.</p></div>`;
        } catch (x) { cx.innerHTML = `<p class="hint">${x.status === 401 ? 'Entra na tua conta, na Sincronização, para usar esta ajuda.' : x.status === 429 ? 'Já houve muitas perguntas por agora. Tenta daqui a pouco.' : 'A ajuda não respondeu. Tenta daqui a pouco.'}</p>`; b.disabled = false; }
      }
    });
  };
  on(el, 'change', (e) => { if (e.target.matches('[data-cap]')) vai(`biblia/${ab}/${e.target.value}`); });
  on(el, 'keydown', (e) => { if (e.target.matches('.rl-v') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); menu(+e.target.dataset.v); } });
  on(el, 'click', async (e) => {
    const x = e.target.closest('[data-vai]'); if (x) { vai(x.dataset.vai); return; }
    if (e.target.closest('[data-tam]')) { tam = (tam + 1) % TAM.length; localStorage.setItem('fp-rel-tam', tam); el.querySelector('.rl-pagina').style.setProperty('--rl-t', TAM[tam] + 'px'); return; }
    if (e.target.closest('[data-lido]')) { await marcaPlano(ab, cap); vibra('feito'); toast('Leitura marcada.'); vai('biblia/explicada'); return; }
    const o = e.target.closest('[data-ouve]');
    if (o) { const ps = [...el.querySelectorAll('.rl-v')]; const fim = () => { aOuvir = false; o.innerHTML = icon('som'); ps.forEach((p) => p.classList.remove('le')); }; if (aOuvir) { cala(); fim(); return; } aOuvir = fala(vs, { passo: (i) => ps.forEach((p, j) => { p.classList.toggle('le', i === j); if (i === j) p.scrollIntoView({ block: 'nearest' }); }), fim }); if (aOuvir) o.innerHTML = icon('pausa'); else semVoz(); return; }
    const p = e.target.closest('.rl-v'); if (p && !getSelection().toString()) menu(+p.dataset.v);
  });
}
