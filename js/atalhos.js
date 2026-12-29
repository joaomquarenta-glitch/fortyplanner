// Atalhos do ícone (carregar no ícone sem largar) e «Partilhar com o FortyPlanner».
// O manifesto abre a app com ?atalho=…; o que é partilhado passa pelo sw.js, que abre ?partilha=1&title=…&text=…&url=… ou ?partilha=pdf
import { db } from './db.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const pad = (n) => String(n).padStart(2, '0');
const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };

function waitFor(sel, ms = 6000) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const tick = () => { const el = document.querySelector(sel); if (el) return resolve(el); if (Date.now() - t0 > ms) return resolve(null); setTimeout(tick, 80); };
    tick();
  });
}
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast on'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
}

export async function runAtalho(nome) {
  if (nome === 'evento') {
    location.hash = '#/calendario';
    await waitFor('.cal, #cal-ev-new');
    (await import('./eventos.js')).openEventoEditor(null);
  } else if (nome === 'despesa') {
    location.hash = '#/dinheiro';
    // Abre logo o registo rápido (ícones de categoria + teclado), como os botões do iPhone.
    const q = await waitFor('#din-q .din-q-ics');
    const card = q && q.closest('#din-q');
    if (card) { (window.innerWidth <= 860 ? q.closest('.din-q-main') || card : card).scrollIntoView({ block: 'start', behavior: 'smooth' }); card.classList.add('din-q-foco'); setTimeout(() => card.classList.remove('din-q-foco'), 1800); }
    else { const inp = await waitFor('#din-quick [name=desc]'); if (inp) inp.focus(); }
  } else if (nome === 'angel') {
    const b = await waitFor('.voz-btn');
    if (b) b.click();
  }
}

// O que foi partilhado de outra app (texto ou ligação): escolhe onde guardar.
export function openPartilha({ title = '', text = '', url = '' }) {
  // Algumas apps põem a ligação no texto; outras no título.
  const all = [title, text, url].filter(Boolean).join(' ');
  const link = (/^https?:\/\/\S+$/i.test(url.trim()) ? url.trim() : '') || (all.match(/https?:\/\/\S+/) || [''])[0];
  const corpo = [title, text].filter(Boolean).join(' — ').replace(link, '').replace(/\s+/g, ' ').trim();
  const dlg = document.createElement('dialog');
  dlg.className = 'card ig-dialog share-dialog';
  dlg.setAttribute('aria-labelledby', 'share-title');
  dlg.innerHTML = `
    <h2 id="share-title">Guardar no FortyPlanner</h2>
    <label class="share-txt">Texto<textarea id="share-text" rows="3" maxlength="2000">${esc(corpo)}</textarea></label>
    ${link ? `<p class="share-link">🔗 <a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(link.length > 60 ? link.slice(0, 60) + '…' : link)}</a></p>` : ''}
    <div class="share-opts">
      <button class="share-opt" data-dest="tarefa"><b>Tarefa</b><span>No Trabalho, para hoje</span></button>
      <button class="share-opt" data-dest="ideia"><b>Ideia para o Instagram</b><span>Fica nas Ideias, com a ligação</span></button>
      <button class="share-opt" data-dest="livro"><b>Livro para ler</b><span>Vai para «Por ler» nos Livros</span></button>
    </div>
    <div class="ig-dlg-actions"><span class="spacer"></span><button class="btn ghost" data-dest="fechar">Cancelar</button></div>`;
  document.body.appendChild(dlg);
  dlg.addEventListener('close', () => dlg.remove());
  dlg.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-dest]');
    if (!b) return;
    const dest = b.dataset.dest;
    if (dest === 'fechar') { dlg.close(); return; }
    const txt = dlg.querySelector('#share-text').value.trim();
    const titulo = (txt || link || 'Partilha').slice(0, 160);
    const nota = [txt, link].filter(Boolean).join('\n');
    const now = new Date().toISOString();
    if (dest === 'tarefa') {
      const t = { id: uid(), created: now, updated: now, title: titulo, tag: '', priority: 'Média', status: 'todo', assigned: hoje(), plan: hoje(), due: null, notes: nota };
      await db.set('trabalho', t.id, t); dlg.close(); location.hash = '#/trabalho'; toast('Tarefa criada para hoje.');
      return;
    }
    if (dest === 'ideia') {
      const x = { id: uid(), created: now, title: titulo, kind: 'Reel', stage: 'ideia', hook: '', script: nota, caption: '' };
      await db.set('instagram', 'ideia:' + x.id, x); dlg.close(); location.hash = '#/instagram'; toast('Ideia guardada no Instagram.');
      return;
    }
    if (dest === 'livro') {
      const bk = { id: uid(), created: now, title: titulo, author: '', status: 'por-ler', tags: [], notes: link ? 'Visto em: ' + link : '', via: 'Partilha' };
      await db.set('livros', bk.id, bk); dlg.close(); location.hash = '#/livros'; toast('Livro juntado a «Por ler». Completa a ficha quando puderes.');
      return;
    }
  });
  dlg.showModal();
}

export function handleLaunch() {
  const q = new URLSearchParams(location.search);
  const atalho = q.get('atalho');
  const share = q.has('partilha') || q.has('text') || q.has('url') || q.has('title');
  if (!atalho && !share) return false;
  history.replaceState(null, '', location.pathname + location.hash);
  if (q.get('partilha') === 'pdf') { if (location.hash !== '#/saude') location.hash = '#/saude'; return true; } // a Saúde vai buscá-los depois do código
  if (q.get('partilha') === 'foto') { // fotografias partilhadas da galeria: abrem no editor; duas ou mais fazem uma colagem
    Promise.all([import('./partilha.js').then((m) => m.recebePartilha()), import('./editor.js')]).then(([l, m]) => { if (l.length) m.abreEditor(l.length > 1 ? { colagem: l } : { blob: l[0], nome: l[0].name }); else toast('A fotografia já não está à espera. Partilha-a outra vez.'); }).catch(() => toast('Não consegui abrir o editor.')); return true;
  }
  if (q.get('partilha') === 'video') { // vídeos partilhados: começam um vídeo novo
    Promise.all([import('./partilha.js').then((m) => m.recebePartilha()), import('./video.js')]).then(([l, m]) => { if (l.length) m.abreVideo({ ficheiros: l }); else toast('O vídeo já não está à espera. Partilha-o outra vez.'); }).catch(() => toast('Não consegui abrir o editor de vídeo.')); return true;
  }
  if (q.get('partilha') === 'som') { // músicas e gravações partilhadas: abrem no estúdio de som
    Promise.all([import('./partilha.js').then((m) => m.recebePartilha()), import('./estudio.js')]).then(([l, m]) => { if (l.length) m.abreEstudio({ ficheiros: l }); else toast('O som já não está à espera. Partilha-o outra vez.'); }).catch(() => toast('Não consegui abrir o estúdio de som.')); return true;
  }
  if (q.get('partilha') === 'erro') { toast('Não consegui receber o ficheiro. O telemóvel pode estar sem espaço.'); return true; }
  if (share) openPartilha({ title: q.get('title') || '', text: q.get('text') || '', url: q.get('url') || '' });
  else runAtalho(atalho);
  return true;
}
