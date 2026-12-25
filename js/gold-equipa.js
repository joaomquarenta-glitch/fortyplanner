// Gold 80 · o que cada especialista virtual sabe. Texto fixo, escrito a partir das fontes em FONTES (lidas a 24 de dezembro de 2026):
// funciona sem internet e não depende da IA. Nada aqui é sobre uma pessoa em particular: o repositório é público.
export const FONTES = {
  sns: ['SNS, percurso da pessoa com obesidade', 'https://www.apn.org.pt/images/noticias/2025/i032396.pdf'],
  nice: ['NICE, atividade física e alimentação', 'https://www.nice.org.uk/guidance/ng246/chapter/Physical-activity-and-diet'],
  nhs: ['NHS, tratamento da obesidade', 'https://www.nhs.uk/conditions/obesity/treatment'],
  oms: ['OMS, movimento com doença crónica ou limitação', 'https://www.ncbi.nlm.nih.gov/books/NBK566048/'],
  fusao: ['NHS West Herts, depois da fusão lombar', 'https://www.westhertshospitals.nhs.uk/application/files/9617/4794/1449/45-2418-V2__Physio_following_spinal_fusion.pdf'],
  cervical: ['NHS Royal Devon, depois da fusão cervical', 'https://www.royaldevon.nhs.uk/media/hallzybj/patient-information-leaflet-cervical-fusion-post-operative-physiotherapy-advice-rde-22-039-001.pdf'],
  dor: ['NHS St George’s, semáforo da dor', 'https://www.stgeorges.nhs.uk/wp-content/uploads/2025/01/PHY_EGMI.pdf'],
  cauda: ['NHS Royal Free, sinais de urgência na coluna', 'https://www.royalfree.nhs.uk/patients-and-visitors/patient-information-leaflets/cauda-equina-syndrome'],
  medula: ['NHS Royal Free, sinais de urgência no pescoço', 'https://www.royalfree.nhs.uk/patients-and-visitors/patient-information-leaflets/degenerative-cervical-myelopathy'],
  calcanhar: ['NHS, dor no calcanhar', 'https://www.nhs.uk/symptoms/foot-pain/heel-pain/'],
  proteina: ['Revisão de 47 ensaios, proteína e músculo', 'https://pubmed.ncbi.nlm.nih.gov/39002131/'],
  prato: ['DECO PROteste, roda dos alimentos', 'https://www.deco.proteste.pt/alimentacao/dietas-emagrecimento/dicas/roda-alimentos-porcoes-diarias-combinacoes'],
  colesterol: ['CUF, colesterol', 'https://www.cuf.pt/mais-saude/colesterol-o-lado-bom-e-o-lado-mau'],
  estatina: ['Folheto da atorvastatina', 'https://medikamio.com/pt-pt/medicamentos/zarator/pil'],
  opp: ['Ordem dos Psicólogos, depressão', 'https://eusinto.me/wp-content/uploads/2022/02/opp_vamosfalardedepressao_documento.pdf'],
  l1411: ['SNS 24, linha 1411', 'https://www.sns24.gov.pt/servico/linha-nacional-de-prevencao-do-suicidio'],
  comp: ['RTP, comparticipação dos medicamentos', 'https://www.rtp.pt/noticias/pais/estado-vai-comparticipar-15-dos-medicamentos-para-a-obesidade-em-doentes-acompanhados_n1773459']
};

