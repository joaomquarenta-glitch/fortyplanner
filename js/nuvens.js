// Tema «Nuvens»: pausa do céu quando ninguém mexe na app. A entrada dos cartões está em fluidez.js.
// O céu e as nuvens são só CSS e imagens (img/nuvem-*.webp, feitas por tools/nuvens.py).
import { animOn } from './toque.js';

const raiz = document.documentElement;
export const marcaAnim = () => raiz.classList.toggle('sem-anim', !animOn());

// O céu para ao fim de 30 s sem tocar na app: poupa a bateria do telemóvel. Volta ao primeiro toque.
export function initNuvens() {
  marcaAnim();
  let t;
  const acorda = () => {
    raiz.classList.remove('nv-pausa');
    clearTimeout(t);
    t = setTimeout(() => raiz.classList.add('nv-pausa'), 30000);
  };
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll'].forEach((e) => addEventListener(e, acorda, { passive: true, capture: true }));
  acorda();
}
