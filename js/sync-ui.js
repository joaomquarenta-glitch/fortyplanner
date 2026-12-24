// Janela "Sincronização": entrar/criar conta, estado e sair.
import { icon } from './icones.js';
import { onSyncState, signIn, signUp, signOut, syncNow, syncState, criarRecuperacao, recuperacaoFeita, recuperar } from './sync.js';
import { pushSupported, pushOn, enablePush, disablePush, pushInfo, pushFalha, religaPush } from './push.js';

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
  let pushMsg = '';
  let pushBusy = false;
  let vista = ''; // '', 'rec-pass', 'rec-ver', 'rec-usar'
  let codigo = '', recMsg = '', recEm = null;
  recuperacaoFeita().then((d) => { recEm = d || null; if (!vista && dlg.open && syncState().signedIn) paint(); });
  const recBox = (st) => {
    const outra = /outra palavra-passe/.test(st.error || '');
    return `<section class="push-box rec-box"><div class="push-row"><div><h3>Chave de recuperação</h3><p class="side-small">${outra ? 'Os dados da conta foram cifrados com a palavra-passe antiga. Se tens a chave de recuperação, usa-a para os abrir.' : recEm ? 'Criada a ' + esc(new Date(recEm).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' })) + '. Se mudares a palavra-passe, é com ela que os dados voltam a abrir.' : 'Se um dia mudares ou esqueceres a palavra-passe, só esta chave abre os teus dados. Cria-a e guarda-a num sítio seguro.'}</p></div></div>
      <div class="rec-acts">${outra ? '<button class="btn" type="button" data-act="rec-usar">Usar a chave de recuperação</button>' : `<button class="btn ${recEm ? 'ghost' : ''}" type="button" data-act="rec-pass">${recEm ? 'Ver outra vez' : 'Criar chave'}</button><button class="link-btn" type="button" data-act="rec-usar">Já tenho uma chave</button>`}</div></section>`;
  };
  const recVista = () => {
    if (vista === 'rec-pass') return `<h2 id="sync-title">Chave de recuperação</h2>
      <form id="rec-form" class="sync-form"><p class="side-small">Escreve a palavra-passe da sincronização para criar a chave.</p>
      <label>Palavra-passe<input name="password" type="password" autocomplete="current-password" required></label>
      ${recMsg ? `<p class="sync-msg warn" role="alert">${esc(recMsg)}</p>` : ''}
      <div class="ig-dlg-actions"><span class="spacer"></span><button class="btn ghost" type="button" data-act="rec-voltar">Voltar</button><button class="btn" type="submit">Criar chave</button></div></form>`;
    if (vista === 'rec-ver') return `<h2 id="sync-title">A tua chave de recuperação</h2>
      <p class="side-small">Guarda-a fora do telemóvel e do PC: impressa, num cofre de palavras-passe ou numa foto num sítio seguro. Quem a tiver consegue ler os teus dados, por isso não a partilhes.</p>
      <p class="rec-code" aria-label="Chave de recuperação">${esc(codigo)}</p>
      <div class="rec-acts"><button class="btn ghost" type="button" data-act="rec-copiar">Copiar</button><button class="btn ghost" type="button" data-act="rec-txt">Descarregar ficheiro</button><button class="btn ghost" type="button" data-act="rec-imprimir">Imprimir</button></div>
      ${recMsg ? `<p class="sync-msg ok" role="status">${esc(recMsg)}</p>` : ''}
      <div class="ig-dlg-actions"><span class="spacer"></span><button class="btn" type="button" data-act="rec-voltar">Já guardei</button></div>`;
    return `<h2 id="sync-title">Usar a chave de recuperação</h2>
      <form id="rec-form2" class="sync-form"><p class="side-small">Primeiro entra com a palavra-passe nova. Depois escreve aqui a chave: os dados voltam a abrir e ficam cifrados com a palavra-passe nova. Nos outros aparelhos, sai e entra outra vez.</p>
      <label>Chave (53 letras e números)<textarea name="codigo" rows="3" autocomplete="off" autocapitalize="characters" spellcheck="false" required></textarea></label>
      ${recMsg ? `<p class="sync-msg ${recMsg.startsWith('✓') ? 'ok' : 'warn'}" role="alert">${esc(recMsg)}</p>` : ''}
      <div class="ig-dlg-actions"><span class="spacer"></span><button class="btn ghost" type="button" data-act="rec-voltar">Voltar</button><button class="btn" type="submit">Abrir os dados</button></div></form>`;
  };
  const pushBox = () => {
    if (!pushSupported()) return `<section class="push-box"><h3>Avisos com a app fechada</h3><p class="side-small">Este navegador não deixa. No telemóvel, abre a app instalada no ecrã principal.</p></section>`;
    const on = pushOn();
    const info = pushInfo();
    const estado = pushFalha() || (on ? (info.n != null ? 'Ligados neste aparelho · ' + info.n + ' avisos marcados para os próximos 14 dias.' : 'Ligados neste aparelho.') : 'Desligados neste aparelho.');
    return `<section class="push-box">
      <div class="push-row"><div><h3>Avisos com a app fechada</h3><p class="side-small">Eventos, aniversários, contas fixas, consultas, medicação e publicações. Chegam ao telemóvel mesmo com a app fechada.</p></div>
      <button class="switch ${on ? 'on' : ''}" type="button" role="switch" aria-checked="${on}" aria-label="Avisos com a app fechada" data-act="push" ${pushBusy ? 'disabled' : ''}><i></i></button></div>
      <p class="side-small push-state">${pushBusy ? 'A tratar…' : esc(pushMsg ? '' : estado)}</p>
      ${!pushBusy && pushFalha() ? '<button class="btn small push-liga" type="button" data-act="push-liga">Ligar de novo</button>' : ''}
      ${pushMsg ? `<p class="sync-msg ${pushMsg.startsWith('✓') ? 'ok' : 'warn'}" role="alert">${esc(pushMsg)}</p>` : ''}
      <p class="sync-note">${icon('cadeado', 'ic-inline')}O texto de cada aviso vai cifrado: o servidor só sabe a hora.</p>
    </section>`;
  };
  const paint = (st = syncState()) => {
    if (st.signedIn && vista) { dlg.innerHTML = recVista(); return; }
    if (st.signedIn) {
      dlg.innerHTML = `
        <h2 id="sync-title">Sincronização</h2>
        <p class="sync-who"><span class="sync-dot ${st.error ? 'warn' : st.busy ? 'busy' : 'ok'}"></span>${esc(st.email)}</p>
        <dl class="sync-facts"><div><dt>Última vez</dt><dd>${st.busy ? 'a sincronizar…' : when(st.last)}</dd></div><div><dt>Por enviar</dt><dd>${st.pending}</dd></div></dl>
        ${st.error ? `<p class="sync-msg warn" role="alert">${esc(st.error)}</p>` : ''}
        <p class="side-small">Tudo segue cifrado com a tua palavra-passe. Entra com a mesma conta no telemóvel, no PC e na TV.</p>
        ${recBox(st)}
        ${pushBox()}
        <div class="ig-dlg-actions"><button class="btn ghost" type="button" data-act="sair">Sair da conta</button><span class="spacer"></span><button class="btn ghost" type="button" data-act="fechar">Fechar</button><button class="btn" type="button" data-act="agora" ${st.busy ? 'disabled' : ''}>Sincronizar agora</button></div>`;
      return;
    }
    dlg.innerHTML = `
      <h2 id="sync-title">${mode === 'criar' ? 'Criar conta' : 'Entrar'}</h2>
      <p class="side-small">Com uma conta, o Diário, o Trabalho, o Instagram, a Família, a Saúde e o Painel ficam iguais em todos os teus aparelhos. É grátis.</p>
      <form id="sync-form" class="sync-form">
        <label>Email<input name="email" type="email" autocomplete="username" required value="${esc(email)}"></label>
        <label>Palavra-passe<input name="password" type="password" autocomplete="${mode === 'criar' ? 'new-password' : 'current-password'}" minlength="8" required></label>
        <p class="sync-note">${icon('cadeado', 'ic-inline')}A palavra-passe também tranca os teus dados: vão cifrados e ninguém os consegue ler, nem o servidor. Guarda-a bem. Depois de entrar, cria a chave de recuperação: é o único plano B se a mudares.</p>
        ${msg ? `<p class="sync-msg ${msg.startsWith('✓') ? 'ok' : 'warn'}" role="alert">${esc(msg)}</p>` : ''}
        <div class="ig-dlg-actions"><button class="link-btn" type="button" data-act="trocar">${mode === 'criar' ? 'Já tenho conta' : 'Criar conta nova'}</button><span class="spacer"></span><button class="btn ghost" type="button" data-act="fechar">Fechar</button><button class="btn" type="submit">${mode === 'criar' ? 'Criar conta' : 'Entrar'}</button></div>
      </form>`;
  };
  dlg.onclick = async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'fechar') dlg.close();
    else if (act === 'rec-pass' || act === 'rec-usar') { vista = act; recMsg = ''; paint(); dlg.querySelector('input,textarea')?.focus(); }
    else if (act === 'rec-voltar') { vista = ''; codigo = ''; recMsg = ''; paint(); }
    else if (act === 'rec-copiar') { try { await navigator.clipboard.writeText(codigo); recMsg = '✓ Copiada.'; } catch (err) { recMsg = 'Não deu para copiar: seleciona e copia à mão.'; } paint(); }
    else if (act === 'rec-txt') {
      const txt = `FortyPlanner — chave de recuperação da sincronização\nConta: ${syncState().email}\nCriada: ${new Date().toLocaleDateString('pt-PT')}\n\n${codigo}\n\nGuarda num sítio seguro. Abre os teus dados se mudares a palavra-passe.\n`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = 'fortyplanner-chave-de-recuperacao.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      recMsg = '✓ Ficheiro descarregado.'; paint();
    }
    else if (act === 'rec-imprimir') {
      const w = window.open('', '_blank', 'width=600,height=500'); if (!w) return;
      w.document.write(`<!doctype html><meta charset="utf-8"><title>Chave de recuperação</title><body style="font-family:system-ui;padding:40px"><h1 style="font-size:20px">FortyPlanner — chave de recuperação</h1><p>Conta: ${esc(syncState().email)} · ${new Date().toLocaleDateString('pt-PT')}</p><p style="font:600 22px/1.6 ui-monospace,monospace;letter-spacing:.06em;border:2px solid #000;padding:18px;border-radius:10px">${esc(codigo)}</p><p>Guarda num sítio seguro. Abre os teus dados se mudares a palavra-passe.</p><script>print()<\/script>`);
      w.document.close();
    }
    else if (act === 'trocar') { mode = mode === 'criar' ? 'entrar' : 'criar'; msg = ''; paint(); }
    else if (act === 'agora') syncNow();
    else if (act === 'push') {
      pushBusy = true; pushMsg = ''; paint();
      try {
        if (pushOn()) { await disablePush(); pushMsg = '✓ Avisos desligados neste aparelho.'; }
        else { await enablePush(); pushMsg = '✓ Pronto. Os avisos chegam mesmo com a app fechada.'; }
      } catch (err) { pushMsg = err.message || 'Não foi possível ligar os avisos.'; }
      pushBusy = false; paint();
    }
    else if (act === 'push-liga') {
      const feito = religaPush(); pushBusy = true; pushMsg = ''; paint();
      pushMsg = await feito.then(() => '✓ Pronto. Os avisos já chegam a este aparelho.', (err) => err.message);
      pushBusy = false; paint();
    }
    else if (act === 'sair') {
      if (confirm('Sair da conta neste aparelho? Os dados ficam aqui; só deixam de sincronizar.')) await signOut();
    }
  };
  dlg.onsubmit = async (e) => {
    e.preventDefault();
    if (e.target.id === 'rec-form' || e.target.id === 'rec-form2') {
      const f = new FormData(e.target); const btn = e.target.querySelector('[type=submit]');
      btn.disabled = true; btn.textContent = e.target.id === 'rec-form' ? 'A criar…' : 'A abrir…';
      try {
        if (e.target.id === 'rec-form') { codigo = await criarRecuperacao(String(f.get('password'))); recEm = new Date().toISOString(); vista = 'rec-ver'; recMsg = ''; }
        else { const n = await recuperar(String(f.get('codigo')), (k) => { btn.textContent = `A abrir… ${k}`; }); vista = 'rec-usar'; recMsg = `✓ Pronto: ${n} itens abertos e cifrados com a palavra-passe nova.`; }
      } catch (err) { recMsg = err.message; }
      paint(); return;
    }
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
  dlg.onclose = () => { if (unsub) unsub(); vista = ''; codigo = ''; };
  unsub = onSyncState((st) => { if (vista) return; if (st.signedIn || !dlg.querySelector('#sync-form')) paint(st); });
  paint();
  dlg.showModal();
}
