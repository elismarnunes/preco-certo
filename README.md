# Preço Certo — prateleira × caixa

Aplicativo web instalável (PWA) para conferir se o preço da prateleira é o mesmo cobrado no caixa.
Funciona em Android e iPhone, sem loja de apps. Depois da primeira abertura, funciona **sem internet**.

## Como usar
1. **Lista**: toque no microfone e diga, por exemplo: *"arroz tio joão, 2 unidades, 25,90"*.
   - Também entende: *"três pacotes de feijão vinte e cinco reais e noventa"*, *"leite quantidade 12 preço 4,59"*,
     *"detergente 2 e 49"*.
   - Preço: *"nove reais e oitenta e nove centavos"*, *"nove reais e oitenta e nove"*, *"nove e oitenta e nove"*, *"nove oitenta e nove"*, *"R$ 9,89"*.
   - Quantidade: *"2 unidades"*, *"duas latas"*, *"quantidade 2"*; pode falar antes ou depois do nome e do preço.
   - **Por peso**: *"banana maçã, 260 gramas, 9,98"* vira 0,260 kg × R$ 9,98/kg = R$ 2,59.
     Também: *"tomate 1,5 kg 6,99"*, *"batata meio quilo 5,49"*, *"carne 1 quilo e 200 39,90"*.
   - Produto embalado com peso no nome (café 500 g, arroz 5 kg): diga a quantidade de pacotes,
     ex.: *"café pilão 500 gramas, 1 pacote, 18 reais"*.
   - Toque num item para corrigir ou apagar.
2. **Cupom**: depois de pagar, fotografe o cupom fiscal (cupom comprido: várias fotos, de cima para baixo).
   O texto é lido no próprio celular. Confira os itens e corrija se preciso.
3. **Conferir**, nesta ordem:
   1. **Valor total geral**: total da lista × valor pago, considerando os descontos da nota.
   2. **Preço unitário**: item por item. Se passou com preço cheio, verifica se um desconto no item
      ou no final da nota compensou a diferença.
   3. **Quantidade**: quantidade anotada × quantidade cobrada (soma linhas repetidas do mesmo produto).
   4. Produtos da lista que não estão no cupom e produtos do cupom que não estão na lista.
   Se o app ligar um produto ao item errado do cupom, toque em "Não é este item?".

## Compras e histórico
- **Nova compra** (no topo): pede o nome do estabelecimento e começa uma lista vazia.
  Toque no nome do local (no topo da aba Lista) para corrigir.
- O total da lista aparece em destaque no topo da aba Lista.
- Ao tocar em **Conferir**, a compra é guardada na aba **Histórico**, com a data e hora da conferência.
  Toque numa compra para ver a conferência completa; 🗑️ exclui (com confirmação).
- Na aba **Cupom**, o botão **Excluir** apaga o cupom lido (com confirmação); só fica ativo quando há cupom.

## Sem internet
- A lista, a leitura do cupom (OCR) e a comparação funcionam off-line.
- **Voz**: o reconhecimento de voz do navegador pode precisar de internet. Sem internet, use o
  **microfone do teclado** (Gboard/teclado do iPhone) no campo "Ou escreva tudo numa linha".
  No Chrome recente aparece o botão "Baixar voz para usar sem internet".

## Publicar (precisa de HTTPS para câmera, microfone e modo off-line)
Qualquer hospedagem estática serve: GitHub Pages, Netlify, Cloudflare Pages.
Envie a pasta inteira. No celular, abra o endereço e use "Adicionar à tela inicial"/"Instalar app".

Teste local no computador: `python3 -m http.server 8000` dentro da pasta e abra http://localhost:8000

## Arquivos
- `index.html`, `style.css`, `app.js`: interface
- `parser.js`: interpretação da fala, leitura do cupom e comparação
- `sw.js`, `manifest.webmanifest`: instalação e modo off-line
- `vendor/tesseract/`: leitor de texto (Tesseract.js, licença Apache 2.0) com o idioma português
