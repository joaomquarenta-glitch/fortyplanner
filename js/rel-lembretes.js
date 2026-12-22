// Lembretes da Religião: usam os mesmos avisos do Calendário, dentro da app e com ela fechada.
import { db } from './db.js';
import { diaLiturgico } from './rel-calendario.js';

export const TIPOS = [
  ['angelus', 'Angelus', 'Todos os dias', '12:00', true, 'Hora do Angelus', '#/religiao/oracoes/angelus'],
  ['noite', 'Oração da noite', 'Todos os dias', '22:00', true, 'Oração da noite', '#/religiao/oracoes/noite'],
  ['terco', 'Terço', 'Todos os dias', '21:00', false, 'Hora do terço', '#/religiao/terco'],
  ['missa', 'Missa de domingo', 'Todos os domingos', '10:00', false, 'Hoje é domingo, dia de missa', '#/religiao/missa']
];
const K = 'rel:lembretes';
export const lembretesRel = async () => (await db.get('settings', K).catch(() => null)) || null;
// Na primeira visita ficam ligados o Angelus e a oração da noite, os dois que foram pedidos.
export async function iniciaLembretes() {
  let v = await lembretesRel();
  if (!v) { v = Object.fromEntries(TIPOS.map((t) => [t[0], { on: t[4], h: t[3] }])); await guardaLembretes(v); }
  return v;
}
export async function guardaLembretes(v) { await db.set('settings', K, v); window.dispatchEvent(new CustomEvent('fp-eventos')); }
// Avisos em forma de evento diário (ou semanal, a começar num domingo), para quem trata dos lembretes.
export async function eventosRel(hoje = new Date()) {
  const v = await lembretesRel(); if (!v) return [];
  return TIPOS.filter((t) => v[t[0]]?.on && /^\d\d:\d\d$/.test(v[t[0]].h)).map((t) => ({
    id: 'rel-' + t[0], title: t[0] === 'angelus' && diaLiturgico(hoje).tempo === 'pascoa' ? 'Hora do Regina Caeli' : t[5],
    date: '2026-01-04', start: v[t[0]].h, repeat: t[0] === 'missa' ? 'weekly' : 'daily', remind: 0, url: './' + t[6], fixo: true
  }));
}
