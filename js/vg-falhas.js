// Angel: as frases que ela não percebeu. Ficam só neste aparelho, cifradas: não vão para a conta, nem para as cópias, nem para a rede.
// A pessoa vê a lista, escolhe as que quer mandar corrigir e copia-as. Nada sai sem ela o fazer.
import { caixa } from './cofre-caixa.js';
import { fechaPessoal, abrePessoal } from './segredo.js';
import { semAc } from './vg-filmes.js';
import { eCrise } from './gold-regras.js';

const K = 'falhas', MAX = 60, VALE = 3 * 60e3;
const chave = (s) => semAc(s).replace(/[^a-z0-9]+/g, ' ').trim();
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const SEGREDO = /\b(pin|passwords?|palavras? (?:passe|chave)|senhas?|codigos?|cvv|cvc)\b/;

let fila = Promise.resolve(); // uma mudança de cada vez, para duas frases seguidas não se perderem
/** [{id, t, em, n: vezes, r: o que ela respondeu, foi: quando foi copiada}], a mais recente primeiro. */
export async function falhas() { const v = await caixa.le('kv', K).catch(() => null); if (!v) return []; try { return await abrePessoal(K, v); } catch (e) { return []; } }
const muda = (fn) => (fila = fila.catch(() => {}).then(async () => { const l = fn(await falhas()); await caixa.poe('kv', K, await fechaPessoal(K, l.slice(0, MAX))); return l; }));
export const tiraFalhas = (ids) => muda((l) => l.filter((x) => !ids.includes(x.id)));
export const marcaFalhas = (ids) => muda((l) => l.map((x) => (ids.includes(x.id) ? { ...x, foi: Date.now() } : x)));

/** Junta uma frase à lista. Códigos e pedidos de ajuda nunca ficam escritos. */
export async function juntaFalha(t, r = '') {
  t = String(t || '').trim().slice(0, 300); const n = chave(t); if (n.length < 3 || SEGREDO.test(n) && /\d/.test(n) || eCrise(t)) return false;
  await muda((l) => { const ja = l.find((x) => chave(x.t) === n); return [{ id: ja?.id || uid(), t, em: Date.now(), n: (ja?.n || 0) + 1, r: String(r).slice(0, 200) }, ...l.filter((x) => x !== ja)]; }); return true;
}

// ---------- por voz ----------
const NAOERA = /^(?:nao|desculpa|espera|angel| )*(?:nao (?:era|foi|e) (?:nada )?(?:isso|isto|assim)(?: (?:o )?que (?:eu )?(?:te )?(?:disse|queria|pedi|perguntei|quero|quis dizer))?|nao (?:foi|era|e) (?:nada )?(?:o )?que (?:eu )?(?:te )?(?:disse|queria|pedi|perguntei|quero|quis dizer)|nao (?:me )?(?:percebeste|entendeste)(?: nada| bem| o que (?:eu )?(?:te )?(?:disse|pedi|perguntei))?|(?:percebeste|entendeste)(?: me)? mal|(?:a )?(?:tua )?resposta (?:esta |e )?errada|(?:isso )?(?:esta|ta) (?:mal|errado)|erraste|enganaste te)$/;
const VER = /^(?:(?:mostra|diz|abre|ver|le|lista)(?: me)? )?(?:(?:a )?(?:tua |minha )?(?:lista (?:do|das|de) )?)?(?:o que (?:e que )?(?:tu )?nao (?:me )?(?:percebeste|entendeste|percebes|entendes)|(?:as )?(?:frases|coisas|perguntas) (?:em )?que (?:tu )?(?:nao (?:percebeste|entendeste|soubeste)|falhaste|erraste)|(?:as )?tuas falhas|(?:as )?frases por perceber|onde falhaste|em que falhaste)$/;
const MARCOU = /^(?:marquei na agenda|ficou na agenda|feito tarefa)\b/, FEZ = /^(?:fiz|juntei|registei|apaguei|mudei|passei|fica guardado|esta feito|guardei|tirei)\b/;
let ult = null; // {t, r, em}: a última frase e o que ela respondeu
export const lembraFrase = (t, r) => { ult = { t, r: r?.text || '', em: Date.now() }; };

