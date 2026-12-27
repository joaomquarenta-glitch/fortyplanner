# Maré

Ecrã inicial para Android: mar filmado de cima, palavras em vez de ícones. Não usa a internet.

- A água recua com a bateria; a luz segue o nascer e o pôr do sol em Lisboa.
- Construir: `ANDROID_HOME=… CHAVE=… CHAVE_SENHA=… CHAVE_NOME=… SAIDA=… sh construir.sh`. A chave nunca entra no repositório.
- `res/raw/mar.mp4`: Adobe Stock 217931183 (gratuito), cortado à medida do ecrã. O original tem 24 imagens por segundo; as intermédias, até 60, saem de `filme-60.sh`.
- `res/raw/ondas.ogg`: feito por `som.py`; direitos em `sons/CREDITOS.md`.
- Ecrãs HDR: a espuma passa do branco normal até ao dobro, só quando o sistema dá folga (`Mar.mede`).
