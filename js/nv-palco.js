// Tema «Nuvens» no Início: a fila de cartões com as tuas imagens, a saudação que chega palavra a palavra,
// os passos do dia e a fita da semana. Só lê o que já está na app: não guarda nada.
import { reSeccao } from './reais.js';
import { db } from './db.js';
import { fluido, SUAVE } from './fluidez.js';

export const eNuvens = () => (document.documentElement.dataset.theme || '').startsWith('nuvens');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const curta = (k) => { const [, m, d] = k.split('-'); return Number(d) + ' ' + MES3[Number(m) - 1]; };
const dias = (k) => Math.round((new Date(k + 'T12:00') - new Date(keyOf(new Date()) + 'T12:00')) / 864e5);
const quando = (n) => (n === 0 ? 'hoje' : n === 1 ? 'amanhã' : 'daqui a ' + n + ' dias');
const conta = (n, um, mais) => n + ' ' + (n === 1 ? um : mais);

const IC = {
  foto: 'M4 8h3l2-3h6l2 3h3v11H4z M12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  livro: 'M4 5h5v15H4z M9 5h5v15H9z M14.5 6.2l4.3-1.2 3.4 13.6-4.3 1.1z',
  post: 'M4 8a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  filme: 'M3 5h18v12H3z M8 21h8 M12 17v4 M10 8.5v5.5l4.8-2.75z',
  pessoa: 'M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M5 20a7 7 0 0 1 14 0',
  viagem: 'M10.5 13.5L3 11l1.5-1.5 8 .5 4-4.5c1-1 2.6-1.3 3.2-.7.6.6.3 2.2-.7 3.2l-4.5 4 .5 8L13.5 21 11 13.5 7.5 17v2.5L6 21l-1-3-3-1 1.5-1.5H6z'
};
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;

// Cada palavra chega sozinha, de desfocada a nítida.
function palavras(el, espera) {
  if (!el || el.dataset.nvPal) return 0;
  el.dataset.nvPal = '1';
  const nos = [], tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) if (tw.currentNode.nodeValue.trim()) nos.push(tw.currentNode);
  let n = 0;
  nos.forEach((no) => {
    const f = document.createDocumentFragment();
    no.nodeValue.split(/(\s+)/).forEach((p) => {
      if (!p.trim()) { f.append(p); return; }
      const s = document.createElement('span'); s.className = 'nv-pal'; s.textContent = p; f.append(s);
      s.animate([{ opacity: 0, filter: 'blur(9px)', translate: '14px 0' }, { opacity: 1, filter: 'blur(0px)', translate: '0 0' }],
        { duration: 620, delay: espera + n++ * 95, easing: SUAVE, fill: 'backwards', id: 'fp-palavra' });
    });
    no.replaceWith(f);
  });
  return n;
}

