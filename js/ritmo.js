// Desenhar ao ritmo do ecrã. Num ecrã de 120 Hz, o Chrome para Android só chama a página 60 vezes por segundo
// (kThrottleMainFrameTo60Hz, em cc/base/features.cc do Chromium). As animações feitas em CSS não têm esse limite; as que
// desenham num canvas têm. Duas coisas soltam-nas: o relógio vem de um trabalhador, que recebe todas as imagens, e o canvas
// é entregue ao ecrã em separado (transferControlToOffscreen), sem esperar pela página. O desenho continua a ser feito aqui.
const android = navigator.userAgentData?.platform === 'Android' || /Android/.test(navigator.userAgent);
// O trabalhador bate a cada imagem enquanto alguém pedir, sem esperar pela resposta (esperar fazia perder uma em cada duas).
// Nunca há mais de duas batidas por atender: se a página se atrasar, as outras não se acumulam. 0 = acorda, 1 = atendi e quero mais, 2 = atendi.
const TRAB = 'let quer=0,pend=0,anda=0;const f=(t)=>{if(pend<2){pend++;postMessage(performance.timeOrigin+t)}if(--quer>0)requestAnimationFrame(f);else anda=0};onmessage=(e)=>{if(e.data)pend=Math.max(0,pend-1);if(e.data<2){quer=8;if(!anda){anda=1;requestAnimationFrame(f)}}}';
let trab = null, falhou = false, n = 0, vigia = 0, raf = 0, mudo = 0, atende = false; const fila = new Map();

function corre(t) { const l = [...fila.values()]; fila.clear(); for (const f of l) try { f(t); } catch (e) { reportError(e); } if (fila.size) marca(); }
function marca() {
  if (!trab || performance.now() < lento) { raf ||= requestAnimationFrame((t) => { raf = 0; mudo = 0; if (!retido) corre(t); }); return; }
  if (!atende) trab.postMessage(0);
  // Se o trabalhador se calar, a página continua ao ritmo dela.
  if (!vigia) { mudo = 0; vigia = setInterval(() => { if (fila.size && (document.hidden || ++mudo < 4)) return; clearInterval(vigia); vigia = 0; if (fila.size) desiste(); }, 250); }
}
// A página está sempre primeiro. Se a placa gráfica não acompanhar e a página ficar à espera da vez dela (dedos, menus), o desenho
// pára até ela a ter. Se for sempre assim, o aparelho não aguenta este ritmo: segue o da página e volta a tentar mais tarde.
// Num ecrã de 120 Hz a página tem vez a cada 17 ms, por isso isto só entra em aparelhos lentos; um soluço sozinho não conta.
let pag = 0, retido = false, peso = 0, lento = 0, pena = 5000;
function cede() {
  if (!fila.size) return false;
  if (pag) return retido ||= performance.now() - pag > 40;
  pag = performance.now(); requestAnimationFrame((t) => {
    peso = performance.now() - pag > 40 ? peso + 2 : Math.max(0, peso - 1); pag = 0; mudo = 0;
    if (peso >= 8) { peso = 0; lento = performance.now() + pena; pena = Math.min(pena * 2, 80000); }
    if (retido) { retido = false; if (fila.size) corre(t); }
  });
  return false;
}
function desiste() { retido = false; falhou = true; trab?.terminate(); trab = null; if (fila.size) marca(); }
function nasce() {
  if (trab || falhou) return; let u = '';
  try { u = URL.createObjectURL(new Blob([TRAB], { type: 'text/javascript' })); trab = new Worker(u); trab.onmessage = (e) => { mudo = 0; if (performance.now() < lento || cede()) { trab.postMessage(2); return; } atende = true; if (fila.size) corre(e.data - performance.timeOrigin); atende = false; trab?.postMessage(fila.size ? 1 : 2); }; trab.onerror = (e) => { e.preventDefault(); desiste(); }; } catch { falhou = true; } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); }
}
document.addEventListener('visibilitychange', () => { mudo = 0; });

/** Como requestAnimationFrame, mas a cada imagem do ecrã. `sempre` usa o relógio certo também fora do Android (para medir). */
export function pede(f, sempre = false) { if (android || sempre) nasce(); const vazia = !fila.size; fila.set(++n, f); if (vazia) marca(); return n; }
export const larga = (id) => { fila.delete(id); };
/** Onde se deve desenhar: no Android, a tela solta do canvas; nos outros, o próprio canvas. Só se pode pedir uma vez por canvas, antes do getContext. */
export function solta(canvas) { if (!android || !canvas.transferControlToOffscreen) return canvas; try { return canvas.transferControlToOffscreen(); } catch { return canvas; } }
