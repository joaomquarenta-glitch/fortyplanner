# Maré

Ecrã inicial para Android: mar filmado de cima, palavras em vez de ícones. Não usa a internet.

- A água recua com a bateria; a luz segue o nascer e o pôr do sol em Lisboa.
- Construir: `ANDROID_HOME=… CHAVE=… CHAVE_SENHA=… CHAVE_NOME=… SAIDA=… sh construir.sh`. A chave nunca entra no repositório.
- `res/raw/mar.mp4`: Adobe Stock 217931183 (gratuito), cortado à medida do ecrã. O original tem 24 imagens por segundo; as intermédias, até 60, saem de `filme-60.sh`.
- `res/raw/ondas.ogg`: feito por `som.py`; direitos em `sons/CREDITOS.md`.
- Ecrãs HDR: a espuma passa do branco normal até ao dobro, só quando o sistema dá folga (`Mar.mede`).

## Cenários

`Cena.java` tem o que é comum (superfície, HDR, fluidez); `Filme.java` toca as filmagens; `Mar.java`, `Lua.java` e `Sol.java` dizem onde assentam conforme a bateria. Para juntar um: nova classe, mais `NOMES`, `CORES`, `SONS` e `GRAVACOES` (0 é sem som) em `Cena`.

- **Lua**: `lua_baixa.py` (só a face visível) e `lua.py` fazem as texturas a partir do relevo LOLA/LRO, da cor Clementine e do mosaico WAC/LRO (NASA/USGS, domínio público). A fração acesa é igual à carga.
- **Sol**: mar filmado, Adobe Stock gratuito 784507420, cortado do horizonte para baixo, a 60 imagens por segundo e com 2 segundos cruzados para repetir sem corte. O céu e o sol são desenhados em `res/raw/sol_luz.glsl` com as cores e as medidas da mesma filmagem, para o sol poder descer com a carga.
- **Estrelas**: `ceu.py`, catálogo Hipparcos do pacote d3-celestial (BSD-3).
- **Som** (`Som.java`): serviço em primeiro plano, continua com o ecrã bloqueado. **Ecrã bloqueado** (`Fundo.java`): o mesmo cenário como fundo animado.
- Nunca pedir acesso às notificações, SMS ou acessibilidade: o Play Protect bloqueia a instalação.
