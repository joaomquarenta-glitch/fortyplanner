// A ficha de um relatório preenchida a partir do texto do PDF (js/saude-ler.js). Tudo inventado. Corre só em Node, sem navegador.
const fs = require('fs'), os = require('os'), path = require('path');
(async () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'sl-')), js = path.join(__dirname, '..', 'js'); fs.writeFileSync(path.join(pasta, 'package.json'), '{"type":"module"}');
  for (const f of ['saude-ler.js', 'gold-valores.js', 'tabela.js']) fs.copyFileSync(path.join(js, f), path.join(pasta, f));
  const { fichaDe, dataDoRelatorio } = await import(path.join(pasta, 'saude-ler.js'));
  let mal = 0; const eq = (n, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) { mal++; console.log('FALHA', n, '\n  tem ', x, '\n  quer', y); } };
  const f = (n, t, nome, q) => { const o = fichaDe(t, nome); for (const k in q) eq(`${n} · ${k}`, k === 'xs' ? o.xs.map((x) => [x.name, x.value]) : o[k], q[k]); };

  f('ressonância', `HOSPITAL DO MONTE AZUL
Serviço de Imagiologia   Rua das Flores, 12
Nome: Maria Exemplo Teste   Data de nascimento: 01/02/1970
Data do exame: 14/03/2026   Data do relatório: 16/03/2026
Médico requisitante: Dr. Pedro Inventado Costa

RESSONÂNCIA MAGNÉTICA DO JOELHO DIREITO

Informação clínica: dor desde janeiro. Compara-se com radiografia de 10/01/2025.
Menisco interno com rotura.

CONCLUSÃO:
Rotura do corno posterior do menisco interno.
Sem lesão dos ligamentos cruzados.

O médico radiologista
Dra. Ana Fictícia Lopes`, 'RM_joelho.pdf', { kind: 'Exame', date: '2026-03-14', title: 'Ressonância magnética do joelho direito', place: 'Hospital do Monte Azul', doctor: 'Dr. Pedro Inventado Costa', notes: 'Rotura do corno posterior do menisco interno.\nSem lesão dos ligamentos cruzados.', xs: [], duvidas: [] });
  f('análises', `Laboratório Central de Teste
Boletim de Análises Clínicas
Utente: Maria Exemplo   Idade: 50 anos   Data de colheita: 2026-05-02
Emitido em: 04-05-2026
BIOQUÍMICA
Glicose   102 mg/dL   70 - 100
Colesterol total   198 mg/dL   < 190
Creatinina 0,9 mg/dL 0,7 - 1,2
Validado por: Rui Fictício Matos`, 'scan0001.pdf', { kind: 'Análises', date: '2026-05-02', title: 'Análises clínicas', place: 'Laboratório Central de Teste', doctor: 'Rui Fictício Matos', xs: [['Glicose', 102], ['Colesterol total', 198], ['Creatinina', 0.9]], duvidas: [] });
  f('receita', `Guia de Tratamento para o Utente   Receita Médica N.º: 1011000000000000000
Data: 2026-02-20
Local de Prescrição: USF Jardim de Teste
Prescritor: Carla Inventada Reis
1  Ramipril, 5 mg, Comprimido, Blister - 56 unidades   1 embalagem
Validade: 2026-08-20`, 'receita.pdf', { kind: 'Receita', date: '2026-02-20', title: 'Guia de Tratamento para o Utente', place: 'USF Jardim de Teste', doctor: 'Carla Inventada Reis', notes: '1 Ramipril, 5 mg, Comprimido, Blister - 56 unidades 1 embalagem' });
  f('relatório por cima do exame', `Clínica Boa Hora de Teste, Lda
RELATÓRIO MÉDICO
Exame: ECOGRAFIA ABDOMINAL
Realizado em 7 de abril de 2026
Fígado de dimensões normais.
Impressão diagnóstica: esteatose ligeira.`, 'x.pdf', { kind: 'Exame', title: 'Ecografia abdominal', date: '2026-04-07', notes: 'Esteatose ligeira.', place: 'Clínica Boa Hora de Teste', duvidas: [] });
  f('operação', `Centro Hospitalar de Teste, E.P.E.
RELATÓRIO CIRÚRGICO
Data da cirurgia: 03.11.2025
Cirurgião: DR. MANUEL INVENTADO SOUSA
Colecistectomia por via laparoscópica, sem intercorrências.`, 'op.pdf', { kind: 'Operação', title: 'Relatório cirúrgico', date: '2025-11-03', doctor: 'Dr. Manuel Inventado Sousa', place: 'Centro Hospitalar de Teste' });
  f('nota de alta com exame citado', `Hospital de Teste
Nota de Alta
Data de alta: 12/01/2026
Fez TAC craniana sem alterações. Diagnóstico principal: enxaqueca.`, 'alta.pdf', { kind: 'Relatório médico', title: 'Nota de Alta', date: '2026-01-12' });
  f('nada reconhecível', `Bom dia, segue em anexo o documento combinado na semana passada.`, 'Carta da seguradora.pdf', { kind: 'Outro', date: '', title: 'Carta da seguradora', place: '', doctor: '', notes: '', duvidas: ['kind', 'title', 'date'] });
  eq('só a data de nascimento', dataDoRelatorio('Data de nascimento: 01/02/1970'), { data: '', certa: false });
  eq('nascimento na linha de cima', dataDoRelatorio('Data de nascimento\n01/02/1970'), { data: '', certa: false });
  eq('data impossível', dataDoRelatorio('Data do exame: 31/02/2026'), { data: '', certa: false });
  eq('data no futuro', dataDoRelatorio('Data do exame: 01/02/2099'), { data: '', certa: false });
  eq('duas colheitas diferentes', dataDoRelatorio('Data de colheita: 01/02/2026\nData de colheita: 05/02/2026').certa, false);
  eq('próxima consulta não conta', dataDoRelatorio('Data do exame: 05/02/2026\nPróxima consulta marcada para 06/02/2026'), { data: '2026-02-05', certa: true });
  eq('data sem nome fica por confirmar', dataDoRelatorio('Lisboa, 9 de junho de 2026'), { data: '2026-06-09', certa: false });
  console.log(mal ? mal + ' falhas' : 'tudo certo'); fs.rmSync(pasta, { recursive: true, force: true }); if (mal) process.exit(1);
})();
