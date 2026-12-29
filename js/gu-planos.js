// Os planos de cada cena e o dia de rodagem, com o relógio a andar: diz sempre se vais adiantado ou atrasado.
import { esc, ic, plural, ordena, lim } from './guiao.js';
import { vibra } from './toque.js';
import * as G from './gu-texto.js';

export const TAM = ['Muito geral', 'Geral', 'Inteiro', 'Americano', 'Médio', 'Aproximado', 'Grande plano', 'Muito grande plano', 'Detalhe'];
const ANG = ['Ao nível dos olhos', 'De cima', 'De baixo', 'A pique', 'Inclinado', 'Por cima do ombro', 'Pelos olhos dele'], MOV = ['Fixo', 'Panorâmica', 'Vertical', 'Aproxima', 'Afasta', 'Acompanha', 'À volta', 'À mão', 'Drone'];
export const LENTES = [13, 24, 35, 47, 70, 85, 140]; // 13, 24, 47, 70 e 140 mm são as distâncias do Find X10 Pro Max
const hm = (t) => { t = ((Math.round(t) % 1440) + 1440) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; }, dura = (m) => { m = Math.round(m); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; }, mins = (s) => { const [h, m] = (s || '09:00').split(':'); return +h * 60 + +m; };
const cenaDe = (P, c, s) => c.find((q) => q.id === s.cena), letra = (n) => (n >= 26 ? String.fromCharCode(64 + Math.floor(n / 26)) : '') + String.fromCharCode(65 + n % 26);
/** «2B»: o segundo plano da cena 2. */
export function codigo(P, c, s) { const q = cenaDe(P, c, s), i = P.planos.filter((z) => z.cena === s.cena).indexOf(s); return (q ? q.n : '') + letra(Math.max(0, i)); }
export const planoNovo = (cena, m = {}) => ({ id: G.novoId(), cena, tam: 'Médio', ang: '', mov: 'Fixo', lente: 47, desc: '', som: '', min: 15, dia: 0, ...m });
const frase = (s) => [s.tam, s.lente ? `${s.lente} mm` : '', s.mov && s.mov !== 'Fixo' ? s.mov.toLowerCase() : ''].filter(Boolean).join(', ');
/** Os planos com que quase todas as cenas se resolvem: um geral e um de cada pessoa. */
function sugeridos(q) { const l = [planoNovo(q.id, { tam: 'Geral', lente: 24, desc: `Mostra ${G.partesCena(q.x).lugar.toLocaleLowerCase('pt-PT') || 'o sítio'} e quem lá está.`, min: 20 })], n = q.pers.slice(0, 4), nome = (s) => s.toLocaleLowerCase('pt-PT').replace(/(^|\s)\p{L}/gu, (k) => k.toLocaleUpperCase('pt-PT')); if (n.length > 1) l.push(planoNovo(q.id, { tam: 'Médio', lente: 47, desc: `${nome(n[0])} e ${nome(n[1])} juntos.` })); n.forEach((k) => l.push(planoNovo(q.id, { tam: 'Aproximado', ang: n.length > 1 ? 'Por cima do ombro' : '', lente: 70, desc: `${nome(k)}.` }))); l.push(planoNovo(q.id, { tam: 'Detalhe', lente: 140, desc: 'Um pormenor que conte alguma coisa: as mãos, um objeto.', min: 10 })); return l; }

