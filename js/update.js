// Atualizações da app: aviso automático e botão "Atualizar a app".
let reg = null;
let reloading = false;

function banner(show) {
  let b = document.getElementById('update-banner');
  if (!b) {
    b = document.createElement('div');
    b.id = 'update-banner';
    b.className = 'update-banner card';
    b.setAttribute('role', 'status');
    b.innerHTML = '<span>Há uma versão nova da app.</span><button class="btn small" type="button">Atualizar</button>';
    b.querySelector('button').addEventListener('click', () => applyUpdate());
    document.body.appendChild(b);
  }
  b.classList.toggle('on', show);
}

function reload() { if (!reloading) { reloading = true; location.reload(); } }

// A app acabou de abrir com uma versão nova já guardada: entra sozinha, se ninguém tocou em nada.
// O segundo e meio não é enfeite: pedida logo ao abrir, com ficheiros ainda a chegar, a troca às vezes fica presa.
function entraJa(nova) {
  let tocou = false; const toque = () => { tocou = true; };
  const quais = ['pointerdown', 'keydown', 'input']; quais.forEach((n) => addEventListener(n, toque, { capture: true, passive: true }));
  setTimeout(() => { quais.forEach((n) => removeEventListener(n, toque, { capture: true })); if (!tocou) nova.postMessage('ENTRA_SE_SOZINHA'); }, 1500);
}

// A versão nova chegou já com a app aberta: entra ao mudar de secção, que é quando o ecrã se desenha de novo.
// Só nos dois minutos depois de abrir ou voltar à app, e nunca com texto escrito, código marcado, som, gravação, vídeo ou janela aberta: aí fica o aviso.
const PERTO = 2 * 60 * 1000, A_MEIO = '.foco-pill:not([hidden]), dialog[open], .rx-ov, .ec, .sc, .an-barra, #main[data-ocupado]';
let desde = Date.now(), mexeu = false;
function entraAoMudar() {
  if (!reg?.waiting || !navigator.serviceWorker.controller || mexeu || location.search || Date.now() - desde > PERTO) return;
  // Um instante, para a secção antiga acabar de guardar e os avisos de som e gravação aparecerem.
  setTimeout(() => { if (!mexeu && !document.querySelector(A_MEIO)) reg.waiting?.postMessage('ENTRA_SE_SOZINHA'); }, 200);
}

function watch(r) {
  if (r.waiting && navigator.serviceWorker.controller) {
    banner(true);
    if (!location.search) entraJa(r.waiting); // com ?… na morada há um pedido a meio (atalho, galeria, conta)
  }
  r.addEventListener('updatefound', () => {
    const w = r.installing;
    if (!w) return;
    w.addEventListener('statechange', () => {
      if (w.state === 'installed' && navigator.serviceWorker.controller) banner(true);
    });
  });
}

export async function applyUpdate(setStatus = () => {}) {
  setStatus('A procurar…');
  try {
    if (reg) {
      await reg.update();
      if (reg.installing) await new Promise((res) => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' || w.state === 'redundant') res(); }); });
      if (reg.waiting) { setStatus('A atualizar…'); reg.waiting.postMessage('SKIP_WAITING'); setTimeout(reload, 3000); return; }
    }
    setStatus('A recarregar…');
    reload();
  } catch (e) {
    setStatus('Sem internet. Tenta mais tarde.');
  }
}

export function version() {
  return new Promise((resolve) => {
    const c = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (!c) return resolve('');
    const ch = new MessageChannel();
    const done = (v) => { navigator.serviceWorker.removeEventListener('message', on); resolve(v); };
    const on = (e) => { if (e.data && e.data.version) done(e.data.version); };
    navigator.serviceWorker.addEventListener('message', on);
    c.postMessage('VERSION');
    setTimeout(() => done(''), 1500);
  });
}

export function initUpdates() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  addEventListener('input', () => { mexeu = true; }, { capture: true, passive: true });
  addEventListener('click', (e) => { if (e.target.closest?.('.keypad')) mexeu = true; }, { capture: true, passive: true });
  addEventListener('hashchange', entraAoMudar);
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then((r) => {
    reg = r; watch(r);
    if (navigator.serviceWorker.controller) setTimeout(() => navigator.serviceWorker.controller.postMessage('CONFERE'), 20000);
    // Procura versões novas ao abrir, ao voltar à app e de 30 em 30 minutos.
    setInterval(() => r.update().catch(() => {}), 30 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { desde = Date.now(); r.update().catch(() => {}); } });
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) reload(); });
}
