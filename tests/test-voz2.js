const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errs = [];
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.route('https://api.open-meteo.com/**', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ current: { temperature_2m: 12.4, weather_code: 2 }, daily: { temperature_2m_max: [15, 16], temperature_2m_min: [9, 10], precipitation_probability_max: [10, 70], weather_code: [2, 61] } }) }));
  await p.goto('http://localhost:8765/#/inicio'); await p.waitForSelector('.voz-btn');
  const r = await p.evaluate(async () => {
    const { db } = await import('./js/db.js');
    await db.set('trabalho', 'x1', { id: 'x1', title: 'Enviar faturas de novembro', status: 'todo', priority: 'Alta', plan: '2026-12-16' });
    const { responder } = await import('./js/voz.js');
    const out = [];
    for (const q of ['Ajuda', 'Angel, ajuda', 'Olá Angel, o que é que sabes fazer?', 'Marca na minha agenda dentista amanhã às 15h', 'marcar na agenda reunião com o Rui na sexta às 10:30', 'Angel, marca jantar com a família no dia 24 às 8 da noite', 'agenda consulta no médico 20 de janeiro às três da tarde', 'Reunião com a equipa amanhã às 9 e meia', 'lembra-me de ligar à mãe amanhã às 18h', 'Lembra-me de comprar flores na sexta', 'marca na minha agenda', 'O que tenho amanhã?', 'tenho alguma coisa na sexta?', 'Nova tarefa enviar o orçamento ao cliente amanhã, prioridade alta', 'tenho de pagar a renda até dia 5', 'terminei a tarefa enviar faturas', 'que tempo vai fazer amanhã', 'vai chover hoje?', 'quantos livros li este ano', 'quantos seguidores tenho', 'qual é a próxima publicação', 'Começa foco de 25 minutos', 'pausa o foco', 'abre o calendário', 'por favor abre os livros', 'que horas são', 'próximo feriado', 'quem ganhou o mundial', 'Olá']) {
      const a = await responder(q); out.push(q + '\n   => ' + a.text + (a.go ? ' [' + a.go + ']' : ''));
    }
    const cal = (await db.all('settings')).filter(([k]) => String(k).startsWith('cal:')).map(([k, v]) => k + ' ' + v.map((x) => x.text + (x.time ? ' {' + x.time + '}' : '')).join(' | '));
    return out.join('\n') + '\n\nCAL:\n' + cal.join('\n');
  });
  console.log(r);
  console.log('wake default', await p.evaluate(() => document.querySelector('#voz-wake').checked));
  console.log('ERRORS', errs.length ? errs : 'none'); await b.close();
})();
