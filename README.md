# Corpo de um encontro

**Pingas em diálogo · Rita Martins**  
Projeto final de Programação Criativa e Arte Generativa, 2026

Quis criar uma pintura que se construísse entre o gesto de quem participa e uma resposta da máquina. A mão deixa uma marca quente; a máquina responde com cores frias. Cada encontro ocupa uma camada. Ao rodar a composição, podemos observar a ordem pela qual estas marcas chegaram e continuar a pintar a partir de outra vista.

A memória está nas marcas que permanecem e na possibilidade de regressar a um gesto anterior. Reencontrá-lo cria outra camada: o gesto de origem conserva-se, mas dá lugar a uma nova resposta.

## Experimentar

[Abre a obra](https://ritelian.github.io/pingas-em-dialogo/#obra) ou [a versão guardada no editor p5.js](https://editor.p5js.org/RitaEli/sketches/Ou8pwBVdS).

- Em **Pintar**, escolhe uma paleta e arrasta sobre o quadro. Ao largar, espera pela resposta.
- Em **Rodar**, arrasta para observar a pintura de outra posição. Volta a Pintar para continuar a partir dessa vista.
- Em **Opções**, experimenta os contrapontos: movimento contrário, cânone, aumentação e retrógrado. Podes também deixar a escolha à máquina.
- Em **Reencontrar**, escolhe um gesto anterior. O novo encontro conserva uma ligação à sua origem.
- Em **Ambiente**, experimenta Papel, Água, Vento, Fogo, Gelo e Terra. O modo Automático percorre estes estados a cada três novos gestos. Esperar não faz avançar a sequência.
- **Ver exemplo** usa seis gestos simulados para apresentar o funcionamento da obra.

Quis que a própria tela participasse na pintura. As imagens de ambiente tornam-se a superfície sobre a qual se pinta e acompanham a rotação do espaço. As mudanças são graduais e podem ondular ou deformar essa superfície e a apresentação das marcas, preservando os seus dados de origem. O gesto em curso conserva a posição e a aparência para acompanhar o cursor. Voltar ao Papel permite observar a pintura sem a alteração ambiental. As imagens de água, vento, fogo, gelo e terra foram geradas com apoio de IA e estão na raiz da pasta, nos cinco ficheiros `ambiente-*.jpg`. Os créditos e os registos de geração estão em `assets/ambiente/`. São imagens estáticas; o código produz a deformação ao longo do tempo. Funcionam como interpretações visuais destes elementos.

A pintura conserva até 24 pares de gestos. Esperar não os apaga. Quando chega um novo par acima deste limite, sai o mais antigo. Se esse par for a origem da revisita, mantém-se e sai o seguinte. Os pequenos ecos autónomos são temporários e ficam separados das marcas principais.

## Guardar

**Guardar PNG** conserva a aparência do quadro no momento, incluindo o ambiente escolhido. **Exportar escultura · OBJ** conserva a geometria de base, sem as deformações ambientais, a cor, o bitmap ou as palavras.

A composição pertence à sessão do navegador. Recarregar a página começa uma nova sessão; guardar uma imagem ou um OBJ não permite retomar a interação anterior.

## Abrir no computador

Mantém os ficheiros juntos e com os seus nomes. Para carregar o bitmap e o código, abre a pasta através de um servidor local. Se tiveres Python 3 instalado, abre o Terminal nesta pasta e escreve:

```sh
python3 -m http.server 8000
```

Depois abre [http://localhost:8000](http://localhost:8000) no navegador. A biblioteca p5.js e o bitmap estão incluídos no projeto.

## Abrir no editor p5.js

1. Cria um sketch em [editor.p5js.org](https://editor.p5js.org/).
2. Usa os ficheiros preparados na pasta `p5-editor`.
3. Substitui `index.html` e `sketch.js` pelos dessa pasta e adiciona `memoria.png` e os cinco ficheiros `ambiente-*.jpg` na mesma pasta do código. Inclui também os restantes ficheiros fornecidos, conservando os seus nomes.
4. Executa e guarda o sketch para obter a ligação de partilha.

O `sketch.js` preparado para o editor reúne os módulos num único ficheiro. A versão da pasta principal mantém-nos separados para facilitar a leitura do programa e do relatório.

**Ligação do sketch guardado:** [Corpo de um encontro no editor p5.js](https://editor.p5js.org/RitaEli/sketches/Ou8pwBVdS).

## Organização

| Ficheiro | O que faz |
| --- | --- |
| `encounter-model.js` | Guarda os encontros e prepara as respostas, os ecos e as revisitas. |
| `view-space.js` | Relaciona a posição do cursor com o espaço da pintura. |
| `environment.js` | Calcula os estados do ambiente e as suas transformações visuais. |
| `paint-geometry.js` | Constrói o volume, a cor e o relevo das pinceladas. |
| `image-memory.js` | Organiza as palavras associadas às duas vozes. |
| `paint-demo.js` | Prepara os seis gestos simulados da demonstração. |
| `sketch.js` | Liga o modelo ao p5.js, aos controlos, ao desenho e às exportações. |
| `index.html`, `site.css`, `site.js`, `obra-site.js` | Apresentam a obra e a documentação. |
| `memoria.png` | Bitmap produzido num ensaio anterior do protótipo. |
| `ambiente-*.jpg` | Cinco imagens na raiz, geradas com apoio de IA para a superfície da pintura. |
| `assets/ambiente/` | Créditos, prompts e metadados das imagens de ambiente. |
| `p5.min.js`, `p5_LICENSE.txt` | Biblioteca p5.js e respetiva licença. |
| `tests/` | Verificações automáticas do modelo, da vista e do ambiente. |

O relatório explica a proposta artística, as alterações feitas a partir do feedback do Professor Pedro Pestana e o funcionamento do programa. O núcleo `EncounterModel` é explicado com mais detalhe; os restantes ficheiros são apresentados pelos seus papéis na obra.

## Verificação

Foram aprovados **30 testes automáticos**: 13 do modelo dos encontros, dois da conversão entre a vista e o espaço e 15 dos estados e do desenho do ambiente. Para os executar, com Node.js instalado:

```sh
node --test tests/*.test.cjs
```

No Chrome, em computador, foram verificados os cinco ambientes, a rotação, a pintura após rotação e a revisita. A exportação PNG produziu um ficheiro e a demonstração guardada foi testada no editor público do p5.js. A captura final mostra seis gestos simulados e mais um gesto manual no ambiente Gelo. O uso em ecrãs móveis e a experiência com participantes ficam por avaliar.

## Autoria e apoio

O projeto dá continuidade às minhas propostas para as atividades do módulo. A relação entre o gesto humano e a resposta da máquina, o contraste das paletas e a permanência das marcas constituem o seu ponto de partida. O feedback do Professor Pedro Pestana levou a rever a rotação, a profundidade e os contrapontos.

O conceito artístico e as ideias orientadoras deste projeto são da minha autoria e foram desenvolvidos ao longo das atividades do módulo. A evolução da obra incorporou também sugestões do Professor Pedro Pestana. Recorri ao ChatGPT/Codex para concretizar tecnicamente estas ideias, incluindo a geração e alteração de código, a depuração e a preparação de testes. A IA foi também utilizada na geração das imagens dos ambientes e no apoio à redação e revisão da documentação. A seleção das propostas e as decisões artísticas finais são da minha responsabilidade.

As imagens dos ambientes foram geradas com apoio de IA para esta obra. O bitmap `memoria.png` provém de um ensaio anterior do protótipo. A biblioteca p5.js mantém a licença que a acompanha. Não foi acrescentada uma licença de reutilização à obra. As referências artísticas e bibliográficas constam do relatório.
