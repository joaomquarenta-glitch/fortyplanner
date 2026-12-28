// Os vídeos do Pilates: pessoas reais a fazer cada exercício, no leitor do YouTube (sem cookies). Aqui só estão os endereços.
// Sem som, para se ouvir a voz do treinador em português. Nada se põe por cima do leitor: são as regras do YouTube.
const R = 'Rehab My Patient', CASA = 'https://www.youtube-nocookie.com';
/** exercício: [vídeo, imagem de capa (1 a 3), segundos, canal, o que muda em relação ao que se pede] */
export const VID = {
  respirar: ['SRj425_jark', 1, 38, 'BlueJay Mobile Health'],
  centro: ['Y5nFZiIhrJw', 2, 109, 'Peak Physio'],
  bacia: ['44D6Xc2Fkek', 1, 36, R],
  calcanhar: ['6-anByqnKp8', 3, 59, 'Children’s Hospital Colorado', 'No vídeo a outra perna está esticada. Tu ficas com ela dobrada, que é mais fácil para as costas.'],
  arcos: ['6wjWRsyzECY', 1, 65, R],
  tornozelos: ['KxfFzSOAT7g', 1, 23, 'Michigan Medicine'],
  sentado: ['RJcXIzIgBmI', 1, 30, R],
  omoplatas: ['t_0Hs850ucg', 3, 34, R, 'No vídeo está de pé. Tu fazes sentado, com o mesmo movimento dos braços.'],
  marcha: ['m1dU70p2fVQ', 1, 31, 'Patient Exercises'],
  joelho: ['HB0hHrXwImI', 1, 23, 'The Rotherham NHS Foundation Trust'],
  dobra: ['edIk68IFF9o', 1, 68, R],
  ponte: ['fK_xUE3OKIE', 2, 36, R],
  ostra: ['1ECrWm-3SKo', 1, 43, R],
  lateral: ['g9FtnmsIYgI', 1, 39, 'Baptist Health', 'Tu sobes a perna só até à altura da anca.'],
  deslizar: ['4TxL5Fn0J1Y', 1, 43, R, 'No vídeo a perna sai do chão. Tu deslizas o pé pelo tapete, sem o levantar.'],
  gato: ['c2kKOjpzK14', 1, 41, R, 'No vídeo as costas também descem. Tu voltas só à posição direita.'],
  levantar: ['4uc6Hljwb18', 3, 43, R, 'No vídeo usa as mãos na cadeira. É a versão mais fácil, e podes fazer assim.'],
  bicos: ['cqDMYUaIXvw', 1, 32, R],
  parede: ['cvx06snMQ3A', 2, 31, R],
  ave: ['sznVxQViN-Q', 3, 51, R],
  inseto: ['DdUKPepLsTw', 1, 56, R],
  marchaponte: ['iZSKZ37MUu0', 1, 37, 'BSR Physical Therapy'],
  natacao: ['vm0yrZ7MCm0', 2, 88, R],
  pranchajoelhos: ['UOXuHkBfDhU', 2, 54, R],
  ladojoelhos: ['UurF0EhHFLg', 2, 42, R],
  agachamento: ['LMLz1Z1CFCs', 3, 36, R],
  equilibrio: ['uoYeEli82f8', 1, 41, R],
  cem: ['wsqIcjoekGU', 1, 45, R, 'No vídeo os pés estão no chão. É a versão mais fácil, e podes fazer assim.'],
  circulos: ['6Pqs0glgWzA', 3, 78, R, 'No vídeo o joelho está dobrado. É a versão mais fácil, e podes fazer assim.'],
  estica: ['0EPBsspujDE', 2, 75, R, 'No vídeo o outro pé fica no chão. É a versão mais fácil, e podes fazer assim.'],
  prancha: ['noeBz0JoW-4', 2, 63, R],
  rodar: ['JEDRfMbURRU', 1, 29, R],
  posterior: ['RxEd4pN7CDs', 1, 42, R],
  crianca: ['7zsKsz4uQe4', 2, 65, R],
  isquio: ['pP2CojTFq3k', 3, 47, 'Arthritis Foundation'],
};
export const capa = (id) => `https://i.ytimg.com/vi/${VID[id][0]}/sd${VID[id][1]}.jpg`;
export const ligacao = (id) => `https://www.youtube.com/watch?v=${VID[id][0]}`;
// Muitos abrem e fecham com o logótipo do canal: repete-se só o meio, onde se vê o exercício.
const meio = (id) => { const s = VID[id][2]; return s < 28 ? [2, s - 2] : [5, s - 7]; };

