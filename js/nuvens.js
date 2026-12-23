// Tema «Nuvens»: pausa do céu quando ninguém mexe na app. A entrada dos cartões está em fluidez.js.
// O céu e as nuvens são só CSS e imagens (img/nuvem-*.webp, feitas por tools/nuvens.py).
import { animOn } from './toque.js';

const raiz = document.documentElement;
export const marcaAnim = () => raiz.classList.toggle('sem-anim', !animOn());

// O céu para ao fim de 30 s sem tocar na app: poupa a bateria do telemóvel. Volta ao primeiro toque.
export function initNuvens() {
  marcaAnim(); menuNuvens();
  let t;
  const acorda = () => {
    raiz.classList.remove('nv-pausa');
    clearTimeout(t);
    t = setTimeout(() => raiz.classList.add('nv-pausa'), 30000);
  };
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll'].forEach((e) => addEventListener(e, acorda, { passive: true, capture: true }));
  acorda();
}

// O menu deste tema: o teu perfil em baixo e a paleta ao lado do nome (nos outros temas não se veem).
function menuNuvens() {
  const eu = () => { const a = document.createElement('a'); a.className = 'nv-eu'; a.href = '#/mente'; a.addEventListener('click', () => document.getElementById('settings-sheet').close()); return a; };
  const perfis = [eu(), eu()];
  document.getElementById('pq-open-mob').before(perfis[1]);
  document.getElementById('settings-side').before(perfis[0]);
  const paleta = document.createElement('a'); paleta.className = 'nv-paleta'; paleta.href = '#/personalizar'; paleta.innerHTML = '<i></i><i></i><i></i>'; paleta.title = 'Paleta de cores'; paleta.setAttribute('aria-label', 'Paleta de cores');
  document.querySelector('.side .brand').append(paleta);
  const pinta = async () => {
    if (!(raiz.dataset.theme || '').startsWith('nuvens')) return;
    const r = await (await import('./mente.js')).menteResumo();
    perfis.forEach((a) => {
      a.innerHTML = '<span class="nv-eu-f"></span><span class="nv-eu-t"><b></b><small></small></span>';
      const f = a.querySelector('.nv-eu-f'), n = r.nome || 'O teu perfil';
      if (r.foto) { const i = new Image(); i.alt = ''; i.src = r.foto; f.append(i); } else f.textContent = n[0].toUpperCase();
      a.querySelector('b').textContent = n; a.querySelector('small').textContent = r.pct + '% de ti, guardado';
    });
  };
  pinta(); ['fp-perfil', 'fp-tema', 'fp-sync'].forEach((e) => addEventListener(e, pinta));
}