async function reune(urls) {
  const [fotos, livros, ig, sv, fam, viagens, dinheiro] = await Promise.all(['fotos', 'livros', 'instagram', 'cinema', 'familia', 'viagens', 'dinheiro'].map((s) => db.all(s).catch(() => [])));
  const hoje = keyOf(new Date());
  const val = (l, f = () => true) => l.filter(([k, v]) => v && f(String(k), v)).map(([, v]) => v);
  const url = (f) => { const u = URL.createObjectURL(f.thumb || f.img); urls.push(u); return u; };
  const fs = val(fotos, (k, v) => v.id && (v.thumb || v.img)).sort((a, b) => b.date.localeCompare(a.date));
  const lv = val(livros, (k) => !k.includes(':'));
  const posts = val(ig, (k) => !k.includes(':'));
  const prox = posts.filter((p) => p.date >= hoje && p.status !== 'Publicado').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
  const ultimo = posts.filter((p) => p.image).sort((a, b) => b.date.localeCompare(a.date))[0];
  const post = prox || ultimo;
  const ler = lv.find((b) => b.status === 'a-ler') || lv.filter((b) => b.cover).sort((a, b) => String(b.end || '').localeCompare(String(a.end || '')))[0];
  const filme = val(sv, (k, v) => k.startsWith('sv:') && v.poster && !v.removed).sort((a, b) => String(b.lastWatched || '').localeCompare(String(a.lastWatched || '')))[0];
  const ano = Number(hoje.slice(0, 4));
  const pessoa = val(fam).filter((c) => c.bDay && c.bMonth).map((c) => { const md = pad(c.bMonth) + '-' + pad(c.bDay); return { c, d: (`${ano}-${md}` < hoje ? ano + 1 : ano) + '-' + md }; }).sort((a, b) => a.d.localeCompare(b.d))[0];
  const viagem = val(viagens, (k) => k.startsWith('v:')).filter((v) => v.inicio && v.inicio >= hoje).sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
  const f0 = fs[0] && url(fs[0]);
  const cartoes = [
    { ic: 'foto', et: 'A última fotografia', img: f0, t: fs[0] ? fs[0].title || fs[0].place || curta(fs[0].date) : 'As tuas fotografias', s: fs[0] ? conta(fs.length, 'fotografia guardada', 'fotografias guardadas') : 'Junta a primeira', h: 'fotografia' },
    { ic: 'livro', et: ler && ler.status === 'a-ler' ? 'A ler' : 'Livros', img: ler && ler.cover, t: ler ? ler.title : 'O próximo livro', s: ler ? ler.author || '' : 'Escolhe um', h: 'livros' },
    { ic: 'post', et: prox ? 'A publicar' : 'Instagram', img: post && post.image, t: post ? (post.caption || post.kind || 'Publicação').split('\n')[0] : 'A próxima publicação', s: prox ? quando(dias(prox.date)) + ' às ' + prox.time : post ? 'A última, ' + curta(post.date) : 'Agenda uma', h: 'instagram' },
    { ic: 'pessoa', et: 'Faz anos', img: pessoa && pessoa.c.photo && !pessoa.c.mini && pessoa.c.photo, t: pessoa ? pessoa.c.name : 'A tua família', s: pessoa ? quando(dias(pessoa.d)) : 'Junta quem mais importa', h: 'familia' },
    { ic: 'filme', et: 'Filmes e séries', img: filme && filme.poster, t: filme ? filme.name : 'O que ver a seguir', s: filme ? 'Continuar' : 'Vê o que está em cartaz', h: 'filmes' },
    { ic: 'viagem', et: 'A próxima viagem', img: fs.find((f) => viagem && f.place && f.place.toLowerCase().includes(String(viagem.destino).toLowerCase())), t: viagem ? viagem.destino : 'Para onde vamos?', s: viagem ? quando(dias(viagem.inicio)) : 'Planeia uma viagem', h: 'viagens' }
  ];
  if (cartoes[5].img) cartoes[5].img = url(cartoes[5].img);
  // Fita: as imagens mais recentes de toda a app, das fotografias às capas
  const fita = [...fs.slice(0, 14).map((f) => ({ d: f.date, img: url(f), h: 'fotografia', n: f.title || 'Fotografia de ' + curta(f.date) })),
    ...posts.filter((p) => p.image).map((p) => ({ d: p.date, img: p.image, h: 'instagram', n: 'Publicação de ' + curta(p.date) })),
    ...lv.filter((b) => b.cover && (b.end || b.start)).map((b) => ({ d: b.end || b.start, img: b.cover, h: 'livros', n: b.title }))]
    .sort((a, b) => b.d.localeCompare(a.d)).slice(0, 16);
  const mes = hoje.slice(0, 7);
  const gasto = val(dinheiro, (k, v) => k.startsWith('mov:') && v.kind === 'despesa' && String(v.date).startsWith(mes)).reduce((s, v) => s + Number(v.amount || 0), 0);
  return { cartoes, fita, prox, ler, gasto };
}

const fila = (d) => d.cartoes.map((c, i) => `<a class="nv-foto t${i % 3}${c.img ? '' : ' sem'}" href="#/${c.h}"><span class="nv-foto-i">${c.img ? `<img src="${esc(c.img)}" alt="" decoding="async" referrerpolicy="no-referrer">` : reSeccao(c.h.split('/')[0])}<em>${esc(c.et)}</em></span><b>${esc(c.t)}</b><small>${esc(c.s)}</small></a>`).join('');

