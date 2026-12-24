// Casa: rotinas de limpeza (diárias, semanais e mensais que recomeçam sozinhas), plano semanal de refeições
// e treino, lista de compras e projetos da casa com fotos de antes e depois. Inspirado num planner Notion.
// Tudo em 'settings':
//   'casa-rot' {diaria:[{id,t}], semanal:[...], mensal:[...]}
//   'casa-ok:d:AAAA-MM-DD' | 'casa-ok:s:AAAA-Www' | 'casa-ok:m:AAAA-MM'  → [ids feitos]
//   'casa-plano:AAAA-Www' {0..6: {almoco, jantar, treino}}  (0 = segunda)
//   'casa-compras' [{id,t,ok,cat}]
//   'casa-habituais' {<nome simples>: {t,cat,n,off}}  quantas vezes cada artigo foi para a lista; off = não sugerir
//   'casa-receitas' os ingredientes que cada prato leva, aprendidos com o uso (js/casa-receitas.js)
//   'casa-proj:<id>' {id,titulo,divisao,estado ideia|curso|feito,antes,depois (dataURL),passos:[{t,ok}],orcamento,gasto,notas,created}
import { comAnular } from './anular.js';
import { db } from './db.js';
import { vibra } from './toque.js';
import { caixaVazia } from './vazio.js';
import { re } from './reais.js';
import { abreIngredientes, simples } from './casa-receitas.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
function isoSemana(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return t.getUTCFullYear() + '-W' + pad(Math.ceil(((t - y0) / 864e5 + 1) / 7)); }
const segundaDe = (d) => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); x.setHours(0, 0, 0, 0); return x; };

const ROT_BASE = {
  diaria: ['Fazer a cama', 'Lavar a loiça ou pôr a máquina', 'Limpar a bancada da cozinha', 'Arrumar 10 minutos', 'Tirar o lixo se estiver cheio'],
  semanal: ['Mudar os lençóis', 'Aspirar e passar a esfregona', 'Limpar a casa de banho', 'Lavar e estender a roupa', 'Ver o frigorífico e deitar fora o que passou', 'Regar as plantas'],
  mensal: ['Limpar o forno e o micro-ondas', 'Lavar os vidros', 'Limpar o filtro da máquina da loiça', 'Rever a despensa', 'Pagar contas e arquivar papéis']
};
const DIVISOES = ['Sala', 'Cozinha', 'Quarto', 'Casa de banho', 'Escritório', 'Varanda', 'Entrada', 'Outra'];
const ESTADOS = [['ideia', 'Ideia'], ['curso', 'Em curso'], ['feito', 'Feito']];
const CATS_COMPRAS = ['Frescos', 'Mercearia', 'Talho e peixe', 'Limpeza', 'Higiene', 'Outros'];
// Os oito artigos à mão: primeiro os que já se repetiram, depois estes, até a lista ter história própria.
const HAB_BASE = [['Leite', 'Frescos'], ['Pão', 'Frescos'], ['Ovos', 'Frescos'], ['Fruta', 'Frescos'], ['Legumes', 'Frescos'], ['Iogurtes', 'Frescos'], ['Café', 'Mercearia'], ['Papel higiénico', 'Higiene'], ['Arroz', 'Mercearia'], ['Massa', 'Mercearia'], ['Água', 'Mercearia'], ['Queijo', 'Frescos']];
const HAB_N = 8;

function reduzFoto(file, max = 1100) {
  return new Promise((resolve, reject) => { const img = new Image(); img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src); resolve(c.toDataURL('image/jpeg', 0.82)); }; img.onerror = reject; img.src = URL.createObjectURL(file); });
}

