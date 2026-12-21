// Heróis: ajuda na escrita.
// 1) Revisão no aparelho: regras simples, nada sai daqui.
// 2) Inteligência grátis (função planner-escrita): só com aviso, com o texto à vista e com os nomes escondidos.
import { callFunction, syncState } from './sync.js';
import { esc } from './her-dados.js';

export const MAX = 14000;

// ---------- revisão no aparelho ----------
const BR = [[/\b(estou|está|estás|estão|estava|estavam|estávamos|fiquei|ficou|ficava|andava|andavam|continua|continuava)\s+(\p{L}+(?:ando|endo|indo))(?!\p{L})/giu, 'em português de Portugal: «a» + infinitivo'], [/(?<!\p{L})(ônibus|trem|celular|banheiro|café da manhã|geladeira|legal pra|pra|você|vocês|garoto|garota|time de futebol|aeromoça|fato que|contato|registro)(?!\p{L})/giu, 'palavra mais usada no Brasil']];
const COMUNS = new Set('para como mais muito quando porque então também ainda sempre depois antes onde estava tinha eram havia fazer minha nossa nosso meus minhas dele dela deles delas isso isto aquilo cada todos todas tudo nada sobre entre desde numa pelos pelas outra outro mesmo mesma'.split(' '));
export function revisaoLocal(texto) {
  const out = [];
  const semCit = texto.replace(/«[^»]*»/g, (m) => ' '.repeat(m.length)); // as falas ficam como foram ditas
  (semCit.match(/[^.!?…\n]+[.!?…]*/g) || []).forEach((f) => { const n = (f.match(/\p{L}+/gu) || []).length; if (n > 40) out.push({ tipo: 'Frase comprida', nota: n + ' palavras: experimenta parti-la em duas', onde: f.trim() }); });
  BR.forEach(([rx, nota]) => { for (const m of semCit.matchAll(rx)) out.push({ tipo: 'Confirmar', nota, onde: m[0] }); });
  for (const m of semCit.matchAll(/(?<!\p{L})(\p{L}{2,})\s+\1(?!\p{L})/giu)) out.push({ tipo: 'Palavra repetida', nota: 'duas vezes seguidas', onde: m[0] });
  semCit.split(/\n+/).forEach((par) => {
    const c = {};
    (par.toLowerCase().match(/\p{L}{5,}/gu) || []).forEach((w) => { if (!COMUNS.has(w)) c[w] = (c[w] || 0) + 1; });
    Object.entries(c).filter(([, n]) => n >= 4).forEach(([w, n]) => out.push({ tipo: 'Muito repetida', nota: n + ' vezes no mesmo parágrafo', onde: w }));
  });
  for (const m of texto.matchAll(/\[confirmar:[^\]]*\]/gi)) out.push({ tipo: 'Por confirmar', nota: 'falta esta informação', onde: m[0] });
  return out;
}

// ---------- esconder nomes ----------
// Cada nome da família passa a [Nome1], [Nome2]… antes de sair do aparelho e volta ao lugar na resposta.
export function escondeNomes(livro) {
  const nomes = [...(livro.pais || []).map((p) => p.nome), livro.autor, ...String(livro.nomes || '').split(/[,;\n]/)].map((s) => String(s || '').trim()).filter(Boolean);
  const partes = new Set();
  nomes.forEach((n) => { partes.add(n); n.split(/\s+/).forEach((x) => { if (x.length > 2 && /^\p{Lu}/u.test(x)) partes.add(x); }); });
  const lista = [...partes].sort((a, b) => b.length - a.length);
  const usados = [];
  return {
    tem: lista.length > 0,
    esconde(t) {
      if (!lista.length) return t;
      const rx = new RegExp('(?<![\\p{L}\\p{N}])(' + lista.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')).join('|') + ')(?![\\p{L}\\p{N}])', 'giu');
      return t.replace(rx, (m) => { let i = usados.indexOf(m); if (i < 0) i = usados.push(m) - 1; return `[Nome${i + 1}]`; });
    },
    mostra: (t) => t.replace(/\[\s*nome\s*(\d+)\s*\]/gi, (m, n) => usados[Number(n) - 1] ?? m)
  };
}

// ---------- inteligência grátis ----------
const ERROS = {
  401: 'Para usar esta ajuda, entra primeiro em «Sincronizar aparelhos».', 409: 'Neste momento não há nenhuma inteligência grátis das que não guardam os textos.',
  413: 'O texto é grande demais. Fica só com uma parte e tenta outra vez.', 424: 'A chave guardada no Supabase não foi aceite.', 429: 'A inteligência grátis está cheia neste momento. Tenta daqui a uns minutos.', 503: 'Falta a chave grátis do OpenRouter no Supabase.'
};
const TIT = { rascunho: 'Escrever um rascunho', rever: 'Rever o texto', perguntas: 'Sugerir perguntas' };