// ---------- editar um plano ----------
function editor(x, s, depois) {
  const P = x.P, c = x.cenas(), nd = Math.max(1, P.dias.length), op = (k, l, tx = (v) => v) => `<div class="gu-op ed-seg" data-k="${k}">${l.map((v) => `<button data-v="${esc(v)}"${String(s[k] ?? '') === String(v) ? ' class="on"' : ''}>${esc(tx(v))}</button>`).join('')}</div>`;
  x.abreFolha(`<header class="gu-fc"><h3>Plano ${codigo(P, c, s)}</h3><button data-ap aria-label="Apagar plano">${ic('lixo')}</button><button data-du aria-label="Duplicar plano">${ic('copia')}</button><button class="ed-b forte" data-f="fecha">Pronto</button></header>
    <button class="gu-fotop${s.foto ? ' tem' : ''}"${s.foto ? ` data-foto="${s.foto}"` : ''} data-tira>${ic('camara')}<span>${s.foto ? 'Trocar a fotografia' : 'Juntar uma fotografia'}</span></button>
    <label class="gu-la">O que se vê<textarea data-c="desc" rows="2" maxlength="400" placeholder="Quem está, o que faz, por onde entra">${esc(s.desc)}</textarea></label>
    <h4>Tamanho</h4>${op('tam', TAM)}<h4>Lente</h4>${op('lente', LENTES, (v) => v + ' mm')}<h4>Movimento</h4>${op('mov', MOV)}<h4>Ângulo</h4>${op('ang', ANG)}
    <label class="gu-reg"><span>Tempo para filmar <b>${dura(s.min)}</b></span><input type="range" min="5" max="120" step="5" value="${s.min}" data-min></label>
    <label class="gu-la">Som, luz e material<textarea data-c="som" rows="2" maxlength="300" placeholder="Microfone de lapela, tripé, luz da janela">${esc(s.som)}</textarea></label>
    ${c.length > 1 ? `<label class="gu-la">Cena<select data-cena>${c.map((q) => `<option value="${q.id}"${q.id === s.cena ? ' selected' : ''}>${q.n}. ${esc(q.x)}</option>`).join('')}</select></label>` : ''}${nd > 1 ? `<h4>Dia</h4>${op('dia', [...Array(nd).keys()], (v) => `Dia ${v + 1}`)}` : ''}`, (f) => {
    x.enche(f); f.parentElement.aoFechar = depois;
    f.addEventListener('input', (e) => { const t = e.target; if (t.dataset.c) { s[t.dataset.c] = t.value; x.marca(true); } else if ('min' in t.dataset) { s.min = +t.value; t.previousElementSibling.querySelector('b').textContent = dura(s.min); x.marca(true); } else if ('cena' in t.dataset) { s.cena = t.value; x.marca(); f.querySelector('h3').textContent = 'Plano ' + codigo(P, c, s); } });
    f.addEventListener('click', async (e) => {
      const v = e.target.closest('[data-v]'); if (v) { const g = v.parentElement, k = g.dataset.k, z = k === 'lente' || k === 'dia' ? +v.dataset.v : v.dataset.v; s[k] = s[k] === z && k !== 'dia' ? '' : z; g.querySelectorAll('button').forEach((b) => b.classList.toggle('on', String(s[k]) === b.dataset.v)); vibra('leve'); x.marca(); return; }
      if (e.target.closest('[data-tira]')) { const [a] = await x.pede('image/*'); if (!a) return; try { s.foto = (await x.guardaFoto(a)).id; x.marca(); editor(x, s, depois); } catch (er) { x.aviso('Não consegui abrir essa imagem.'); } }
      else if (e.target.closest('[data-du]')) { const n = { ...s, id: G.novoId(), ini: 0, fim: 0 }; P.planos.splice(P.planos.indexOf(s) + 1, 0, n); x.marca(); editor(x, n, depois); x.aviso('Plano duplicado.'); }
      else if (e.target.closest('[data-ap]')) { const i = P.planos.indexOf(s); P.planos.splice(i, 1); x.marca(); x.fechaFolha(); x.aviso('Plano apagado.', () => { x.P.planos.splice(i, 0, s); x.marca(); depois(); }); }
    });
  });
}

