// Saúde · juntar vários relatórios de uma vez. Cada PDF (ou fotografia) é lido aqui no aparelho, a ficha aparece preenchida
// e a pessoa confirma antes de guardar. Nada é enviado. Um ficheiro, uma ficha.
import { db } from './db.js';
import { TIPOS_DOC, todayKey, esc, nice, paraGuardar } from './saude-fichas.js';
import { lerFicheiros } from './gold-leitura.js';
import { fichaDe } from './saude-ler.js';
import { semAcentos } from './tabela.js';
import { icon } from './icones.js'

const ehPdf = (f) => f.mime === 'application/pdf' || /\.pdf$/i.test(f.name), serve = (f) => ehPdf(f) || /^image\//.test(f.mime);
const num = (n) => String(n).replace('.', ',');
const ref = (x) => (x.min == null && x.max == null ? '' : x.min == null ? `referência até ${num(x.max)}` : x.max == null ? `referência a partir de ${num(x.min)}` : `referência ${num(x.min)} a ${num(x.max)}`);
const PORQUE = { senha: 'O PDF tem palavra-passe e não o consegui abrir. Escreve tu os dados.', pdf: 'Não consegui abrir este PDF. Vê se abre bem noutro sítio.', foto: 'Não consegui ler a fotografia. Escreve tu os dados.', '': 'Não encontrei texto neste ficheiro. Escreve tu os dados.' };
const idValor = (doc, nome) => `valor:${doc}:${semAcentos(nome).replace(/[^a-z0-9]+/g, '-')}`; // igual ao do Goal 80, para não guardar duas vezes
const novoId = () => 'doc:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** docs: os relatórios já guardados; aMao(): abre a ficha vazia; load(): volta a ler depois de guardar. */
export function abreJuntar({ main, docs, toast, load, aMao, ficheiros = null }) {
  const d = document.createElement('dialog'); d.className = 'ig-dialog card sd-dialog dx-dlg sj'; d.setAttribute('aria-labelledby', 'sj-t');
  d.innerHTML = `<form class="lx-cf" novalidate><h2 id="sj-t">Juntar relatórios</h2>
    <p class="hint" data-intro>Escolhe um ou vários de uma vez. Leio cada um e preencho a ficha: tipo, data, hospital, médico e conclusão. Vês tudo antes de guardar.</p>
    <label class="dx-drop"><span class="dx-ic">${icon('recibo')}</span><b>Escolher os PDF</b><small>ou larga-os aqui. Também servem fotografias.</small><input type="file" class="sr-only" accept="application/pdf,.pdf,image/*" multiple></label>
    <p class="sj-passo" role="status" aria-live="polite"></p>
    <div class="sj-lista"></div>
    <p class="dx-erro" role="alert" hidden></p>
    <p class="hint dx-priv">${icon('cadeado')} Os ficheiros são lidos aqui no aparelho e não são enviados para lado nenhum.</p>
    <div class="ig-dlg-actions"><button type="button" class="btn ghost" data-a="mao">Preencher à mão</button><span class="spacer"></span><button type="button" class="btn ghost" data-a="fechar">Cancelar</button><button type="submit" class="btn" hidden></button></div></form>`;
  main.append(d);
  const $ = (s) => d.querySelector(s), lista = $('.sj-lista'), input = $('input[type=file]'), erro = $('.dx-erro'), guardar = $('[type=submit]');
  let L = [], aLer = false, aGuardar = false, seq = 0;
  const vivo = () => d.isConnected && d.open;
  const dizErro = (t) => { erro.textContent = t; erro.hidden = !t; };

  const campos = (x) => {
    const f = x.f, duvida = (k) => x.duvidas.includes(k), id = 'sj' + x.n;
    const avisos = [x.aviso, x.ocr ? 'Lido de uma imagem: vê bem as datas e as vírgulas.' : '', x.cortado ? 'O relatório é muito grande: li só o princípio.' : ''].filter(Boolean);
    return `${avisos.map((a) => `<p class="sj-aviso">${esc(a)}</p>`).join('')}
      <div class="row2"><label>Tipo<select name="kind">${TIPOS_DOC.map((k) => `<option${f.kind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
        <label${duvida('date') ? ' class="sj-duvida"' : ''}>Data<input type="date" name="date" value="${f.date}" max="${todayKey()}"${duvida('date') ? ` aria-describedby="${id}"` : ''}>${duvida('date') ? `<small id="${id}">${f.date ? 'Confirma esta data.' : 'Não encontrei a data.'}</small>` : ''}</label></div>
      <label>Título<input name="title" value="${esc(f.title)}"></label>
      <div class="row2"><label>Hospital ou clínica<input name="place" value="${esc(f.place)}"></label><label>Médico<input name="doctor" value="${esc(f.doctor)}"></label></div>
      <label>Notas<textarea name="notes" rows="${f.notes ? 4 : 2}" placeholder="Resultado, o que o médico disse, próximos passos…">${esc(f.notes)}</textarea></label>
      ${x.xs.length ? `<div class="sj-vals"><b>Valores que encontrei</b><p class="hint">Vão para Análises, com a evolução. Tira o visto aos que não estiverem iguais ao relatório.</p><div class="gd-vx">${x.xs.map((v, i) => `<label><input type="checkbox" data-v="${i}" checked><span><b>${esc(v.name)}</b><small>${ref(v)}</small></span><strong>${num(v.value)} <i>${esc(v.unit)}</i></strong></label>`).join('')}</div></div>` : ''}`;
  };
  const resumo = (x) => {
    const q = (n) => x.el.querySelector(`[name=${n}]`)?.value || '', b = x.el.querySelector('.sj-n b'), s = x.el.querySelector('.sj-n span');
    if (x.estado !== 'pronto') { b.textContent = x.file.name; s.textContent = x.estado === 'ler' ? 'A ler…' : 'À espera'; return; }
    b.textContent = q('title').trim() || x.file.name;
    s.textContent = [x.repetido ? 'Já está guardado' : '', q('kind'), q('date') ? nice(q('date')) : 'sem data', q('place').trim()].filter(Boolean).join(' · ');
  };
  function cartao(x) {
    const el = x.el = document.createElement('section'); el.className = 'sj-c'; el.dataset.n = x.n;
    el.innerHTML = `<div class="sj-cab"><input type="checkbox" data-on aria-label="Guardar ${esc(x.file.name)}" disabled><button type="button" class="sj-n" data-a="abre" aria-expanded="false" disabled><b></b><span></span></button><button type="button" class="btn ghost small" data-a="ver">Ver</button><button type="button" class="icon-btn sm" data-a="tira" aria-label="Tirar ${esc(x.file.name)}">✕</button></div><div class="sj-campos" hidden></div>`;
    lista.append(el); resumo(x);
  }
  const abreCartao = (x, sim) => { x.el.querySelector('.sj-campos').hidden = !sim; x.el.querySelector('.sj-n').setAttribute('aria-expanded', String(sim)); };
  function conta() {
    const on = L.filter((x) => x.on && x.estado === 'pronto').length, lidos = L.filter((x) => x.estado === 'pronto').length;
    d.classList.toggle('tem', L.length > 0); guardar.hidden = !L.length;
    guardar.disabled = aLer || aGuardar || !on;
    guardar.textContent = aLer ? 'A ler…' : aGuardar ? 'A guardar…' : !on ? 'Nada para guardar' : on === 1 ? 'Guardar o relatório' : `Guardar os ${on}`;
    $('.dx-drop b').textContent = L.length ? 'Juntar mais' : 'Escolher os PDF'; $('[data-a=mao]').hidden = L.length > 0;
    if (!aLer) $('.sj-passo').textContent = lidos ? `${lidos === 1 ? 'Li 1 relatório' : `Li ${lidos} relatórios`}. Confirma e guarda.` : '';
  }
  async function le() {
    if (aLer) return; aLer = true; conta();
    for (let x; vivo() && (x = L.find((y) => y.estado === 'espera'));) {
      x.estado = 'ler'; resumo(x);
      const diz = (t = '') => { if (vivo()) $('.sj-passo').textContent = `Relatório ${L.indexOf(x) + 1} de ${L.length}${t ? ': ' + t.charAt(0).toLowerCase() + t.slice(1) : ''}`; }; diz();
      let r = null; x.aviso = '';
      try { r = await lerFicheiros([x.file], diz); } catch (e) { x.aviso = e.vazio ? PORQUE[e.porque] || PORQUE[''] : 'O leitor não abriu. Liga a internet uma vez para o descarregar, ou escreve tu os dados.'; }
      if (!vivo()) return; if (!L.includes(x)) continue;
      const f = fichaDe(r ? r.texto : '', x.file.name); if (!r) f.kind = ehPdf(x.file) ? 'Relatório médico' : 'Outro';
      Object.assign(x, { f, xs: f.xs, duvidas: f.duvidas, ocr: !!r?.ocr, cortado: !!r?.cortado, estado: 'pronto', on: !x.repetido });
      if (x.ocr && x.f.date && !x.duvidas.includes('date')) x.duvidas.push('date');
      x.el.querySelector('.sj-campos').innerHTML = campos(x); const c = x.el.querySelector('[data-on]'); c.disabled = false; c.checked = x.on; x.el.querySelector('.sj-n').disabled = false;
      x.el.classList.toggle('off', !x.on); resumo(x); abreCartao(x, x.on && (L.length < 3 || !!x.aviso || !x.f.date)); conta();
    }
    aLer = false; if (vivo()) conta();
  }
  function junta(fs) {
    const fora = []; dizErro('');
    for (const file of paraGuardar(fs, (t) => { fora.push(t); })) {
      if (!serve(file)) { fora.push(`${file.name} não é PDF nem fotografia.`); continue; }
      if (L.some((x) => x.file.name === file.name && x.file.size === file.size)) continue;
      const x = { n: ++seq, id: novoId(), file, estado: 'espera', on: false, xs: [], duvidas: [], repetido: docs.some((y) => (y.files || []).some((g) => g.name === file.name && g.size === file.size)) };
      L.push(x); cartao(x);
    }
    if (fora.length) dizErro(fora.join(' ')); conta(); if (L.some((x) => x.estado === 'espera')) le();
  }
  async function guarda() {
    if (aLer || aGuardar) return; dizErro('');
    const vai = L.filter((x) => x.on), q = (x, n) => x.el.querySelector(`[name=${n}]`), falta = (x, n, t) => { abreCartao(x, true); dizErro(t); q(x, n).focus(); };
    if (!vai.length) return;
    for (const x of vai) {
      const data = q(x, 'date'); if (!q(x, 'title').value.trim()) return falta(x, 'title', `Falta o título de «${x.file.name}».`);
      if (data.validity.badInput || data.value > todayKey()) return falta(x, 'date', `Vê a data de «${q(x, 'title').value.trim()}».`);
      if (!data.value && x.el.querySelector('[data-v]:checked')) return falta(x, 'date', `Falta a data das análises «${q(x, 'title').value.trim()}». Está no relatório, junto da colheita.`);
    }
    aGuardar = true; conta(); let n = 0, nv = 0, mal = false; const agora = new Date().toISOString();
    for (const x of vai) {
      const v = (k) => q(x, k).value.trim();
      try {
        await db.set('saude', x.id, { id: x.id, type: 'doc', updated: agora, kind: v('kind'), date: v('date'), title: v('title'), place: v('place'), doctor: v('doctor'), notes: v('notes'), files: [x.file] });
        for (const c of x.el.querySelectorAll('[data-v]:checked')) { const o = x.xs[+c.dataset.v], id = idValor(x.id, o.name); await db.set('saude', id, { id, type: 'valor', name: o.name, unit: o.unit, value: o.value, min: o.min, max: o.max, date: v('date'), created: agora }); nv++; }
        n++; L = L.filter((y) => y !== x); x.el.remove();
      } catch (e) { mal = true; break; }
    }
    aGuardar = false; if (n) await load();
    if (mal) { if (vivo()) { conta(); dizErro(`${n ? `Guardei ${n}. ` : ''}Não consegui guardar os que ficaram aqui. O aparelho pode estar sem espaço.`); } return; }
    L = []; d.close(); toast(`${n === 1 ? 'Relatório guardado' : `${n} relatórios guardados`}${nv ? `, com ${nv === 1 ? '1 valor' : nv + ' valores'} em Análises` : ''}.`);
  }
  const fecha = () => { if (aGuardar || (L.length && !confirm('Fechar sem guardar estes relatórios?'))) return; L = []; d.close(); };

  d.addEventListener('close', () => d.remove());
  d.addEventListener('cancel', (e) => { if (e.target !== d) return; e.preventDefault(); fecha(); });
  input.addEventListener('change', () => { const fs = [...input.files]; input.value = ''; if (fs.length) junta(fs); });
  d.addEventListener('dragover', (e) => { e.preventDefault(); $('.dx-drop').classList.add('sobre'); });
  d.addEventListener('dragleave', (e) => { if (!d.contains(e.relatedTarget)) $('.dx-drop').classList.remove('sobre'); });
  d.addEventListener('drop', (e) => { e.preventDefault(); $('.dx-drop').classList.remove('sobre'); if (e.dataTransfer.files.length) junta([...e.dataTransfer.files]); });
  d.addEventListener('submit', (e) => { e.preventDefault(); guarda(); });
  d.addEventListener('input', (e) => { const x = L.find((y) => y.el.contains(e.target)); if (!x) return; if (e.target.hasAttribute('data-on')) { x.on = e.target.checked; x.el.classList.toggle('off', !x.on); conta(); } else { if (e.target.name === 'date') e.target.closest('label').classList.remove('sj-duvida'); resumo(x); } });
  d.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'); if (!b || !d.contains(b)) return; const a = b.dataset.a, x = L.find((y) => y.el.contains(b));
    if (a === 'fechar') fecha();
    else if (a === 'mao') { d.close(); aMao(); }
    else if (a === 'abre') abreCartao(x, x.el.querySelector('.sj-campos').hidden);
    else if (a === 'tira') { L = L.filter((y) => y !== x); x.el.remove(); dizErro(''); conta(); }
    else if (a === 'ver') { const u = URL.createObjectURL(x.file.blob), w = window.open(u, '_blank'); if (!w) { const l = document.createElement('a'); l.href = u; l.download = x.file.name; l.click(); } setTimeout(() => URL.revokeObjectURL(u), 60000); }
  });
  d.showModal(); conta();
  if (ficheiros) junta(ficheiros); else input.click(); // a janela de escolher abre logo: menos um toque
  return d;
}
