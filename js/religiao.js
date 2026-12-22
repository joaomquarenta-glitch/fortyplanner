// Religião: o dia da Igreja, a Bíblia lida e explicada, as orações, o terço, a missa e um espaço privado.
import { esc, cala } from './rel-comum.js';
import { isUnlocked, showLock } from './lock.js';
import { diaLiturgico } from './rel-calendario.js';
import { tabHoje } from './rel-hoje.js';
import { tabBiblia } from './rel-biblia.js';
import { tabOracoes } from './rel-oracoes.js';
import { tabTerco } from './rel-terco.js';
import { tabMissa } from './rel-missa.js';
import { tabPrivado } from './rel-privado.js';

const TABS = [['hoje', 'Hoje', tabHoje], ['biblia', 'Bíblia', tabBiblia], ['oracoes', 'Orações', tabOracoes], ['terco', 'Terço', tabTerco], ['missa', 'Missa', tabMissa], ['privado', 'O meu espaço', tabPrivado]];

export function renderReligiao(main) {
  let disposed = false; let fim = null; let ouvintes = [];
  const on = (el, ev, fn) => { el.addEventListener(ev, fn); ouvintes.push([el, ev, fn]); };
  const limpa = () => { ouvintes.forEach(([el, ev, fn]) => el.removeEventListener(ev, fn)); ouvintes = []; if (fim) { fim(); fim = null; } cala(); };
  const partes = location.hash.replace(/^#\/?/, '').split('/').slice(1).map(decodeURIComponent);
  const tab = TABS.find((t) => t[0] === partes[0]) || TABS[0]; const arg = partes.slice(1);
  const vai = (s) => { const h = '#/religiao/' + s; if (location.hash === h) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = h; };
  const o = diaLiturgico(new Date());
  main.innerHTML = `<div class="page-head"><div><h1 class="title">Religião</h1><div class="subtitle">${esc(o.nome)}</div></div></div>
    <div class="rl-abas"><div class="seg" role="tablist" aria-label="Religião">${TABS.map((t) => `<button type="button" role="tab" data-tab="${t[0]}" aria-selected="${t === tab}">${t[1]}</button>`).join('')}</div></div>
    <div class="rl" role="tabpanel" aria-label="${tab[1]}"></div>`;
  const el = main.querySelector('.rl'); const abas = main.querySelector('.rl-abas');
  const sel = abas.querySelector('[aria-selected=true]'); abas.scrollLeft = sel.offsetLeft - (abas.clientWidth - sel.offsetWidth) / 2;
  const trocaAba = (e) => { const b = e.target.closest('[data-tab]'); if (b) vai(b.dataset.tab); }; abas.addEventListener('click', trocaAba);
  const mostra = async () => {
    limpa(); el.innerHTML = '';
    if (tab[0] === 'privado' && !isUnlocked()) { showLock(el, on, () => disposed, 'O meu espaço', mostra); return; }
    // No tempo pascal, o Regina Caeli toma o lugar do Angelus.
    if (tab[0] === 'oracoes' && arg[0] === 'angelus' && o.tempo === 'pascoa') arg[0] = 'regina';
    try { const f = await tab[2](el, { on, arg, vai, repinta: mostra }); if (disposed) { if (f) f(); return; } fim = f || null; } catch (e) { console.error(e); if (!disposed) el.innerHTML = '<p class="card rl-vazio">Isto não abriu. Tenta outra vez.</p>'; }
    el.dataset.pronto = '1';
  };
  mostra();
  return () => { disposed = true; limpa(); document.querySelectorAll('dialog.rl-dialog, dialog.tc').forEach((d) => d.close()); };
}
