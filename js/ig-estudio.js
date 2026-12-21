// Instagram · Feed (pré-visualização da grelha + desafio de N dias + equilíbrio de pilares),
// Marca (bio, cores, letras, tom, pilares, CTAs, plataformas) e Banco de ideias.
// Guardado em store 'instagram', chave 'cfg:marca' (tem ':' para não ser lida como publicação).
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export const PLATAFORMAS = [
  ['instagram', 'Instagram', 'Foto, carrossel, reel e story'], ['tiktok', 'TikTok', 'Vídeo curto e story'], ['youtube', 'YouTube', 'Vídeo longo, shorts e comunidade'],
  ['facebook', 'Facebook', 'Foto, carrossel, vídeo e story'], ['linkedin', 'LinkedIn', 'Texto, carrossel (PDF), artigo e newsletter'], ['pinterest', 'Pinterest', 'Pin de imagem e vídeo']
];
const COR_PILAR = ['#0a84ff', '#ff2d92', '#00b3a4', '#7c5cff', '#ff375f'];
export const MARCA_BASE = {
  bio: '', tom: '', letras: '', cores: ['#0a84ff', '#ff2d92', '#111318', '#f4f4f6', '#00b3a4'],
  pilares: [{ nome: 'Ensinar', cor: COR_PILAR[0], topicos: '' }, { nome: 'Inspirar', cor: COR_PILAR[1], topicos: '' }, { nome: 'Bastidores', cor: COR_PILAR[2], topicos: '' }],
  ctas: ['Guarda para veres depois', 'Partilha com quem precisa de ver isto', 'Comenta «EU» se também és assim', 'Segue para mais dicas como esta', 'Envia a um amigo que vai adorar'],
  plataformas: ['instagram'], desafio: null
};
export const marcaDe = (m) => ({ ...MARCA_BASE, ...(m || {}), pilares: (m && m.pilares) || MARCA_BASE.pilares, ctas: (m && m.ctas) || MARCA_BASE.ctas, cores: (m && m.cores) || MARCA_BASE.cores });