// ---------- separador «Planos» ----------
export function planos(x) {
  const { meio } = x;
  function pinta() {
    const P = x.P, c = x.cenas(), sem = P.planos.filter((s) => !cenaDe(P, c, s)), st = meio.querySelector('[data-rola]')?.scrollTop || 0;
    if (!c.length && !P.planos.length) { meio.innerHTML = `<div class="gu-vazio">${ic('planos')}<h2>Planos</h2><p>Escreve primeiro uma cena no guião. Depois divides cada uma nos planos que vais filmar.</p><button class="ed-b forte" data-ir>Ir para o guião</button></div>`; return; }
    const linha = (s) => `<li data-id="${s.id}"><button data-ed><span class="gu-mini${s.foto ? ' tem' : ''}"${s.foto ? ` data-foto="${s.foto}"` : ''}><b>${codigo(P, c, s)}</b></span><span class="gu-pt"><b>${esc(frase(s) || 'Plano')}</b><small>${esc(s.desc || 'Toca para descrever')}</small></span></button><em>${dura(s.min)}</em><button class="gu-pega" aria-label="Arrasta para mudar a ordem">${ic('pega')}</button></li>`;
    const tot = P.planos.reduce((a, s) => a + s.min, 0);
    meio.innerHTML = `<div class="gu-lista" data-rola><p class="gu-soma">${P.planos.length ? `<b>${plural(P.planos.length, 'plano', 'planos')}</b>, ${dura(tot)} de filmagem` : 'Ainda não há planos.'}</p>${c.map((q) => { const l = P.planos.filter((s) => s.cena === q.id); return `<section data-cena="${q.id}"><h3><b>${q.n}</b>${esc(q.x)}</h3><ul>${l.map(linha).join('')}</ul><div class="gu-dois"><button class="ed-b" data-novo>${ic('mais')}Plano</button>${l.length ? '' : '<button class="ed-b" data-sug>Sugerir planos</button>'}</div></section>`; }).join('')}${sem.length ? `<section data-cena=""><h3>Sem cena no guião</h3><ul>${sem.map(linha).join('')}</ul></section>` : ''}</div>`;
    x.enche(meio); const r = meio.firstElementChild; r.scrollTop = st;
    ordena(r, 'li', '.gu-pega', (ids) => { const P = x.P, m = new Map(P.planos.map((s) => [s.id, s])), pos = P.planos.map((s, i) => (ids.includes(s.id) ? i : -1)).filter((i) => i >= 0); ids.forEach((id, i) => { P.planos[pos[i]] = m.get(id); }); P.planos = [...P.planos]; x.marca(); pinta(); });
  }
  const cl = (e) => {
    if (e.target.closest('[data-ir]')) { x.vai('texto'); return; } const P = x.P, sec = e.target.closest('section'); if (!sec) return; const id = sec.dataset.cena; let u = -1; P.planos.forEach((s, i) => { if (s.cena === id) u = i; }); const onde = u < 0 ? P.planos.length : u + 1;
    if (e.target.closest('[data-ed]')) editor(x, P.planos.find((s) => s.id === e.target.closest('li').dataset.id), pinta);
    else if (e.target.closest('[data-novo]')) { const a = P.planos[u], n = planoNovo(id, a ? { lente: a.lente, dia: a.dia } : {}); P.planos.splice(onde, 0, n); vibra('leve'); x.marca(); pinta(); editor(x, n, pinta); }
    else if (e.target.closest('[data-sug]')) { const l = sugeridos(x.cenas().find((q) => q.id === id)); P.planos.splice(onde, 0, ...l); vibra('leve'); x.marca(); pinta(); x.aviso(`Juntei ${plural(l.length, 'plano', 'planos')}. Muda o que quiseres.`); }
  };
  meio.addEventListener('click', cl); pinta(); return { sai: () => meio.removeEventListener('click', cl) };
}

