// O ecrã inteiro das salas do OPPO (cinema, câmara e testes do ecrã): abre, prende o teclado, mantém o ecrã aceso e fecha com o botão de voltar.
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('fp-anim') === '0';
// aoTecla(e): devolve true se já tratou da tecla. aoSair corre uma só vez, antes de a janela desaparecer. aoSumir corre depois.
export function abreJanela(ov, { aoTecla, aoSair, aoSumir, aoEntrar, aceso = true } = {}) {
  let fora = false, passo = false, luz = null, quer = aceso;
  const acende = async (s = true) => { quer = s; if (!s) { luz?.release?.().catch(() => {}); return; } try { if (!luz && !document.hidden && !fora) { luz = await navigator.wakeLock?.request('screen'); luz?.addEventListener('release', () => { luz = null; }); if (fora || !quer) luz?.release(); } } catch { /* o ecrã apaga-se como de costume */ } };
  const onTecla = (e) => {
    if (e.key === 'Tab') { const fs = [...ov.querySelectorAll('button:not(:disabled), input, [tabindex="0"]')].filter((x) => x.getClientRects().length), n = fs.indexOf(document.activeElement); e.preventDefault(); fs[(n + (e.shiftKey ? fs.length - 1 : 1)) % fs.length]?.focus(); aoTecla?.(e); return; }
    if (aoTecla?.(e)) { e.preventDefault(); return; } if (e.key === 'Escape') { e.preventDefault(); sai(); }
  };
  const onVe = () => { if (!document.hidden && quer) acende(); }, onFs = () => { if (!document.fullscreenElement) sai(); }, onVolta = () => { passo = false; sai(); };
  function sai() {
    if (fora) return; fora = true; aoSair?.(); luz?.release?.().catch(() => {}); try { screen.orientation?.unlock?.(); } catch { /* roda sozinho */ }
    document.removeEventListener('keydown', onTecla, true); document.removeEventListener('visibilitychange', onVe); document.removeEventListener('fullscreenchange', onFs); removeEventListener('popstate', onVolta); removeEventListener('hashchange', sai);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); if (passo) history.back();
    document.body.classList.remove('op-on'); ov.classList.add('sai'); setTimeout(() => { aoSumir?.(); ov.remove(); }, calmo() ? 0 : 300); document.dispatchEvent(new Event('fp-janela')); antes?.focus?.({ preventScroll: true });
  }
  const antes = document.activeElement; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  document.body.append(ov); document.body.classList.add('op-on'); document.dispatchEvent(new Event('fp-janela'));
  document.addEventListener('keydown', onTecla, true); document.addEventListener('visibilitychange', onVe); addEventListener('hashchange', sai); if (aceso) acende();
  // Sem ecrã inteiro, o botão de voltar do telemóvel fecha a janela em vez de sair da secção.
  const semFs = () => { if (fora) return; history.pushState({ op: 1 }, ''); passo = true; addEventListener('popstate', onVolta); aoEntrar?.(); };
  const p = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); if (p) p.then(() => { if (fora) document.exitFullscreen().catch(() => {}); else { document.addEventListener('fullscreenchange', onFs); aoEntrar?.(); } }).catch(semFs); else semFs();
  ov.querySelector('button')?.focus({ preventScroll: true });
  return { sai, acende, fora: () => fora };
}