// Banco de ideias (escritas de raiz em pt-PT). [categoria, formato, ideia, gancho]
export const BANCO = [
  ['Ensinar', 'Carrossel', '3 erros que cometi quando comecei', 'Ninguém me avisou destes 3 erros…'],
  ['Ensinar', 'Reel', 'Tutorial em 30 segundos de algo que fazes todos os dias', 'Faço isto em 30 segundos. Vê.'],
  ['Ensinar', 'Carrossel', 'Antes e depois com o passo a passo', 'De isto… para isto. Como?'],
  ['Ensinar', 'Carrossel', 'Mitos e verdades do teu tema', 'Acreditavas nisto? É mito.'],
  ['Ensinar', 'Reel', 'A ferramenta que mais uso e porquê', 'Se só pudesse usar uma coisa, era esta.'],
  ['Ensinar', 'Carrossel', 'Guia para principiantes em 5 passos', 'Se estás a começar, guarda isto.'],
  ['Ensinar', 'Foto', 'Uma frase que mudou a tua forma de trabalhar', 'Li isto há anos e nunca mais esqueci.'],
  ['Ensinar', 'Reel', 'O que faria diferente se começasse hoje', 'Se começasse do zero hoje, fazia isto.'],
  ['Ensinar', 'Carrossel', 'Checklist para imprimir e guardar', 'Guarda esta lista. Vais precisar.'],
  ['Ensinar', 'Reel', 'Responde à pergunta que mais te fazem', 'Perguntam-me isto todas as semanas.'],
  ['Ensinar', 'Carrossel', 'Comparação: opção barata contra opção cara', 'Vale mesmo a pena pagar mais?'],
  ['Ensinar', 'Reel', '3 dicas rápidas seguidas, sem paragens', 'Três dicas. Dez segundos cada.'],
  ['Ensinar', 'Carrossel', 'Glossário: palavras do teu tema explicadas', 'Ninguém explica estas palavras. Eu explico.'],
  ['Ensinar', 'Reel', 'O hábito que mais te ajudou este ano', 'Um hábito pequeno, um resultado enorme.'],
  ['Ensinar', 'Carrossel', 'Estudo de caso: como resolvi um problema real', 'Tinha este problema. Fiz isto.'],
  ['Inspirar', 'Reel', 'Um dia na minha vida, do acordar ao deitar', 'Vem passar o dia comigo.'],
  ['Inspirar', 'Foto', 'Uma conquista recente e o que custou', 'Isto parece fácil. Não foi.'],
  ['Inspirar', 'Carrossel', 'Onde estava há um ano e onde estou hoje', 'Há um ano não imaginava isto.'],
  ['Inspirar', 'Reel', 'Lugares de Lisboa que te inspiram', 'Os meus sítios secretos em Lisboa.'],
  ['Inspirar', 'Foto', 'Citação com uma foto tua', 'Lembra-te disto hoje.'],
  ['Inspirar', 'Reel', 'Montagem dos melhores momentos do mês', 'O mês em 15 segundos.'],
  ['Inspirar', 'Carrossel', '5 livros que mudaram a tua forma de pensar', 'Estes livros mudaram-me.'],
  ['Inspirar', 'Reel', 'A rotina da manhã que te põe a andar', 'A minha manhã, sem filtros.'],
  ['Inspirar', 'Foto', 'Objetivos para o próximo mês', 'Digo-o aqui para cumprir.'],
  ['Inspirar', 'Reel', 'Uma coisa que tinha medo de fazer e fiz', 'Tinha medo disto. Fiz na mesma.'],
  ['Inspirar', 'Carrossel', 'Lições que aprendi com uma pessoa importante', 'A pessoa que mais me ensinou.'],
  ['Inspirar', 'Reel', 'Pôr do sol + uma reflexão curta', 'Acabo sempre o dia assim.'],
  ['Inspirar', 'Foto', 'Uma memória antiga e a história por trás', 'Esta foto tem uma história.'],
  ['Inspirar', 'Reel', 'Transformação de um espaço (casa, secretária)', 'Mudei tudo neste canto.'],
  ['Inspirar', 'Carrossel', 'Pequenas vitórias da semana', 'Ninguém celebra isto. Eu celebro.'],
  ['Bastidores', 'Reel', 'Como gravo os meus vídeos (o equipamento real)', 'Isto é tudo o que uso para gravar.'],
  ['Bastidores', 'Story', 'Sondagem: qual destas duas opções?', 'Ajuda-me a escolher.'],
  ['Bastidores', 'Reel', 'Erros de gravação (bloopers)', 'O que não vês nos meus vídeos.'],
  ['Bastidores', 'Carrossel', 'O meu espaço de trabalho explicado', 'Onde tudo acontece.'],
  ['Bastidores', 'Story', 'Caixa de perguntas: pergunta-me o que quiseres', 'Respondo a tudo hoje.'],
  ['Bastidores', 'Reel', 'Do rascunho ao resultado final', 'Começou num guardanapo.'],
  ['Bastidores', 'Foto', 'O que está na minha mala ou mochila', 'Abri a mala. Julguem.'],
  ['Bastidores', 'Reel', 'Preparar uma semana de conteúdo num dia', 'Uma semana de posts em 3 horas.'],
  ['Bastidores', 'Story', 'Mostra o caos real de hoje', 'Ninguém mostra isto, mas…'],
  ['Bastidores', 'Carrossel', 'Números honestos: o que correu bem e mal', 'Os meus números deste mês, sem filtro.'],
  ['Bastidores', 'Reel', 'Responde a um comentário em vídeo', 'Fizeram-me esta pergunta…'],
  ['Bastidores', 'Story', 'Contagem decrescente para algo que vem aí', 'Vem aí uma coisa. Faltam 3 dias.'],
  ['Entreter', 'Reel', 'Tendência de áudio adaptada ao teu tema', 'Tinha de experimentar esta.'],
  ['Entreter', 'Reel', 'Expectativa contra realidade', 'Como imaginava… e como foi.'],
  ['Entreter', 'Carrossel', 'Que tipo de pessoa és? (escolhe 1, 2 ou 3)', 'Qual destas és tu?'],
  ['Entreter', 'Reel', 'POV: situação engraçada do teu dia a dia', 'POV: és tu às 8 da manhã.'],
  ['Entreter', 'Story', 'Quiz rápido sobre o teu tema', 'Acertas nesta?'],
  ['Entreter', 'Reel', 'Coisas que só quem vive em Portugal percebe', 'Só um português percebe isto.'],
  ['Entreter', 'Carrossel', 'Memes do teu nicho', 'Demasiado verdade.'],
  ['Entreter', 'Reel', 'Testo uma coisa viral para ver se funciona', 'Será que funciona mesmo?'],
  ['Entreter', 'Reel', 'Classificação: do pior ao melhor', 'Ordenei tudo do pior ao melhor.'],
  ['Entreter', 'Story', 'Isto ou aquilo (5 perguntas)', 'Isto ou aquilo? Rápido.'],
  ['Entreter', 'Reel', 'Reação a algo antigo teu', 'Encontrei o meu primeiro vídeo…'],
  ['Entreter', 'Reel', 'Desafio de 7 dias: dia 1', 'Dia 1 de 7. Vamos ver se aguento.'],
  ['Vender', 'Carrossel', 'O problema que o teu serviço resolve', 'Se te acontece isto, lê até ao fim.'],
  ['Vender', 'Reel', 'Testemunho de um cliente', 'Foi isto que me disseram.'],
  ['Vender', 'Carrossel', 'Perguntas frequentes sobre o que vendes', 'Respondo às 5 dúvidas mais comuns.'],
  ['Vender', 'Story', 'Lançamento com contagem e link', 'Abre amanhã às 10h.'],
  ['Vender', 'Reel', 'Mostra o produto em uso real', 'Assim é usar no dia a dia.'],
  ['Vender', 'Carrossel', 'Para quem é e para quem não é', 'Isto não é para toda a gente.'],
  ['Vender', 'Foto', 'Oferta com prazo', 'Só até domingo.'],
  ['Vender', 'Reel', 'Como funciona trabalhar comigo', 'Do primeiro contacto ao resultado.'],
  ['Comunidade', 'Story', 'Partilha conteúdo de seguidores', 'Vocês são os maiores.'],
  ['Comunidade', 'Foto', 'Pergunta aberta para os comentários', 'Conta-me nos comentários.'],
  ['Comunidade', 'Reel', 'Agradecimento a um marco de seguidores', 'Obrigado, a sério.'],
  ['Comunidade', 'Carrossel', 'Resultados de uma sondagem que fizeste', 'Perguntei e vocês responderam.'],
  ['Comunidade', 'Story', 'Recomenda outras contas que segues', 'Contas que merecem o teu seguir.'],
  ['Comunidade', 'Reel', 'Colaboração com outra conta', 'Juntei-me a alguém especial.'],
  ['Comunidade', 'Foto', 'Apresenta-te outra vez (para os novos)', 'Para quem chegou agora: olá!'],
  ['Comunidade', 'Story', 'Sorteio ou passatempo simples', 'Vamos oferecer uma coisa.']
];
export const CATS_BANCO = [...new Set(BANCO.map((b) => b[0]))];