/** «Não era isso» junta a frase anterior à lista; «o que não percebeste» abre-a. Senão, null. */
export async function falaFalhas(o) {
  const n = chave(o);
  if (VER.test(n)) { const l = await falhas(); return l.length ? { text: `Tenho ${l.length === 1 ? 'uma frase que não percebi' : `${l.length} frases que não percebi`}. Escolhe as que queres mandar corrigir.`, go: null, painel: abreFalhas } : { text: 'A lista está vazia. Quando eu não perceber uma frase, ela fica lá. Se eu responder ao lado, diz «não era isso».', go: null }; }
  if (!ult || Date.now() - ult.em > VALE || !NAOERA.test(n)) return null;
  const u = ult; ult = null; const pos = await juntaFalha(u.t, u.r);
  return { text: `Desculpa.${pos ? ' Guardei a frase na lista das que não percebi.' : ''}${MARCOU.test(chave(u.r)) ? ' Para apagar o que marquei, diz «apaga isso».' : FEZ.test(chave(u.r)) ? ' Para desfazer o que fiz, diz «anula».' : ' Diz-me outra vez, com outras palavras.'}`, go: null };
}

// ---------- a lista ----------
const dia = (t) => new Date(t).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' });
/** O texto que a pessoa copia: só as frases escolhidas, e o que a Angel respondeu quando respondeu ao lado. */
export const textoFalhas = (l) => `Frases que a Angel não percebeu:\n${l.map((x, i) => `${i + 1}. «${x.t}»${x.r ? `\n   Ela respondeu: ${x.r}` : ''}`).join('\n')}`;
export async function abreFalhas() {
  document.querySelector('.vf')?.remove(); let l = await falhas(); const sim = new Set();
  const d = document.createElement('dialog'); d.className = 'vf'; d.setAttribute('aria-labelledby', 'vf-t'); document.body.append(d);
  const diz = (t) => { d.querySelector('.vf-diz').textContent = t; };
  const pinta = () => {
    d.innerHTML = `<div class="vf-cima"><h2 id="vf-t">O que a Angel não percebeu</h2><button type="button" class="icon-btn" data-v="fecha" aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <p class="hint">Só está neste aparelho. Escolhe as que queres corrigir, copia e cola na conversa com o Claude.</p>
      ${l.length ? `<ul class="vf-l">${l.map((x) => `<li><label><input type="checkbox" data-id="${x.id}"${sim.has(x.id) ? ' checked' : ''}><span><b>${esc(x.t)}</b>${x.r ? `<small>Respondi: ${esc(x.r)}</small>` : ''}<small>${dia(x.em)}${x.n > 1 ? `, ${x.n} vezes` : ''}${x.foi ? `. Copiada a ${dia(x.foi)}` : ''}</small></span></label><button type="button" class="icon-btn" data-tira="${x.id}" aria-label="Apagar: ${esc(x.t)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button></li>`).join('')}</ul>
      <div class="vf-b"><button type="button" class="btn ghost" data-v="todas">${sim.size === l.length ? 'Tirar todas' : 'Escolher todas'}</button><button type="button" class="btn" data-v="copia"${sim.size ? '' : ' disabled'}>${sim.size > 1 ? `Copiar as ${sim.size}` : 'Copiar'}</button></div>` : '<p class="vf-0">A lista está vazia.</p>'}
      <p class="vf-diz" role="status"></p>`;
  };
  d.addEventListener('change', (e) => { const i = e.target.dataset.id; if (!i) return; if (e.target.checked) sim.add(i); else sim.delete(i); pinta(); d.querySelector(`[data-id="${i}"]`)?.focus(); });
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tira) { const x = l.find((y) => y.id === b.dataset.tira); sim.delete(x.id); await tiraFalhas([x.id]); l = await falhas(); pinta(); diz('Apagada.'); (d.querySelector('[data-tira]') || d.querySelector('[data-v=fecha]')).focus(); return; }
    if (b.dataset.v === 'fecha') d.close();
    if (b.dataset.v === 'todas') { const tudo = sim.size === l.length; sim.clear(); if (!tudo) l.forEach((x) => sim.add(x.id)); pinta(); d.querySelector('[data-v=todas]').focus(); }
    if (b.dataset.v === 'copia') {
      const xs = l.filter((x) => sim.has(x.id));
      try { await navigator.clipboard.writeText(textoFalhas(xs)); } catch (er) { diz('Não consegui copiar.'); return; }
      await marcaFalhas([...sim]); l = await falhas(); sim.clear(); pinta(); diz(xs.length === 1 ? 'Copiada. Agora cola-a na conversa.' : 'Copiadas. Agora cola-as na conversa.');
    }
  });
  d.addEventListener('close', () => d.remove()); pinta(); d.showModal();
}
