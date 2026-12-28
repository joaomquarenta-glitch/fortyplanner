// A aula guiada, em ecrã inteiro: o vídeo mostra uma pessoa a fazer, e o treinador conta as repetições e marca a respiração com voz, som e vibração.
import { EX } from './pilates-dados.js';
import { MOV, guiao } from './pilates-mov.js';
import { VID, criaVideo, ligacao } from './pilates-video.js';
import { diz, cala, vozOn, poeVoz, temVoz } from './pilates-voz.js';
import { SONS, tocar, parar, volume, aTocar, sino, tom } from './sons.js';
import { vibra, vibraOn } from './toque.js';

const svg = (d) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"></path></svg>`;
const IC = { x: 'M6 6l12 12 M18 6L6 18', play: 'M8 5l11 7-11 7z', pausa: 'M8 5v14 M16 5v14', ante: 'M18 6l-8 6 8 6z M6 6v12', prox: 'M6 6l8 6-8 6z M18 6v12', som: 'M4 9v6h4l5 4V5L8 9z M16.5 9a4 4 0 0 1 0 6 M19 6.5a8 8 0 0 1 0 11', voz: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z M6 11a6 6 0 0 0 12 0 M12 17v4' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mmss = (s) => Math.floor(Math.max(0, s) / 60) + ':' + String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0');
let fecha = null;
export const aulaAberta = () => !!fecha;
export const fechaAula = () => fecha?.();

/** O compasso da aula: diz em que segundo e em que passo do exercício se vai. O vídeo mostra o movimento, isto marca o ritmo. */
function compasso(aoPasso) {
  let pr = null, t = 0, anda = false, ult = 0, ant = -1;
  const bate = () => { const agora = performance.now(), dt = Math.min(.5, (agora - ult) / 1000); ult = agora; if (!pr || !anda) return; t += dt; const x = t % pr.dur; let n = pr.passos.length - 1; while (n > 0 && pr.passos[n].t0 > x) n--; if (n !== ant) { ant = n; aoPasso(n, pr.passos[n]); } };
  const r = setInterval(bate, 40);
  return { get pr() { return pr; }, exercicio(id) { pr = guiao(id); t = 0; ant = -1; }, anda(v) { anda = v; ult = performance.now(); }, irPara(s) { if (s === 0) ant = -1; t = s; }, segundo: () => t, destroi() { clearInterval(r); } };
}

