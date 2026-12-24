// Sonhos: quadro de visão (polaroides com foto) e lista de desejos para a vida.
// Inspirado nos planners "2027" e "Life Planner". Guardado em 'settings':
//   'sonho:<id>' {id, titulo, cat, foto (dataURL 900 px) | null, ate 'AAAA-MM' | '', nota, feito, feitoEm, created}
//   'sonhos-frase' (frase do ano, ex.: «2027: calma, forte, livre.»)
import { comAnular } from './anular.js';
import { db } from './db.js';
import { re } from './reais.js';
import { vibra } from './toque.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const CATS = [
  ['viagens', 'Viagens', '#0a84ff'], ['experiencias', 'Experiências', '#ff2d92'], ['saude', 'Saúde e corpo', '#00b3a4'],
  ['aprender', 'Aprender', '#7c5cff'], ['carreira', 'Carreira e projetos', '#ff9f0a'], ['casa', 'Casa', '#34c759'],
  ['dinheiro', 'Dinheiro', '#30b0c7'], ['pessoas', 'Pessoas', '#ff375f']
];
const CAT = Object.fromEntries(CATS.map((c) => [c[0], c]));
const IDEIAS = [
  ['viagens', 'Ver a aurora boreal', 'aurora'], ['viagens', 'Percorrer os Açores ilha a ilha', 'acores'], ['experiencias', 'Fazer o Caminho de Santiago a pé', 'santiago'],
  ['saude', 'Correr uma meia maratona', 'corrida'], ['aprender', 'Ler 30 livros num ano', 'livros'], ['experiencias', 'Viver um mês noutro país', 'londres'],
  ['aprender', 'Aprender a tocar um instrumento', 'guitarra'], ['viagens', 'Atravessar a Europa de comboio', 'comboio'], ['dinheiro', 'Juntar um fundo de emergência de 6 meses', 'dinheiro'],
  ['carreira', 'Escrever e publicar o livro «Heróis»', 'escrever'], ['pessoas', 'Levar os pais a uma viagem especial', 'herois'], ['experiencias', 'Saltar de paraquedas', 'paraquedas'],
  ['casa', 'Ter uma varanda cheia de plantas', 'varanda'], ['carreira', 'Lançar o podcast', 'podcast'], ['saude', 'Dormir 8 horas durante um mês seguido', 'sono-dia']
];
// Um sonho que veio das ideias e ainda não tem fotografia tua mostra a da ideia.
const fotoIdeia = (s) => (IDEIAS.find((i) => i[1] === s.titulo) || [])[2];
// Rotação fixa por id, para cada polaroide ficar sempre igual.
const rot = (id) => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0; return ((Math.abs(h) % 9) - 4) * 0.8; };
const ateTxt = (a) => { if (!a) return ''; const [y, m] = a.split('-').map(Number); return m ? `até ${MES[m - 1]} de ${y}` : `até ${y}`; };

function reduzFoto(file, max = 900) {
  return new Promise((resolve, reject) => { const img = new Image(); img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); resolve(c.toDataURL('image/jpeg', 0.84)); }; img.onerror = reject; img.src = URL.createObjectURL(file); });
}