/** Põe o vídeo do exercício dentro de «caixa», a repetir e sem som. */
export function criaVideo(caixa, id, { anda = true, poupa = false } = {}) {
  let vivo = true, pronto = false, falta = 0, quer = anda, vel = 1, lento = 0, perto = true;
  const el = document.createElement('div'); el.className = 'pl-yt'; caixa.append(el);
  const q = (s) => el.querySelector(s), janela = () => q('iframe')?.contentWindow;
  const manda = (func, ...args) => { try { janela()?.postMessage(JSON.stringify({ event: 'command', func, args }), CASA); } catch (e) { /* o leitor ainda não abriu */ } };
  const mostra = () => { clearTimeout(lento); el.classList.remove('sem'); el.classList.add('ve'); };
  const semVideo = () => { if (!vivo) return; el.classList.remove('ve'); el.classList.add('sem'); q('p').textContent = navigator.onLine ? 'Não consegui abrir este vídeo. As explicações continuam aqui.' : 'Estás sem internet. O vídeo volta quando a ligares.'; };
  function abre() {
    pronto = false; clearTimeout(falta); clearTimeout(lento); el.classList.remove('ve', 'sem'); const [de] = meio(id);
    el.innerHTML = `<img src="${capa(id)}" alt="" decoding="async" referrerpolicy="no-referrer"><p role="status"></p>`;
    q('img').addEventListener('error', (e) => { e.target.hidden = true; }); if (!navigator.onLine) { semVideo(); return; }
    const f = document.createElement('iframe'); f.title = 'Vídeo: uma pessoa a fazer o exercício'; f.allow = 'autoplay; encrypted-media; picture-in-picture'; f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.addEventListener('load', () => { try { f.contentWindow.postMessage('{"event":"listening","id":1}', CASA); } catch (e) { /* sem leitor */ } });
    f.src = `${CASA}/embed/${VID[id][0]}?enablejsapi=1&playsinline=1&mute=1&controls=0&disablekb=1&fs=0&rel=0&iv_load_policy=3&hl=pt-PT&start=${de}&autoplay=${quer ? 1 : 0}&origin=${encodeURIComponent(location.origin)}`;
    el.append(f); falta = setTimeout(() => { if (!pronto) semVideo(); }, 12000);
  }
  const ouve = (e) => {
    if (e.origin !== CASA || !vivo || e.source !== janela()) return; let m; try { m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
    if (m.event === 'onError') { clearTimeout(falta); pronto = true; semVideo(); return; }
    if (!pronto) { pronto = true; clearTimeout(falta); lento = setTimeout(mostra, 2500); manda('mute'); if (vel !== 1) manda('setPlaybackRate', vel); if (!quer || !perto) manda('pauseVideo'); }
    const i = m.info; if (!i || typeof i !== 'object') return; const [de, ate] = meio(id), meu = !i.videoData?.video_id || i.videoData.video_id === VID[id][0];
    if (i.playerState === 1) mostra();
    if (i.playerState === 0 && quer) { manda('seekTo', de, true); manda('playVideo'); } else if (meu && i.currentTime >= ate && i.currentTime < VID[id][2] + 2) manda('seekTo', de, true);
  };
  const volta = () => { if (el.classList.contains('sem')) abre(); };
  addEventListener('message', ouve); addEventListener('online', volta);
  // Fora do ecrã o vídeo para, para não gastar bateria nem dados.
  const olho = poupa ? new IntersectionObserver(([x]) => { if (x.isIntersecting === perto) return; perto = x.isIntersecting; if (quer && pronto) manda(perto ? 'playVideo' : 'pauseVideo'); }) : null; olho?.observe(el);
  abre();
  return {
    get id() { return id; }, el,
    anda(v) { quer = v; if (pronto) manda(v && perto ? 'playVideo' : 'pauseVideo'); },
    vel(v) { vel = v; if (pronto) manda('setPlaybackRate', v); },
    /** Muda de exercício no mesmo leitor, para não o abrir de novo. */
    troca(novo) { if (novo === id) return; id = novo; q('img').hidden = false; q('img').src = capa(id); if (!pronto || !el.classList.contains('ve')) { abre(); return; } manda('loadVideoById', VID[id][0], meio(id)[0]); if (!quer) manda('pauseVideo'); },
    /** Leva o leitor para outra caixa sem o vídeo voltar ao princípio, onde o browser deixa. */
    muda(outra) { if (!outra.moveBefore || !el.isConnected) return false; try { outra.moveBefore(el, null); return true; } catch (e) { return false; } },
    /** Põe-no de lado, sem parar, enquanto o ecrã se redesenha. */
    guarda() { let g = document.getElementById('pl-guarda'); if (!g) { g = document.createElement('div'); g.id = 'pl-guarda'; document.body.append(g); } return this.muda(g); },
    destroi() { vivo = false; clearTimeout(falta); clearTimeout(lento); olho?.disconnect(); removeEventListener('message', ouve); removeEventListener('online', volta); el.remove(); },
  };
}