/** aula: [{ id, reps, series }]. Resolve com { completa, seg, feitos: [ids] } quando se sai. */
export function abreAula(aula, { titulo = 'A tua aula' } = {}) {
  if (fecha) return Promise.resolve(null);
  return new Promise((resolve) => {
    const total = aula.reduce((s, a) => s + a.seg, 0); let i = 0, serie = 1, rep = 1, lado = 1, fase = 'prepara', pausa = false, ritmo = null, video = null, fora = false, luz = null, inicio = 0, conta = 0, relogio = 0, passo = false, seg = 0, desde = 0, tons = localStorage.getItem('fp-pil-tons') !== '0', som = localStorage.getItem('fp-pil-som') || '', soou = '', dorme = 0;
    const antes = new Set(aTocar().map(([id]) => id)), feitos = new Set();
    const ov = document.createElement('div'); ov.className = 'pl-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', titulo);
    ov.innerHTML = `<div class="pl-ceu" aria-hidden="true"><i></i><i></i><i></i></div><div class="pl-tela"><div class="pl-ecra"></div><p class="pl-cred"></p></div>
      <header class="pl-cima"><button class="pl-b" data-p="sai" aria-label="Sair da aula">${svg(IC.x)}</button><div class="pl-trilho" aria-hidden="true">${aula.map((a) => `<i style="flex:${a.seg}"><b></b></i>`).join('')}</div><span class="pl-t" aria-label="Tempo que falta"></span></header>
      <div class="pl-painel"><div class="pl-nome"><p class="pl-lado"></p><h2></h2></div>
        <div class="pl-meio"><div class="pl-resp" aria-hidden="true"><i></i><b></b></div><div class="pl-conta"><b></b><span></span></div></div>
        <p class="pl-diz" aria-live="polite"></p>
        <div class="pl-cmd"><button class="pl-b" data-p="voz" aria-label="Voz do treinador">${svg(IC.voz)}</button><button class="pl-b" data-p="ante" aria-label="Exercício anterior">${svg(IC.ante)}</button><button class="pl-b grande" data-p="pausa"></button><button class="pl-b" data-p="prox" aria-label="Exercício seguinte">${svg(IC.prox)}</button><button class="pl-b" data-p="som" aria-label="Voz e sons" aria-expanded="false">${svg(IC.som)}</button></div></div>
      <div class="pl-sons" hidden><h3>Voz e sons</h3><div class="pl-op"></div><p>Som de fundo</p><div class="pl-amb"></div><label class="pl-vol"><span>Volume</span><input type="range" min="0" max="1" step="0.01" value="${localStorage.getItem('fp-pil-vol') || .35}"></label><button class="btn small" data-p="fechasom">Fechar</button></div>`;
    const $ = (s) => ov.querySelector(s), E = () => EX[aula[i].id], M = () => MOV[aula[i].id], vol = () => Number($('.pl-vol input').value);
    const legenda = (t) => { const e = $('.pl-diz'); if (e.textContent === t) return; e.classList.remove('ve'); e.textContent = t; void e.offsetWidth; e.classList.add('ve'); };

    const botaoVoz = () => { const b = $('[data-p=voz]'), v = vozOn() && temVoz(); b.setAttribute('aria-pressed', v); b.classList.toggle('nao', !v); };
    function pintaSons() {
      botaoVoz();
      const op = [['voz', 'Voz do treinador', vozOn() && temVoz()], ['tons', 'Tom da respiração', tons], ['vibra', 'Vibração', vibraOn()]];
      $('.pl-op').innerHTML = op.map(([k, n, v]) => `<button class="pl-ch${v ? ' on' : ''}" aria-pressed="${v}" data-op="${k}">${n}</button>`).join('') + (temVoz() ? '' : '<small>Este aparelho não tem uma voz em português de Portugal. As frases aparecem escritas.</small>');
      $('.pl-amb').innerHTML = [['', 'Nenhum'], ...SONS].map(([k, n]) => `<button class="pl-ch${som === k ? ' on' : ''}" aria-pressed="${som === k}" data-amb="${k}">${esc(n)}</button>`).join('');
    }
    const toca = () => { if (soou && soou !== som) parar(soou); if (som && !antes.has(som)) { try { tocar(som, vol()); soou = som; } catch (e) { /* sem som */ } } else if (som) soou = ''; };
    const botao = () => { const b = $('[data-p=pausa]'); b.innerHTML = svg(pausa ? IC.play : IC.pausa); b.setAttribute('aria-label', pausa ? 'Continuar' : 'Pausa'); ov.classList.toggle('parado', pausa); };

    function pinta() {
      const a = aula[i], m = M(); $('.pl-nome h2').textContent = E().nome;
      $('.pl-lado').textContent = fase === 'prepara' ? `Exercício ${i + 1} de ${aula.length}` : [a.series > 1 ? `Série ${serie} de ${a.series}` : `Exercício ${i + 1} de ${aula.length}`, m.lados === 'troca' ? (lado === 1 ? 'primeiro lado' : 'segundo lado') : m.lados ? 'os dois lados' : ''].filter(Boolean).join(' · ');
      const c = $('.pl-conta'); c.querySelector('b').textContent = fase === 'prepara' ? Math.max(1, Math.ceil(conta)) : rep; c.querySelector('span').textContent = fase === 'prepara' ? 'a começar' : `de ${a.reps}`;
      ov.querySelectorAll('.pl-trilho b').forEach((b, k) => { b.style.transform = `scaleX(${k < i ? 1 : k > i ? 0 : fase === 'prepara' ? 0 : fracao()})`; });
      const falta = aula.slice(i + 1).reduce((s, x) => s + x.seg, 0) + a.seg * (1 - (fase === 'prepara' ? 0 : fracao())); $('.pl-t').textContent = mmss(falta);
    }
    const voltas = () => aula[i].series * (M().lados === 'troca' ? 2 : 1); const fracao = () => { const a = aula[i], v = (serie - 1) * (M().lados === 'troca' ? 2 : 1) + (lado - 1); return Math.min(1, (v + (rep - 1) / a.reps) / voltas()); };

    // ---------- o guião ----------
    async function prepara(frase) {
      fase = 'prepara'; rep = 1; conta = 8; ritmo.exercicio(aula[i].id); respira('', 0); ultR = ''; mostraVideo();
      ritmo.anda(true); legenda(frase || E().porque); pinta(); const eu = [i, serie, lado].join(); const falou = diz(frase || `${E().nome}. ${E().porque}`);
      falou.then(() => { if ([i, serie, lado].join() === eu && fase === 'prepara' && !fora) conta = Math.min(conta, 3.2); });
      if (vozOn() && temVoz()) conta = 14;
    }
    function comeca() { fase = 'faz'; rep = 1; ritmo.irPara(0); ritmo.anda(true); vibra('toque'); if (som || tons) sino(.10); pinta(); }
    function respira(tipo, d) { const r = $('.pl-resp'); r.style.setProperty('--d', d + 's'); r.className = 'pl-resp ' + tipo; r.querySelector('b').textContent = tipo === 'in' ? 'Inspira' : tipo === 'ex' ? 'Expira' : ''; }
    let ultR = '';
    function mostraVideo() {
      const id = aula[i].id, v = VID[id]; if (video) video.troca(id); else video = criaVideo($('.pl-ecra'), id); video.anda(!pausa);
      $('.pl-cred').innerHTML = `${v[4] ? esc(v[4]) + ' ' : ''}Vídeo: <a href="${ligacao(id)}" target="_blank" rel="noopener">${esc(v[3])}, no YouTube</a>`;
    }
    function aoPasso(n, k) {
      if (!k || fora) return; const pr = ritmo.pr; const d = k.d + k.h;
      if (fase !== 'faz') { if (k.r) respira(k.r, k.d); return; }
      if (k.r !== ultR || d > 1.5) { let dd = d; for (let j = n + 1; j < pr.passos.length && pr.passos[j].r === k.r && d < 1.5; j++) dd += pr.passos[j].d + pr.passos[j].h; respira(k.r, d > 1.5 ? k.d : dd); if (tons && k.r) tom(k.r === 'in' ? 'in' : 'out', Math.min(6, d > 1.5 ? k.d : dd)); vibra(k.r === 'in' ? 10 : [8, 60, 8]); }
      ultR = k.r;
      if (k.t) { legenda(k.t); if (rep <= 2 && !(k.lado === 2 && rep > 1)) diz(k.t, { cabe: d }); else if (rep === aula[i].reps && n === 0 && aula[i].reps > 2) diz('Última.'); else if (d > 1.8) diz(k.r === 'in' ? 'Inspira' : 'Expira', { cabe: d }); }
    }
    function fimDaVolta() {
      const a = aula[i]; if (M().lados === 'troca' && lado === 1) { lado = 2; vibra('feito'); prepara('Muito bem. Agora vira-te e faz o outro lado.'); return; }
      if (serie < a.series) { serie++; lado = 1; vibra('feito'); prepara('Boa. Descansa um pouco. Vem aí mais uma série.'); return; }
      feitos.add(a.id); vibra('feito'); if (i < aula.length - 1) vai(i + 1); else sai(feitos.size >= aula.length * .7);
    }
    function vai(n) { if (n < 0 || n >= aula.length) return; i = n; serie = 1; lado = 1; ultR = ''; prepara(); }
    function bate() {
      const agora = performance.now(), dt = Math.min(.5, (agora - relogio) / 1000); relogio = agora; if (pausa || fora || document.hidden) return; seg += dt;
      if (fase === 'prepara') { conta -= dt; if (conta <= 0) comeca(); else pinta(); return; }
      const dur = ritmo.pr.dur, r = Math.floor((ritmo.segundo() + .02) / dur) + 1; if (r > aula[i].reps) { fimDaVolta(); return; } if (r !== rep) { rep = r; vibra('leve'); } pinta();
    }
    function para(v) { pausa = v; ritmo.anda(!v); video?.anda(!v); if (v) cala(); if (soou) volume(soou, v ? vol() * .35 : vol()); botao(); mostra(); }

    // ---------- janela ----------
    const mostra = () => { ov.classList.remove('so'); clearTimeout(dorme); if (!pausa) dorme = setTimeout(() => { if ($('.pl-sons').hidden && !ov.querySelector(':focus-visible')) ov.classList.add('so'); }, 6000); };
    const acende = async () => { try { if (!document.hidden && !fora) { luz = await navigator.wakeLock?.request('screen'); if (fora) luz?.release(); } } catch (e) { /* sem isto, o ecrã apaga-se como de costume */ } };
    const onVe = () => { if (document.hidden) { if (!pausa) para(true); } else acende(); }, onFs = () => { if (!document.fullscreenElement) tentaSair(); }, onVolta = () => { passo = false; tentaSair(); };
    const onTecla = (e) => { if (e.key === 'Escape') { e.preventDefault(); if (!$('.pl-sons').hidden) sons(false); else tentaSair(); } else if (e.key === ' ' && !e.target.closest('button,input')) { e.preventDefault(); para(!pausa); }
      else if (e.key === 'Tab') { const f = [...ov.querySelectorAll('button,input')].filter((b) => b.offsetParent), n = f.indexOf(document.activeElement); e.preventDefault(); f[(n + (e.shiftKey ? f.length - 1 : 1)) % f.length]?.focus(); } mostra(); };
    const sons = (v) => { $('.pl-sons').hidden = !v; $('[data-p=som]').setAttribute('aria-expanded', v); if (v) { pintaSons(); $('.pl-sons button').focus({ preventScroll: true }); } mostra(); };
    // Sair a meio pergunta uma vez, para um toque sem querer não deitar a aula fora.
    let quer = 0; function tentaSair() { if (fora) return; if (seg < 20 || Date.now() - quer < 6000) { sai(false); return; } quer = Date.now(); para(true); legenda('Toca outra vez na cruz para sair. O que já fizeste fica guardado.'); if (!document.fullscreenElement && !passo) { history.pushState({ aula: 1 }, ''); passo = true; } }
    function sai(completa) {
      if (fora) return; fora = true; fecha = null; clearInterval(inicio); ritmo.destroi(); video?.anda(false); clearTimeout(dorme); cala(); luz?.release?.().catch(() => {}); if (soou) parar(soou, 2);
      document.removeEventListener('visibilitychange', onVe); document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('keydown', onTecla, true); removeEventListener('popstate', onVolta); removeEventListener('hashchange', muda);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); if (passo) history.back(); if (completa) { sino(.25); vibra('feito'); }
      document.body.classList.remove('rx-on'); ov.classList.add('sai'); setTimeout(() => { video?.destroi(); ov.remove(); }, 420); document.dispatchEvent(new Event('fp-janela')); resolve({ completa: !!completa, seg: Math.round(seg), feitos: [...feitos], total });
    }
    const muda = () => sai(false);
    fecha = () => sai(false);
    ov.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) { if (e.target.closest('.pl-sons')) return; if (!$('.pl-sons').hidden) sons(false); mostra(); return; } const p = b.dataset.p; mostra();
      if (p === 'sai') tentaSair(); else if (p === 'pausa') para(!pausa); else if (p === 'ante') { if (pausa) para(false); vai(Math.max(0, fase === 'prepara' ? i - 1 : i)); } else if (p === 'prox') { if (pausa) para(false); if (i < aula.length - 1) vai(i + 1); else sai(feitos.size >= aula.length * .7); }
      else if (p === 'voz') { if (!temVoz()) { sons(true); return; } poeVoz(!vozOn()); botaoVoz(); if (vozOn()) diz('Estou aqui.'); } else if (p === 'som') sons($('.pl-sons').hidden); else if (p === 'fechasom') sons(false);
      else if (b.dataset.op) { if (b.dataset.op === 'voz') { poeVoz(!vozOn()); if (vozOn()) diz('Estou aqui.'); } if (b.dataset.op === 'tons') { tons = !tons; localStorage.setItem('fp-pil-tons', tons ? '1' : '0'); } if (b.dataset.op === 'vibra') { localStorage.setItem('fp-vibra', vibraOn() ? '0' : '1'); vibra('toque'); } pintaSons(); }
      else if ('amb' in b.dataset) { som = b.dataset.amb; localStorage.setItem('fp-pil-som', som); if (!som && soou) { parar(soou); soou = ''; } toca(); pintaSons(); }
    });
    ov.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') mostra(); });
    $('.pl-vol input').addEventListener('input', () => { localStorage.setItem('fp-pil-vol', vol()); if (soou) volume(soou, vol()); });
    document.body.append(ov); document.body.classList.add('rx-on'); document.dispatchEvent(new Event('fp-janela')); botao(); $('[data-p=pausa]').focus({ preventScroll: true });
    document.addEventListener('visibilitychange', onVe); document.addEventListener('keydown', onTecla, true); addEventListener('hashchange', muda); acende(); toca();
    const semFs = () => { if (fora) return; history.pushState({ aula: 1 }, ''); passo = true; addEventListener('popstate', onVolta); };
    const pede = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); if (pede) pede.then(() => { if (fora) document.exitFullscreen().catch(() => {}); else { document.addEventListener('fullscreenchange', onFs); addEventListener('popstate', onVolta); } }).catch(semFs); else semFs();
    ov.pl = { estado: () => ({ i, serie, rep, lado, fase, conta, pausa }), salta: (s) => { if (fase === 'prepara') conta = 0; else ritmo.irPara(ritmo.segundo() + s); } };
    ritmo = compasso(aoPasso); botaoVoz(); ov.classList.add('pronto'); relogio = performance.now(); inicio = setInterval(bate, 100); vai(0); mostra();
  });
}
