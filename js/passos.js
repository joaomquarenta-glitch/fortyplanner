// Os passos contados pelo telemóvel. Quem os lê é a app Android (android/fotografias, Passos.java), no Health Connect; de vez em quando
// deixa na conta os totais dos últimos dias, cifrados com uma chave que só ela e o FortyPlanner têm. Aqui vão-se buscar, em qualquer aparelho.
// settings 'ligacao:passos' {t, k, on}: o código e a chave (seguem cifrados para os outros aparelhos e ficam fora das cópias de segurança).
// settings 'passos:AAAA-MM-DD' {n}: o que o telemóvel contou. À parte do 'corpo:', para não pisar um copo de água marcado noutro aparelho.
import { db } from './db.js';
import { syncApi, syncState, onSyncState } from './sync.js';

const CHAVE = 'ligacao:passos', EM = 'fp-passos-em', APK = 'app/forty-fotografias.apk', DIA = /^\d{4}-\d{2}-\d{2}$/;
const b64url = (u) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const de64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const hex = (a) => [...new Uint8Array(a)].map((x) => x.toString(16).padStart(2, '0')).join('');
const codigo = async (t) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const cfg = () => db.get('settings', CHAVE);
export const naAndroid = () => /Android/i.test(navigator.userAgent);
/** A hora da última contagem recebida, ou null. */
export const contadoEm = () => { const n = Number(localStorage.getItem(EM)); return n ? new Date(n) : null; };
/** O total de um dia: o que o telemóvel contou ou, se for maior, o que se escreveu. */
export const totalPassos = (S, k) => Math.max(Number(S.get('corpo:' + k)?.passos) || 0, Number(S.get('passos:' + k)?.n) || 0);

/** Vai buscar os números à conta. Verdadeiro se mudou alguma coisa. */
let aLer = null;
export const buscaPassos = () => (aLer = aLer || (async () => {
  try {
    const c = await cfg(); if (!c?.on || !syncState().signedIn) return false;
    const [r] = await syncApi('/rest/v1/planner_passos?select=codigo,dados,at') || [];
    if (!r?.dados || r.codigo !== await codigo(c.t)) return false;
    const em = Date.parse(r.at), antes = localStorage.getItem(EM); if (antes === String(em)) return false;
    const d = de64(r.dados), chave = await crypto.subtle.importKey('raw', de64(c.k), 'AES-GCM', false, ['decrypt']);
    const o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, chave, d.slice(12))));
    for (const [k, n] of Object.entries(o.dias || {})) {
      if (!DIA.test(k) || !Number.isInteger(n) || n < 0 || n > 200000) continue;
      const v = await db.get('settings', 'passos:' + k); if (n !== (v?.n || 0)) await db.set('settings', 'passos:' + k, { n });
    }
    localStorage.setItem(EM, String(em)); window.dispatchEvent(new Event('fp-passos')); return true;
  } catch (e) { return false; /* sem rede, ou a chave ainda não chegou a este aparelho: tenta na próxima */ }
})().finally(() => { aLer = null; }));

export function initPassos() {
  let ligado = false; onSyncState((s) => { const p = s.signedIn && !!s.last; if (p && !ligado) buscaPassos(); ligado = p; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) buscaPassos(); });
  setInterval(() => { if (!document.hidden) buscaPassos(); }, 60e3);
}

export const ligacao = (c) => `intent://ligar?t=${c.t}&k=${c.k}#Intent;scheme=fortypassos;package=pt.fortyplanner.fotografias;S.browser_fallback_url=${encodeURIComponent(new URL(APK, location.href.split(/[?#]/)[0]).href)};end`;

// ---------- a janela ----------
let dlg = null;
export function abrePassos() {
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.className = 'card ig-dialog ps-dialog'; dlg.setAttribute('aria-labelledby', 'ps-title'); document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  }
  let c = null;
  const pinta = (txt, botao = '') => { dlg.innerHTML = `<h2 id="ps-title">Passos do telemóvel</h2><p class="ps-txt" role="status">${txt}</p><div class="ps-acts">${botao}<button class="btn ghost" type="button" data-ps="fecha">Fechar</button></div>${c?.on ? '<button class="link-btn" type="button" data-ps="desliga">Deixar de contar pelo telemóvel</button>' : ''}`; };
  const BOTAO = (t) => `<a class="btn" id="ps-ligar" href="${ligacao(c)}">${t}</a>`;
  const prepara = async () => {
    pinta('A preparar…'); // nunca se vê o texto da vez anterior enquanto se lê a ligação
    try {
      if (!syncState().signedIn) return pinta('Primeiro liga a sincronização: é por ela que os passos chegam a todos os teus aparelhos.', '<button class="btn" type="button" data-ps="sync">Ligar a sincronização</button>');
      c = await cfg();
      if (!naAndroid()) return pinta(c?.on ? 'O telemóvel conta os passos e eles aparecem aqui sozinhos.' : 'Abre o FortyPlanner no telemóvel e, no Movimento, toca em «Contar sozinho».');
      if (c?.on && contadoEm()) return pinta('O telemóvel conta os passos e eles aparecem sozinhos, aqui e no computador.', BOTAO('Contar agora'));
      if (!c?.t || !c?.k) { c = { t: b64url(crypto.getRandomValues(new Uint8Array(32))), k: b64url(crypto.getRandomValues(new Uint8Array(32))), on: false }; }
      await syncApi('/rest/v1/planner_passos?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { codigo: await codigo(c.t) } });
      pinta('O telemóvel passa a contar os passos, mesmo com o FortyPlanner fechado. Toca em «Ligar» e aceita as autorizações.', BOTAO('Ligar'));
    } catch (e) { pinta('Não consegui preparar a ligação. Confirma a internet e tenta outra vez.', '<button class="btn" type="button" data-ps="repete">Tentar outra vez</button>'); }
  };
  dlg.onclick = async (e) => {
    const b = e.target.closest('[data-ps], #ps-ligar'); if (!b) return;
    if (b.id === 'ps-ligar') { // abre a app Android; se a versão instalada ainda não souber contar passos, o Chrome descarrega a nova
      let saiu = false; const viu = () => { if (document.hidden) saiu = true; }; document.addEventListener('visibilitychange', viu);
      if (!c.on) { c.on = true; db.set('settings', CHAVE, c); }
      setTimeout(() => { document.removeEventListener('visibilitychange', viu); if (!saiu && dlg.open) pinta('Está a descarregar a versão nova da app de ajuda. Abre o ficheiro, toca em «Atualizar», volta aqui e toca outra vez em «Ligar».', BOTAO('Ligar')); }, 3000);
      return;
    }
    const a = b.dataset.ps;
    if (a === 'fecha') dlg.close();
    if (a === 'repete') prepara();
    if (a === 'sync') { dlg.close(); import('./sync-ui.js').then((m) => m.openSyncDialog()); }
    if (a === 'desliga') {
      b.disabled = true;
      try { await syncApi('/rest/v1/planner_passos?codigo=eq.' + await codigo(c.t), { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); await db.del('settings', CHAVE); localStorage.removeItem(EM); c = null; pinta('Desligado. Os passos já contados ficam no Movimento.'); window.dispatchEvent(new Event('fp-passos')); } catch (x) { b.disabled = false; dlg.querySelector('.ps-txt').textContent = 'Não consegui desligar. Confirma a internet.'; }
    }
  };
  if (!dlg.open) dlg.showModal();
  return prepara();
}