// usos: [[nome do botão, (texto) => …], …]
export function abreAjuda({ pedido, material, livro, usos }) {
  const nomes = escondeNomes(livro);
  const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog he-dlg he-ajuda'; d.setAttribute('aria-label', TIT[pedido]);
  let vivo = true;
  const passo1 = (erro = '', texto = nomes.esconde(material), esconder = nomes.tem, outra = false) => {
    d.innerHTML = `<form method="dialog" class="lx-cf"><h2>${TIT[pedido]}</h2>
      <div class="he-aviso"><b>Isto sai do teu aparelho</b><p>O texto abaixo vai para uma inteligência grátis na internet (OpenRouter). A app usa serviços que declaram não guardar os textos nem aprender com eles, e só usa outros se tu escolheres. Se preferires, usa a «Revisão no aparelho», que não envia nada.</p></div>
      ${nomes.tem ? `<label class="he-linha"><input type="checkbox" name="nomes" ${esconder ? 'checked' : ''}><span>Esconder os nomes da família <small>seguem como [Nome1], [Nome2]… e voltam ao lugar na resposta</small></span></label>` : '<p class="hint">Escreve os nomes da família em «Editar a capa» e a app esconde-os antes de enviar.</p>'}
      <label>O que vai ser enviado (podes cortar o que quiseres)<textarea name="t" rows="9">${esc(texto)}</textarea></label>
      <p class="hint he-conta"></p>
      ${erro ? `<p class="sync-msg warn" role="alert">${esc(erro)}</p>` : ''}
      ${outra ? '<label class="he-linha he-outra"><input type="checkbox" name="aberto"><span>Usar outra inteligência grátis <small>costuma estar livre, mas pode guardar o que lhe envias e aprender com isso</small></span></label>' : ''}
      <div class="ig-dlg-actions"><span class="spacer"></span><button type="button" class="btn ghost" data-a="fecha">Cancelar</button><button type="submit" class="btn">Enviar</button></div></form>`;
    const f = d.querySelector('form');
    const conta = () => { const n = f.t.value.trim().length; d.querySelector('.he-conta').textContent = n > MAX ? `Tem ${n.toLocaleString('pt-PT')} letras e o máximo são ${MAX.toLocaleString('pt-PT')}. Corta uma parte.` : ''; f.querySelector('[type=submit]').disabled = !n || n > MAX; };
    f.t.addEventListener('input', conta); conta();
    f.nomes?.addEventListener('change', () => { f.t.value = f.nomes.checked ? nomes.esconde(f.t.value) : nomes.mostra(f.t.value); conta(); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const enviado = f.t.value.trim(), esc1 = !!f.nomes?.checked, aberto = !!f.aberto?.checked;
      if (!syncState().signedIn) { passo1(ERROS[401], enviado, esc1); return; }
      d.innerHTML = '<div class="lx-cf"><h2>A escrever…</h2><div class="sec-loading" aria-busy="true"><span></span><span></span><span></span></div><p class="hint">Pode demorar até minuto e meio. Se fechares, a resposta perde-se.</p><div class="ig-dlg-actions"><span class="spacer"></span><button type="button" class="btn ghost" data-a="fecha">Cancelar</button></div></div>';
      try {
        const r = await callFunction('planner-escrita', { pedido, texto: enviado, aberto });
        if (vivo) passo2(nomes.mostra(r.texto), r.cortado);
      } catch (er) { if (vivo) passo1(ERROS[er.status] || (er.status ? 'A inteligência não respondeu. Tenta outra vez daqui a pouco.' : er.message), enviado, esc1, [409, 429, 502].includes(er.status)); }
    });
  };
  const passo2 = (texto, cortado) => {
    d.innerHTML = `<form method="dialog" class="lx-cf"><h2>${pedido === 'perguntas' ? 'Perguntas sugeridas' : 'Proposta'}</h2>
      <p class="hint">Lê com atenção: a inteligência pode enganar-se ou trocar pormenores.${cortado ? ' A resposta ficou cortada a meio.' : ''}</p>
      <label>Podes mexer antes de usar<textarea name="t" rows="14">${esc(texto)}</textarea></label>
      <div class="ig-dlg-actions he-usos"><button type="button" class="btn ghost" data-a="fecha">Deitar fora</button><span class="spacer"></span>${usos.map(([n], i) => `<button type="button" class="btn${i ? ' ghost' : ''}" data-uso="${i}">${n}</button>`).join('')}</div></form>`;
    d.querySelector('form').addEventListener('submit', (e) => e.preventDefault());
  };
  d.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.a === 'fecha') d.close();
    if (b.dataset.uso) { usos[Number(b.dataset.uso)][1](d.querySelector('textarea').value.trim()); d.close(); }
  });
  d.addEventListener('close', () => { vivo = false; setTimeout(() => d.remove(), 300); });
  document.body.appendChild(d); passo1(); d.showModal();
}
