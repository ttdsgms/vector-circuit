# VECTOR CIRCUIT

Jogo de corrida 2D com visão de cima, contra o relógio, com um **motor matemático próprio**: vetores, matrizes, funções, limites, derivadas e integrais escritos do zero em JavaScript, sem engine nem bibliotecas.

Projeto final de **Algoritmos e Estruturas de Dados I (AV2)** e **Cálculo Diferencial e Integral (AP2)**. Engenharia de Software, UniCatólica RN, 2026.2.

**Integrante:** Tiago (_completar nome completo e matrícula_), trabalho individual.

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

Requisito: **Node.js 20 ou mais recente**. Não há dependências para instalar.

```powershell
npm start
```

Depois abra **http://localhost:8080/** (jogo) ou **http://localhost:8080/lab.html** (laboratório).

O servidor (`scripts/serve.js`) entrega a pasta `src/` como raiz do site. Ele é necessário porque o navegador bloqueia módulos JavaScript abertos direto do disco (`file://`).

```powershell
npm test
```

O comando acima roda os testes automatizados (36 casos, `node --test`).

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
| P ou Esc | pausar (Esc na pausa volta ao menu) |
| Enter | confirmar |
| L (no menu) | abrir o laboratório |

## Arquitetura

```text
src/                 o site inteiro (é a raiz servida por npm start)
  index.html         jogo
  lab.html           laboratório matemático
  engine/            motor sem dependência de navegador (roda igual no Node, na Web e, no futuro, no PS2)
    math/            vec2.js (vetores), mat2.js (matrizes 2×2, rotação)
    calculus/        expr.js (expressões), functions.js, limits.js, derivative.js, integral.js
    physics/         car.js (modelo dv/dt = a − k·v com solução exata)
    game/            track.js (pista), race.js (estados, voltas, telemetria), ranking.js
  web/               adaptador da plataforma Web: main.js (laço e teclado), render.js (Canvas 2D), lab.js, lab.css
    tracks/          pistas em JSON (metros): Interlagos (dados reais) e Circuito de Treino (sintético)
tests/          testes automatizados (node:test)
scripts/        servidor estático e exemplos de terminal
docs/ia/        registro do uso de IA (prompts, resultados, validação)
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
| Entrada | teclado (`src/web/main.js`: `lerControles`), pistas em JSON, formulários do laboratório |
| Saída | desenho do quadro, HUD, tela de resultado, tabelas e gráficos do laboratório |
| Condicionais | dentro/fora da pista, freio × ré, checkpoint na ordem certa, fim da corrida (`src/engine/game/race.js`) |
| Laços | laço principal com passo fixo (`quadro` em `src/web/main.js`), busca do ponto mais próximo da pista (`maisProximo`) |
| Vetores e matrizes | posição, velocidade e direção como vetores; matriz de rotação R(θ) |
| Ordenação | ranking dos 5 melhores tempos por **ordenação por inserção** (`src/engine/game/ranking.js`) |
| Máquina de estados | `contagem → corrida ⇄ pausa → resultado` |
| Leitor de expressões | analisador sintático recursivo que transforma texto em árvore (`src/engine/calculus/expr.js`) |

## Os quatro conteúdos de Cálculo

Todos têm exemplo executável (`npm run exemplos` e o laboratório), cálculo verificável (cada resultado simbólico é conferido por um método numérico independente) e interpretação no jogo.

### Aula 1 — Funções (`src/engine/calculus/functions.js`)

Sete tipos, cada um com fórmula, domínio, imagem, tabela de entrada e saída e gráfico:

| Tipo | Fórmula padrão | Domínio | Imagem | Uso no jogo |
|---|---|---|---|---|
| Constante | f(t) = 9 | ℝ | {9} | aceleração do motor (m/s²) |
| Afim | f(t) = 9t + 5 | ℝ | ℝ | velocidade sem atrito v = v₀ + at |
| Quadrática | f(t) = 4,5t² + 5t | ℝ | [−1,388889, +∞) | posição s = s₀ + v₀t + at²/2 |
| Exponencial | f(t) = 75e^(−0,12t) | ℝ | (0, +∞) | velocidade ao soltar o acelerador |
| Logarítmica | f(t) = −0,35·ln(t) + 4 | (0, +∞) | ℝ | **zoom da câmera** z = −0,35·ln(1 + v) + 4, usado em `src/web/main.js` |
| Trigonométrica | f(t) = sen(t) | ℝ | [−1, 1] | componente y da direção (cos θ, sen θ) |
| Modular | f(t) = \|t\| | ℝ | [0, +∞) | distância lateral ao centro da pista |

A imagem da quadrática vem do vértice: y_v = c − b²/(4a). A imagem num intervalo [a, b] é obtida por amostragem e aparece marcada como "amostrada". Parâmetros inválidos geram erro, por exemplo `a = 0` numa afim ("seria constante") ou valores que não são números.

### Aula 2 — Limites (`src/engine/calculus/limits.js`)

O cálculo é numérico: o código se aproxima do ponto por h = 10⁻¹, …, 10⁻⁷ de cada lado (ou x = 10, …, 10⁷ no infinito) e classifica o resultado como finito, infinito, oscilante ou indefinido. O limite bilateral existe quando os dois limites laterais são finitos e iguais. A continuidade exige que f(a) exista e seja igual ao limite.

| Caso do jogo | Resultado | Interpretação |
|---|---|---|
| v(t) = 75e^(−0,12t), t → +∞ | 0 | sem acelerar, o carro para |
| v(t) = 75 − 75e^(−0,12t), t → +∞ | 75 | **velocidade máxima** = a/k = 9/0,12 = 75 m/s = 270 km/h |
| k(d) = 0,12 se d ≤ 6, 1,2 se d > 6; d → 6 | **não existe** (0,12 ≠ 1,2) | o atrito muda de uma vez na borda da pista |
| (t² − 4)/(t − 2), t → 2 | 4 | 0/0, mas o limite é a velocidade instantânea s'(2) |
| 100/v, v → 0 | **não existe** (−∞ à esquerda, +∞ à direita) | parado, o carro nunca percorre os 100 m |

### Aula 3 — Derivadas (`src/engine/calculus/derivative.js`)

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

### Aula 4 — Integrais (`src/engine/calculus/integral.js`)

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

- `src/engine/physics/car.js` usa a solução exata da EDO. A cada passo, v(t) = a/k + (v₀ − a/k)e^(−kt), e o deslocamento é a integral exata Δs = (a/k)·dt + (v₀ − a/k)(1 − e^(−k·dt))/k.
- A tela de resultado mostra a distância de duas formas: pelo odômetro (soma de |Δp|) e por **∫|v| dt pela regra dos trapézios** sobre a telemetria. Um teste automatizado confere que as duas concordam em menos de 1%.

## Geometria analítica no jogo

- **Direção do carro:** d = R(θ)·(1, 0), com R(θ) = [[cos θ, −sen θ], [sen θ, cos θ]].
- **Cantos do carro desenhado:** cada canto local é girado por R(θ) e somado à posição.
- **Dentro ou fora da pista:** projeção do carro sobre cada segmento da linha central, t = (AP·AB)/(AB·AB), e comparação da distância com a meia-largura.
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
- o ranking.

## Uso de inteligência artificial

O desenvolvimento foi **agêntico**, com o Claude Code (modelo Claude Opus 5.5), o que o enunciado de CDI permite ("Aceitam-se quaisquer linguagens, plataformas e ferramentas de IA"). O registro completo está em [docs/ia/registro-prompts.md](docs/ia/registro-prompts.md): ferramenta, objetivo, texto integral de cada prompt, resultado, ajustes e validação humana.

## Limitações

- Física "arcade": não há derrapagem nem inércia lateral.
- A derivada simbólica não simplifica tudo; por exemplo, `(1 + t - t)/(1 + t)^2` não é reduzido a `1/(1 + t)^2`. O valor numérico está correto e é conferido.
- A integração cobre as regras listadas. Partes e frações parciais não foram implementadas.
- O limite é numérico (aproximação por sequências), não simbólico.
- A versão PS2 ainda não foi feita.

## Licença

MIT.
