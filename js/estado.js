// «Estado da app»: diz se a sincronização, as cópias, os avisos, os passos e o espaço estão bem, e avisa quando algo falha.
// Cada linha: {id, nome, e: 'ok' | 'mal' | 'off', txt, acao, abre}. «off» é o que não está ligado: não é uma falha.
import { db } from './db.js';
import { syncState } from './sync.js';
import { pushOn, pushSupported, pushRegisto, pushInfo, pushFalha, religaPush } from './push.js';
import { estadoCopias, openCopias } from './copias.js';
import { erros, limpaErros } from './erros.js';
import { version } from './update.js';

const HORA = 36e5, DIA = 24 * HORA, LS = 'fp-estado-aviso';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dois = (n) => String(n).padStart(2, '0');
function quando(t) {
  if (!t) return 'nunca'; const d = new Date(t), h = new Date(), o = new Date(); o.setDate(o.getDate() - 1); const hm = dois(d.getHours()) + ':' + dois(d.getMinutes());
  if (Date.now() - d < 90e3) return 'agora mesmo';
  return d.toDateString() === h.toDateString() ? 'hoje às ' + hm : d.toDateString() === o.toDateString() ? 'ontem às ' + hm : d.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' }) + ' às ' + hm;
}
const tam = (b) => (b >= 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB');
const abreSync = () => import('./sync-ui.js').then((m) => m.openSyncDialog());

export async function verifica(descarrega) {
  const l = [], s = syncState(), rede = navigator.onLine !== false, idade = s.last ? Date.now() - s.last : Infinity;
  l.push({ id: 'sync', nome: 'Sincronização', acao: s.signedIn ? 'Abrir' : 'Ligar', abre: abreSync, ...(!s.signedIn ? { e: 'off', txt: 'Desligada. Entra na tua conta para passar tudo entre aparelhos.' }
    : !rede ? { e: 'off', txt: 'Sem internet agora. Última vez: ' + quando(s.last) + '.' }
      : !s.busy && ((s.error && idade > HORA / 2) || idade > DIA) ? { e: 'mal', txt: (s.error || 'Parada.') + ' Última vez: ' + quando(s.last) + '.' }
        : { e: 'ok', txt: 'Última vez: ' + quando(s.last) + (s.pending ? '. Por enviar: ' + s.pending : '') + '.' }) });

  const c = estadoCopias(), ult = c.em || (localStorage.getItem('fp-copia-ultima') ? +new Date(localStorage.getItem('fp-copia-ultima') + 'T12:00') : 0);
  l.push({ id: 'copias', nome: 'Cópias de segurança', acao: 'Abrir', abre: () => openCopias(descarrega), ...(!navigator.storage?.getDirectory ? { e: 'off', txt: 'Este navegador não as faz sozinho.' }
    : c.erro ? { e: 'mal', txt: 'A última falhou: ' + c.erro + '. Última boa: ' + quando(ult) + '.' }
      : !ult ? { e: 'off', txt: 'A primeira é feita hoje.' } : { e: 'ok', txt: 'Última: ' + quando(ult) + '.' }) });

  const p = pushRegisto(), n = pushInfo().n, falha = pushFalha();
  // A falhar, um toque basta: volta a pedir a licença e a registar, e diz o resultado.
  const religa = () => religaPush().then(() => '✓ Pronto. Os avisos já chegam a este aparelho.', (e) => e.message).then((t) => abreEstado(descarrega, t));
  l.push({ id: 'avisos', nome: 'Avisos com a app fechada', acao: falha ? 'Ligar' : pushSupported() ? 'Abrir' : '', abre: falha ? religa : abreSync, barra: ['Os avisos não chegam a este aparelho.', 'Ligar'], ...(!pushSupported() || !pushOn() ? { e: 'off', txt: 'Desligados. Liga-os para receberes lembretes sem abrir a app.' }
    : falha ? { e: 'mal', txt: falha }
      : !p.e ? { e: 'off', txt: 'A registar este aparelho.' } : { e: 'ok', txt: 'Ligados' + (n != null ? '. Marcados para os próximos 14 dias: ' + n : '') + '.' }) });

  const lig = await db.get('settings', 'ligacao:passos').catch(() => null);
  const { contadoEm, abrePassos } = await import('./passos.js'); const ce = contadoEm();
  l.push({ id: 'passos', nome: 'Passos do telemóvel', acao: 'Abrir', abre: abrePassos, ...(!lig?.on ? { e: 'off', txt: 'A contagem automática ainda não está ligada.' }
    : !ce ? { e: 'off', txt: 'Ligados. Ainda não chegou nenhuma contagem.' }
      : s.signedIn && rede && Date.now() - ce > 2 * DIA ? { e: 'mal', txt: 'Sem contagens novas desde ' + quando(ce) + '.' } : { e: 'ok', txt: 'Última contagem: ' + quando(ce) + '.' }) });

  const q = await navigator.storage?.estimate?.().catch(() => null);
  if (q?.quota) l.push({ id: 'espaco', nome: 'Espaço neste aparelho', e: q.usage / q.quota > 0.9 ? 'mal' : 'ok', txt: q.usage / q.quota > 0.9 ? 'Quase cheio: ' + tam(q.usage) + ' de ' + tam(q.quota) + '.' : 'A app ocupa ' + tam(q.usage || 0) + '.' });
  return l;
}

const PAL = { ok: 'Bem', mal: 'A falhar' }, PONTO = { ok: 'ok', mal: 'warn', off: 'off' };
export async function abreEstado(descarrega, msg = '') {
  document.querySelector('.est-dialog')?.close();
  const dlg = document.createElement('dialog'); dlg.className = 'card ig-dialog est-dialog'; dlg.setAttribute('aria-labelledby', 'est-title'); document.body.appendChild(dlg);
  let l = [];
  const v = await Promise.race([version(), new Promise((r) => setTimeout(r, 800))]).catch(() => null);
  const pinta = async () => {
    l = await verifica(descarrega); const mal = l.filter((x) => x.e === 'mal').length, er = erros();
    dlg.innerHTML = `<h2 id="est-title">Estado da app</h2>
      <p class="est-sum">${mal ? (mal === 1 ? 'Há uma coisa a falhar.' : 'Há ' + mal + ' coisas a falhar.') : 'Está tudo a funcionar.'}</p>
      <ul class="est-l">${l.map((x, i) => `<li data-est="${x.id}" data-e="${x.e}"><span class="sync-dot ${PONTO[x.e]}" aria-hidden="true"></span><div><b>${x.nome}</b><small>${PAL[x.e] ? `<span class="est-p">${PAL[x.e]}.</span> ` : ''}${esc(x.txt)}</small></div>${x.acao ? `<button class="btn ghost small" type="button" data-i="${i}" aria-label="${x.acao}: ${x.nome}">${x.acao}</button>` : ''}</li>`).join('')}</ul>
      ${er.length ? `<details class="est-er"><summary>Erros guardados neste aparelho: ${er.length}</summary><ul>${er.map((x) => `<li><b>${esc(x.m)}</b><small>${esc([x.r, x.s, quando(x.t), x.n > 1 ? x.n + ' vezes' : ''].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul><div class="est-er-a"><button class="btn ghost small" type="button" data-a="copia">Copiar</button><button class="btn ghost small" type="button" data-a="limpa">Limpar</button></div></details>` : ''}
      ${msg ? `<p class="sync-msg ${/^✓|^Copiado|^Lista/.test(msg) ? 'ok' : 'warn'}" role="status">${esc(msg)}</p>` : ''}
      <div class="ig-dlg-actions"><span class="est-v">${v ? 'Versão ' + esc(v) : ''}</span><span class="spacer"></span><button class="btn" type="button" data-a="fecha">Fechar</button></div>`;
  };
  dlg.addEventListener('click', async (e) => {
    if (e.target === dlg) { dlg.close(); return; }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.i) { const x = l[Number(b.dataset.i)]; dlg.close(); x.abre(); return; }
    if (b.dataset.a === 'fecha') { dlg.close(); return; }
    if (b.dataset.a === 'copia') { try { await navigator.clipboard.writeText([v, navigator.userAgent, ...erros().map((x) => [new Date(x.t).toISOString(), x.r, x.s, x.m, x.n].join(' | '))].join('\n')); msg = 'Copiado.'; } catch (er) { msg = 'Não deu para copiar.'; } }
    if (b.dataset.a === 'limpa') { limpaErros(); msg = 'Lista limpa.'; }
    await pinta();
  });
  dlg.addEventListener('close', () => { dlg.remove(); vigia(descarrega); });
  await pinta(); dlg.showModal();
}

// ---------- avisar ----------
const marca = (mal) => document.querySelectorAll('.estado-btn, #tab-more, #tp-tudo').forEach((b) => b.classList.toggle('est-mal', mal));
function barra(txt, descarrega, botao = 'Ver', faz = () => abreEstado(descarrega)) {
  document.querySelector('.est-barra')?.remove(); if (!txt) return;
  const b = document.createElement('div'); b.className = 'est-barra card'; b.setAttribute('role', 'status');
  b.innerHTML = `<span>${esc(txt)}</span><button class="btn small" type="button">${botao}</button><button class="est-x" type="button" aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  b.addEventListener('click', (e) => { const q = e.target.closest('button'); if (!q) return; b.remove(); if (!q.classList.contains('est-x')) faz(); });
  document.body.appendChild(b);
}
export async function vigia(descarrega) {
  const mal = (await verifica(descarrega).catch(() => [])).filter((x) => x.e === 'mal'); marca(!!mal.length);
  if (!mal.length) { barra(''); localStorage.removeItem(LS); return mal; }
  // A mesma falha avisa uma vez por dia; uma falha nova avisa logo.
  let a = {}; try { a = JSON.parse(localStorage.getItem(LS) || '{}'); } catch (e) { /* recomeça */ }
  const ch = (x) => (x.barra ? x.id + '-ligar' : x.id), novas = mal.filter((x) => Date.now() - (a[ch(x)] || 0) > DIA);
  if (novas.length && !document.querySelector('dialog[open], .update-banner.on') && !document.hidden) {
    const um = novas.length === 1 && novas[0].barra;
    if (um) barra(um[0], descarrega, um[1], novas[0].abre); else barra(novas.length === 1 ? novas[0].nome + ': está a falhar.' : 'Há ' + novas.length + ' coisas a falhar na app.', descarrega);
    novas.forEach((x) => { a[ch(x)] = Date.now(); }); localStorage.setItem(LS, JSON.stringify(a));
  }
  return mal;
}
export function initEstado(descarrega) {
  setTimeout(() => vigia(descarrega), 40000); // dá tempo à sincronização e à cópia do dia
  setInterval(() => { if (!document.hidden) vigia(descarrega); }, 10 * 60000);
}