// [id, nome, o que faz, ícone, cor, [[pergunta, resposta, fonte], …]]
export const EQUIPA = [
  { id: 'medicina', nome: 'Medicina geral', faz: 'Junta tudo e prepara as tuas consultas', cor: '#1f66e0', ic: 'M6 4v5a4 4 0 0 0 8 0V4 M10 13v2a5 5 0 0 0 10 0v-2 M20 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', qs: [
    ['Que peso devo procurar primeiro?', 'Os primeiros 5%. É o resultado que o percurso do SNS procura ao fim de 12 meses. A meta final fica lá à frente: chega-se a ela marco a marco, a um ritmo de 0,5 a 1 kg por semana, no máximo.', ['sns', 'nhs']],
    ['Que ajuda existe no SNS?', 'Desde 2025 há um percurso para pessoas com obesidade, que está a ser montado em cada região. Junta médico, enfermagem, nutrição, saúde mental e movimento. Começa no teu médico de família: pede referenciação para a equipa multidisciplinar da obesidade.', ['sns']],
    ['E os medicamentos para emagrecer?', 'Isso só o médico pode decidir. No percurso do SNS estão pensados para um IMC de 35 ou mais com outra doença associada, ou para quando 12 meses sem medicamentos não chegaram. Em outubro de 2026 foi aprovada uma comparticipação de 15%, só para quem é seguido nas equipas de obesidade dos hospitais.', ['sns', 'comp']],
    ['Tomo um medicamento para o colesterol. A que devo estar atento?', 'Dor, sensibilidade ou fraqueza muscular sem explicação: fala logo com o médico, sobretudo se a urina ficar escura. No sumo de toranja, não passes de um ou dois copos pequenos por dia, e evita beber muito álcool. À medida que perdes peso, o médico pode rever a dose. Não a mudes sem falar com ele.', ['estatina']]
  ] },
  { id: 'coluna', nome: 'Coluna e ossos', faz: 'Protege o que foi operado', cor: '#6d4aff', ic: 'M9 3h6v3H9z M9 8h6v3H9z M9 13h6v3H9z M9 18h6v3H9z M7 4.5h2 M15 4.5h2 M7 9.5h2 M15 9.5h2 M7 14.5h2 M15 14.5h2', qs: [
    ['Com a coluna operada, posso fazer exercício?', 'Ter sido operado não quer dizer ficar parado: a OMS recomenda movimento também a quem tem doenças crónicas ou limitações. O que muda é a escolha. Qual, quanto e quando, só quem te operou ou o fisioterapeuta que te segue pode dizer, porque conhece os teus exames. Na aba Mexer tens a lista para levares à consulta.', ['oms', 'fusao']],
    ['O limite de peso conta no dia a dia?', 'Conta sempre. Um garrafão de 5 litros pesa cerca de 5 kg, e um saco de compras cheio passa isso com facilidade. Divide as compras, usa um carrinho e pede ajuda sem vergonha. Se um folheto ou uma app disser outra coisa, vale o que o teu médico te disse.', ['fusao']],
    ['O que devo evitar até ter resposta do médico?', 'Pesos acima do teu limite, cargas acima da cabeça, correr e saltar, desportos com contacto ou quedas, e abdominais ou torções repetidas do tronco.', ['cervical', 'fusao']],
    ['Quando é que é uma urgência?', 'Dormência entre as pernas ou nas nádegas, dificuldade em começar ou em segurar a urina ou as fezes, fraqueza nova nas pernas ou nos braços, mãos desajeitadas ou falta de equilíbrio. Com qualquer uma destas, liga 112 ou vai já às urgências.', ['cauda', 'medula']]
  ] },
  { id: 'nutricao', nome: 'Nutrição', faz: 'Comer bem, sem passar fome', cor: '#12875f', ic: 'M12 8c-2-2-7-1.5-7 4 0 4.5 3 8 5 8 1 0 1.3-.5 2-.5s1 .5 2 .5c2 0 5-3.5 5-8 0-5.5-5-6-7-4z M12 8c0-2 1-4 3-5', qs: [
    ['Como deve ser o meu prato?', 'Metade legumes ou salada. Um quarto arroz, massa, batata ou pão. Um quarto peixe, carne magra, ovos ou leguminosas. Começa pela sopa, usa azeite com conta e bebe água.', ['prato']],
    ['Devo fazer uma dieta muito rigorosa?', 'Não. As dietas de 800 a 1200 calorias só se fazem em serviços especializados, com acompanhamento. Uma redução moderada, que consigas manter, vale mais do que um mês de sacrifício.', ['nice', 'nhs']],
    ['Como perco gordura e não músculo?', 'Com proteína em todas as refeições: peixe, ovos, iogurte natural, frango, feijão, grão. Nos estudos, comer menos de 1 g de proteína por quilo de peso por dia anda ligado a mais perda de músculo. A quantidade certa para ti deve ser vista com um nutricionista, sobretudo se tiveres um problema nos rins.', ['proteina']],
    ['O que ajuda a baixar o colesterol?', 'Troca manteiga, enchidos, queijos gordos, bolos e bolachas por azeite, peixe, frutos secos sem sal e fruta. Lê nos rótulos a linha das gorduras saturadas.', ['colesterol']]
  ] },
  { id: 'psicologia', nome: 'Psicologia', faz: 'Cuida de ti, e não só do peso', cor: '#c2336b', ic: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z', qs: [
    ['Fui-me abaixo. Por onde começo?', 'Pelo mais pequeno que consigas fazer hoje. Depois de operações, dores e limites novos, ir abaixo é uma reação humana e não falta de força. Fala com alguém de confiança, apanha luz do dia e deixa que uma coisa pequena conte como vitória.', ['opp']],
    ['Falhei uns dias. Estraguei tudo?', 'Não. Uma semana difícil não apaga as outras. Não compenses com fome nem com castigos: a próxima refeição e o próximo passeio já são o recomeço.', ['nice']],
    ['Como quando fico com ansiedade. E agora?', 'Antes de comer, para um minuto e pergunta: é fome ou é outra coisa? Se for outra coisa, experimenta dez minutos de outra atividade, como ligar a alguém, tomar banho ou ir à janela. Se comeres na mesma, sem culpa: repara no que sentiste antes. Se perdes o controlo muitas vezes, conta ao médico ou a um psicólogo, porque isso trata-se.', ['sns']],
    ['Quando devo procurar um psicólogo?', 'Se te sentes em baixo há mais de duas semanas, não esperes. Pede ao médico de família, ou liga 808 24 24 24 e pede o aconselhamento psicológico: atendem a qualquer hora. Se pensares em fazer mal a ti mesmo, liga 1411 ou 112.', ['opp', 'l1411']]
  ] },
  { id: 'movimento', nome: 'Fisioterapia', faz: 'Mexer com segurança, ao teu ritmo', cor: '#b4500b', ic: 'M13 5.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z M11 21l2-6-3-3 1-5 4 3 3 1 M10 12l-1 4-4 4 M11 7L7.5 9 7 12', qs: [
    ['Por onde começo?', 'Pelo que já fazes no dia a dia sem dor, um pouco mais vezes. Levanta-te da cadeira de vez em quando e anda uns minutos num sítio plano, com sapatos confortáveis. Só aumentamos quando o teu médico disser que sim.', ['oms']],
    ['Quanto é que devo mexer-me?', 'O objetivo de longo prazo é 150 minutos por semana, a um ritmo em que ainda consegues conversar. Não é para já: qualquer quantidade conta, mesmo pouca.', ['oms']],
    ['E se me doer?', 'Usa o semáforo. Até 3 em 10, podes continuar, e deve passar em menos de uma hora. De 4 a 6, faz menos ou mais devagar. A partir de 7, ou se for uma dor nova, para e fala com o fisioterapeuta ou com o médico.', ['dor']],
    ['Dói-me o calcanhar. O que faço?', 'Sapatos largos, de sola macia e salto baixo, com palmilhas moles. Evita andar descalço e ficar muito tempo de pé. Gelo embrulhado numa toalha, até 20 minutos. Se não melhorar em duas semanas, ou se sentires formigueiro no pé, vai ao médico.', ['calcanhar']]
  ] }
];
export const quem = (id) => EQUIPA.find((e) => e.id === id) || EQUIPA[0];

