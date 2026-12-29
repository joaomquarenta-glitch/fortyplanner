# Plateia

Leitor de vídeo que o Stremio abre como leitor externo. Aplicação Android normal: sem root, sem computador, sem anúncios, e nada sai do telemóvel a não ser o pedido de legendas.

- `Principal` é o painel; `Sala` é o leitor (Media3/ExoPlayer, e FFmpeg para DTS, TrueHD e Dolby Digital).
- `Tela` tem dois ecrãs: o direto, para onde o descodificador escreve sem ninguém lhe mexer (sempre em HDR e Dolby Vision), e o tratado, que passa pelo `Pintor`.
- `Pintor` e `res/raw/*.glsl`: limpar, ampliar em Lanczos, nitidez adaptada ao contraste, e a linha de comparação.
- `Processador`, `Mesa` e `Perfis`: a mesa de som. A correção dos WH-1000XM5 vem das medições de oratory1990, publicadas no AutoEq (MIT, © Jaakko Pasanen).
- `Vigia`: calor, bateria e consumo. Baixa os filtros antes de o telemóvel aquecer.
- `Legendas`: lê SRT e VTT, descobre o filme no Cinemeta e procura legendas `por` no OpenSubtitles. As do Brasil (`pob`) só entram à mão.
- `Versao`: atualiza a partir de `app/plateia.json`.

Entrada e saída são as do MX Player: `title`, `position`, `return_result`, `subs`, `subs.name`, `subs.enable`, `headers`; devolve `position`, `duration` e `end_by`.

Construir: ver `construir.sh`. A chave está fora do repositório. O vídeo de abertura é o `img/real/op-ecra.mp4` (Adobe Stock, ver `LICENCAS.md`). Os ícones são os Material Symbols (Apache 2.0).

Medir o som sem telemóvel: `teste/MedeSom.java`, com um ficheiro PCM de 16 bits. O nome dos filmes e das legendas: `teste/T.java`.
