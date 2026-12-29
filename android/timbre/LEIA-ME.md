# Timbre

Aplicação Android do João para melhorar o som das outras aplicações no OPPO Find X10 Pro Max. Java e Android simples, sem bibliotecas. Android 13 ou mais recente.

## Como funciona o som

- `Afina.java`: as contas da afinação (72 bandas, compressor de 3 bandas, limitador). Não usa Android: mede-se no computador com `teste/MedeAfina.java`. A correção dos WH-1000XM5 vem do AutoEq, medições de oratory1990 (MIT, © Jaakko Pasanen), a 85%.
- `Efeito.java` põe a afinação num `DynamicsProcessing`, com janelas de 40 ms (as de origem não mexem nos graves).
- `Motor.java`: serviço sempre ligado. Se a prova mostrou que o som geral aceita efeitos, usa a sessão 0; senão, as sessões que as aplicações anunciam. Nunca processa a Plateia, que já tem a sua afinação.
- `Prova.java`: toca um sopro, baixa-o 15 dB e mede se baixou mesmo. É o que decide onde a afinação entra, em vez de confiar na versão do Android.
- `Ouve.java`: lê a força de quatro zonas do som, só para o desenho. A autorização de áudio serve para isto; o microfone não é aberto.

## A imagem

`Placa.java` e `res/raw/*.glsl`: até 1,2 milhões de grãos movidos pela placa gráfica juntam-se nas linhas paradas de uma placa que vibra (figuras de Chladni), e as quatro zonas da música escolhem a figura. Os vidros são desenhados pela mesma placa gráfica. O número de grãos ajusta-se para manter o ritmo do ecrã.

Há dois temas, escolhidos nas definições: Porcelana (`claro.glsl`: peça clara com relevos, ecrã de tinta e laranja, feita a partir de um vídeo que o João mandou) e Noite (`fim.glsl`: vidro e luz).

## Construir

`construir.sh` explica as variáveis. A chave está fora do repositório. Cada versão nova precisa de um `versionCode` maior em `build.gradle`, do APK em `app/forty-timbre.apk` e de `app/timbre.json` com o código, o tamanho, o sha256 e a ligação por commit.

Só o telemóvel verdadeiro prova: o efeito no ColorOS 17, os 120 ou 144 Hz, o brilho HDR e o gosto do som.