// Uma coisa de cada vez: o foco muda todas as semanas e dá a volta ao fim de oito.
export const FOCOS = [
  ['Legumes ou sopa ao almoço e ao jantar', 'Dizer uma coisa que correu bem hoje'],
  ['Proteína em todas as refeições', 'Falar com alguém de quem gostas'],
  ['Só água, chá ou café sem açúcar', 'Dez minutos lá fora, à luz do dia'],
  ['Metade do prato com legumes', 'Fazer uma coisa só por prazer'],
  ['Peixe ou leguminosas numa refeição', 'Dez minutos sem telemóvel'],
  ['Comer sentado, devagar e sem ecrãs', 'Agradecer uma coisa ao teu corpo'],
  ['Fruta no lugar do doce', 'Ouvir uma música que te faça bem'],
  ['Parar quando já não há fome', 'Pedir ajuda numa coisa, sem vergonha']
];

// Ementa de exemplo, à portuguesa: [pequeno-almoço, almoço, lanche, jantar]. A quantidade é a do prato, sem pesar comida.
export const EMENTA = [
  ['Iogurte natural com aveia e maçã', 'Sopa de legumes. Dourada grelhada, batata cozida e brócolos', 'Um punhado de nozes e uma pera', 'Omelete de cogumelos e espinafres, com salada de tomate'],
  ['Pão de mistura com queijo fresco e tomate', 'Sopa de agrião. Frango estufado com arroz e feijão-verde', 'Iogurte natural com canela', 'Salada de grão com atum ao natural, ovo cozido e pimento'],
  ['Papas de aveia com banana', 'Sopa de abóbora. Bacalhau no forno com couve e grelos', 'Maçã e queijo fresco', 'Creme de cenoura. Peito de peru grelhado com legumes salteados'],
  ['Ovo mexido com pão integral', 'Sopa juliana. Feijoada de legumes com arroz', 'Iogurte natural com frutos vermelhos', 'Sardinhas ou cavala em conserva, com salada e batata-doce'],
  ['Iogurte natural com kiwi e nozes', 'Caldo verde sem chouriço. Bife de peru com massa integral e salada', 'Uma laranja e amêndoas', 'Pescada cozida com ovo, cenoura e feijão-verde'],
  ['Pão de centeio com ovo cozido', 'Sopa de nabiças. Lentilhas estufadas com legumes', 'Iogurte natural com maçã', 'Lulas grelhadas com salada grande'],
  ['Panqueca de aveia e banana', 'Sopa de peixe. Frango assado sem pele, com arroz e salada', 'Pera e queijo fresco', 'Creme de courgette. Tosta integral com atum e tomate']
];

