# Maré

Ecrã inicial para Android: mar filmado de cima, palavras em vez de ícones. Só usa a internet para se atualizar e para trazer cenários.

- A água recua com a bateria; a luz segue o nascer e o pôr do sol em Lisboa.
- Construir: `ANDROID_HOME=… CHAVE=… CHAVE_SENHA=… CHAVE_NOME=… SAIDA=… sh construir.sh`. A chave nunca entra no repositório.
- `res/raw/mar.mp4`: Adobe Stock 217931183 (gratuito), cortado à medida do ecrã. O original tem 24 imagens por segundo; as intermédias, até 60, saem de `filme-60.sh`. Deitado passa `mar_deitado.mp4`, da mesma filmagem e no mesmo compasso, com as ondas a vir de cima (`mar_deitado.py`); `Filme` troca de um para o outro ao virar.
- `res/raw/*.ogg`: feitos por `som.py`; direitos em `sons/CREDITOS.md`.
- Ecrãs HDR: a espuma passa do branco normal até ao dobro, só quando o sistema dá folga (`Mar.mede`).

## Cenários

`Cena.java` tem o que é comum (superfície, HDR, fluidez); `Filme.java` toca as filmagens; `Mar.java`, `Lua.java`, `Sol.java` e `Chuva.java` dizem onde assentam conforme a bateria. Para juntar um: nova classe, mais `NOMES`, `CORES`, `SONS`, `GRAVACOES` e `CARREGADAS` (0 é sem som) em `Cena`.