// ---------- separador Feed ----------
export function feedHtml(posts, marca, today, filtro) {
  const M = marcaDe(marca);
  const grelha = posts.filter((p) => p.kind !== 'Story' && p.status !== 'Ideia').sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const pil = Object.fromEntries(M.pilares.map((p) => [p.nome, p]));
  const fut = grelha.filter((p) => p.date >= today).length;
  // desafio de N dias
  let des = '';
  if (M.desafio && M.desafio.inicio && M.desafio.dias) {
    const n = Math.floor((fromKey(today) - fromKey(M.desafio.inicio)) / 864e5) + 1; const N = M.desafio.dias;
    const dias = Array.from({ length: N }, (_, i) => { const d = fromKey(M.desafio.inicio); d.setDate(d.getDate() + i); return keyOf(d); });
    const comPost = new Set(posts.filter((p) => p.status !== 'Ideia').map((p) => p.date)); const feitos = dias.filter((k) => k <= today && comPost.has(k)).length;
    des = `<section class="card ig-des"><div class="ig-des-h"><b>${n < 1 ? `Começa a ${fromKey(M.desafio.inicio).getDate()} ${MES3[fromKey(M.desafio.inicio).getMonth()]}` : n > N ? 'Desafio terminado' : `Dia ${n} de ${N}`}</b><span>${feitos} ${feitos === 1 ? 'dia publicado' : 'dias publicados'} · ${dias.filter((k) => k > today && comPost.has(k)).length} já agendados</span></div>
      <div class="ig-des-g">${dias.map((k, i) => `<i class="${comPost.has(k) ? (k <= today ? 'ok' : 'ag') : k < today ? 'falta' : ''}${k === today ? ' hoje' : ''}" title="Dia ${i + 1} · ${fromKey(k).getDate()} ${MES3[fromKey(k).getMonth()]}"></i>`).join('')}</div></section>`;
  }
  // equilíbrio de pilares nos próximos 30 dias e últimos 30
  const lim = keyOf(new Date(fromKey(today).getTime() - 30 * 864e5)); const lim2 = keyOf(new Date(fromKey(today).getTime() + 30 * 864e5));
  const jan = posts.filter((p) => p.date >= lim && p.date <= lim2 && p.status !== 'Ideia');
  const cont = M.pilares.map((p) => [p, jan.filter((x) => x.pilar === p.nome).length]); const sem = jan.filter((x) => !x.pilar || !pil[x.pilar]).length; const tot = jan.length || 1;
  const vis = filtro ? grelha.filter((p) => p.pilar === filtro) : grelha;
  return `${des}
    <div class="ig-feed-wrap">
      <section class="card ig-phone"><div class="ig-ph-top"><span class="ig-ph-av">${esc((M.nome || 'eu')[0] || 'e').toUpperCase()}</span><div><b>${grelha.length}</b><small>publicações</small></div><div><b>${fut}</b><small>agendadas</small></div></div>
        ${M.bio ? `<p class="ig-ph-bio">${esc(M.bio)}</p>` : '<p class="ig-ph-bio vazio">Escreve a tua bio em «Marca».</p>'}
        <div class="ig-grid3">${vis.slice(0, 30).map((p) => `<button class="ig-g ${p.date >= today ? 'fut' : ''}${!p.pilar || !pil[p.pilar] ? ' k-' + esc(p.kind) : ''}" data-id="${p.id}" draggable="true" data-drag="${p.id}" style="${p.image ? `background-image:url('${p.image}')` : `--c:${pil[p.pilar]?.cor || 'var(--accent)'}`}" title="${fromKey(p.date).getDate()} ${MES3[fromKey(p.date).getMonth()]} · ${esc(p.kind)}${p.pilar ? ' · ' + esc(p.pilar) : ''}">${p.image ? '' : `<span>${esc((p.caption || p.kind).slice(0, 40))}</span>`}<em>${p.kind === 'Reel' ? '▶' : p.kind === 'Carrossel' ? '❐' : ''}</em>${p.date >= today ? `<small>${fromKey(p.date).getDate()} ${MES3[fromKey(p.date).getMonth()]}</small>` : ''}${p.pilar && pil[p.pilar] ? `<i style="background:${pil[p.pilar].cor}"></i>` : ''}</button>`).join('') || '<p class="hint">Ainda sem publicações. As agendadas aparecem aqui como no teu perfil.</p>'}</div>
      </section>
      <aside class="ig-feed-side">
        <section class="card"><h3>Equilíbrio de pilares</h3><p class="hint">Últimos e próximos 30 dias. Um feed equilibrado mistura ensinar, inspirar e mostrar os bastidores.</p>
          <div class="ig-pbar">${cont.map(([p, n]) => n ? `<i style="flex:${n};background:${p.cor}"></i>` : '').join('')}${sem ? `<i style="flex:${sem};background:var(--soft)"></i>` : ''}</div>
          <ul class="ig-pl">${cont.map(([p, n]) => `<li><button class="${filtro === p.nome ? 'on' : ''}" data-pilfiltro="${esc(p.nome)}"><i style="background:${p.cor}"></i>${esc(p.nome)}<b>${Math.round(n / tot * 100)}%</b></button></li>`).join('')}${sem ? `<li><span><i style="background:var(--soft)"></i>Sem pilar<b>${Math.round(sem / tot * 100)}%</b></span></li>` : ''}</ul>
          ${filtro ? '<button class="btn ghost small" data-pilfiltro="">Ver todos</button>' : ''}</section>
        <section class="card"><h3>Dicas para a grelha</h3><ul class="ig-dicas"><li>Arrasta um quadrado para outro para trocar os dias.</li><li>Alterna cores e formatos: evita três carrosséis seguidos.</li><li>As cores da tua marca (em «Marca») ajudam o feed a parecer teu.</li></ul>
          ${M.desafio ? '' : '<button class="btn small" data-desafio="30">Começar um desafio de 30 dias</button>'}</section>
      </aside>
    </div>`;
}

