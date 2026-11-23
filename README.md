# Pingas em diálogo — Corpo de um encontro

Obra interativa de Rita Martins para a AF3 — Imagens que lembram.

Uma pintura de pinceladas tridimensionais, com paletas quentes escolhidas pelo humano, paletas frias escolhidas pela máquina e continuação autónoma suave. O gesto fica; pequenos ecos prolongam a sua memória.

## Website

A página de entrada apresenta a obra. «Sobre a obra» e «Código» abrem documentação na mesma página, sem recarregar o quadro. A evolução fica em pausa enquanto a documentação está aberta e retoma o estado anterior ao fechar. A composição pertence à sessão: recarregar ou fechar o navegador começa uma nova sessão.

O `sketch.js`, `memoria.png`, `LEIA_ME.txt` e `TEXTO_PARA_FORUM.txt` mantêm os ficheiros aprovados sem alterações. O ZIP original é uma descarga opcional. A biblioteca p5.js 1.11.3 foi extraída do HTML autónomo fornecido e é carregada localmente, com a sua licença. Não há API nem dependências de CDN.

## Controlos

- **Pintar:** premir e arrastar; ao largar, a máquina responde.
- **Rodar:** arrastar; roda/trackpad para aproximar ou afastar.
- **Paletas:** Solar, Coral e Terra. A máquina escolhe Maré, Crepúsculo ou Glaciar por pincelada.
- **Ver exemplo:** começa uma nova composição com seis gestos simulados.
- **Guardar PNG:** conserva a imagem com cor, textura e tipografia.
- **Opções:** gesto, continuação suave, pausa, bitmap de memória e exportação OBJ.
- **Recomeçar:** limpa a sessão.
- **Atalhos no quadro:** Espaço pausa; V alterna Pintar/Rodar; S guarda PNG.

## AF3

- **Arrays:** `points`, `links`, `_pairs` e `_memory` conservam estados passados. Até 24 pares de gestos; só novos gestos retiram os pares mais antigos. As amostras dos últimos 12 gestos influenciam as respostas.
- **Bitmap externo:** `memoria.png`, carregado com `loadImage()`. A luminosidade é selecionada por posição e influencia relevo e cor. Regista um ensaio anterior do protótipo, não uma fotografia nem uma captura da AF2.
- **Tipografia:** «deixo uma marca», «respondo ao gesto» e «recordo o teu gesto» integram o quadro, com uma frase por voz, em Georgia itálico.
- **Memória visual:** seleção por posição e decaimento dos ecos; as marcas principais permanecem. Até quatro ecos, visíveis durante até 20 segundos.
- **Registos:** `execucao_01.png` e `execucao_02.png` são capturas aprovadas de uma execução controlada com gestos simulados. `continuacao_suave.gif` documenta a continuação.

«Lembra-se da marca deixada pela mão e da resposta que essa marca despertou.»
«Enquanto as pinceladas conservam o encontro, pequenos ecos prolongam a sua memória.»

## Publicar no GitHub Pages

Este projeto é um website estático. Publicar os ficheiros deste diretório na raiz do ramo `main`. Em **Settings → Pages**, selecionar **Deploy from a branch**, **main** e **/(root)**. O ficheiro `.nojekyll` dispensa o processamento Jekyll. Todos os caminhos são relativos, compatíveis com a publicação dentro de um repositório.

Para experimentar localmente, servir este diretório com um servidor HTTP local e abrir o endereço apresentado. Abrir `index.html` diretamente como ficheiro local pode impedir o carregamento do bitmap e do código, devido às regras do navegador. O ZIP original inclui o HTML autónomo fornecido para uso offline.

## Referências

- Rokeby, D. (1995). *Transforming mirrors: Subjectivity and control in interactive media.* In S. Penny (Ed.), Critical issues in electronic media. SUNY Press. https://www.davidrokeby.com/mirrorsintro.html
- McCormack, J., Bown, O., Dorin, A., McCabe, J., Monro, G., & Whitelaw, M. (2014). *Ten Questions Concerning Generative Computer Art.* Leonardo, 47(2), 135–141. https://doi.org/10.1162/LEON_a_00533
- Schacter, D. L., & Addis, D. R. (2007). *The cognitive neuroscience of constructive memory: Remembering the past and imagining the future.* Philosophical Transactions of the Royal Society B, 362(1481), 773–786. https://doi.org/10.1098/rstb.2007.2087 — inspiração conceptual, não um modelo neurocientífico.
- MoMA (s.d.). *Vincent van Gogh, The Starry Night (1889).* https://www.moma.org/momaorg/shared/flattened_pages/moma_learning/vincent-van-gogh-the-starry-night-1889/ — matéria, ritmo e contraste cromático.

## Autoria e apoio de IA

Conceito, interpretação artística e decisões finais: **Rita Martins**.

Recorri ao ChatGPT para discutir o conceito, gerar e estruturar código e apoiar a depuração. A revisão da experiência, a interpretação artística e as decisões finais são da minha responsabilidade. A preparação deste website e a publicação no GitHub Pages tiveram também o apoio do ChatGPT através do Codex.

A licença `p5_LICENSE.txt` aplica-se à biblioteca p5.js. Não foi acrescentada uma licença de reutilização à obra.