- **Lua**: `lua_baixa.py` (só a face visível) e `lua.py` fazem as texturas a partir do relevo LOLA/LRO, da cor Clementine e do mosaico WAC/LRO (NASA/USGS, domínio público). A fração acesa é igual à carga.
- **Sol**: mar filmado, Adobe Stock gratuito 784507420, cortado do horizonte para baixo, a 60 imagens por segundo e com 2 segundos cruzados para repetir sem corte. O céu e o sol são desenhados em `res/raw/sol_luz.glsl` com as cores e as medidas da mesma filmagem, para o sol poder descer com a carga.
- **Chuva**: só filmagens gratuitas do Adobe Stock. `chuva_agua.mp4` (HEVC, 2160×2160, 60 imagens por segundo, 14 s em laço) junta três num quadro: em cima, chuva forte na água (272341678) e primeiras gotas (597084442), com a luz achatada para se poder iluminar de novo; em baixo, deitada, a chuva a cair (240616608). `chuva_nuvens.webp` vem de 809115695 e `chuva_raios.webp` de 304701640 e 826352351. `filme-chuva.py` faz o vídeo. `res/raw/chuva_luz.glsl` acende tudo conforme a carga.
- **Lareira** (descarregada à parte): Adobe Stock gratuito 366569606 (toros) e 336000748 (chamas altas). `lareira.py` separa as brasas das chamas e `lareira_dez.py` faz as 60 imagens por segundo em 10 bits; a cor do fogo é dada em `res/raw/lareira_luz.glsl`, por isso as chamas podem encolher com a carga até ficar só a brasa. Os estalos do som estão marcados em `FAISCAS` (`som.py`).
- **Lisboa à noite** (descarregada à parte): fotografia 307822983 e Via Láctea 492709589, Adobe Stock gratuito. `lisboa.py` separa a luz das lâmpadas da luz do céu e dá a cada lâmpada a carga em que se apaga; o castelo é a última. O elétrico, o navio e os sinos têm os mesmos segundos em `Lisboa.java` e em `som.py`.
- **Aurora boreal** (descarregada à parte): Adobe Stock gratuito 813745293. `aurora.py` separa o céu, as estrelas e a aurora (o filme final, a 60 imagens por segundo e 10 bits, é feito por `aurora_60.py`), que assim pode descer até ao horizonte com a carga. A música sobe e muda de lado com a luz dela (`aurora_curva.txt`).
- **Cascata** (descarregada à parte): três quedas verdadeiras, uma por caudal, Adobe Stock gratuito 595463670 (cheia, `q0`, a partir de 66%), 574993697 (floresta, `q1`, de 30 a 66%) e 1935193518 (um fio na Ribeira Quente, Açores, `q2`). A água nunca se corta no desenho: uma versão que secava a água fio a fio ficou às tiras no telemóvel. `cascata_filmes.py` faz `q0` e `q2`; `cascata.py` (`laco` e `meio`) faz `q1`, e de lá vem também a pedra (`rocha.webp`) que continua a parede com o telemóvel deitado.
- **Areia do Mar**: a compressão do filme apaga os grãos e deixa manchas, por isso a areia vem de uma praia fotografada de cima (Adobe Stock gratuito 460641795, `areia_real.py`, em cor relativa). Tem de ser LISA: a primeira tinha sulcos e à noite parecia pele de elefante. `areia_base.py` guarda a cor da areia do filme sem ondas; onde o filme é igual a ela, vê-se a fotografia.
- **Mar de nuvens** (descarregada à parte): Adobe Stock gratuito 763625714, uma filmagem verdadeira em La Palma que vai do sol da tarde ao anoitecer. A carga é a hora: oito laços (`c0.mp4` a `c7.mp4`), feitos por `nuvens_mar.py`, `nuvens_laco.py` e `nuvens_limpa.py` (nas horas 2 a 6); `nuvens_risco.py` tira os riscos finos do céu claro e grava a 60 imagens por segundo em 10 bits. Ao mudar de hora a imagem assenta na fotografia (`c*.webp`), o filme troca por trás e a hora nova aparece devagar. As rajadas estão em `Nuvens.java` e em `som.py`.
- **Neve** (descarregada à parte): fotografia 231696588, preparada por `neve.py`, e neve filmada 312663706 (Adobe Stock, gratuitas), preparada por `neve_flocos.py`. `res/raw/neve_luz.glsl` põe a mesma neve em quatro distâncias; `Neve.java` diz a pressa e a inclinação, que mudam com a carga e com cada rajada do som.
- **Fogo de artifício** (descarregado à parte): filmagens gratuitas do Adobe Stock 1335305186 (a festa sobre a baía) e 285892288 (o foguete sozinho). `fogo_sessenta.py` faz as 60 imagens por segundo em 10 bits e `fogo_festa.py` monta as quatro festas (`f0.mp4` a `f3.mp4`), uma por nível de carga. O segundo, o lado e a força de cada estouro estão em `Fogo.FESTA`; `som.py` lê essa tabela, por isso o som, o clarão e a vibração são do mesmo instante. A água é o reflexo da própria filmagem (`res/raw/fogo_luz.glsl`).
- **Vulcão** (descarregado à parte): Adobe Stock gratuito 565711051. `fogo_sessenta.py` faz as 60 imagens por segundo e `laco.py` fecha o laço de 25 segundos. A carga é a altura da coluna de lava; a cor da lava é acertada em `res/raw/vulcao_luz.glsl`. O som tem a mesma volta do filme.
- **Fundo do mar** (descarregado à parte): quatro filmagens da Adobe Stock gratuita, cada peixe à sua profundidade. De 75% para cima um cardume junto às ondas (512333597), até 50% um tubarão-baleia à superfície (823499707), até 25% um tubarão das Galápagos a meio da água (835415799), abaixo disso um tubarão-martelo no fundo (520344105). `peixes.py` faz os oito filmes (de pé e deitados) já ao tamanho do ecrã, a 60 imagens por segundo em 10 bits; a cor de cada profundidade está em `res/raw/mergulho_luz.glsl`. No martelo deitado a filmagem está ao espelho, para o tubarão ficar do lado contrário ao das palavras.
- **Medusas** (descarregado à parte): Adobe Stock gratuito 753721990, filmado ao alto em 4K a 60 imagens por segundo. `medusas.sh` guarda só a claridade, em 10 bits, e fecha o laço de 23,7 segundos; a cor é dada em `res/raw/medusas_luz.glsl`. A carga é a luz que elas dão.
- **Automático** (`Sozinho.java`): escolhe entre os cenários que já estão no telemóvel, pela hora e pelo tempo em Lisboa (Open-Meteo, sem conta; o pedido leva só as coordenadas de Lisboa).
- **Vibração** (`Cena.bate` e `Cena.rola`): só com o som ligado e o Maré à vista, nos trovões, nas ondas e nos estouros. Desliga-se no menu.
- **Profundidade** (`Cena.fundura`): ao inclinar o telemóvel a cena desliza um pouco, a partir do sensor de gravidade. Parada quando o sistema pede menos movimento.
- **Brilho HDR** (`Cena.brilho`): quantas vezes o branco normal cada cenário pode pedir; o sistema decide o que dá.
- **Acasos no ecrã**: nunca fazer névoa com `fract(sin(…))`: cada telemóvel arredonda à sua maneira e saem quadrados. Usar `liso()` com a textura `ruido` (`Cena.ruido`).
- **Filmes**: cada filme aberto tem a sua superfície (`Filme.superficie`) e, se não chegarem imagens, recomeça sozinho (`guarda`).
- **Cores**: o preto de um vídeo pode chegar negativo ao desenho em alguns telemóveis, e `pow()` de um negativo dá pontos de cor. Ler sempre os filmes com `max(…, 0.)`.
- **Cenários à parte** (`Pacote.java`): só vêm para o telemóvel quando são escolhidos, para o APK não crescer (o GitHub recusa 100 MB). Os ficheiros vivem em `cenas/<nome>/` (fora do repositório); `pacote.py cenas/<nome> ../../app/cenas` faz o zip e escreve a linha para `PACOTES` em `Cena.java`, onde falta pôr o número do commit que o publicou.
- **Horizontal**: a cena ocupa o ecrã todo e as palavras ficam na metade direita. `tela` diz aos desenhos o tamanho do ecrã, em unidades de 1272 no lado curto.
- **Som e imagem juntos**: o som manda. No Mar e no Sol a gravação dura um número certo de voltas do filme (`Cena.VOLTAS`, `som.py`) e `Filme.acerta` leva o filme ao segundo do som: um salto se faltar muito, um pouco mais depressa ou devagar se faltar pouco. Na Chuva, cada linha de `CEU` (`Chuva.java`) tem o seu trovão no mesmo segundo (`TROVOES` em `som.py`). Na Lua, cada sino da música (`lua_notas.txt`) acende uma estrela.
- **Colunas do telemóvel** (`Coluna.java`): só na coluna de dentro, tira os graves que ela não dá, dá-lhe corpo e segura os picos. Com auscultadores muda de afinação: mais peso em baixo, ar em cima e o som aberto à volta da cabeça (`Virtualizer`). Numa coluna de fora fica desligado.
- **Nuvens do Sol**: `nuvens.py`, da fotografia 67222773 do Adobe Stock (gratuita).
- **Estrelas**: `ceu.py`, catálogo Hipparcos do pacote d3-celestial (BSD-3).
- **Som** (`Som.java`): serviço em primeiro plano, continua com o ecrã bloqueado. **Ecrã bloqueado** (`Fundo.java`): o mesmo cenário como fundo animado.
- Nunca pedir acesso às notificações, SMS ou acessibilidade: o Play Protect bloqueia a instalação.
- **Passos** (`Passos.java`): lidos no Health Connect enquanto o ecrã está à vista; não saem do telemóvel.

## Publicar uma versão

O botão «Atualizar» (`Versao.java`) lê `app/mare.json` na `main` e no ramo de trabalho e fica com a versão mais alta. Descarrega só o que mudou; se falhar, o APK inteiro.

1. Subir `versionCode` e `versionName` e construir. O APK completo só vai para `app/` de longe a longe (87 MB que ficam para sempre no histórico); o de agora é o 1.9, e quem o instalar de novo atualiza-se logo a seguir. Tem de haver um `mare-de-<código>.bin` para cada versão ainda em uso, incluindo essa.
2. `versao.py junta` com cada APK anterior que ainda possa estar instalado, para `app/mare-de-<código>.bin`. Commit e push.
3. `versao.py anuncia` com o número desse commit (o APK pode passar dos 100 MB, porque fica fora do repositório), para `app/mare.json`. Commit e push. Demora até 5 minutos a aparecer (cache do GitHub).
