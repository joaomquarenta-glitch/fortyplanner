// Valores e prazos tirados do texto dos exames (js/gold-valores.js). Tudo inventado. Corre só em Node, sem navegador.
const fs = require('fs'), os = require('os'), path = require('path');
(async () => {
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'gv-')), js = path.join(__dirname, '..', 'js'); fs.writeFileSync(path.join(pasta, 'package.json'), '{"type":"module"}');
for (const f of ['gold-valores.js', 'tabela.js']) fs.copyFileSync(path.join(js, f), path.join(pasta, f));
const { valoresDe: v, controloDe: c, dataDe: d, prazo: p } = await import(path.join(pasta, 'gold-valores.js'));
let mal=0;const eq=(n,a,b)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!==y){mal++;console.log('FALHA',n,'\n  tem',x,'\n  quer',y)}};
const L=(t)=>v(t).map(x=>[x.name,x.value,x.unit,x.min,x.max]);
eq('blocos',L(`Hemoglobina 14,8 g/dL 13,0 - 17,0
Plaquetas 231 x10^9/L 150 - 400
Glicose em jejum   112 mg/dL   70 - 100
Hemoglobina glicada (HbA1c) 6,0 % < 5,7
Colesterol total 171 mg/dL < 190
Colesterol não HDL 120 mg/dL
Colesterol LDL 98 mg/dL
HDL Colesterol 45 mg/dl  > 40
Triglicéridos * 188 mg/dL (inferior a 150)
Creatinina 0,91 mg/dL 0,70 - 1,20
ALT (TGP) 58 U/L < 41
AST/TGO 33 UI/L até 40
Gama-GT: 61 U/L [8 - 61]
TSH 2,1 µUI/mL 0,40 - 4,00
Ferritina 210 µg/L 30 a 400
Vitamina D (25-OH) 21 ng/mL
25-OH Vitamina D 21,5 ng/mL 30 - 100
Vitamina B12 420 pg/mL`),[['Hemoglobina',14.8,'g/dL',13,17],['Glicose',112,'mg/dL',70,100],['Hemoglobina glicada (HbA1c)',6,'%',null,5.7],['Colesterol total',171,'mg/dL',null,190],['Colesterol LDL',98,'mg/dL',null,null],['Colesterol HDL',45,'mg/dL',40,null],['Triglicéridos',188,'mg/dL',null,150],['Creatinina',0.91,'mg/dL',0.7,1.2],['ALT (TGP)',58,'U/L',null,41],['AST (TGO)',33,'U/L',null,40],['Gama GT',61,'U/L',8,61],['TSH',2.1,'mUI/L',0.4,4],['Ferritina',210,'ng/mL',30,400],['Vitamina D',21.5,'ng/mL',30,100],['Vitamina B12',420,'pg/mL',null,null]]);
eq('fora',L(`Creatinina urinária 120 mg/dL
URINA TIPO II
Glicose 50 mg/dL
BIOQUÍMICA
Glicose <50 mg/dL
Glicose 5,6 mmol/L
Hemoglobina 148 g/dL
Hemoglobina corpuscular média 30 pg
Colesterol 210 em 2019
Ureia 35 mg/dL
Glicose negativa
Triglicéridos 1.234 mg/dL
Ferritina 90 ng/mL
Ferritina 120 ng/mL
A glicose 112 mg/dL está alta`),[]);
eq('anterior',L('Glicose 101 mg/dL 70 - 100 105 (12/03/2024)'),[['Glicose',101,'mg/dL',70,100]]);
eq('data como ref',L('Glicose 101 mg/dL 12-03-2024'),[['Glicose',101,'mg/dL',null,null]]);
const C=(t)=>{const r=c(t);return r&&r.n+r.u};
for(const [t,q] of [['Sugere-se controlo em 12 meses.','12m'],['Deve repetir em 6 meses','6m'],['Recomenda-se repetir a ecografia dentro de um ano.','12m'],['Controlo ecográfico em 3 a 6 meses.','3m'],['Exame de controlo após 6 meses da cirurgia.',null],['Exame de controlo, operado há 2 anos.',null],['Não necessita de controlo em 12 meses.',null],['Sugere-se reavaliação após seis semanas.','42d'],['Aconselha-se vigilância anual.','12m'],['Dentro de 5 anos deve repetir colonoscopia.','60m'],['Estudo comparativo com exame de 2021. Sem alterações.',null],['Dor lombar há 6 meses. Rins normais.',null],['Controlo de qualidade interno.',null],['Sem lesões. Repetir colonoscopia em 5 anos.','60m'],['Paciente de 50 anos em seguimento.',null],['Seguimento de doente de 50 anos.',null]]) eq(t,C(t),q);
eq('data',[d('Data da colheita: 2026-06-12'),d('Colheita: 02/05/2025 08:10'),d('Data nasc. 01/01/1980'),d('Data do exame 31.02.2025')],['2026-06-12','2025-05-02','','']);
eq('prazo',[p('2025-08-31',{n:6,u:'m'}),p('2025-11-03',{n:12,u:'m'}),p('2025-12-20',{n:14,u:'d'}),p('2024-01-31',{n:1,u:'m'})],['2026-02-28','2026-11-03','2026-01-03','2024-02-29']);
eq('frase',[c('Utente: 1\nGlicose 112 mg/dL\nO doente deve\nrepetir em 6 meses.').frase,c('Sugere-se controlo em\nLisboa dentro de 1 ano.').n],['O doente deve repetir em 6 meses.',12]);
console.log(mal ? mal + ' erros' : 'tudo certo'); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('FALHA', e.message); process.exit(1); });