// O que se pode levar à consulta para ter um sim ou um não.
export const ATIVIDADES = [
  ['caminhar', 'Caminhar mais do que já ando', 'No plano, com sapatos de sola macia.'],
  ['agua', 'Andar ou fazer exercício dentro de água', 'A água tira peso à coluna e aos pés.'],
  ['costas', 'Nadar de costas', 'É o estilo por onde um hospital inglês sugere começar depois de uma fusão lombar.'],
  ['bicicleta', 'Bicicleta parada', 'Sem impacto no calcanhar. Pergunta pela posição das costas.'],
  ['fisio', 'Exercícios dados por um fisioterapeuta', 'Força e equilíbrio à tua medida.'],
  ['elastico', 'Elásticos leves', 'Para não perder músculo, sem pegar em pesos.'],
  ['suave', 'Alongamentos suaves ou tai chi', 'Só com movimentos adaptados a ti.']
];
export const EVITAR = ['Pegar em mais do que o teu limite, ou levantar carga acima da cabeça', 'Correr, saltar e desportos com contacto ou quedas', 'Abdominais, torções e dobrar as costas muitas vezes seguidas'];

export const ZONAS = ['Pescoço (cervical)', 'Fundo das costas (lombar)', 'Ombro', 'Joelho', 'Anca', 'Pé ou calcanhar', 'Mão ou punho', 'Barriga ou hérnia', 'Coração', 'Outra'];

// Consultas a marcar, por ordem: [nome, para quê, o que a reconhece, zonas que a pedem (sem zonas, serve a todos)].
const COLUNA = ['Pescoço (cervical)', 'Fundo das costas (lombar)'];
export const CONSULTAS = [
  ['Medicina Geral e Familiar', 'É quem junta tudo. Pede análises e ajuda a encaminhar-te para as outras.', /geral|fam[ií]lia|assistente|medicina interna/i],
  ['Psicologia Clínica', 'Para o ânimo e a relação com a comida. Não precisa de esperar pelas outras.', /psic[oó]l|psiqui/i],
  ['Neurocirurgia', 'Para confirmar o teu limite de peso e o que a coluna permite. Leva os relatórios da operação.', /neurocir|coluna/i, COLUNA],
  ['Medicina Física e de Reabilitação', 'Para te dizer que exercício podes fazer. Pergunta pela fisioterapia e pelo exercício na água.', /f[ií]sica|fisi|reabilita/i],
  ['Endocrinologia e Nutrição', 'Para o plano alimentar e para saber se um tratamento da obesidade faz sentido.', /endocrin|nutri|obesidade/i],
  ['Cardiologia', 'Para saber até onde podes ir no esforço.', /cardio/i, ['Coração']],
  ['Ortopedia', 'Só se tiveres dor numa zona operada ou se ela te limitar.', /ortop/i, ['Ombro', 'Joelho', 'Anca', 'Pé ou calcanhar', 'Mão ou punho']]
];

export const PERGUNTAS = [
  'Posso caminhar mais? Quantos minutos e quantas vezes por semana?',
  'Que exercícios posso fazer com o que já foi operado, e quais nunca devo fazer?',
  'O meu limite de peso é para sempre ou pode ser revisto com fisioterapia?',
  'Pode referenciar-me para fisioterapia ou medicina física e de reabilitação?',
  'Há uma consulta ou equipa de obesidade para onde me possa encaminhar?',
  'Pode referenciar-me para consulta de nutrição?',
  'Tenho andado em baixo. Que apoio psicológico posso ter?',
  'Que análises devo fazer agora (açúcar, colesterol, fígado, tiroide)?',
  'A minha medicação continua a ser a certa à medida que perco peso?'
];