// ---------- separador Marca ----------
export function marcaHtml(marca) {
  const M = marcaDe(marca);
  return `<div class="ig-marca">
    <section class="card"><h3>Perfil</h3>
      <label>Nome ou @<input data-mk="nome" maxlength="40" value="${esc(M.nome || '')}" placeholder="@jmquarenta"></label>
      <label>Bio <small data-bioc>${(M.bio || '').length}/150</small><textarea data-mk="bio" rows="3" maxlength="150" placeholder="Quem és, o que partilhas e porque te devem seguir.">${esc(M.bio)}</textarea></label>
      <label>Tom de voz<textarea data-mk="tom" rows="2" maxlength="300" placeholder="Ex.: próximo, com humor, frases curtas, sem palavrões.">${esc(M.tom)}</textarea></label>
    </section>
    <section class="card"><h3>Identidade visual</h3><span class="lbl">Cores da marca</span>
      <div class="ig-cores">${M.cores.map((c, i) => `<label><input type="color" data-cor="${i}" value="${esc(c)}"><small>${esc(c)}</small></label>`).join('')}</div>
      <label>Letras<input data-mk="letras" maxlength="80" value="${esc(M.letras)}" placeholder="Ex.: títulos em Playfair, texto em Inter"></label>
      <div class="ig-amostra" style="--a:${esc(M.cores[0])};--b:${esc(M.cores[1])};--c:${esc(M.cores[2])};--d:${esc(M.cores[3])}"><b>Título do post</b><span>Assim fica o teu estilo</span></div>
    </section>
    <section class="card ig-pils"><h3>Pilares de conteúdo</h3><p class="hint">Os 3 a 5 temas de que falas sempre. Cada publicação pode ter um pilar.</p>
      ${M.pilares.map((p, i) => `<div class="ig-pil"><input type="color" data-pcor="${i}" value="${esc(p.cor)}" aria-label="Cor"><input data-pnome="${i}" maxlength="24" value="${esc(p.nome)}" aria-label="Nome do pilar"><input data-ptop="${i}" maxlength="120" value="${esc(p.topicos)}" placeholder="Tópicos: ex. dicas, erros, ferramentas"><button class="icon-btn sm" data-pdel="${i}" aria-label="Apagar pilar">✕</button></div>`).join('')}
      ${M.pilares.length < 5 ? '<button class="btn ghost small" data-padd="1">+ Pilar</button>' : ''}
    </section>
    <section class="card"><h3>Chamadas para a ação (CTA)</h3><p class="hint">Uma por linha. No editor da publicação juntas uma com um toque.</p>
      <textarea data-ctas rows="6">${esc(M.ctas.join('\n'))}</textarea></section>
    <section class="card"><h3>Plataformas</h3>
      <ul class="ig-plats">${PLATAFORMAS.map(([k, n, f]) => `<li><label class="ig-inline"><input type="checkbox" data-plat="${k}" ${M.plataformas.includes(k) ? 'checked' : ''}> <b>${n}</b></label><small>${f}</small></li>`).join('')}</ul></section>
    <section class="card"><h3>Desafio de publicação</h3><p class="hint">Publicar todos os dias durante um tempo, com contador «dia X de N» no Feed.</p>
      <div class="row2"><label>Começa<input type="date" data-desini value="${esc(M.desafio?.inicio || '')}"></label><label>Dias<select data-desdias>${[0, 7, 14, 30, 60, 77, 100].map((n) => `<option value="${n}"${(M.desafio?.dias || 0) === n ? ' selected' : ''}>${n ? n + ' dias' : 'Sem desafio'}</option>`).join('')}</select></label></div></section>
  </div>`;
}
export function leMarca(root, marca) {
  const M = JSON.parse(JSON.stringify(marcaDe(marca)));
  root.querySelectorAll('[data-mk]').forEach((el) => { M[el.dataset.mk] = el.value; });
  root.querySelectorAll('[data-cor]').forEach((el) => { M.cores[+el.dataset.cor] = el.value; });
  root.querySelectorAll('[data-pnome]').forEach((el) => { const i = +el.dataset.pnome; M.pilares[i] = { nome: el.value.trim() || 'Pilar', cor: root.querySelector(`[data-pcor="${i}"]`).value, topicos: root.querySelector(`[data-ptop="${i}"]`).value }; });
  const c = root.querySelector('[data-ctas]'); if (c) M.ctas = c.value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 20);
  M.plataformas = [...root.querySelectorAll('[data-plat]:checked')].map((el) => el.dataset.plat);
  const di = root.querySelector('[data-desini]'), dd = root.querySelector('[data-desdias]');
  if (di && dd) M.desafio = Number(dd.value) && di.value ? { inicio: di.value, dias: Number(dd.value) } : null;
  return M;
}

