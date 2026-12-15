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

function watch(r) {
  if (r.waiting && navigator.serviceWorker.controller) banner(true);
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
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then((r) => {
    reg = r; watch(r);
    // Procura versões novas ao abrir, ao voltar à app e de 30 em 30 minutos.
    setInterval(() => r.update().catch(() => {}), 30 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) reload(); });
}
