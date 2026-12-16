// Ler o código de barras (ISBN) de um livro com a câmara ou numa foto, e procurar os dados da edição.
// Usa o BarcodeDetector do browser (Chrome no Android, por exemplo). Onde não existe, deixa escrever o ISBN.
// Os dados vêm do Google Books (bom para edições portuguesas) e, em falta, da Open Library. Grátis e sem conta.

export const canDetect = () => 'BarcodeDetector' in window;

// ISBN-13 (978/979) ou ISBN-10 válido, só dígitos (e X no fim do ISBN-10).
export function cleanIsbn(raw) {
  const s = String(raw || '').toUpperCase().replace(/[^0-9X]/g, '');
  if (s.length === 13 && /^97[89]\d{10}$/.test(s)) {
    const sum = [...s.slice(0, 12)].reduce((a, d, i) => a + Number(d) * (i % 2 ? 3 : 1), 0);
    return (10 - sum % 10) % 10 === Number(s[12]) ? s : null;
  }
  if (s.length === 10 && /^\d{9}[\dX]$/.test(s)) {
    const sum = [...s].reduce((a, d, i) => a + (d === 'X' ? 10 : Number(d)) * (10 - i), 0);
    return sum % 11 === 0 ? s : null;
  }
  return null;
}

let detector = null;
async function getDetector() {
  if (!canDetect()) return null;
  if (detector) return detector;
  try {
    const fmts = await window.BarcodeDetector.getSupportedFormats();
    const want = ['ean_13', 'isbn', 'upc_a', 'ean_8'].filter((f) => fmts.includes(f));
    detector = new window.BarcodeDetector(want.length ? { formats: want } : undefined);
  } catch (e) { detector = null; }
  return detector;
}

async function detectIn(source) {
  const d = await getDetector(); if (!d) return null;
  try {
    const codes = await d.detect(source);
    for (const c of codes) { const i = cleanIsbn(c.rawValue); if (i) return i; }
  } catch (e) { /* imagem ainda não pronta */ }
  return null;
}

// Procura um ISBN numa foto (por exemplo, a contracapa).
export async function isbnFromImage(file) {
  if (!canDetect()) return null;
  try { const bmp = await createImageBitmap(file); const r = await detectIn(bmp); bmp.close?.(); return r; } catch (e) { return null; }
}

// Foto reduzida para guardar como capa (cabe na sincronização).
export function photoToCover(file, max = 600) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

// Dados da edição a partir do ISBN.
export async function lookupIsbn(isbn) {
  const get = (u) => fetch(u).then((r) => r.ok ? r.json() : null).catch(() => null);
  const g = await get('https://www.googleapis.com/books/v1/volumes?q=isbn:' + isbn);
  const v = g && g.items && g.items[0] && g.items[0].volumeInfo;
  if (v) {
    const img = v.imageLinks && (v.imageLinks.thumbnail || v.imageLinks.smallThumbnail);
    return {
      isbn, title: v.title || '', subtitle: v.subtitle || '', author: (v.authors || []).join(', '), pages: v.pageCount || null, lang: v.language || '',
      cover: img ? img.replace(/^http:/, 'https:').replace('&edge=curl', '') : 'https://covers.openlibrary.org/b/isbn/' + isbn + '-L.jpg?default=false', publisher: v.publisher || ''
    };
  }
  const o = await get('https://openlibrary.org/api/books?format=json&jscmd=data&bibkeys=ISBN:' + isbn);
  const b = o && o['ISBN:' + isbn];
  if (b) return { isbn, title: b.title || '', subtitle: b.subtitle || '', author: (b.authors || []).map((a) => a.name).join(', '), pages: b.number_of_pages || null, lang: '', cover: (b.cover && (b.cover.large || b.cover.medium)) || '', publisher: (b.publishers || []).map((p) => p.name).join(', ') };
  return null;
}

// Janela da câmara: mostra a imagem, procura o código e devolve o ISBN (ou null se cancelar).
// Funciona dentro de um <dialog> aberto (fica por cima dele).
export function scanIsbn(host) {
  return new Promise((resolve) => {
    const box = document.createElement('div');
    box.className = 'sc';
    box.innerHTML = `<div class="sc-card" role="group" aria-label="Ler código de barras">
      <div class="sc-view"><video playsinline muted></video><i class="sc-frame" aria-hidden="true"><b></b></i><p class="sc-msg">A ligar a câmara…</p></div>
      <p class="hint sc-hint">Aponta para o código de barras da contracapa (o ISBN, começa por 978).</p>
      <div class="sc-row"><input inputmode="numeric" placeholder="Ou escreve o ISBN" aria-label="ISBN" maxlength="17"><button type="button" class="btn small" data-sc="ok">Procurar</button></div>
      <div class="sc-row end"><button type="button" class="btn ghost small" data-sc="cancel">Cancelar</button></div>
    </div>`;
    host.appendChild(box);
    const video = box.querySelector('video'); const msg = box.querySelector('.sc-msg'); const input = box.querySelector('input');
    let stream = null, done = false, timer = 0;
    const finish = (v) => {
      if (done) return; done = true; clearTimeout(timer);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      box.remove(); resolve(v);
    };
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sc]'); if (!b) return;
      if (b.dataset.sc === 'cancel') finish(null);
      else { const i = cleanIsbn(input.value); if (i) finish(i); else { input.setCustomValidity('ISBN inválido'); input.reportValidity(); } }
    });
    input.addEventListener('input', () => input.setCustomValidity(''));
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); box.querySelector('[data-sc="ok"]').click(); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(null); } });
    (async () => {
      if (!canDetect()) { msg.textContent = 'Este browser não lê códigos de barras. Escreve o ISBN em baixo, ou usa «Foto da capa».'; box.classList.add('no-cam'); input.focus(); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        if (done) { stream.getTracks().forEach((t) => t.stop()); return; }
        video.srcObject = stream; await video.play(); msg.textContent = '';
        const loop = async () => {
          if (done) return;
          if (video.readyState >= 2) { const i = await detectIn(video); if (i) { if (navigator.vibrate) navigator.vibrate(60); box.classList.add('hit'); setTimeout(() => finish(i), 250); return; } }
          timer = setTimeout(loop, 180);
        };
        loop();
      } catch (e) {
        msg.textContent = 'Não consegui abrir a câmara. Dá autorização ao browser ou escreve o ISBN em baixo.'; box.classList.add('no-cam'); input.focus();
      }
    })();
  });
}


