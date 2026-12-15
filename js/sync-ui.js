// Janela "Sincronização": entrar/criar conta, estado e sair.
import { onSyncState, signIn, signUp, signOut, syncNow, syncState } from './sync.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const when = (d) => {
  if (!d) return 'ainda não';
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 50) return 'agora mesmo';
  if (s < 3600) return 'há ' + Math.round(s / 60) + ' min';
  return d.toLocaleString('pt-PT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

export function syncLabel(st) {
  if (!st.signedIn) return 'Sincronizar aparelhos';
  if (st.busy) return 'A sincronizar…';
  if (st.error) return 'Sincronização: atenção';
  return 'Sincronizado ' + when(st.last);
}

let dlg;
export function openSyncDialog() {
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.className = 'card ig-dialog sync-dialog';
    dlg.setAttribute('aria-labelledby', 'sync-title');
    document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  }
  let mode = 'entrar';
  let msg = '';
  let email = '';
  let unsub = null;
  const paint = (st = syncState()) => {
    if (st.signedIn) {
      dlg.innerHTML = `
        <h2 id="sync-title">Sincronização</h2>
        <p class="sync-who"><span class="sync-dot ${st.error ? 'warn' : st.busy ? 'busy' : 'ok'}"></span>${esc(st.email)}</p>
        <dl class="sync-facts"><div><dt>Última vez</dt><dd>${st.busy ? 'a sincronizar…' : when(st.last)}</dd></div><div><dt>Por enviar</dt><dd>${st.pending}</dd></div></dl>
        ${st.error ? `<p class="sync-msg warn" role="alert">${esc(st.error)}</p>` : ''}
        <p class="side-small">Tudo segue cifrado com a tua palavra-passe. Entra com a mesma conta no telemóvel, no PC e na TV.</p>
        <div class="ig-dlg-actions"><button class="btn ghost" type="button" data-act="sair">Sair da conta</button><span class="spacer"></span><button class="btn ghost" type="button" data-act="fechar">Fechar</button><button class="btn" type="button" data-act="agora" ${st.busy ? 'disabled' : ''}>Sincronizar agora</button></div>`;
      return;
    }
    dlg.innerHTML = `
      <h2 id="sync-title">${mode === 'criar' ? 'Criar conta' : 'Entrar'}</h2>
      <p class="side-small">Com uma conta, o Diário, o Trabalho, o Instagram, a Família, a Saúde e o Painel ficam iguais em todos os teus aparelhos. É grátis.</p>
      <form id="sync-form" class="sync-form">
        <label>Email<input name="email" type="email" autocomplete="username" required value="${esc(email)}"></label>
        <label>Palavra-passe<input name="password" type="password" autocomplete="${mode === 'criar' ? 'new-password' : 'current-password'}" minlength="8" required></label>
        <p class="sync-note">🔒 A palavra-passe também tranca os teus dados: vão cifrados e ninguém os consegue ler, nem o servidor. Guarda-a bem, porque não há forma de a recuperar.</p>
        ${msg ? `<p class="sync-msg ${msg.startsWith('✓') ? 'ok' : 'warn'}" role="alert">${esc(msg)}</p>` : ''}
        <div class="ig-dlg-actions"><button class="link-btn" type="button" data-act="trocar">${mode === 'criar' ? 'Já tenho conta' : 'Criar conta nova'}</button><span class="spacer"></span><button class="btn ghost" type="button" data-act="fechar">Fechar</button><button class="btn" type="submit">${mode === 'criar' ? 'Criar conta' : 'Entrar'}</button></div>
      </form>`;
  };
  dlg.onclick = async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'fechar') dlg.close();
    else if (act === 'trocar') { mode = mode === 'criar' ? 'entrar' : 'criar'; msg = ''; paint(); }
    else if (act === 'agora') syncNow();
    else if (act === 'sair') {
      if (confirm('Sair da conta neste aparelho? Os dados ficam aqui; só deixam de sincronizar.')) await signOut();
    }
  };
  dlg.onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    email = String(f.get('email')).trim();
    const btn = e.target.querySelector('[type=submit]');
    btn.disabled = true; btn.textContent = mode === 'criar' ? 'A criar…' : 'A entrar…';
    try {
      if (mode === 'criar') {
        const r = await signUp(String(f.get('email')).trim(), String(f.get('password')));
        if (r === 'confirm') { mode = 'entrar'; msg = '✓ Conta criada. Abre o email que te mandámos e carrega no link (pode abrir outra página, não faz mal). Depois entra aqui.'; paint(); return; }
      } else await signIn(String(f.get('email')).trim(), String(f.get('password')));
    } catch (err) { msg = err.message; paint(); dlg.querySelector('[name=password]')?.focus(); }
  };
  dlg.onclose = () => { if (unsub) unsub(); };
  unsub = onSyncState((st) => { if (st.signedIn || !dlg.querySelector('#sync-form')) paint(st); });
  paint();
  dlg.showModal();
}