// ---------- separador «Dia» ----------
function preparaDias(P) { if (!P.dias.length) P.dias.push({ data: '', ini: '09:00', ordem: [], pausas: [] }); P.dias.forEach((d, i) => { const l = P.planos.filter((s) => lim(s.dia || 0, 0, P.dias.length - 1) === i), m = new Map([...l, ...d.pausas].map((s) => [s.id, s])); d.ordem = d.ordem.filter((k) => m.has(k)); for (const s of l) if (!d.ordem.includes(s.id)) d.ordem.push(s.id); }); }
const itens = (P, n) => { const d = P.dias[n], m = new Map([...P.planos, ...d.pausas].map((s) => [s.id, s])); return d.ordem.map((k) => m.get(k)).filter(Boolean); };
/** As horas de cada item: as que já aconteceram e as que se esperam a partir de agora. */
export function contaDia(d, l, agora = Date.now()) { const meia = new Date(agora); meia.setHours(0, 0, 0, 0); const am = (agora - meia) / 6e4, soma = l.reduce((a, s) => a + s.min, 0), plano = mins(d.ini) + soma; let t = d.t0 ? (d.t0 - meia) / 6e4 : mins(d.ini); const h = []; let atual = -1; l.forEach((s, i) => { if (s.fim) { h.push(((s.ini || s.fim) - meia) / 6e4); t = (s.fim - meia) / 6e4; } else if (d.t0 && atual < 0) { atual = i; const a = s.ini ? (s.ini - meia) / 6e4 : t; h.push(a); t = Math.max(a + s.min, am); } else { h.push(t); t += s.min; } }); return { h, fim: t, plano, atraso: Math.round(t - (d.t0 ? (d.t0 - meia) / 6e4 + soma : plano)), atual, soma }; }
export function dia(x) {
  const { meio } = x; let n = 0, tique = 0, luz = null, solT = '';
  const acorda = async (on) => { try { if (on && !luz) { luz = await navigator.wakeLock?.request('screen'); luz?.addEventListener('release', () => { luz = null; }); } else if (!on) { luz?.release(); luz = null; } } catch (e) { /* o ecrã apaga-se como de costume */ } };
  async function sol(d) { const D = d.data ? new Date(d.data + 'T12:00') : new Date(), k = D.toDateString(); if (sol.k === k) return; sol.k = k; const { horas } = await import('./op-sol.js'), h = horas(D, 38.72, -9.14), f = (t) => t?.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Lisbon' }); solT = `Em Lisboa o sol nasce às ${f(h.nasce)} e põe-se às ${f(h.poe)}. Luz dourada a partir das ${f(h.ouro[1][0])}.`; const e = meio.querySelector('.gu-sol'); if (e) e.textContent = solT; }
  function pinta() {
    const P = x.P; if (!P.planos.length) { meio.innerHTML = `<div class="gu-vazio">${ic('dia')}<h2>Dia de filmagem</h2><p>Quando tiveres planos, aparecem aqui com horas marcadas. No dia, um relógio diz-te se vais a tempo.</p><button class="ed-b forte" data-ir>Fazer os planos</button></div>`; return; }
    preparaDias(P); n = Math.min(n, P.dias.length - 1); const d = P.dias[n], l = itens(P, n), c = x.cenas(), r = contaDia(d, l), st = meio.querySelector('[data-rola]')?.scrollTop || 0, feito = d.t0 && r.atual < 0 && l.length, at = l[r.atual];
    meio.innerHTML = `<div class="gu-lista gu-dia" data-rola>
      <div class="gu-dias ed-seg">${P.dias.map((_, i) => `<button data-dia="${i}"${i === n ? ' class="on"' : ''}>Dia ${i + 1}</button>`).join('')}<button data-maisdia>${ic('mais')}Dia</button></div>
      ${at ? `<div class="gu-agora${d.t0 ? '' : ' fora'}"><div class="gu-tira"${at.foto ? ` data-foto="${at.foto}"` : ''}></div><p>${at.k === 'x' ? 'Pausa' : `Plano ${codigo(P, c, at)}`}</p><h2>${esc(at.k === 'x' ? at.n : frase(at))}</h2>${at.desc ? `<p class="gu-ad">${esc(at.desc)}</p>` : ''}<div class="gu-relogio" data-rel></div><div class="gu-dois"><button class="ed-b forte" data-feito>${ic('certo')}Feito</button><button class="ed-b" data-parar>Parar o dia</button></div></div>`
        : feito ? `<div class="gu-agora"><h2>Dia terminado</h2><p class="gu-ad">${plural(l.filter((s) => s.k !== 'x').length, 'plano feito', 'planos feitos')} até às ${hm(r.fim)}.</p><div class="gu-dois"><button class="ed-b" data-parar>Repor o dia</button></div></div>`
          : `<div class="gu-marca"><label>Data<input type="date" value="${d.data}" data-data></label><label>Começa às<input type="time" value="${d.ini}" data-ini></label></div>`}
      <p class="gu-soma" data-prev></p><p class="gu-sol">${solT}</p>
      <ul>${l.map((s, i) => `<li data-id="${s.id}" class="${s.fim ? 'feito' : i === r.atual ? 'atual' : ''}${s.k === 'x' ? ' pausa' : ''}"><time data-h="${i}">${hm(r.h[i])}</time><button data-ed><span class="gu-pt"><b>${s.k === 'x' ? esc(s.n) : `${codigo(P, c, s)}. ${esc(frase(s))}`}</b><small>${s.k === 'x' ? 'Pausa' : esc(cenaDe(P, c, s)?.x || s.desc || '')}</small></span></button><em>${dura(s.min)}</em><button class="gu-pega" aria-label="Arrasta para mudar a ordem">${ic('pega')}</button></li>`).join('')}</ul>
      <div class="gu-dois"><button class="ed-b" data-pausa>${ic('mais')}Pausa</button>${d.t0 ? '' : `<button class="ed-b forte" data-comeca>${ic('toca')}Começar o dia</button>`}</div></div>`;
    x.enche(meio); const rl = meio.firstElementChild; rl.scrollTop = st; ordena(rl, 'li', '.gu-pega', (ids) => { x.P.dias[n].ordem = ids; x.marca(); pinta(); }); sol(d); anda(); clearInterval(tique); if (d.t0 && at) { tique = setInterval(anda, 1000); acorda(true); } else acorda(false);
  }
  function anda() {
    const P = x.P, d = P.dias[n]; if (!d || document.hidden) return; const l = itens(P, n), r = contaDia(d, l), pv = meio.querySelector('[data-prev]'); if (!pv) return; const a = r.atraso;
    pv.innerHTML = d.t0 ? `Acabas às <b>${hm(r.fim)}</b>${Math.abs(a) < 1 ? ', mesmo a horas' : a > 0 ? `, <u class="mal">${dura(a)} depois do previsto</u>` : `, <u class="bem">${dura(-a)} antes do previsto</u>`}` : `<b>${dura(r.soma)}</b> de trabalho, acabas às <b>${hm(r.fim)}</b>`;
    r.h.forEach((h, i) => { const e = meio.querySelector(`[data-h="${i}"]`); if (e) e.textContent = hm(h); });
    const at = l[r.atual], rel = meio.querySelector('[data-rel]'); if (at && rel) { const s = Math.round(at.min * 60 - (Date.now() - (at.ini || d.t0)) / 1000), m = Math.abs(s); rel.textContent = `${s < 0 ? '+' : ''}${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; rel.classList.toggle('mal', s < 0); }
  }
  const pausa = (p) => { const d = x.P.dias[n]; x.abreFolha(`<header class="gu-fc"><h3>Pausa</h3><button data-ap aria-label="Apagar pausa">${ic('lixo')}</button><button class="ed-b forte" data-f="fecha">Pronto</button></header><div class="gu-op ed-seg">${['Almoço', 'Mudar de sítio', 'Montar a luz', 'Descanso'].map((k) => `<button data-n="${k}">${k}</button>`).join('')}</div><label class="gu-la">Nome<input value="${esc(p.n)}" maxlength="40"></label><label class="gu-reg"><span>Duração <b>${dura(p.min)}</b></span><input type="range" min="5" max="180" step="5" value="${p.min}"></label>`, (f) => { f.parentElement.aoFechar = pinta; const [t, g] = f.querySelectorAll('input'); t.oninput = () => { p.n = t.value; x.marca(true); }; g.oninput = () => { p.min = +g.value; g.previousElementSibling.querySelector('b').textContent = dura(p.min); x.marca(true); }; f.addEventListener('click', (e) => { const k = e.target.closest('[data-n]')?.dataset.n; if (k) { p.n = t.value = k; x.marca(); } if (e.target.closest('[data-ap]')) { const i = d.ordem.indexOf(p.id); d.pausas = d.pausas.filter((q) => q !== p); d.ordem.splice(i, 1); x.marca(); x.fechaFolha(); x.aviso('Pausa apagada.', () => { const D = x.P.dias[n]; D.pausas.push(p); D.ordem.splice(i, 0, p.id); x.marca(); pinta(); }); } }); }); };
  const cl = (e) => {
    const t = (s) => e.target.closest(s), P = x.P, d = P.dias[n]; if (t('[data-ir]')) { x.vai('planos'); return; } if (!d) return;
    if (t('[data-dia]')) { n = +t('[data-dia]').dataset.dia; vibra('leve'); pinta(); } else if (t('[data-maisdia]')) { P.dias.push({ data: '', ini: d.ini, ordem: [], pausas: [] }); n = P.dias.length - 1; x.marca(); pinta(); x.aviso('Para passar um plano para este dia, abre o plano e escolhe o dia.'); }
    else if (t('[data-ed]')) { const s = itens(P, n).find((q) => q.id === t('li').dataset.id); s.k === 'x' ? pausa(s) : editor(x, s, pinta); }
    else if (t('[data-pausa]')) { const p = { k: 'x', id: G.novoId(), n: 'Almoço', min: 60 }; d.pausas.push(p); d.ordem.splice(Math.ceil(d.ordem.length / 2), 0, p.id); x.marca(); pinta(); pausa(p); }
    else if (t('[data-comeca]')) { vibra('sucesso'); d.t0 = Date.now(); const l = itens(P, n); l.forEach((s) => { delete s.fim; delete s.ini; }); if (l[0]) l[0].ini = d.t0; x.marca(); pinta(); meio.firstElementChild.scrollTo({ top: 0, behavior: 'smooth' }); }
    else if (t('[data-feito]')) { const l = itens(P, n), i = l.findIndex((s) => !s.fim); if (i < 0) return; vibra('sucesso'); l[i].fim = Date.now(); const z = l.slice(i + 1).find((s) => !s.fim); if (z) z.ini = l[i].fim; x.marca(); pinta(); }
    else if (t('[data-parar]')) { const l = itens(P, n), era = JSON.stringify([d.t0, l.map((s) => [s.id, s.ini, s.fim])]); delete d.t0; l.forEach((s) => { delete s.ini; delete s.fim; }); x.marca(); pinta(); x.aviso('O relógio parou.', () => { const [t0, v] = JSON.parse(era), D = x.P.dias[n]; D.t0 = t0; const m = new Map(itens(x.P, n).map((s) => [s.id, s])); for (const [k, a, b] of v) { const s = m.get(k); if (s) { if (a) s.ini = a; if (b) s.fim = b; } } x.marca(); pinta(); }); }
  }, mud = (e) => { const d = x.P.dias[n]; if ('data' in e.target.dataset) { d.data = e.target.value; x.marca(); sol(d); } else if ('ini' in e.target.dataset && e.target.value) { d.ini = e.target.value; x.marca(); anda(); } };
  const volta = () => { if (!document.hidden && x.P?.dias[n]?.t0) { acorda(true); anda(); } }; document.addEventListener('visibilitychange', volta);
  meio.addEventListener('click', cl); meio.addEventListener('change', mud); pinta(); return { sai: () => { clearInterval(tique); acorda(false); document.removeEventListener('visibilitychange', volta); meio.removeEventListener('click', cl); meio.removeEventListener('change', mud); } };
}

// ---------- PDF ----------
const CZ = .42;
export async function pdfPlanos(x) {
  const P = x.P, c = x.cenas(), d = new G.Pdf(P.nome || 'Planos'); let y = 0, pg = 0; const nova = () => { d.pagina(); pg++; d.texto(42, 46, P.nome || 'Sem título', { f: 5, t: 11 }); d.texto(553 - d.largura(String(pg), 10), 46, String(pg), { f: 4, t: 10, cor: CZ }); y = 78; }; nova();
  for (const q of [...c, { id: null, n: '', x: 'Sem cena no guião' }]) { const l = P.planos.filter((s) => (q.id ? s.cena === q.id : !cenaDe(P, c, s))); if (!l.length) continue; if (y > 660) nova(); d.texto(42, y + 6, `${q.n ? q.n + '. ' : ''}${q.x}`.slice(0, 80), { f: 5, t: 13 }); y += 22;
    for (const s of l) { const im = s.foto ? await x.jpeg(s.foto) : null, t = [...(s.desc ? d.corta(s.desc, 330, 10) : []), ...(s.som ? d.corta('Material: ' + s.som, 330, 10) : [])], a = Math.max(im ? 78 : 34, 32 + t.length * 13); if (y + a > 800) nova(); d.linha(42, y - 4, 553, y - 4); if (im) { const k = Math.min(120 / im.w, 68 / im.h); d.imagem(im.jpg, im.w, im.h, 42, y + 2, im.w * k, im.h * k); } const X = im ? 176 : 42; d.texto(X, y + 14, codigo(P, c, s), { f: 5, t: 12 }); d.texto(X + 34, y + 14, [frase(s), s.ang ? s.ang.toLowerCase() : ''].filter(Boolean).join(', '), { f: 5, t: 10.5 }); d.texto(553 - d.largura(dura(s.min), 10), y + 14, dura(s.min), { f: 4, t: 10, cor: CZ }); t.forEach((z, i) => d.texto(X + 34, y + 29 + i * 13, z, { f: 4, t: 10 })); y += a + 6; } y += 14; }
  return d.fim();
}
export async function pdfDia(x) {
  const P = x.P, c = x.cenas(); preparaDias(P); const d = new G.Pdf(P.nome || 'Dia');
  P.dias.forEach((q, n) => { const l = itens(P, n), r = contaDia({ ...q, t0: 0 }, l.map((s) => ({ ...s, fim: 0, ini: 0 }))); let y = 0; const nova = () => { d.pagina(); y = 60; }; nova(); d.texto(42, y, `${P.nome || 'Sem título'}, dia ${n + 1}`, { f: 5, t: 18 }); y += 22; d.texto(42, y, [q.data ? new Date(q.data + 'T12:00').toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '', `das ${hm(mins(q.ini))} às ${hm(r.fim)}`].filter(Boolean).join(', '), { f: 4, t: 11, cor: CZ }); y += 28;
    l.forEach((s, i) => { const t = s.k === 'x' ? [] : d.corta([cenaDe(P, c, s)?.x, s.desc, s.som].filter(Boolean).join('\n'), 390, 9.5), a = 24 + t.length * 12; if (y + a > 800) nova(); d.linha(42, y - 6, 553, y - 6); d.texto(42, y + 9, hm(r.h[i]), { f: 5, t: 11 }); d.texto(96, y + 9, s.k === 'x' ? s.n : `${codigo(P, c, s)}. ${frase(s)}`, { f: 5, t: 11 }); d.texto(553 - d.largura(dura(s.min), 10), y + 9, dura(s.min), { f: 4, t: 10, cor: CZ }); t.forEach((z, k) => d.texto(96, y + 23 + k * 12, z, { f: 4, t: 9.5 })); y += a + 6; }); });
  return d.fim();
}
