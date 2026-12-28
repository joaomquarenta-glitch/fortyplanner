# O corpo em 3D (img/corpo, lib/corpo)

- Malhas: BodyParts3D, © The Database Center for Life Science, licença CC BY 4.0, adaptadas (simplificadas, juntas por camada, com calções). O crédito aparece por baixo do corpo e tem de lá ficar.
- `lib/corpo/three.js`: three.js 0.188.0 (MIT) e o descodificador do meshoptimizer (MIT), só com o que é usado (`corpo-three.mjs`, juntado com esbuild).
- Ordem: `junta.py` (peças por camada), `fora.py` (só a pele de fora), `monta.py` (calções, zonas, sombras), `enc.mjs` (comprime para `img/corpo/*.bin`). Os caminhos `/tmp/w` são das pastas de trabalho: mudar para onde estiverem os originais.
- Formato dos `.bin`: ver `camada()` em `js/corpo-cena.js`.
- Se um modelo mudar, subir o número de `CORPO` no `sw.js`, ou os aparelhos ficam com o antigo.