function passos(d, r) {
  const p = [
    ['Escrever', r.words[r.today] ? conta(r.words[r.today], 'palavra', 'palavras') + ' hoje' : 'O Diário está em branco', 'diario'],
    ['Fazer', r.hoje.length ? conta(r.hoje.length, 'tarefa', 'tarefas') + ' para hoje' : 'Tudo em dia', 'trabalho'],
    ['Publicar', d.prox ? quando(dias(d.prox.date)) + ' às ' + d.prox.time : 'Nada agendado', 'instagram'],
    ['Contas', Math.round(d.gasto).toLocaleString('pt-PT') + ' € este mês', 'dinheiro'],
    ['Ler', d.ler && d.ler.status === 'a-ler' ? d.ler.title : 'Escolhe um livro', 'livros'],
    ['Rever', 'Como correu a semana', 'revisao']
  ];
  return p.map(([t, s, h], i) => `<a class="nv-passo t${i % 3}" href="#/${h}"><b><i>${i + 1}</i>${t}</b><small>${esc(s)}</small></a>`).join('');
}

// Fica montado enquanto o Início está aberto; volta ao sítio a cada redesenho, sem repetir a entrada.
export function montaPalco(main) {
  const urls = [];
  const topo = document.createElement('nav'), base = document.createElement('div');
  topo.className = 'nv-fila'; topo.setAttribute('aria-label', 'Do que tens na app');
  base.className = 'nv-base';
  let dados = null, resumo = null, vA = '', vB = '', primeira = true, fora = false;
  const desenha = () => {
    if (!dados || !resumo) return;
    const a = fila(dados); if (vA !== a) { topo.innerHTML = a; vA = a; }
    const b = `<p class="nv-linha">Da primeira ideia ao fim do dia, um passo de cada vez.</p><nav class="nv-passos" aria-label="Passos do dia">${passos(dados, resumo)}</nav>${dados.fita.length > 3 ? `<section class="card nv-semana"><div class="nv-semana-h"><b>O que tens guardado</b><small>as imagens mais recentes</small><a class="btn ghost small" href="#/fotografia">Ver as fotografias</a></div><div class="nv-tira">${dados.fita.map((f) => `<a class="nv-t" href="#/${f.h}" aria-label="${esc(f.n)}"><img src="${esc(f.img)}" alt="" decoding="async"></a>`).join('')}</div></section>` : ''}`;
    if (vB !== b) { base.innerHTML = b; vB = b; }
  };
  topo.addEventListener('error', (e) => { if (e.target.tagName === 'IMG' && !e.target.closest('.re')) { const c = e.target.closest('.nv-foto'); e.target.remove(); c.classList.add('sem'); if (!c.querySelector('.re')) c.querySelector('.nv-foto-i')?.insertAdjacentHTML('afterbegin', reSeccao(c.getAttribute('href').slice(2).split('/')[0])); } }, true);
  const pronto = reune(urls).then((d) => { dados = d; if (!fora) desenha(); }).catch(() => {});
  return {
    pronto,
    poe(r) {
      const caixa = main.querySelector('#in'), cab = caixa && caixa.querySelector('.in-head'), dash = caixa && caixa.querySelector('.in-dash');
      if (!cab || !dash || !eNuvens()) return;
      resumo = r; desenha();
      if (cab.classList.contains('com-cena')) cab.append(topo); else cab.before(topo); // com a fotografia de Lisboa, o texto fica no céu e a fila em baixo
      dash.append(base);
      if (primeira && fluido()) { const n = palavras(cab.querySelector('.in-name'), 260); palavras(cab.querySelector('.subtitle'), 260 + n * 95); }
      primeira = false;
    },
    fim() { fora = true; topo.remove(); base.remove(); setTimeout(() => urls.forEach((u) => URL.revokeObjectURL(u)), 1500); }
  };
}