export function renderCasa(main) {
  let disposed = false, S = new Map();
  const st = { tab: sessionStorage.getItem('fp-casa-tab') || 'rotinas', semana: segundaDe(new Date()), editRot: false, hab: null, editHab: false };
  main.innerHTML = `<div class="cs">
    <div class="page-head">
      <div><h1 class="title">Casa</h1><div class="subtitle">Rotinas que recomeçam sozinhas, refeições e treino da semana, compras e projetos.</div></div>
      <div class="wk-head-actions"><div class="seg" role="tablist" aria-label="Vista">${[['rotinas', 'Rotinas'], ['semana', 'Refeições e treino'], ['compras', 'Compras'], ['projetos', 'Projetos']].map(([v, l]) => `<button role="tab" data-tab="${v}">${l}</button>`).join('')}</div></div>
    </div>
    <div id="cs-body"></div>
  </div><div class="toast" id="cs-toast" role="status" aria-live="polite"></div>`;
  const $ = (s) => main.querySelector(s);
  const toast = (m) => { const t = $('#cs-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); };
  const get = (k, d) => (S.has(k) ? S.get(k) : d);
  const set = async (k, v) => { S.set(k, v); await db.set('settings', k, v); };

  async function load() { S = new Map(await db.all('settings').catch(() => [])); if (!S.has('casa-rot')) await set('casa-rot', rotinas()); if (!disposed) paint(); }

  const rotinas = () => { const r = get('casa-rot', null); if (r) return r; const o = {}; for (const k in ROT_BASE) o[k] = ROT_BASE[k].map((t) => ({ id: uid(), t })); return o; };
  const chave = (tipo) => { const d = new Date(); return tipo === 'diaria' ? 'casa-ok:d:' + keyOf(d) : tipo === 'semanal' ? 'casa-ok:s:' + isoSemana(d) : 'casa-ok:m:' + keyOf(d).slice(0, 7); };

  function rotinasHtml() {
    const R = rotinas();
    const bloco = (tipo, titulo, quando, cor, foto) => {
      const ok = get(chave(tipo), []); const xs = R[tipo] || []; const n = xs.filter((x) => ok.includes(x.id)).length;
      const pct = xs.length ? n / xs.length : 0; const C = 2 * Math.PI * 20;
      return `<section class="card cs-rot" style="--c:${cor}">
        <div class="cs-rot-h">${re(foto, 'mini', 'casa')}<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" class="bg"/><circle cx="24" cy="24" r="20" class="fg" stroke-dasharray="${(pct * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 24 24)"/></svg>
          <div><h3>${titulo}</h3><small>${n} de ${xs.length} · ${quando}</small></div></div>
        <ul>${xs.map((x) => `<li class="${ok.includes(x.id) ? 'ok' : ''}">${st.editRot ? `<input data-rotnome="${tipo}|${x.id}" value="${esc(x.t)}" maxlength="80" aria-label="Tarefa"><button class="icon-btn sm" data-rotdel="${tipo}|${x.id}" aria-label="Apagar">✕</button>` : `<button class="cs-tick" data-rot="${tipo}|${x.id}" aria-pressed="${ok.includes(x.id)}"><span><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>${esc(x.t)}</button>`}</li>`).join('')}</ul>
        ${st.editRot ? `<button class="btn ghost small" data-rotadd="${tipo}">+ Tarefa</button>` : pct >= 1 && xs.length ? '<p class="cs-feito">Tudo feito. Casa em ordem ✓</p>' : ''}
      </section>`;
    };
    const d = new Date(); const fimSem = 7 - ((d.getDay() + 6) % 7); const fimMes = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1;
    return `<div class="cs-rot-bar"><p class="hint">As listas recomeçam sozinhas: a diária todos os dias, a semanal à segunda e a mensal no dia 1.</p><button class="btn ghost small" data-a="editrot">${st.editRot ? 'Feito' : 'Editar listas'}</button></div>
      <div class="cs-rots">${bloco('diaria', 'Todos os dias', 'recomeça amanhã', '#0a84ff', 'cama')}${bloco('semanal', 'Esta semana', fimSem === 1 ? 'último dia' : 'faltam ' + fimSem + ' dias', '#00b3a4', 'roupa')}${bloco('mensal', 'Este mês', fimMes === 1 ? 'último dia' : 'faltam ' + fimMes + ' dias', '#7c5cff', 'cozinha')}</div>`;
  }

  function semanaHtml() {
    const seg = st.semana, sk = isoSemana(seg), P = get('casa-plano:' + sk, {});
    const hoje = keyOf(new Date());
    const fim = new Date(seg); fim.setDate(fim.getDate() + 6);
    const treinos = Object.values(P).filter((x) => x && x.treino).length;
    return `<div class="cs-sem-nav"><button class="icon-btn" data-sem="-1" aria-label="Semana anterior">‹</button><b>${seg.getDate()} ${MES3[seg.getMonth()]} a ${fim.getDate()} ${MES3[fim.getMonth()]}</b><button class="icon-btn" data-sem="1" aria-label="Semana seguinte">›</button><button class="btn ghost small" data-sem="0">Esta semana</button><span class="spacer"></span><span class="hint">${treinos} ${treinos === 1 ? 'treino' : 'treinos'} planeados</span><button class="btn ghost small" data-a="comprasem">Compras da semana</button><button class="btn ghost small" data-a="copiasem">Copiar da semana anterior</button></div>
      <div class="cs-sem">${DIAS.map((nome, i) => { const d = new Date(seg); d.setDate(d.getDate() + i); const v = P[i] || {}; return `<section class="card cs-dia${keyOf(d) === hoje ? ' hoje' : ''}">
        <h3>${nome}<small>${d.getDate()} ${MES3[d.getMonth()]}</small></h3>
        <label><span>Almoço</span><input data-plano="${i}|almoco" maxlength="80" value="${esc(v.almoco || '')}" placeholder="—"></label>
        <label><span>Jantar</span><input data-plano="${i}|jantar" maxlength="80" value="${esc(v.jantar || '')}" placeholder="—"></label>
        <label class="treino"><span>Treino</span><input data-plano="${i}|treino" maxlength="80" value="${esc(v.treino || '')}" placeholder="descanso" list="cs-treinos"></label>
        <button class="btn ghost small cs-ingr" data-ingr="${i}"${v.almoco || v.jantar ? '' : ' hidden'} aria-label="Ingredientes de ${nome} para as Compras">Ingredientes</button>
      </section>`; }).join('')}</div>
      <datalist id="cs-treinos">${['Ginásio: peito e tríceps', 'Ginásio: costas e bíceps', 'Ginásio: pernas', 'Corrida 5 km', 'Caminhada 45 min', 'Natação', 'Ioga', 'Pilates', 'Bicicleta'].map((t) => `<option value="${t}">`).join('')}</datalist>`;
  }

  // A ordem fica quieta enquanto se está na lista, para um toque não mudar os botões de sítio.
  function habituais() {
    const H = get('casa-habituais', {});
    if (!st.hab) {
      const meus = Object.entries(H).filter(([, x]) => x && !x.off && x.n > 1).sort((a, b) => b[1].n - a[1].n || a[1].t.localeCompare(b[1].t, 'pt')).map(([k]) => k);
      st.hab = [...new Set([...meus, ...HAB_BASE.map(([t]) => simples(t)).filter((k) => !H[k]?.off)])].slice(0, HAB_N);
    }
    return st.hab.map((k) => { const b = HAB_BASE.find(([t]) => simples(t) === k) || []; return { k, t: H[k]?.t || b[0], cat: H[k]?.cat || b[1] || 'Outros' }; });
  }
  const contaVarios = (xs, mais = 1) => { const H = { ...get('casa-habituais', {}) }; for (const { t, cat } of xs) { const k = simples(t), x = H[k] || { n: 0 }; H[k] = { ...x, t: x.t || t, cat, n: Math.max(0, (x.n || 0) + mais) }; } return set('casa-habituais', H); };
  const contaHab = (t, cat, mais = 1) => contaVarios([{ t, cat }], mais);
  const habHtml = (L) => { const xs = habituais(); const na = new Set(L.filter((x) => !x.ok).map((x) => simples(x.t)));
    return `<div class="cs-hab"><div class="cs-hab-h"><h4>Costumas comprar</h4><button class="btn ghost small" data-a="edithab">${st.editHab ? 'Feito' : 'Editar'}</button></div>
      ${xs.length ? `<div class="cs-hab-l">${xs.map((x) => st.editHab ? `<button data-habdel="${esc(x.k)}" aria-label="Não sugerir ${esc(x.t)}"><i class="x"></i><span>${esc(x.t)}</span></button>` : `<button data-hab="${esc(x.k)}" aria-pressed="${na.has(x.k)}"><i></i><span>${esc(x.t)}</span></button>`).join('')}</div>` : '<p class="hint">Os artigos que juntares mais de uma vez aparecem aqui.</p>'}</div>`; };

  function comprasHtml() {
    const L = get('casa-compras', []);
    const faltam = L.filter((x) => !x.ok);
    return `<section class="card cs-comp"><div class="cs-comp-a"><form class="cs-comp-add" id="cs-comp-add"><input name="t" maxlength="60" placeholder="Juntar à lista, ex.: leite" aria-label="Artigo" autocomplete="off"><select name="cat" aria-label="Secção">${CATS_COMPRAS.map((c) => `<option>${c}</option>`).join('')}</select><button class="btn small">Juntar</button></form>
      ${habHtml(L)}</div><div class="cs-comp-l">
      <p class="hint">${faltam.length ? faltam.length + (faltam.length === 1 ? ' artigo por comprar' : ' artigos por comprar') : 'Lista vazia. Junta o que falta em casa.'}</p>
      ${CATS_COMPRAS.filter((c) => L.some((x) => (x.cat || 'Outros') === c)).map((c) => `<div class="cs-comp-g"><h4>${c}</h4><ul>${L.filter((x) => (x.cat || 'Outros') === c).map((x) => `<li class="${x.ok ? 'ok' : ''}"><button class="cs-tick" data-comp="${x.id}" aria-pressed="${!!x.ok}"><span><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>${esc(x.t)}</button><button class="icon-btn sm" data-compdel="${x.id}" aria-label="Tirar">✕</button></li>`).join('')}</ul></div>`).join('')}
      ${L.some((x) => x.ok) ? '<button class="btn ghost small" data-a="limpacomp">Tirar os comprados</button>' : ''}</div></section>`;
  }

  function projetosHtml() {
    const xs = [...S.entries()].filter(([k]) => String(k).startsWith('casa-proj:')).map(([, v]) => v).filter(Boolean).sort((a, b) => ESTADOS.findIndex((e) => e[0] === a.estado) - ESTADOS.findIndex((e) => e[0] === b.estado) || String(b.created).localeCompare(String(a.created)));
    return `<div class="cs-proj-bar"><p class="hint">Um passo de cada vez: pintar o quarto, organizar a despensa, arranjar a varanda…</p><button class="btn" data-a="novoproj">Novo projeto</button></div>
      ${xs.length ? `<div class="cs-projs">${xs.map((p) => { const n = (p.passos || []).filter((x) => x.ok).length, t = (p.passos || []).length; const foto = p.depois || p.antes; return `<button class="card cs-proj ${p.estado}" data-proj="${p.id}">
        <span class="cs-proj-foto"${foto ? ` style="background-image:url('${foto}')"` : ''}>${p.antes && p.depois ? '<i>antes e depois</i>' : ''}<em>${esc((ESTADOS.find((e) => e[0] === p.estado) || ESTADOS[0])[1])}</em></span>
        <span class="cs-proj-t"><b>${esc(p.titulo)}</b><small>${esc(p.divisao || '')}${t ? ' · ' + n + '/' + t + ' passos' : ''}${p.orcamento ? ' · ' + Number(p.gasto || 0).toLocaleString('pt-PT') + ' de ' + Number(p.orcamento).toLocaleString('pt-PT') + ' €' : ''}</small>
        ${t ? `<span class="cs-bar"><i style="width:${Math.round(n / t * 100)}%"></i></span>` : ''}</span></button>`; }).join('')}</div>`
        : caixaVazia('planta', 'Sem projetos', 'Cria um projeto, junta uma foto de antes, divide-o em passos e, no fim, a foto de depois.')}`;
  }

  function projEditor(p = null) {
    const novo = !p; p = p ? JSON.parse(JSON.stringify(p)) : { id: uid(), titulo: '', divisao: 'Sala', estado: 'ideia', antes: null, depois: null, passos: [], orcamento: '', gasto: '', notas: '', created: new Date().toISOString() };
    const d = document.createElement('dialog'); d.className = 'ig-dialog card cs-dialog';
    const draw = () => {
      d.innerHTML = `<form method="dialog"><h2>${novo ? 'Novo projeto' : 'Projeto'}</h2>
        <label>Projeto<input name="titulo" required maxlength="80" value="${esc(p.titulo)}" placeholder="Ex.: pintar o quarto"></label>
        <div class="row2"><label>Divisão<select name="divisao">${DIVISOES.map((x) => `<option${p.divisao === x ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
          <label>Estado<select name="estado">${ESTADOS.map(([v, l]) => `<option value="${v}"${p.estado === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
        <div class="row2 cs-fotos">${['antes', 'depois'].map((k) => `<label class="sn-pick">${p[k] ? `<img src="${p[k]}" alt="">` : `<span>Foto de ${k}</span>`}<input type="file" data-foto="${k}" accept="image/*" hidden></label>`).join('')}</div>
        <fieldset class="cs-passos"><legend>Passos</legend>${p.passos.map((x, i) => `<div class="cs-passo"><input type="checkbox" data-pok="${i}" ${x.ok ? 'checked' : ''} aria-label="Feito"><input data-pt="${i}" value="${esc(x.t)}" maxlength="80"><button type="button" class="icon-btn sm" data-pdel="${i}" aria-label="Apagar">✕</button></div>`).join('')}
          <div class="cs-passo"><input data-pnovo="1" maxlength="80" placeholder="Novo passo e Enter"></div></fieldset>
        <div class="row2"><label>Orçamento (€)<input name="orcamento" type="number" min="0" step="1" value="${esc(p.orcamento)}"></label><label>Já gastei (€)<input name="gasto" type="number" min="0" step="0.01" value="${esc(p.gasto)}"></label></div>
        <label>Notas<textarea name="notas" rows="2" maxlength="600">${esc(p.notas)}</textarea></label>
        <div class="ig-dlg-actions">${novo ? '' : '<button type="button" class="btn ghost danger" data-del="1">Apagar</button>'}<span class="spacer"></span><button type="button" class="btn ghost" data-fechar="1">Cancelar</button><button class="btn" type="submit">Guardar</button></div></form>`;
    };
    const lerForm = () => { const f = d.querySelector('form'); p.titulo = f.titulo.value; p.divisao = f.divisao.value; p.estado = f.estado.value; p.orcamento = f.orcamento.value; p.gasto = f.gasto.value; p.notas = f.notas.value; d.querySelectorAll('[data-pt]').forEach((el) => { p.passos[+el.dataset.pt].t = el.value; }); d.querySelectorAll('[data-pok]').forEach((el) => { p.passos[+el.dataset.pok].ok = el.checked; }); };
    draw(); document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal();
    d.addEventListener('change', async (e) => { const k = e.target.dataset.foto; if (!k || !e.target.files[0]) return; lerForm(); p[k] = await reduzFoto(e.target.files[0]); draw(); });
    d.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset.pnovo) { e.preventDefault(); const v = e.target.value.trim(); if (!v) return; lerForm(); p.passos.push({ t: v, ok: false }); draw(); d.querySelector('[data-pnovo]').focus(); } });
    d.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.fechar) d.close();
      if (b.dataset.pdel) { lerForm(); p.passos.splice(+b.dataset.pdel, 1); draw(); }
      if (b.dataset.del && confirm('Apagar este projeto?')) { await comAnular('Projeto apagado', () => db.del('settings', 'casa-proj:' + p.id)); S.delete('casa-proj:' + p.id); d.close(); paint(); }
    });
    d.addEventListener('submit', async (e) => {
      e.preventDefault(); lerForm(); const nv = d.querySelector('[data-pnovo]').value.trim(); if (nv) p.passos.push({ t: nv, ok: false });
      p.titulo = p.titulo.trim(); if (!p.titulo) return;
      if (p.passos.length && p.passos.every((x) => x.ok) && p.estado !== 'feito') { p.estado = 'feito'; toast('Projeto concluído! ✓'); vibra('feito'); }
      await set('casa-proj:' + p.id, p); d.close(); paint();
    });
  }

  function paint() {
    main.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === st.tab));
    const act = document.activeElement; const foco = act && main.contains(act) && act.dataset ? (act.dataset.plano || act.dataset.rotnome) : null;
    $('#cs-body').innerHTML = st.tab === 'semana' ? semanaHtml() : st.tab === 'compras' ? comprasHtml() : st.tab === 'projetos' ? projetosHtml() : rotinasHtml();
    if (foco) { const el = main.querySelector(`[data-plano="${foco}"], [data-rotnome="${foco}"]`); if (el) el.focus(); }
  }

  const onClick = async (e) => {
    const b = e.target.closest('button'); if (!b || !main.contains(b)) return;
    const d = b.dataset;
    if (d.tab) { st.tab = d.tab; st.hab = null; st.editHab = false; sessionStorage.setItem('fp-casa-tab', st.tab); paint(); return; }
    if (d.rot) { const [tipo, id] = d.rot.split('|'); const k = chave(tipo); const ok = get(k, []).slice(); const i = ok.indexOf(id); if (i >= 0) ok.splice(i, 1); else { ok.push(id); vibra(); } await set(k, ok); const R = rotinas(); paint(); if (i < 0 && (R[tipo] || []).every((x) => ok.includes(x.id))) toast('Tudo feito ✓'); return; }
    if (d.a === 'editrot') { if (st.editRot) { const R = rotinas(); main.querySelectorAll('[data-rotnome]').forEach((el) => { const [tipo, id] = el.dataset.rotnome.split('|'); const x = R[tipo].find((y) => y.id === id); if (x && el.value.trim()) x.t = el.value.trim(); }); timers.forEach((t) => clearTimeout(t)); timers.clear(); await set('casa-rot', R); } st.editRot = !st.editRot; paint(); return; }
    if (d.rotadd) { const R = rotinas(); R[d.rotadd].push({ id: uid(), t: 'Nova tarefa' }); await set('casa-rot', R); paint(); const xs = main.querySelectorAll(`[data-rotnome^="${d.rotadd}|"]`); const last = xs[xs.length - 1]; if (last) { last.focus(); last.select(); } return; }
    if (d.rotdel) { const [tipo, id] = d.rotdel.split('|'); const R = rotinas(); R[tipo] = R[tipo].filter((x) => x.id !== id); await comAnular('Tarefa apagada', () => set('casa-rot', R)); paint(); return; }
    if (d.sem) { const n = Number(d.sem); st.semana = n === 0 ? segundaDe(new Date()) : new Date(st.semana.getFullYear(), st.semana.getMonth(), st.semana.getDate() + 7 * n); paint(); return; }
    if (d.a === 'copiasem') { const ant = new Date(st.semana); ant.setDate(ant.getDate() - 7); const P = get('casa-plano:' + isoSemana(ant), null); if (!P) { toast('A semana anterior está vazia'); return; } const cur = get('casa-plano:' + isoSemana(st.semana), {}); if (Object.keys(cur).length && !confirm('Substituir o plano desta semana?')) return; await set('casa-plano:' + isoSemana(st.semana), JSON.parse(JSON.stringify(P))); paint(); toast('Copiado'); return; }
    if (d.ingr || d.a === 'comprasem') {
      // Na semana em que estamos, os dias que já passaram não vão às compras.
      const hoje = (new Date().getDay() + 6) % 7, de = isoSemana(st.semana) === isoSemana(new Date()) ? hoje : 0;
      const dias = d.ingr ? [+d.ingr] : DIAS.map((_, i) => i).filter((i) => i >= de);
      const pratos = dias.flatMap((i) => ['almoco', 'jantar'].map((c) => main.querySelector(`[data-plano="${i}|${c}"]`)?.value.trim())).filter(Boolean);
      if (!pratos.length) { toast(de && !d.ingr ? 'Sem refeições até domingo' : 'Escreve primeiro as refeições'); return; }
      await abreIngredientes(d.ingr ? DIAS[+d.ingr] : de === 6 ? 'Domingo' : `De ${DIAS[de].toLowerCase()} a domingo`, pratos, { uid, semana: !d.ingr,
        contas: (xs) => contaVarios(xs),
        feito: async () => { for (const k of ['casa-compras', 'casa-habituais', 'casa-receitas']) S.set(k, await db.get('settings', k)); } });
      return;
    }
    if (d.comp) { const L = get('casa-compras', []).map((x) => x.id === d.comp ? { ...x, ok: !x.ok } : x); await set('casa-compras', L); paint(); return; }
    if (d.hab) {
      const x = habituais().find((y) => y.k === d.hab), L = get('casa-compras', []), igual = (y) => simples(y.t) === x.k;
      if (L.some((y) => igual(y) && !y.ok)) await comAnular('Tirado da lista', async () => { await set('casa-compras', L.filter((y) => !igual(y) || y.ok)); await contaHab(x.t, x.cat, -1); });
      else { await set('casa-compras', L.some(igual) ? L.map((y) => (igual(y) ? { ...y, ok: false } : y)) : [...L, { id: uid(), t: x.t, ok: false, cat: x.cat }]); await contaHab(x.t, x.cat); vibra(); }
      paint(); main.querySelector(`[data-hab="${CSS.escape(d.hab)}"]`)?.focus({ preventScroll: true }); return;
    }
    if (d.a === 'edithab') { st.editHab = !st.editHab; paint(); return; }
    if (d.habdel) { const x = habituais().find((y) => y.k === d.habdel), H = get('casa-habituais', {}); await comAnular('Deixa de aparecer', () => set('casa-habituais', { ...H, [x.k]: { n: 0, ...H[x.k], t: x.t, cat: x.cat, off: true } })); st.hab = null; paint(); return; }
    if (d.compdel) { await comAnular('Tirado da lista', () => set('casa-compras', get('casa-compras', []).filter((x) => x.id !== d.compdel))); paint(); return; }
    if (d.a === 'limpacomp') { await comAnular('Comprados apagados', () => set('casa-compras', get('casa-compras', []).filter((x) => !x.ok))); paint(); return; }
    if (d.a === 'novoproj') { projEditor(); return; }
    if (d.proj) { projEditor(get('casa-proj:' + d.proj)); }
  };
  const timers = new Map();
  const depois = (k, fn) => { clearTimeout(timers.get(k)); timers.set(k, setTimeout(() => { timers.delete(k); fn(); }, 500)); };
  const onInput = (e) => {
    const t = e.target;
    if (t.dataset.plano) { const dia = t.closest('.cs-dia'); dia.querySelector('.cs-ingr').hidden = !['almoco', 'jantar'].some((c) => dia.querySelector(`[data-plano$="|${c}"]`).value.trim()); }
    if (t.dataset.plano) { const sk = isoSemana(st.semana); depois('p' + sk + t.dataset.plano, async () => { const [i, campo] = t.dataset.plano.split('|'); const k = 'casa-plano:' + sk; const P = { ...get(k, {}) }; P[i] = { ...(P[i] || {}), [campo]: t.value.trim() }; await set(k, P); }); }
    if (t.dataset.rotnome) { depois('r' + t.dataset.rotnome, async () => { const [tipo, id] = t.dataset.rotnome.split('|'); const R = rotinas(); const x = R[tipo].find((y) => y.id === id); if (x) { x.t = t.value.trim() || x.t; await set('casa-rot', R); } }); }
  };
  const onSubmit = async (e) => {
    if (e.target.id !== 'cs-comp-add') return; e.preventDefault();
    const f = e.target; const v = f.t.value.trim(); if (!v) return;
    await set('casa-compras', [...get('casa-compras', []), { id: uid(), t: v, ok: false, cat: f.cat.value }]);
    await contaHab(v, f.cat.value);
    const cat = f.cat.value; paint(); const nf = $('#cs-comp-add'); nf.cat.value = cat; nf.t.focus();
  };
  main.addEventListener('click', onClick); main.addEventListener('input', onInput); main.addEventListener('submit', onSubmit);
  load();
  return () => { disposed = true; timers.forEach((t) => clearTimeout(t)); main.removeEventListener('click', onClick); main.removeEventListener('input', onInput); main.removeEventListener('submit', onSubmit); };
}