export function renderSonhos(main) {
  let disposed = false, lista = [], frase = '';
  const st = { tab: sessionStorage.getItem('fp-sn-tab') || 'quadro', cat: '' };
  main.innerHTML = `<div class="sn">
    <div class="page-head">
      <div><h1 class="title">Sonhos</h1><div class="subtitle">A vida que estás a construir: o quadro de visão e a lista do que queres viver.</div></div>
      <div class="wk-head-actions">
        <div class="seg" role="tablist" aria-label="Vista">${[['quadro', 'Quadro de visão'], ['lista', 'Lista de desejos']].map(([v, l]) => `<button role="tab" data-tab="${v}">${l}</button>`).join('')}</div>
        <button class="btn" id="sn-new">Novo sonho</button>
      </div>
    </div>
    <div id="sn-body"></div>
  </div>
  <div class="toast" id="sn-toast" role="status" aria-live="polite"></div>`;
  const $ = (s) => main.querySelector(s);
  const toast = (m) => { const t = $('#sn-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); };

  async function load() {
    const all = await db.all('settings').catch(() => []);
    if (disposed) return;
    lista = all.filter(([k]) => String(k).startsWith('sonho:')).map(([, v]) => v).filter((v) => v && v.id)
      .sort((a, b) => (a.feito - b.feito) || String(a.ate || '9999').localeCompare(String(b.ate || '9999')) || String(b.created).localeCompare(String(a.created)));
    frase = (all.find(([k]) => k === 'sonhos-frase') || [])[1] || '';
    paint();
  }
  const guarda = (s) => db.set('settings', 'sonho:' + s.id, s);

  function topo() {
    const ano = new Date().getFullYear();
    const feitosAno = lista.filter((s) => s.feito && String(s.feitoEm || '').startsWith(String(ano))).length;
    const feitos = lista.filter((s) => s.feito).length;
    const pct = lista.length ? Math.round(feitos / lista.length * 100) : 0;
    return `<section class="card sn-frase">
      <span class="eyebrow">A minha frase para ${ano + (new Date().getMonth() === 11 ? 1 : 0)}</span>
      <input id="sn-frase" maxlength="80" value="${esc(frase)}" placeholder="Ex.: calma, forte, livre." aria-label="Frase do ano">
      <div class="sn-nums"><div><b>${lista.length}</b><span>${lista.length === 1 ? 'sonho' : 'sonhos'}</span></div><div><b>${feitos}</b><span>${feitos === 1 ? 'cumprido' : 'cumpridos'}</span></div><div><b>${feitosAno}</b><span>este ano</span></div>
        <div class="sn-prog" role="img" aria-label="${pct}% cumpridos"><i style="width:${pct}%"></i></div></div>
    </section>
    <div class="sn-cats">${[['', 'Todos', 'var(--accent)'], ...CATS].map(([k, n, c]) => { const q = k ? lista.filter((s) => s.cat === k).length : lista.length; return k && !q ? '' : `<button class="chip${st.cat === k ? ' on' : ''}" data-cat="${k}" style="--c:${c}">${k ? '<i></i>' : ''}${n} <small>${q}</small></button>`; }).join('')}</div>`;
  }

  function polaroide(s) {
    const c = CAT[s.cat] || CATS[1];
    return `<button class="sn-pol${s.feito ? ' feito' : ''}" data-id="${s.id}" style="--r:${rot(s.id)}deg;--c:${c[2]}">
      <span class="sn-fita"></span>
      <span class="sn-foto"${s.foto ? ` style="background-image:url('${s.foto}')"` : ''}>${s.foto ? '' : fotoIdeia(s) ? re(fotoIdeia(s), 'mini') : `<b>${esc(s.titulo)}</b>`}</span>
      <span class="sn-leg"><b>${esc(s.titulo)}</b><small>${esc(c[1])}${s.ate ? ' · ' + ateTxt(s.ate) : ''}</small></span>
      ${s.feito ? '<span class="sn-carimbo">Cumprido</span>' : ''}
    </button>`;
  }

  function vazio() {
    return `<section class="sn-vazio"><h2 class="mu-h2">Por onde começar</h2><p class="hint">Toca numa ideia para a juntares aos teus sonhos, ou cria um com uma foto tua.</p>
      <div class="vg-dest sn-ideias">${IDEIAS.map(([k, t, f], i) => lista.some((s) => s.titulo === t) ? '' : `<button data-ideia="${i}">${re(f, 'mini')}<span><small>${esc(CAT[k][1])}</small><b>${esc(t)}</b></span></button>`).join('')}</div></section>`;
  }

  function paint() {
    main.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === st.tab));
    const xs = lista.filter((s) => !st.cat || s.cat === st.cat);
    let corpo;
    if (!lista.length) corpo = vazio();
    else if (st.tab === 'quadro') corpo = `<div class="sn-quadro">${xs.map(polaroide).join('')}<button class="sn-pol sn-novo" data-a="novo" style="--r:1.5deg"><span class="sn-foto"><b>+</b></span><span class="sn-leg"><b>Novo sonho</b><small>junta uma foto</small></span></button></div>${lista.length < 6 ? vazio() : ''}`;
    else {
      const grupos = CATS.filter(([k]) => xs.some((s) => s.cat === k));
      corpo = `<div class="sn-lista">${grupos.map(([k, n, c]) => { const g = xs.filter((s) => s.cat === k); return `<section class="card sn-grupo" style="--c:${c}"><h3><i></i>${n}<small>${g.filter((s) => s.feito).length}/${g.length}</small></h3>
        <ul>${g.map((s) => `<li class="${s.feito ? 'feito' : ''}"><button class="sn-tick${s.feito ? ' on' : ''}" data-tick="${s.id}" aria-pressed="${!!s.feito}" aria-label="Cumprido: ${esc(s.titulo)}"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>
          <button class="sn-li" data-id="${s.id}"><b>${esc(s.titulo)}</b><small>${s.feito ? 'Cumprido' + (s.feitoEm ? ' a ' + new Date(s.feitoEm).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }) : '') : ateTxt(s.ate) || 'um dia'}${s.nota ? ' · ' + esc(s.nota.slice(0, 60)) : ''}</small></button>
          ${s.foto ? `<span class="sn-mini" style="background-image:url('${s.foto}')"></span>` : fotoIdeia(s) ? `<span class="sn-mini">${re(fotoIdeia(s), 'mini')}</span>` : ''}</li>`).join('')}</ul></section>`; }).join('')}</div>
        ${lista.length < 6 ? vazio() : ''}`;
    }
    $('#sn-body').innerHTML = topo() + corpo;
  }

  function editor(s = null) {
    const novo = !s; s = s ? { ...s } : { id: uid(), titulo: '', cat: st.cat || 'viagens', foto: null, ate: '', nota: '', feito: false, created: new Date().toISOString() };
    const d = document.createElement('dialog'); d.className = 'ig-dialog card sn-dialog';
    d.innerHTML = `<form method="dialog"><h2>${novo ? 'Novo sonho' : 'Sonho'}</h2>
      <label class="sn-pick">${s.foto ? `<img src="${s.foto}" alt="">` : '<span>Juntar uma foto que te inspire</span>'}<input type="file" name="foto" accept="image/*" hidden></label>
      <label>O que queres viver<input name="titulo" required maxlength="80" value="${esc(s.titulo)}" placeholder="Ex.: ver a aurora boreal na Noruega"></label>
      <div class="row2"><label>Área<select name="cat">${CATS.map(([k, n]) => `<option value="${k}"${s.cat === k ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        <label>Até quando (opcional)<input type="month" name="ate" value="${esc(s.ate || '')}"></label></div>
      <label>Porque é importante para mim<textarea name="nota" rows="3" maxlength="400">${esc(s.nota || '')}</textarea></label>
      <label class="ig-inline"><input type="checkbox" name="feito" ${s.feito ? 'checked' : ''}> Já cumpri este sonho</label>
      <div class="ig-dlg-actions">${novo ? '' : '<button type="button" class="btn ghost danger" data-del="1">Apagar</button>'}${s.foto ? '<button type="button" class="btn ghost" data-semfoto="1">Tirar foto</button>' : ''}<span class="spacer"></span><button type="button" class="btn ghost" data-fechar="1">Cancelar</button><button class="btn" type="submit">Guardar</button></div></form>`;
    document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal();
    const f = d.querySelector('form'); const fi = f.foto;
    fi.addEventListener('change', async () => { const file = fi.files[0]; if (!file) return; s.foto = await reduzFoto(file); const p = d.querySelector('.sn-pick'); p.innerHTML = `<img src="${s.foto}" alt="">`; p.appendChild(fi); });
    d.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.fechar) d.close();
      if (b.dataset.semfoto) { s.foto = null; d.querySelector('.sn-pick').innerHTML = '<span>Juntar uma foto que te inspire</span>'; d.querySelector('.sn-pick').appendChild(fi); b.remove(); }
      if (b.dataset.del && confirm('Apagar este sonho?')) { await comAnular('Sonho apagado', () => db.del('settings', 'sonho:' + s.id)); d.close(); load(); }
    });
    d.addEventListener('submit', async (e) => {
      e.preventDefault();
      const era = s.feito;
      Object.assign(s, { titulo: f.titulo.value.trim(), cat: f.cat.value, ate: f.ate.value, nota: f.nota.value.trim(), feito: f.feito.checked });
      if (!s.titulo) return;
      if (s.feito && !era) s.feitoEm = new Date().toISOString();
      if (!s.feito) s.feitoEm = null;
      await guarda(s); d.close(); if (s.feito && !era) { vibra('feito'); toast('Sonho cumprido! ✦'); } else toast('Guardado');
      load();
    });
  }

  const onClick = async (e) => {
    const b = e.target.closest('button'); if (!b || !main.contains(b)) return;
    if (b.dataset.tab) { st.tab = b.dataset.tab; sessionStorage.setItem('fp-sn-tab', st.tab); paint(); return; }
    if (b.id === 'sn-new' || b.dataset.a === 'novo') { editor(); return; }
    if (b.dataset.cat !== undefined) { st.cat = b.dataset.cat; paint(); return; }
    if (b.dataset.ideia) { const [k, t] = IDEIAS[+b.dataset.ideia]; const s = { id: uid(), titulo: t, cat: k, foto: null, ate: '', nota: '', feito: false, created: new Date().toISOString() }; await guarda(s); b.disabled = true; toast('Juntaste «' + t + '»'); load(); return; }
    if (b.dataset.tick) { const s = lista.find((x) => x.id === b.dataset.tick); if (!s) return; s.feito = !s.feito; s.feitoEm = s.feito ? new Date().toISOString() : null; await guarda(s); if (s.feito) { vibra('feito'); toast('Sonho cumprido! ✦'); } load(); return; }
    if (b.dataset.id) { const s = lista.find((x) => x.id === b.dataset.id); if (s) editor(s); }
  };
  let fraseT = null;
  const onInput = (e) => { if (e.target.id !== 'sn-frase') return; clearTimeout(fraseT); fraseT = setTimeout(() => { frase = e.target.value.trim(); db.set('settings', 'sonhos-frase', frase); }, 500); };
  main.addEventListener('click', onClick); main.addEventListener('input', onInput);
  load();
  return () => { disposed = true; clearTimeout(fraseT); main.removeEventListener('click', onClick); main.removeEventListener('input', onInput); };
}
