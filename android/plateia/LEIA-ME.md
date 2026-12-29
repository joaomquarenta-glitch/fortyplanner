# Plateia

Leitor de vídeo que o Stremio abre como leitor externo. Aplicação Android normal: sem root, sem computador, sem anúncios, e nada sai do telemóvel a não ser o nome do filme, para pedir as legendas, a imagem e o logótipo aos serviços do próprio Stremio.

- `Principal` é o painel; `Sala` é o leitor (Media3/ExoPlayer, e FFmpeg para DTS, TrueHD e Dolby Digital).
- `Tela` tem dois ecrãs: o direto, para onde o descodificador escreve sem ninguém lhe mexer (sempre em HDR e Dolby Vision), e o tratado, que passa pelo `Pintor`.
- `Pintor` e `res/raw/*.glsl`: limpar, ampliar, nitidez adaptada ao contraste, e a linha de comparação. Amplia com a rede neuronal ArtCNN C4F16 DS (MIT, © João Chrisóstomo), convertida para GLSL por `rede.py`; quando o telemóvel não aguenta, passa a Lanczos.
- `Processador`, `Mesa` e `Perfis`: a mesa de som. A correção dos WH-1000XM5 vem das medições de oratory1990, publicadas no AutoEq (MIT, © Jaakko Pasanen).
- `Som` diz por onde está a sair o som e que afinação leva.
- `Cartaz` é o ecrã de carregar e o de pausa, com a imagem do Cinemeta e do metahub. `Dizer` desenha as legendas de texto; as que vêm em imagem ficam com o Media3.
- `Vigia`: calor, bateria e consumo. Baixa os filtros antes de o telemóvel aquecer.
- `Legendas`: lê SRT e VTT, descobre o filme no Cinemeta e procura legendas `por` no OpenSubtitles. As do Brasil (`pob`) só entram à mão, e as que vêm marcadas como `por` mas estão escritas à brasileira são postas de lado. Escolhe a que bate certo com a cópia do filme (impressão digital, imagens por segundo, origem) e acaba quando o filme acaba.
- `Tradutor` e `tradutor/`: quando não há legendas de Portugal, traduz as inglesas dentro do telemóvel. O modelo é o OPUS-MT tc-big en-pt da Universidade de Helsínquia (CC BY 4.0), com a marca `>>por<<` (Portugal) e reduzido a 8 bits; são 238 MB, descarregados uma só vez do Hugging Face, cada ficheiro com a impressão digital conferida. O motor é o CTranslate2 (MIT, © OpenNMT) com o SentencePiece (Apache 2.0, © Google), compilado por `tradutor/constroi.sh` para `libs/`.
- Aspeto: há dois temas, «Relevo» (painel claro, por omissão) e «Noite». As cores estão em `Ui.cores`; `Relevo` desenha as peças que saem do painel ou estão afundadas nele, e `Visor` é o mostrador do cimo (agora, temperatura das últimas sete medições, gasto). Por cima do filme, o «Relevo» usa grafite para não encandear. Os números finos são a Inter e as letras de máquina a JetBrains Mono, reduzidas às letras usadas (SIL OFL 1.1, em `letras/`).
- `Versao`: atualiza a partir de `app/plateia.json`.

Entrada e saída são as do MX Player: `title`, `position`, `return_result`, `subs`, `subs.name`, `subs.enable`, `headers`; devolve `position`, `duration` e `end_by`.

Construir: ver `construir.sh`. A chave está fora do repositório. O vídeo de abertura é o `img/real/op-ecra.mp4` (Adobe Stock, ver `LICENCAS.md`). Os ícones são os Material Symbols (Apache 2.0).

Medir o som sem telemóvel: `teste/MedeSom.java`, com um ficheiro PCM de 16 bits. O nome dos filmes e das legendas: `teste/T.java`. A tradução: `teste/Traducao.java`.
