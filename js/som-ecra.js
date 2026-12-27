// Um som de Relaxar em ecrã inteiro. Sai-se quando se quiser (cruz, voltar atrás, Esc) e o som continua.
import { icon } from './icones.js';
import { tocar, parar, volume, aTocar } from './sons.js';

const SO_FOTO = new Set(['tacas', 'trovoada']);
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;
let fecha = null;
export const fechaEcraSom = () => fecha?.();

export function ecraSom(id, nome, aoSair) {
  if (fecha) return;
  const vol = () => aTocar().find(([x]) => x === id)?.[1];
  let v0 = vol() ?? 0.6, fora = false, luz = null, dorme = 0, video = null, lado = '', passo = false;
  const ov = document.createElement('div'); ov.className = 'rx-ov rx-ecra'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', nome);
  ov.innerHTML = `<div class="rx-ecra-f"><img src="img/real/som-${id}.webp" alt=""></div>
    <button class="rx-x" aria-label="Sair do ecrã inteiro">${icon('fechar')}</button>
    <div class="rx-ecra-c"><h2></h2><p></p><div class="rx-ecra-l"><button class="rx-b" data-toca></button><input type="range" min="0" max="1" step="0.01"></div></div>`;
  const $ = (s) => ov.querySelector(s), fundo = $('.rx-ecra-f'), faixa = $('input');
  $('h2').textContent = nome; faixa.setAttribute('aria-label', 'Volume de ' + nome);
  const pinta = () => { const v = vol(), b = $('[data-toca]'); b.innerHTML = icon(v === undefined ? 'play' : 'pausa'); b.setAttribute('aria-label', v === undefined ? 'Tocar' : 'Parar o som'); $('p').textContent = v === undefined ? 'O som está parado.' : 'O som continua quando saíres.'; faixa.value = v0; faixa.style.setProperty('--v', v0); };

  // A imagem do botão aparece logo; a grande e o vídeo entram por cima quando chegam. Ao rodar o telemóvel, troca para o corte ao largo.
  function imagem() {
    const l = innerWidth > innerHeight ? 'l' : 't'; if (l === lado) return; lado = l;
    const velhos = [...fundo.children], nome2 = `img/real/som-${id}-${l}`, i = new Image(); i.alt = '';
    const chega = (el) => { if (fora || lado !== l) return; el.classList.add('ve'); };
    i.className = 'rx-ecra-n'; i.onload = () => { chega(i); setTimeout(() => velhos.forEach((x) => x.remove()), 900); }; i.onerror = () => i.remove(); fundo.append(i); i.src = nome2 + '.webp';
    video = null;
    if (SO_FOTO.has(id)) { if (!calmo()) i.classList.add('lento'); return; }
    if (calmo()) return;
    const v = video = document.createElement('video'); v.muted = v.loop = v.playsInline = v.disablePictureInPicture = true; v.tabIndex = -1; v.className = 'rx-ecra-n';
    v.addEventListener('playing', () => chega(v)); v.addEventListener('error', () => v.remove()); fundo.append(v); v.src = nome2 + '.mp4'; v.play().catch(() => {});
  }
  // Os botões apagam-se sozinhos; um toque volta a mostrá-los.
  const mostra = () => { ov.classList.remove('so'); clearTimeout(dorme); dorme = setTimeout(() => { if (!ov.contains(document.activeElement) || !document.activeElement.matches(':focus-visible')) ov.classList.add('so'); }, 4000); };
  const acende = async () => { try { if (!document.hidden && !fora) { luz = await navigator.wakeLock?.request('screen'); if (fora) luz?.release(); } } catch (e) { /* sem isto, o ecrã apaga-se como de costume */ } };
  const onVe = () => { if (document.hidden) video?.pause(); else { acende(); video?.play().catch(() => {}); } };
  const onFs = () => { if (!document.fullscreenElement) sai(); };
  const onTecla = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); sai(); return; }
    mostra();
    if (e.key === 'Tab') { const f = [$('.rx-x'), $('[data-toca]'), faixa], n = f.indexOf(document.activeElement); e.preventDefault(); f[(n + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); }
  };
  const onVolta = () => { passo = false; sai(); };
  function sai() {
    if (fora) return; fora = true; fecha = null; clearTimeout(dorme); luz?.release?.().catch(() => {});
    document.removeEventListener('visibilitychange', onVe); document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('keydown', onTecla, true); removeEventListener('resize', imagem); removeEventListener('popstate', onVolta); removeEventListener('hashchange', sai); removeEventListener('fp-som-falhou', pinta);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (passo) history.back();
    document.body.classList.remove('rx-on'); ov.classList.add('sai'); setTimeout(() => { video?.pause(); video?.removeAttribute('src'); ov.remove(); }, 400);
    document.dispatchEvent(new Event('fp-janela')); aoSair?.();
  }
  fecha = sai;
  ov.addEventListener('click', (e) => {
    if (e.target.closest('.rx-x')) { sai(); return; }
    if (e.target.closest('[data-toca]')) { if (vol() === undefined) tocar(id, v0); else parar(id); pinta(); mostra(); return; }
    if (e.target.closest('.rx-ecra-l')) { mostra(); return; }
    if (ov.classList.contains('so')) mostra(); else { clearTimeout(dorme); ov.classList.add('so'); }
  });
  ov.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') mostra(); });
  faixa.addEventListener('input', () => { v0 = Number(faixa.value); faixa.style.setProperty('--v', v0); volume(id, v0); mostra(); });
  document.body.append(ov); document.body.classList.add('rx-on'); document.dispatchEvent(new Event('fp-janela'));
  pinta(); imagem(); mostra(); acende(); $('.rx-x').focus({ preventScroll: true });
  document.addEventListener('visibilitychange', onVe); document.addEventListener('keydown', onTecla, true); addEventListener('resize', imagem); addEventListener('hashchange', sai); addEventListener('fp-som-falhou', pinta);
  // Em ecrã inteiro, «voltar atrás» sai dele. Onde não houver, guarda-se um passo para «voltar atrás» fechar só isto.
  const semFs = () => { if (fora) return; history.pushState({ som: id }, ''); passo = true; addEventListener('popstate', onVolta); };
  const pede = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
  if (pede) pede.then(() => { if (fora) document.exitFullscreen().catch(() => {}); else document.addEventListener('fullscreenchange', onFs); }).catch(semFs); else semFs();
}
