# VECTOR CIRCUIT

Jogo de corrida em 3D, contra três robôs ou contra o relógio, com visual de **maquete low poly** de Interlagos e câmera levemente inclinada, com um **motor matemático próprio**: vetores, matrizes, funções, limites, derivadas e integrais escritos do zero em **TypeScript**. A física e as regras não usam bibliotecas; só o desenho 3D usa o [Three.js](https://threejs.org).

Projeto final de **Algoritmos e Estruturas de Dados I (AV2)** e **Cálculo Diferencial e Integral (AP2)**. Engenharia de Software, UniCatólica RN, 2026.2.

**Integrante:** Tiago França Lima, trabalho individual.

| Menu | Interlagos (dados reais) | Laboratório |
|---|---|---|
| ![Menu](docs/capturas/menu.jpg) | ![Interlagos](docs/capturas/interlagos.jpg) | ![Laboratório](docs/capturas/laboratorio.jpg) |

## Problema e objetivos

**Problema em uma frase:** simular o movimento de um carro numa pista e cronometrar a volta, usando cálculo para descrever velocidade, posição, atrito e distância.

Objetivos:

1. Um jogo completo: o jogador escolhe a pista, corre 3 voltas e vê tempo, voltas e recorde.
2. Uma física que segue um modelo matemático com solução exata, e não números ajustados "no olho".
3. Um **laboratório matemático** (`src/lab.html`) onde os quatro conteúdos de Cálculo recebem uma entrada livre, calculam e conferem o resultado.

## Como executar

Requisito: **Node.js 23.6 ou mais recente** (roda TypeScript direto, sem configuração) e um navegador com WebGL. Instale as dependências uma vez (Three.js 0.187.0; para desenvolvimento, TypeScript 7.0.2 e os tipos do Three.js e do Node):

```powershell
npm install
```

Depois:

```powershell
npm start
```

O `npm start` compila o TypeScript de `src/` para `build/` e sobe o servidor. Depois abra **http://localhost:8080/** (jogo) ou **http://localhost:8080/lab.html** (laboratório).

O servidor (`scripts/serve.ts`) entrega os `.js` compilados de `build/` e o resto do site (HTML, CSS, fontes, pistas) de `src/`. Ele é necessário porque o navegador bloqueia módulos abertos direto do disco (`file://`).

```powershell
npm run tipos
```

O comando acima confere os tipos de todo o projeto (jogo, testes e scripts) com o compilador do TypeScript, em modo estrito.

```powershell
npm test
```

O comando acima roda os testes automatizados (39 casos, `node --test`, direto nos arquivos `.ts`).

```powershell
npm run exemplos
```

O comando acima imprime no terminal os exemplos de entrada e saída dos quatro módulos.

Roteiro da apresentação de AED: [docs/roteiro-apresentacao-aed.md](docs/roteiro-apresentacao-aed.md).

### Controles

| Tecla | Ação |
|---|---|
| ↑ / W | acelerar |
| ↓ / S | frear; parado, dá ré |
| ← → / A D | virar |
| P ou Esc | pausar; na pausa, Esc continua a corrida |
| M | na corrida: mostra ou esconde a matriz do carro, R(θ) |
| ↑ ↓, ← →, Enter, Esc | nos menus: escolher, mudar a opção, confirmar e voltar uma tela (o mouse também funciona) |

O menu principal tem **Corrida contra robôs** (três adversários com piloto automático; o jogador larga em último; dificuldade fácil, média ou difícil na escolha da pista), **Contra o relógio** (sozinho; só este modo entra no ranking de recordes), **Configurações** (separadas em categorias: **Câmera e HUD**, com a câmera fixa, girando com o carro ou atrás do carro e a seta laranja da velocidade, que, desligada, dá lugar a um velocímetro no canto do HUD, e o medidor de desempenho, desligado por padrão, que mostra na corrida o FPS, o tempo de quadro (médio e pior), o tempo de JavaScript, a resolução do 3D em uso, os triângulos e as chamadas de desenho; **Gráficos**, com a predefinição alta, média, baixa ou mínima (50%, sem sombras nem efeitos, para máquinas bem fracas), ou cada opção separada: resolução do 3D de 25% a 100%, resolução dinâmica (abaixo do FPS alvo, 30 na alta e na média e 60 na baixa, o 3D perde resolução, até metade da escolhida, até o FPS voltar), sombras, oclusão de ambiente, brilho e antisserrilhado; e o **Benchmark**; Esc volta uma tela, para a categoria de onde veio), **Controles**, **Laboratório de cálculo** e **Créditos**, e ainda **Montar Interlagos com matrizes** (veja abaixo). A pausa tem **Continuar**, **Reiniciar a corrida**, **Configurações** (as mesmas categorias, sem o Benchmark) e **Voltar ao menu**; Esc nunca tira o jogador da corrida sozinho.

Desempenho contra o relógio (medido antes dos robôs) num Ryzen com GPU integrada (AMD Radeon Graphics), em 1920×1080: cerca de 34 a 43 FPS na predefinição alta, 62 na média e 70 a 150 na baixa. Para medir em outra máquina, use **Configurações → Benchmark**: o piloto automático dá as 3 voltas e, no fim, o item mostra o FPS médio e o pior 5% dos quadros com os gráficos escolhidos (o tempo não entra no ranking; Esc → Voltar ao menu cancela). Atalhos: `?benchmark` começa direto; `?medidor` liga o medidor só nesta visita; `?correr&piloto&medir` mede só 8 s (com `&relogio`, sem os robôs) e escreve a linha `MEDIDA` no console.

### Matrizes à vista

**Montar Interlagos com matrizes** (menu principal) mostra, em 6 etapas animadas, como os pontos do GPS viram a pista do jogo: os pontos em graus; a matriz D trocando graus por metros; a translação que leva o centro para a origem; a matriz de covariância C e seus autovetores (PCA); a rotação R(−θ), com a matriz mudando durante o giro; e a comparação com a pista do jogo (diferença menor que 1 cm). Tudo é calculado na hora a partir das latitudes e longitudes guardadas em `interlagos.json`, pelo módulo `src/engine/math/alinhamento.ts` (o mesmo caminho do repositório `algebra-linear-vector-circuit`). ← → trocam a etapa, Espaço repete a animação, Enter na última etapa começa a corrida; `?montagem=5` abre direto numa etapa.

Na corrida, a tecla **M** (ou Configurações › Câmera e HUD › Matriz do carro) mostra R(θ) ao lado da planta: as colunas da matriz são a frente e a esquerda do carro, e a posição anda com p ← p + Δs·R(θ)·(1, 0).

## Identidade visual

O jogo parece uma maquete de engenharia da pista sobre a mesa: facetas foscas, grama sálvia, asfalto grafite, muros e placas de concreto com canto chanfrado, carro cobalto e o **vetor velocidade em laranja** como assinatura. As regras estão em [DESIGN.md](DESIGN.md) e os valores em `src/web/estilo/tokens.css`.

## Arquitetura

```text
src/                 o código-fonte em TypeScript e o site (HTML, CSS, fontes, pistas)
  index.html         jogo
  lab.html           laboratório matemático
  engine/            motor sem dependência de navegador (roda igual no Node, na Web e, no futuro, no PS2)
    math/            vec2.ts (vetores), mat2.ts (matrizes 2×2, rotação)
    calculus/        expr.ts (expressões), functions.ts, limits.ts, derivative.ts, integral.ts
    physics/         car.ts (modelo dv/dt = a − k·v com solução exata)
    game/            track.ts (pista), race.ts (estados, voltas, telemetria, robôs, classificação),
                     piloto.ts (piloto automático dos robôs), ranking.ts
  web/               adaptador da plataforma Web: main.ts (laço e teclado), render3d.ts (a maquete 3D, Three.js),
                     render.ts (HUD, planta, menus em Canvas 2D), lab.ts, lab.css
    estilo/          tokens.css e tokens.ts: cores e tipografia, fonte única para o 3D, o HUD e o laboratório
    fontes/          Saira e Saira Stencil One (Google Fonts, licença OFL), servidas localmente
    realista/        texturas PBR e céu (Poly Haven, CC0) e o carro 3D (CC-BY, ver CREDITOS.md)
    tracks/          pistas em JSON (metros): Interlagos (dados reais) e Circuito de Treino (sintético)
tests/          testes automatizados (node:test)
scripts/        servidor estático e exemplos de terminal
docs/ia/        registro do uso de IA
build/               JavaScript gerado pelo `npm run build` a partir de src/ (fora do git)
tsconfig.json        configuração do TypeScript do jogo (modo estrito)
tsconfig.node.json   configuração para conferir os tipos dos testes e scripts
```

O motor (`src/engine/`) não usa `window`, `document` nem Canvas. Assim, a versão de PlayStation 2 (AthenaEnv, planejada para depois) só precisa de um novo adaptador de desenho e controles. A física usa **passo fixo** de 1/60 s, para o jogo se comportar igual em qualquer máquina.

```mermaid
flowchart TD
  A[Menu: escolher pista] --> B[Contagem 3-2-1]
  B --> C[Ler teclado]
  C --> D[Física: velocidade e posição]
  D --> E[Checkpoints e voltas]
  E --> F[Desenhar quadro]
  F --> G{3 voltas completas?}
  G -->|Não| C
  G -->|Sim| H[Resultado + ranking]
  H --> A
```

## Algoritmos (AED)

| Fundamento | Onde está |
|---|---|
| Entrada | teclado (`src/web/main.ts`: `lerControles`), pistas em JSON, formulários do laboratório |
| Saída | desenho do quadro, HUD, tela de resultado, tabelas e gráficos do laboratório |
| Condicionais | dentro/fora da pista, freio × ré, batida no muro, checkpoint na ordem certa, fim da corrida (`src/engine/game/race.ts`, `src/engine/game/track.ts`) |
| Laços | laço principal com passo fixo (`quadro` em `src/web/main.ts`), busca do ponto mais próximo da pista (`maisProximo`) |
| Vetores e matrizes | posição, velocidade e direção como vetores; matriz de rotação R(θ) |
| Ordenação | ranking dos 5 melhores tempos por **ordenação por inserção** (`src/engine/game/ranking.ts`) |
| Máquina de estados | `contagem → corrida ⇄ pausa → resultado` |
| Busca binária | ponto da pista a uma distância s, no comprimento acumulado (`pontoNaDistancia` em `src/engine/game/track.ts`) |
| Piloto automático (IA dos robôs) | escolhe a faixa com mais espaço livre e a velocidade que permite frear antes de cada curva (`src/engine/game/piloto.ts`) |
| Classificação | ordenação por chegada e, de quem não chegou, pela distância percorrida (`classificacao` em `src/engine/game/race.ts`) |
| Leitor de expressões | analisador sintático recursivo que transforma texto em árvore (`src/engine/calculus/expr.ts`) |

## Os quatro conteúdos de Cálculo

Todos têm exemplo executável (`npm run exemplos` e o laboratório), cálculo verificável (cada resultado simbólico é conferido por um método numérico independente) e interpretação no jogo.

### Aula 1 — Funções (`src/engine/calculus/functions.ts`)

Sete tipos, cada um com fórmula, domínio, imagem, tabela de entrada e saída e gráfico:

| Tipo | Fórmula padrão | Domínio | Imagem | Uso no jogo |
|---|---|---|---|---|
| Constante | f(t) = 9 | ℝ | {9} | aceleração do motor (m/s²) |
| Afim | f(t) = 9t + 5 | ℝ | ℝ | velocidade sem atrito v = v₀ + at |
| Quadrática | f(t) = 4,5t² + 5t | ℝ | [−1,388889, +∞) | posição s = s₀ + v₀t + at²/2 |
| Exponencial | f(t) = 75e^(−0,12t) | ℝ | (0, +∞) | velocidade ao soltar o acelerador |
| Logarítmica | f(t) = −0,35·ln(t) + 4 | (0, +∞) | ℝ | **altura da câmera** = 150 / z, com z = −0,35·ln(1 + v) + 4: a câmera sobe com a velocidade (`src/web/main.ts`) |
| Trigonométrica | f(t) = sen(t) | ℝ | [−1, 1] | componente y da direção (cos θ, sen θ) |
| Modular | f(t) = \|t\| | ℝ | [0, +∞) | distância lateral ao centro da pista |

A imagem da quadrática vem do vértice: y_v = c − b²/(4a). A imagem num intervalo [a, b] é obtida por amostragem e aparece marcada como "amostrada". Parâmetros inválidos geram erro, por exemplo `a = 0` numa afim ("seria constante") ou valores que não são números.

### Aula 2 — Limites (`src/engine/calculus/limits.ts`)

O cálculo é numérico: o código se aproxima do ponto por h = 10⁻¹, …, 10⁻⁷ de cada lado (ou x = 10, …, 10⁷ no infinito) e classifica o resultado como finito, infinito, oscilante ou indefinido. O limite bilateral existe quando os dois limites laterais são finitos e iguais. A continuidade exige que f(a) exista e seja igual ao limite.

| Caso do jogo | Resultado | Interpretação |
|---|---|---|
| v(t) = 75e^(−0,12t), t → +∞ | 0 | sem acelerar, o carro para |
| v(t) = 75 − 75e^(−0,12t), t → +∞ | 75 | **velocidade máxima** = a/k = 9/0,12 = 75 m/s = 270 km/h |
| k(d) = 0,12 se d ≤ 6, 1,2 se d > 6; d → 6 | **não existe** (0,12 ≠ 1,2) | o atrito muda de uma vez na borda da pista |
| (t² − 4)/(t − 2), t → 2 | 4 | 0/0, mas o limite é a velocidade instantânea s'(2) |
| 100/v, v → 0 | **não existe** (−∞ à esquerda, +∞ à direita) | parado, o carro nunca percorre os 100 m |

### Aula 3 — Derivadas (`src/engine/calculus/derivative.ts`)

A derivada é **simbólica**: o programa percorre a árvore da expressão aplicando as regras e registra quais usou. São 10 regras: constante, potência, soma/subtração, constante multiplicativa, produto, quociente, cadeia, exponencial, trigonométrica e logarítmica. Cada resultado é conferido contra a derivada numérica por diferença central, f'(x) ≈ [f(x+h) − f(x−h)]/2h.

| Entrada | Saída | Regras |
|---|---|---|
| 5 | 0 | constante |
| x^3 | 3x^2 | potência |
| t^2 + 3t | 2t + 3 | soma, potência, constante multiplicativa |
| t*exp(-t) | exp(-t) + t*(-exp(-t)) | produto, exponencial, cadeia |
| t/(1 + t) | (1 + t - t)/(1 + t)^2 | quociente |
| sen(2t) | 2cos(2t) | trigonométrica, cadeia |

No jogo, a velocidade é a derivada da posição e a aceleração é a derivada da velocidade. O modelo do carro é a equação diferencial **dv/dt = a − k·v**.

### Aula 4 — Integrais (`src/engine/calculus/integral.ts`)

A integral indefinida também é simbólica, com 8 regras: constante, potência, ln|x| para n = −1, soma/subtração, constante multiplicativa, exponencial, trigonométrica e **substituição** u = kx + b. A integral definida usa o Teorema Fundamental do Cálculo, F(b) − F(a), e é conferida pela regra de Simpson com n = 1000.

| Entrada | Primitiva | Definida |
|---|---|---|
| 3 | 3x + C | ∫₀² = 6 |
| x^2 | x^3/3 + C | ∫₀³ = 9 |
| exp(x) | exp(x) + C | ∫₀¹ = 1,718282 |
| sen(x) | -cos(x) + C | ∫₀^π = 2 |
| cos(3x + 1) | sen(3x + 1)/3 + C | ∫₀¹ = −0,532758 |
| 5 + 3t | 5t + 3*(t^2/2) + C | **∫₀⁸ = 136 m** |

Casos especiais são tratados com mensagem de erro: `x*exp(x)` exige integração por partes, que não foi implementada; `1/x` em [−1, 1] é uma integral imprópria; limites infinitos também são recusados.

**Onde a integral aparece no jogo:**

- `src/engine/physics/car.ts` usa a solução exata da EDO. A cada passo, v(t) = a/k + (v₀ − a/k)e^(−kt), e o deslocamento é a integral exata Δs = (a/k)·dt + (v₀ − a/k)(1 − e^(−k·dt))/k.
- A tela de resultado mostra a distância de duas formas: pelo odômetro (soma de |Δp|) e por **∫|v| dt pela regra dos trapézios** sobre a telemetria. Um teste automatizado confere que as duas concordam em menos de 1%.

## Geometria analítica no jogo

- **Direção do carro:** d = R(θ)·(1, 0), com R(θ) = [[cos θ, −sen θ], [sen θ, cos θ]].
- **Batida no muro (projeção vetorial):** o muro fica a 8 m da borda do asfalto. Se o carro passa dele, volta para a face do muro ao longo da normal e fica só com a componente da velocidade paralela ao muro: v' = v·cos φ, com cos φ = produto escalar entre a direção do carro e a tangente do muro (`colidirComMuro` em `src/engine/game/track.ts`). De raspão quase nada se perde; de frente, o carro para.
- **O vetor velocidade na pista:** a seta laranja sai da frente do carro na direção R(θ)·(1, 0), com 0,5 m de comprimento por m/s; a velocidade em km/h é escrita na ponta.
- **Bordas da pista 3D:** cada ponto da linha central é deslocado pela normal média dos dois segmentos vizinhos (a tangente girada 90° por R(π/2)), dividida pelo cosseno do ângulo da junta, para a faixa não abrir nas curvas (`deslocarLinha` em `src/engine/game/track.ts`).
- **Do plano para o 3D:** o ponto (x, y) do motor vira (x, 0, −y) na cena, e o ângulo θ do carro vira uma rotação em torno do eixo vertical.
- **Dentro ou fora da pista:** projeção do carro sobre cada segmento da linha central, t = (AP·AB)/(AB·AB), e comparação da distância com a meia-largura.
- **Piloto dos robôs:** a velocidade máxima de uma curva de raio R sai do próprio modelo de giro do carro. O raio da trajetória é R = v/ω, com ω = giro/(1 + v/45), o que dá a equação do 2º grau v²/45 + v − giro·R = 0 e v = (45/2)(√(1 + 4·giro·R/45) − 1) (`velocidadeNaCurva` em `src/engine/physics/car.ts`). O raio de cada trecho à frente é o do círculo pelos pontos 10 m antes e depois, R = abc/(4·área), com a área pelo produto vetorial (`raioDaCurva`). Para chegar a cada trecho a d metros já na velocidade certa, o robô respeita v² ≤ v_curva² + 2·a·d (Torricelli). A dificuldade é a fração da velocidade de curva que cada robô arrisca.
- **Contato entre carros:** os carros são vistos em coordenadas de pista (s ao longo da linha central e deslocamento lateral, com o sinal dado pelo produto vetorial). Se dois se sobrepõem, cada um recua metade da sobreposição ao longo da reta entre os centros. A distância mínima depende do cosseno entre a frente de cada carro e essa reta: lado a lado ≈ 1,9 m, em fila ≈ 4,7 m.
- **Checkpoints e voltas:** a linha do checkpoint é a tangente girada 90°. O cruzamento é detectado pela interseção do segmento do movimento com essa linha, resolvendo P₁ + t·r = Q₁ + u·s com produto vetorial 2D.

**Pista de Interlagos:** `src/web/tracks/interlagos.json` é gerada pelo repositório de Álgebra Linear (`algebra-linear-vector-circuit`, comando `python codigo/executar.py`) a partir de dados reais do OpenStreetMap: projeção linear para metros, alinhamento pelos autovetores da covariância e transformação afim em coordenadas homogêneas. O perímetro reconstruído é 4.300,5 m, contra 4.309 m oficiais (−0,20%).

## Testes e validação

`npm test` cobre:

- leitura de expressões, incluindo entradas inválidas;
- cada regra de derivação e de integração, sempre com conferência numérica;
- integrais definidas contra Simpson;
- os casos de limite, incluindo limites infinitos e oscilantes, e a continuidade;
- os parâmetros inválidos de funções;
- a física (passo exato × integração numérica fina, velocidade terminal);
- a pista e uma corrida inteira simulada por um piloto automático;
- os robôs: velocidade de curva (inversa do raio de giro), coordenadas de pista, grid de largada, uma volta sem bater no muro com o mais arrojado chegando antes, e um robô que não fica preso atrás de um carro parado;
- o ranking.

## Uso de inteligência artificial

O desenvolvimento foi **agêntico**, com o Claude Code (modelo Claude Opus 5.5), o que o enunciado de CDI permite ("Aceitam-se quaisquer linguagens, plataformas e ferramentas de IA"). O registro está em [docs/ia/registro-prompts.md](docs/ia/registro-prompts.md): ferramentas, etapas, ajustes e validação.

## Limitações

- Física "arcade": não há derrapagem nem inércia lateral.
- Os robôs seguem a linha central (com desvios para ultrapassar), não o traçado ideal de corrida. Um robô preso em outro carro por mais de 1,5 s fica "fantasma" por 3 s e atravessa os outros para se soltar.
- A derivada simbólica não simplifica tudo; por exemplo, `(1 + t - t)/(1 + t)^2` não é reduzido a `1/(1 + t)^2`. O valor numérico está correto e é conferido.
- A integração cobre as regras listadas. Partes e frações parciais não foram implementadas.
- O limite é numérico (aproximação por sequências), não simbólico.
- A versão PS2 ainda não foi feita.

## Licença

MIT para o código. Os assets de terceiros têm licença própria (detalhes em `src/web/realista/CREDITOS.md`):

- Texturas e céu: [Poly Haven](https://polyhaven.com), CC0.
- Carro: baseado em ["2026 Cadillac MAC-26"](https://sketchfab.com/3d-models/2026-cadillac-mac-26-95bcd37aa7c649779efc33b90b6c023e), de [Dave Love SketchFab](https://sketchfab.com/Tyler_Dave), CC-BY-4.0, com as marcas reais removidas.
- Fontes: Saira e Saira Stencil One, OFL.