// ---------- banco de ideias ----------
export function bancoDialog(onAdd) {
  const d = document.createElement('dialog'); d.className = 'ig-dialog card lx-dialog ig-banco';
  let cat = CATS_BANCO[0], fmt = '';
  const draw = () => {
    const xs = BANCO.filter((b) => b[0] === cat && (!fmt || b[1] === fmt));
    d.innerHTML = `<h2>Banco de ideias</h2><p class="hint">${BANCO.length} ideias prontas a adaptar. Junta às tuas ideias com um toque.</p>
      <div class="ig-banco-f">${CATS_BANCO.map((c) => `<button class="chip${c === cat ? ' on' : ''}" data-bcat="${esc(c)}">${esc(c)} <small>${BANCO.filter((b) => b[0] === c).length}</small></button>`).join('')}</div>
      <div class="seg seg-mini">${['', 'Reel', 'Carrossel', 'Foto', 'Story'].map((f) => `<button role="tab" data-bfmt="${f}" aria-selected="${fmt === f}">${f || 'Todos'}</button>`).join('')}</div>
      <ul class="ig-banco-l">${xs.map((b) => { const i = BANCO.indexOf(b); return `<li><div><span class="ig-idea-k">${esc(b[1])}</span><b>${esc(b[2])}</b><small>Gancho: «${esc(b[3])}»</small></div><button class="btn small" data-badd="${i}">Juntar</button></li>`; }).join('')}</ul>
      <div class="ig-dlg-actions"><span class="spacer"></span><button class="btn ghost" data-bfechar="1">Fechar</button></div>`;
  };
  draw(); document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 300)); d.showModal();
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.bcat) { cat = b.dataset.bcat; draw(); return; }
    if (b.dataset.bfmt !== undefined) { fmt = b.dataset.bfmt; draw(); return; }
    if (b.dataset.bfechar) { d.close(); return; }
    if (b.dataset.badd) { const x = BANCO[+b.dataset.badd]; await onAdd({ title: x[2], kind: x[1], hook: x[3] }); b.textContent = '✓ Junta'; b.disabled = true; }
  });
}
