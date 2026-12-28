// A voz do treinador: português de Portugal, de preferência masculina, para condizer com quem se vê. Sem voz pt-PT, ficam as legendas.
const HOMEM = /duarte|joaquim|crist[oó]v|male\b(?<!female)|masculin|homem|jmn|pmj|-m-/i, MULHER = /raquel|fernanda|h[ée]lia|joana|catarina|in[êe]s|female|feminin|sfs|jfb|-f-/i;
let voz = null, ligada = localStorage.getItem('fp-pil-voz') !== '0', fala = null;
function escolhe() {
  if (!('speechSynthesis' in window)) return null; const xs = speechSynthesis.getVoices().filter((v) => /^pt[-_]PT$/i.test(v.lang)); const n = (v) => { const t = v.name + ' ' + v.voiceURI; return (HOMEM.test(t) ? 4 : 0) - (MULHER.test(t) ? 1 : 0) + (/natural|online|neural|enhanced|premium/i.test(t) ? 3 : 0) + (v.localService ? .5 : 0); };
  return (voz = xs.sort((a, b) => n(b) - n(a))[0] || null);
}
if ('speechSynthesis' in window) { escolhe(); speechSynthesis.addEventListener?.('voiceschanged', escolhe); }
export const temVoz = () => !!(voz || escolhe());
export const vozOn = () => ligada;
export function poeVoz(v) { ligada = v; localStorage.setItem('fp-pil-voz', v ? '1' : '0'); if (!v) cala(); }
export function cala() { fala = null; if ('speechSynthesis' in window) speechSynthesis.cancel(); }
/** Diz uma frase. `cabe`: segundos que há para a dizer (fala um pouco mais depressa, se for preciso). Resolve quando acaba. */
export function diz(texto, { cabe = 0, ritmo = .96 } = {}) {
  return new Promise((ok) => {
    if (!ligada || !texto || !temVoz()) { ok(false); return; }
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(texto); u.voice = voz; u.lang = 'pt-PT'; u.pitch = .96; const precisa = texto.length / 14.5; u.rate = cabe ? Math.min(1.25, Math.max(ritmo, precisa / cabe)) : ritmo;
    fala = u; const fim = () => { clearTimeout(t); if (fala === u) fala = null; ok(true); }; const t = setTimeout(fim, (precisa / u.rate + 4) * 1000); u.onend = u.onerror = fim; speechSynthesis.speak(u);
  });
}
