# Como a Fotografia sabe o que está em cada imagem

- `ve/modelo-1.bin` + `ve/modelo-2.bin`: CLIP ViT-B/32 da OpenAI (MIT), só a parte das imagens, com pesos de 8 bits (`q.py`), partido em dois por causa do limite do GitHub. Muda o modelo? Muda também `GUARDA` em `js/gal-ve.js`, `VE` no `sw.js`, e apaga `v` das fichas.
- `ve/categorias.json`: 512 pesos e um limite por categoria, treinados com fotografias do Open Images (`test`) e medidos com outras (`validation`). Mudar só isto volta a arrumar todas as fotografias sem as ver outra vez.
- Limite: 0,2 % de fotografias erradas (0,15 % em Animais, 0,1 % em Retratos). Brinquedos, estátuas e desenhos contam como «não é animal».

Ordem, numa pasta de trabalho à parte: `q.py`, `lab.py`, `pick.py`, `baixa.py`, `emb.py b32-q8.onnx q8.npz`, `ver.py` (treina e faz folhas com os erros), `exp.py`. Depois `nav.js` corre o código da app no Chrome e `med.py` dá o acerto. Nada disto usa fotografias da pessoa.

Origem: modelo ONNX em clip-as-service.s3.us-east-2.amazonaws.com (`models-436c69702d61732d53657276696365/onnx/ViT-B-32`); etiquetas em storage.googleapis.com/openimages/v7 (`cls.csv`, `vl.csv`, `tl.csv`); vocabulário `bpe_simple_vocab_16e6.txt.gz` do pacote open_clip.
