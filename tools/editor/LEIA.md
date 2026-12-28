# Modelos do editor de fotografias

Os ficheiros prontos estão em `lib/editor/` (licenças em `lib/editor/LICENCAS.md`). Isto só serve para os refazer.

- `ampliar.py`: passa o Real-ESRGAN (geral v3 e a versão que limpa o grão) de `.pth` para ONNX.
- `apagar.py`: passa o LaMa para ONNX, com a transformada de Fourier escrita como multiplicações de matrizes, porque o ONNX Runtime no navegador não a tem.
- `encolher.py`: guarda os pesos em 8 bits (ou 16 onde faz diferença) para o descarregamento ser mais pequeno.

Precisa de `torch`, `onnx`, `onnxruntime` e `Pillow`. Ao trocar um modelo, muda o número em `fortyplanner-editor-1` no `sw.js`, em `js/ed-ia.js` e em `js/ed-ia-w.js`: assim o telemóvel vai buscar o novo.
O GitHub não aceita ficheiros acima de 100 MB.
