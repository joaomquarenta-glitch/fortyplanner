// Pilates Clínico · o que o treinador virtual sabe. Texto fixo, escrito a partir das fontes em FONTES (lidas a 28 de dezembro
// de 2026): funciona sem internet. Nada aqui é sobre uma pessoa em particular: o repositório é público.
export const FONTES = {
  dose: ['Revisão de 118 ensaios, melhor exercício para a dor lombar', 'https://pubmed.ncbi.nlm.nih.gov/35722759/'],
  revisao: ['Revisão de ensaios de Pilates na dor lombar', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10546903'],
  neutra: ['Estudo dos exercícios com a coluna neutra depois da fusão lombar', 'https://pubmed.ncbi.nlm.nih.gov/24343327/'],
  fusao: ['NHS Royal Devon, depois da fusão lombar', 'https://www.royaldevon.nhs.uk/media/mv2dz2fb/patient-information-leaflet-lumbar-fusion-post-operative-physiotherapy-advice-rde-22-040-001.pdf'],
  cervical: ['NHS Royal Devon, depois da fusão cervical', 'https://www.royaldevon.nhs.uk/media/hallzybj/patient-information-leaflet-cervical-fusion-post-operative-physiotherapy-advice-rde-22-039-001.pdf'],
  ossos: ['Royal Osteoporosis Society, Pilates com osteoporose', 'https://theros.org.uk/information-and-support/exercise/pilates-and-osteoporosis/'],
  dor: ['NHS St George’s, semáforo da dor', 'https://www.stgeorges.nhs.uk/wp-content/uploads/2025/01/PHY_EGMI.pdf'],
  cauda: ['NHS Royal Free, sinais de urgência na coluna', 'https://www.royalfree.nhs.uk/patients-and-visitors/patient-information-leaflets/cauda-equina-syndrome'],
  cadeira: ['CDC, teste de levantar da cadeira', 'https://www.cdc.gov/steadi/media/pdfs/STEADI-Assessment-30Sec-508.pdf'],
};

export const FASES = [
  { n: 1, nome: 'Despertar', txt: 'Respirar, acordar o centro e mexer sem dor.' },
  { n: 2, nome: 'Controlo', txt: 'As costas quietas enquanto braços e pernas se mexem.' },
  { n: 3, nome: 'Força', txt: 'Segurar o corpo em posições mais exigentes.' },
  { n: 4, nome: 'Fluidez', txt: 'Movimentos clássicos, ligados pela respiração.' },
];

// nivel: fase em que entra. papel: para que serve na aula. onde: como se faz. pede: o que o corpo tem de aguentar.
export const EX = {
  respirar: { nome: 'Respiração das costelas', nivel: 1, papel: 'ar', onde: 'chao', reps: 5, porque: 'Acalma o corpo e prepara o centro. É a base de tudo o que vem a seguir.', erros: ['Subir os ombros ao inspirar', 'Prender o ar'], facil: 'Se deitar custa, faz sentado, com as mãos nas costelas.' },
  centro: { nome: 'Acordar o centro', nivel: 1, papel: 'centro', onde: 'chao', reps: 5, porque: 'Ensina os músculos fundos da barriga a segurar a coluna.', erros: ['Apertar com toda a força', 'Prender a respiração', 'Encostar as costas à força'], facil: 'Aperta só um pouco. Tens de conseguir falar.' },
  bacia: { nome: 'Inclinar a bacia', nivel: 1, papel: 'centro', onde: 'chao', reps: 6, pede: ['mexerColuna'], porque: 'Solta o fundo das costas com um movimento pequeno.', erros: ['Empurrar com as pernas', 'Levantar as ancas do chão'], facil: 'Faz metade do movimento.' },
  calcanhar: { nome: 'Deslizar o calcanhar', nivel: 1, papel: 'centro', onde: 'chao', reps: 5, porque: 'A perna mexe e as costas ficam quietas. É assim que se protege a coluna no dia a dia.', erros: ['Deixar as costas arquear', 'Deslizar depressa'], facil: 'Desliza só até meio.' },
  arcos: { nome: 'Arcos dos braços', nivel: 1, papel: 'costas', onde: 'chao', reps: 6, pede: ['bracoCima'], porque: 'Dá mobilidade aos ombros sem forçar as costas.', erros: ['Levantar as costelas', 'Passar o ponto confortável'], facil: 'Leva os braços só até meio caminho.' },
  tornozelos: { nome: 'Bombear os pés', nivel: 1, papel: 'ar', onde: 'chao', reps: 10, porque: 'Ajuda o sangue a circular e acorda as pernas.', erros: ['Rodar os pés para dentro'], facil: 'Podes fazer sentado, com as pernas esticadas.' },
  sentado: { nome: 'Crescer sentado', nivel: 1, papel: 'ar', onde: 'cadeira', reps: 5, porque: 'Treina a postura que usas o dia todo.', erros: ['Empinar o peito', 'Encolher os ombros'], facil: 'Encosta as costas à cadeira.' },
  omoplatas: { nome: 'Abrir o peito', nivel: 1, papel: 'costas', onde: 'cadeira', reps: 6, porque: 'Fortalece o meio das costas e alivia ombros e pescoço.', erros: ['Subir os ombros', 'Afastar os cotovelos do corpo'], facil: 'Faz o movimento mais pequeno.' },
  marcha: { nome: 'Marcha sentada', nivel: 1, papel: 'anca', onde: 'cadeira', reps: 6, porque: 'Dá força às ancas e ao centro sem carga nas costas.', erros: ['Inclinar o tronco para trás', 'Bater com o pé no chão'], facil: 'Levanta só o calcanhar.' },
  joelho: { nome: 'Esticar o joelho', nivel: 1, papel: 'pe', onde: 'cadeira', reps: 6, porque: 'Fortalece a coxa, que protege o joelho e ajuda a levantar.', erros: ['Dar um pontapé rápido', 'Escorregar na cadeira'], facil: 'Estica só até onde é confortável.' },

  dobra: { nome: 'Joelho ao teto', nivel: 2, papel: 'centro', onde: 'chao', reps: 6, porque: 'Desafia o centro: a perna sobe e a bacia não se mexe.', erros: ['Deixar as costas arquear', 'Empurrar com o outro pé'], facil: 'Volta ao «Deslizar o calcanhar».' },
  ponte: { nome: 'Ponte', nivel: 2, papel: 'anca', onde: 'chao', reps: 8, porque: 'Dá força aos glúteos, que tiram trabalho ao fundo das costas.', erros: ['Subir demais e arquear as costas', 'Afastar os joelhos'], facil: 'Sobe só um palmo.' },
  ostra: { nome: 'Ostra', nivel: 2, papel: 'anca', onde: 'lado', reps: 8, porque: 'Fortalece o lado da anca, que segura a bacia quando andas.', erros: ['Rodar a bacia para trás', 'Separar os pés'], facil: 'Abre só um pouco.' },
  lateral: { nome: 'Perna de lado', nivel: 2, papel: 'anca', onde: 'lado', reps: 8, porque: 'Trabalha anca e cintura, com a coluna direita.', erros: ['Levantar a perna alto demais', 'Virar o pé para o teto'], facil: 'Volta à «Ostra».' },
  deslizar: { nome: 'De gatas, deslizar a perna', nivel: 2, papel: 'costas', onde: 'gatas', reps: 5, pede: ['joelhos', 'punhos'], porque: 'Ensina as costas a ficarem compridas enquanto a perna trabalha.', erros: ['Deixar a barriga cair', 'Rodar a bacia'], facil: 'Põe uma toalha debaixo dos joelhos.' },
  gato: { nome: 'Gato', nivel: 2, papel: 'costas', onde: 'gatas', reps: 5, pede: ['dobrar', 'joelhos', 'punhos'], porque: 'Mexe a coluna com suavidade e tira a rigidez.', erros: ['Forçar a curva', 'Encolher os ombros'], facil: 'Faz a curva mais pequena.' },
  levantar: { nome: 'Sentar e levantar', nivel: 2, papel: 'pe', onde: 'pe', reps: 6, porque: 'É o exercício mais útil para o dia a dia: pernas, glúteos e equilíbrio.', erros: ['Deixar-se cair na cadeira', 'Juntar os joelhos'], facil: 'Usa uma cadeira mais alta, ou apoia as mãos.' },
  bicos: { nome: 'Subir em bicos de pés', nivel: 2, papel: 'pe', onde: 'pe', reps: 8, porque: 'Fortalece os gémeos e a planta do pé.', erros: ['Rodar os tornozelos para fora', 'Descer depressa'], facil: 'Põe mais peso nas mãos.' },
  parede: { nome: 'Braços na parede', nivel: 2, papel: 'costas', onde: 'pe', reps: 6, pede: ['bracoCima'], porque: 'Abre o peito e treina a postura contra a parede.', erros: ['Afastar as costas da parede', 'Levantar as costelas'], facil: 'Sobe só até onde os ombros deixam.' },

  ave: { nome: 'Ave e cão', nivel: 3, papel: 'costas', onde: 'gatas', reps: 5, pede: ['joelhos', 'punhos'], porque: 'Dos melhores exercícios para as costas: força sem as dobrar.', erros: ['Levantar a perna acima da anca', 'Rodar a bacia'], facil: 'Estica só a perna, com as duas mãos no chão.' },
  inseto: { nome: 'Inseto', nivel: 3, papel: 'centro', onde: 'chao', reps: 5, pede: ['barriga'], porque: 'Centro forte com as costas apoiadas no chão.', erros: ['Deixar as costas arquear', 'Baixar a perna demais'], facil: 'Toca com o calcanhar no chão, de joelho dobrado.' },
  marchaponte: { nome: 'Ponte com marcha', nivel: 3, papel: 'anca', onde: 'chao', reps: 4, porque: 'Cada glúteo segura a bacia sozinho.', erros: ['Deixar uma anca cair'], facil: 'Volta à «Ponte».' },
  natacao: { nome: 'Natação pequena', nivel: 3, papel: 'costas', onde: 'barriga', reps: 5, pede: ['esticar', 'pescoco', 'bracoCima'], porque: 'Fortalece toda a parte de trás do corpo.', erros: ['Subir alto', 'Dobrar o pescoço para trás'], facil: 'Levanta só a perna.' },
  pranchajoelhos: { nome: 'Prancha de joelhos', nivel: 3, papel: 'centro', onde: 'barriga', reps: 2, pede: ['ombros', 'joelhos', 'esforco', 'barriga', 'pescoco'], porque: 'Todo o centro a trabalhar, sem mexer a coluna.', erros: ['Deixar as ancas cair', 'Prender a respiração'], facil: 'Faz com as mãos numa parede.' },
  ladojoelhos: { nome: 'Prancha de lado, de joelhos', nivel: 3, papel: 'centro', onde: 'lado', reps: 4, pede: ['ombros', 'esforco', 'barriga', 'pescoco'], porque: 'Fortalece a cintura, com pouca carga nas costas.', erros: ['Afundar no ombro', 'Rodar o peito para o chão'], facil: 'Volta à «Perna de lado».' },
  agachamento: { nome: 'Mini agachamento', nivel: 3, papel: 'pe', onde: 'pe', reps: 8, porque: 'Pernas fortes para apanhar coisas do chão sem dobrar as costas.', erros: ['Joelhos para dentro', 'Dobrar as costas'], facil: 'Desce menos, com uma cadeira atrás de ti.' },
  equilibrio: { nome: 'Equilíbrio numa perna', nivel: 3, papel: 'pe', onde: 'pe', reps: 2, porque: 'Menos quedas, tornozelos e ancas mais firmes.', erros: ['Dobrar a cintura para o lado', 'Agarrar a cadeira com força'], facil: 'Deixa a ponta do outro pé no chão.' },

  cem: { nome: 'Cem, com a cabeça pousada', nivel: 4, papel: 'centro', onde: 'chao', reps: 5, pede: ['esforco', 'barriga'], porque: 'O clássico do Pilates, na versão que poupa o pescoço.', erros: ['Deixar as costas arquear', 'Mexer o tronco com os braços'], facil: 'Pousa os pés no chão.' },
  circulos: { nome: 'Círculos da perna', nivel: 4, papel: 'anca', onde: 'chao', reps: 5, pede: ['anca'], porque: 'Solta a anca e pede à bacia que fique quieta.', erros: ['Círculos grandes demais', 'Rodar a bacia'], facil: 'Dobra mais o joelho.' },
  estica: { nome: 'Esticar uma perna', nivel: 4, papel: 'centro', onde: 'chao', reps: 5, pede: ['barriga', 'anca'], porque: 'Coordenação e centro, com a cabeça pousada.', erros: ['Baixar demais a perna esticada', 'Puxar o joelho com força'], facil: 'Estica a perna mais para o teto.' },
  prancha: { nome: 'Prancha', nivel: 4, papel: 'centro', onde: 'barriga', reps: 2, pede: ['ombros', 'esforco', 'barriga', 'pescoco'], porque: 'O corpo inteiro numa só linha.', erros: ['Deixar as ancas cair', 'Prender a respiração'], facil: 'Volta à «Prancha de joelhos».' },
  rodar: { nome: 'Rodar o peito', nivel: 4, papel: 'costas', onde: 'cadeira', reps: 5, pede: ['rodar'], porque: 'Dá mobilidade ao meio das costas.', erros: ['Rodar a bacia', 'Forçar com os braços'], facil: 'Roda menos.' },

  posterior: { nome: 'Alongar atrás da coxa', nivel: 1, papel: 'along', onde: 'chao', reps: 1, pede: ['anca'], porque: 'Menos puxão no fundo das costas.', erros: ['Puxar com força', 'Levantar a bacia'], facil: 'Usa uma toalha atrás da coxa.' },
  crianca: { nome: 'Descanso da criança', nivel: 2, papel: 'along', onde: 'gatas', reps: 1, pede: ['dobrar', 'joelhos', 'anca'], porque: 'Descansa e alonga as costas no fim da aula.', erros: ['Forçar as ancas para baixo'], facil: 'Põe uma almofada entre as ancas e os pés.' },
  isquio: { nome: 'Alongar sentado', nivel: 1, papel: 'along', onde: 'cadeira', reps: 1, porque: 'Alonga a perna sem ires ao chão.', erros: ['Dobrar as costas em vez das ancas'], facil: 'Inclina-te menos.' },
};

// O que cada situação pede: que movimentos ficam de fora, e a frase que a pessoa lê.
export const CUIDADOS = {
  fusaoL: { nome: 'Coluna lombar operada, com fixação', sai: ['mexerColuna', 'dobrar', 'rodar', 'esticar'], serio: true, txt: 'Trabalhamos sempre com a coluna quieta e direita. Nada de dobrar, rodar ou arquear as costas.', fonte: 'neutra' },
  fusaoC: { nome: 'Pescoço operado, com fixação', sai: ['pescoco', 'rodar'], cuida: ['bracoCima'], serio: true, txt: 'A cabeça fica sempre apoiada ou alinhada. Os braços sobem só até onde o pescoço está bem.', fonte: 'cervical' },
  operada: { nome: 'Coluna operada', sai: ['dobrar', 'rodar', 'esticar'], serio: true, txt: 'Movimentos pequenos, com as costas direitas, até o teu médico dizer mais.', fonte: 'fusao' },
  hernia: { nome: 'Hérnia ou disco saliente', sai: ['dobrar', 'rodar'], serio: true, txt: 'Evitamos dobrar e rodar as costas. Se a dor descer pela perna ou pelo braço, paramos.' },
  herniaC: { nome: 'Hérnia ou disco no pescoço', sai: ['pescoco', 'rodar'], cuida: ['bracoCima'], serio: true, txt: 'Nada que carregue o pescoço. Formigueiro no braço é sinal para parar.' },
  estenose: { nome: 'Canal da coluna apertado', sai: ['esticar', 'rodar'], serio: true, txt: 'Evitamos arquear as costas para trás, que costuma apertar mais.' },
  medula: { nome: 'Medula no pescoço comprimida', sai: ['pescoco', 'rodar', 'bracoCima', 'esforco'], serio: true, parado: true, txt: 'Aqui não avanço sem o neurocirurgião ou o médico dizer que sim.' },
  listese: { nome: 'Vértebra deslizada', sai: ['esticar', 'rodar'], serio: true, txt: 'Reforçamos o centro e evitamos arquear e rodar.' },
  ossos: { nome: 'Ossos frágeis (osteoporose)', sai: ['dobrar', 'rodar'], serio: true, txt: 'Dobrar e rodar as costas com força fica de fora. Fortalecer com as costas direitas faz bem.', fonte: 'ossos' },
  desgaste: { nome: 'Desgaste da coluna (artrose)', txt: 'É muito comum com a idade. Mexer com regularidade costuma ajudar a rigidez.', fonte: 'dose' },
  escoliose: { nome: 'Curva lateral da coluna', txt: 'Fazemos os dois lados por igual, sem forçar.' },
  ombro: { nome: 'Ombro', sai: ['ombros'], cuida: ['bracoCima'], txt: 'Sem peso apoiado no ombro. Os braços sobem só sem dor.' },
  joelho: { nome: 'Joelho', sai: ['joelhos'], txt: 'Nada de joelhos no chão. Na cadeira e de pé, dobras menos.' },
  anca: { nome: 'Anca', cuida: ['anca'], txt: 'Movimentos da anca mais pequenos.' },
  protese: { nome: 'Prótese da anca', sai: ['anca'], serio: true, txt: 'Não dobramos a anca a fundo nem cruzamos a perna.' },
  punho: { nome: 'Punho ou mão', sai: ['punhos'], txt: 'Sem peso nas mãos.' },
  pe: { nome: 'Pé ou calcanhar', cuida: ['pes'], txt: 'Nos exercícios de pé, usa sapatilhas e sobe menos.' },
  coracao: { nome: 'Coração ou tensão alta', sai: ['esforco'], serio: true, txt: 'Nunca prendes a respiração e as posições de esforço parado ficam de fora.' },
  barriga: { nome: 'Hérnia na barriga', sai: ['barriga', 'esforco'], serio: true, txt: 'Fora o que faz muita pressão na barriga.' },
  tontura: { nome: 'Tonturas ou quedas', txt: 'De pé, sempre com uma cadeira ou uma parede à mão.' },
};

export const ALARMES = [
  ['esfincter', 'Perdi o controlo da urina ou das fezes, ou não consigo urinar', 112],
  ['sela', 'Dormência entre as pernas ou no rabo', 112],
  ['peito', 'Dor ou aperto no peito, ou falta de ar', 112],
  ['forca', 'Uma perna ou um braço perdeu força de repente', 112],
  ['maos', 'Mãos desajeitadas ou pernas a falhar, cada vez pior', 808],
  ['febre', 'Febre junto com dor nas costas', 808],
  ['queda', 'Caí ou bati com força há pouco tempo e dói muito', 808],
];
export const AGRAVA = [['dobrar', 'Dobrar-me para a frente'], ['esticar', 'Arquear para trás'], ['rodar', 'Rodar o tronco'], ['sentar', 'Estar muito tempo sentado'], ['pe', 'Estar muito tempo de pé'], ['andar', 'Andar']];
export const OBJ = [['dor', 'Ter menos dor'], ['forca', 'Ganhar força'], ['postura', 'Melhorar a postura'], ['solto', 'Ficar mais solto'], ['equil', 'Ter mais equilíbrio'], ['energia', 'Ter mais energia']];
