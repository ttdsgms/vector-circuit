---
name: VECTOR CIRCUIT
description: Maquete low poly de Interlagos sobre uma mesa, com o vetor velocidade desenhado na pista.
colors:
  grafite: "#2e3440"
  grafite-claro: "#4c5566"
  salvia: "#8db27a"
  salvia-escura: "#5f8a52"
  concreto: "#c7ccd1"
  concreto-claro: "#e3e6e9"
  cobalto: "#2449d8"
  laranja: "#ff6a13"
  nevoa: "#afc3d6"
  mesa: "#7d8a99"
  brita: "#b3ae9f"
  branco-zebra: "#f4f5f2"
  papel: "#ffffff"
  cobalto-escuro: "#1b3bb5"
  laranja-queimado: "#b33a00"
typography:
  display:
    fontFamily: "'Saira Stencil One', 'Saira', system-ui, sans-serif"
    fontSize: "64px"
    fontWeight: 400
    lineHeight: 1
  headline:
    fontFamily: "'Saira Stencil One', 'Saira', system-ui, sans-serif"
    fontSize: "36px"
    fontWeight: 400
    lineHeight: 1.15
    fontFeature: "tnum"
  title:
    fontFamily: "'Saira', system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1.2
  body:
    fontFamily: "'Saira', system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 500
    lineHeight: 1.55
  label:
    fontFamily: "'Saira', system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  none: "0px"
spacing:
  espaco: "8px"
  margem: "24px"
  modulo: "32px"
components:
  placa:
    backgroundColor: "{colors.concreto-claro}"
    textColor: "{colors.grafite}"
    rounded: "{rounded.none}"
    padding: "18px"
  placa-secundaria:
    backgroundColor: "{colors.concreto}"
    textColor: "{colors.grafite}"
    rounded: "{rounded.none}"
    padding: "8px 16px"
  button-primary:
    backgroundColor: "{colors.cobalto}"
    textColor: "#ffffff"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "8px 18px"
  button-primary-hover:
    backgroundColor: "#1b3bb5"
  button-secondary:
    backgroundColor: "{colors.concreto}"
    textColor: "{colors.grafite}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "4px 12px"
  button-secondary-hover:
    backgroundColor: "{colors.nevoa}"
  input:
    backgroundColor: "#ffffff"
    textColor: "{colors.grafite}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "6px 10px"
  nav-link:
    backgroundColor: "{colors.concreto}"
    textColor: "{colors.grafite}"
    rounded: "{rounded.none}"
    padding: "6px 14px"
  nav-link-hover:
    backgroundColor: "{colors.concreto-claro}"
---

# Design System: VECTOR CIRCUIT

## Overview

**Creative North Star: "A Maquete de Engenharia"**

VECTOR CIRCUIT é uma maquete de engenharia de Interlagos apoiada numa mesa: facetas foscas e planas, como papel-cartão pintado e resina, sobre uma base clara de borda visível, num tampo de ardósia, com uma névoa azul-acinzentada além da borda da maquete. O traçado é o real, em metros, e o carro carrega o vetor velocidade desenhado na pista, em laranja. Recusa o padrão do gênero: corrida escura com neon, HUD brilhante e tipografia itálica "techno".

Tudo que fica por cima da cena (HUD, menu, pausa, resultado, laboratório) é feito de placas de concreto com dois cantos chanfrados, Saira para texto e Saira Stencil One para a marca e os números grandes, algarismos tabulares. A densidade é baixa durante a corrida (três placas: tempo, planta, velocidade) e média no laboratório, que é a mesma maquete em modo de trabalho.

A cor é funcional e escassa: grafite, sálvia e concreto formam o mundo; cobalto marca o jogador e a ação principal; laranja marca o vetor e o que pede atenção. Uma fonte única de tokens (`src/web/estilo/tokens.css`) alimenta o CSS, o Canvas 2D e o Three.js por `getComputedStyle` (`tokens.ts`).

**Key Characteristics:**
- Low poly com `flatShading` e `MeshLambertMaterial`: fosco, sem brilho especular. A única exceção é a pintura do carro, uma miniatura de resina envernizada (`MeshPhysicalMaterial` com clearcoat) que reflete um ambiente de estúdio suave.
- Placas de concreto chanfradas no canto superior esquerdo e no inferior direito, com aresta inferior mais escura.
- Duas cores de sinal com papéis fixos: cobalto (jogador, ação) e laranja (vetor, zebras, alerta, foco).
- Saira Stencil One só em marca e numerais grandes; Saira em todo o resto; dígitos tabulares.
- Números e texto em pt-BR (vírgula decimal, `toLocaleString('pt-BR')` e o formatador `exibir` no laboratório).

## Colors

Uma paleta de maquete fosca e fria, com duas cores de sinal saturadas e mais nada.

### Primary
- **Cobalto do Carro** (cobalto): a carroceria do carro do jogador, o ponto do carro na planta e o fundo dos botões de ação principal do laboratório. Hover dos botões escurece para #1b3bb5.

### Secondary
- **Laranja de Sinal** (laranja): o vetor velocidade (haste e ponta piramidal, com `emissiveIntensity` 0.25), as zebras laranja e branco, a borda das placas de alerta e da pista selecionada no menu, o anel de foco (`:focus-visible`, 3px) e as curvas dos gráficos v(t) e f(t), com preenchimento a 18% de opacidade. A mensagem de erro do laboratório usa o laranja queimado #b33a00 para ter contraste como texto.

### Neutral
- **Grafite de Asfalto** (grafite): asfalto, texto principal, traçado da planta, rodas e cockpit.
- **Grafite Claro** (grafite-claro): texto secundário e rótulos, troncos das árvores, fileiras de assentos da arquibancada.
- **Sálvia** (salvia): o gramado facetado do terreno.
- **Sálvia Escura** (salvia-escura): copas das árvores, faces baixas do relevo e luz de chão do hemisfério.
- **Concreto** (concreto): muros, degraus da arquibancada, aresta inferior das placas, placas secundárias (ajuda, botões de exemplo, navegação do laboratório).
- **Concreto Claro** (concreto-claro): face das placas do HUD e dos módulos do laboratório, e a base de papel-cartão da maquete.
- **Névoa** (nevoa): fundo da cena, neblina (`Fog` de 250 a 1400 m na corrida), luz de céu, véu da pausa e do resultado (60% e 55%) e fundo da página do laboratório.
- **Tampo da Mesa** (mesa): o plano da mesa sob a maquete.
- **Branco de Zebra** (branco-zebra): metade branca das zebras, linhas de borda do asfalto, xadrez da chegada e asas do carro.

### Named Rules
**The Two Signals Rule.** Cobalto só para o carro do jogador e a ação principal; laranja só para o vetor velocidade, as zebras, os alertas, o foco/seleção e as curvas dos gráficos. Nenhuma outra peça da maquete recebe uma das duas: a arquibancada usa grafite claro porque "cobalto fica para o carro".

**The Kerbs Only In Curves Rule.** Zebra só onde a pista vira (ângulo entre segmentos vizinhos acima de 0,07 rad). Nas retas, a borda é a linha branca contínua.

**The One Source Rule.** Nenhuma cor nova em JavaScript: a cena e o HUD leem `COR` de `tokens.ts`, que lê `tokens.css`.

## Typography

**Display Font:** Saira Stencil One (com Saira, system-ui)
**Body Font:** Saira variável, 100 a 900 (com system-ui)

**Character:** O estêncil de prancheta técnica para marca e cronômetro, uma sans de engenharia regular para todo o resto. Ambas auto-hospedadas em `src/web/fontes/` (OFL), com `font-display: block` e `fontesProntas` esperando o carregamento antes do primeiro texto no Canvas.

### Hierarchy
- **Display** (Stencil, 64px, `--t-5`): só a marca VECTOR CIRCUIT no menu. A contagem de largada usa o mesmo estêncil a 112px, como numeral único.
- **Headline** (Stencil, 36px, `--t-4`): cronômetro da volta, "Pausa", "Corrida concluída". No laboratório, o h1 usa Saira 700 a 36px.
- **Title** (Saira 700, 24px, `--t-3`): nome da pista nas placas, velocidade na ponta do vetor, títulos dos módulos (h2) e a fórmula do laboratório.
- **Body** (Saira 500, 18px, `--t-2`, entrelinha 1.55): volta atual, avisos, linhas do resultado, texto do laboratório (até 62ch).
- **Label** (Saira 500, 14px, `--t-1`): descrições, legenda "200 m", ajuda de teclas, rótulos e tabelas do laboratório, campos e botões.

### Named Rules
**The Tabular Figures Rule.** Todo número que muda é tabular: `font-variant-numeric: tabular-nums` no CSS e `textoTabular` no Canvas (cada dígito na largura do "0"), para o cronômetro e a velocidade não tremerem.

**The Stencil Is Scarce Rule.** Saira Stencil One só na marca, no cronômetro, na contagem e nos títulos de estado (Pausa, Corrida concluída). Nunca em texto corrido, rótulos ou botões.

## Layout

O jogo é tela cheia: um canvas WebGL (`#cena`) com um canvas 2D por cima (`#tela`) para HUD e menus. Margem fixa de 24px (`MARGEM`) até a borda; o menu usa margem dupla (48px).

- **Corrida:** tempo e voltas em placa de 250 × 112px no canto superior esquerdo; planta em placa quadrada no canto superior direito (17% da largura, entre 160 e 220px); velocidade numa placa de 40px de altura logo além da ponta do vetor, presa entre as margens; avisos centralizados na base; contagem a 30% da altura.
- **Menu:** marca no alto à esquerda; pistas como placas de 76px de altura (até 460px de largura, 12px entre elas) na base à esquerda; ajuda de teclas em placa secundária abaixo; recordes à direita a partir de 900px de largura.
- **Laboratório:** coluna de até 1120px, 32px de respiro lateral, módulos com 32px entre si e 28/32/24px de padding interno; grade de duas colunas que vira uma abaixo de 880px.
- **Ritmo:** base de 8px (`--espaco`); 24px nas margens do HUD; 32px entre módulos do laboratório.

## Elevation & Depth

A profundidade vem da própria maquete fotografada: sol quente de fim de tarde (#fff0d8, 2.8) baixo de sudoeste com sombras longas e macias (PCF, mapa 4096 em gráficos altos), luz de hemisfério névoa sobre sálvia escura, preenchimento azulado do lado oposto, neblina na cor do fundo e mapeamento de tons neutro com exposição 0,7 (calibrada para o gramado iluminado bater com o token sálvia). Em gráficos altos, o pós-processamento acrescenta oclusão de ambiente (GTAO), o desfoque tilt-shift que faz a cena ler como miniatura e uma vinheta leve. Nuvens de algodão low poly pairam sobre a mesa e projetam sombra na pista. A base da maquete tem 14m de espessura e fica 7m acima do tampo, então a borda clara aparece. As placas 2D têm uma única sombra macia, deslocada para baixo, como placas apoiadas sobre a cena.

### Shadow Vocabulary
- **Sombra de placa** (`shadowColor rgba(46, 52, 64, 0.28)`, blur 14, offset Y 5 no Canvas; `box-shadow: 0 5px 14px rgba(46, 52, 64, 0.22)` no laboratório): toda placa de concreto.
- **Espessura de placa** (faixa de 3px em concreto na borda inferior, até o chanfro): a aresta da placa, no Canvas e via `::after` no laboratório.

### Named Rules
**The Matte Model Rule.** Materiais foscos com `flatShading`; o único material emissivo é o do vetor velocidade, a 0.3, para ele ler acima da sombra sem virar neon; o único com brilho é a pintura envernizada do carro.

## Shapes

Placas retangulares sem arredondamento, com dois chanfros a 45°: canto superior esquerdo e canto inferior direito. No Canvas, o chanfro é `min(--chanfro, altura/3)` (10px); no CSS, `clip-path` de polígono com 10px nos módulos, 8px na navegação e 6px nos botões. Campos de texto são retângulos retos (`border-radius: 0`) com traço de 1.5px em concreto. As formas da cena são poliedros de poucas faces: icosaedro nas copas, cilindros de 5 e 8 lados em troncos e rodas, ponta do vetor como pirâmide de quatro faces. O traçado da planta usa junção arredondada e o carro é um ponto circular, sinais de desenho técnico, não de plástico.

## Components

### Placa de concreto (assinatura)
O contêiner de tudo. Face em concreto claro, chanfros de 10px, sombra de placa e aresta inferior de 3px em concreto. Variante com borda laranja de 3px para alerta e para a pista selecionada (com triângulo laranja à esquerda). Variante secundária em concreto para ajuda de teclas.

### Velocidade na ponta do vetor (assinatura)
Placa pequena (40px) com "NN km/h" em Saira 700 24px tabular, posicionada 14px além da ponta do vetor e na direção dele; com o carro parado, fica abaixo do carro. A largura reserva "000 km/h" para não pular.

### Planta (minimapa)
Placa quadrada com o traçado em grafite 2.5px, carro como ponto cobalto de 5px com contorno concreto claro, barra de escala de 200m com marcas nas pontas, e seta do norte em grafite com "N" (só quando a pista tem norte real, pois o traçado foi girado pela PCA).

### Buttons
- **Shape:** chanfrado por `clip-path` (6px), sem raio.
- **Primary:** fundo cobalto, texto branco, Saira 700 14px, padding 8px 18px.
- **Hover / Focus:** hover escurece para #1b3bb5; foco com contorno laranja de 3px e afastamento de 2px.
- **Secondary (exemplos):** fundo concreto, texto grafite, Saira 500, padding 4px 12px; hover em névoa.

### Inputs / Fields
- **Style:** fundo branco, traço de 1.5px em concreto, cantos retos, padding 6px 10px, dígitos tabulares.
- **Focus:** anel laranja de 3px. Hover escurece o traço para grafite claro.
- **Error:** mensagem abaixo do módulo em #b33a00, Saira 700, com `role="alert"`.

### Navigation
Links do laboratório como placas secundárias pequenas em concreto (chanfro 8px, padding 6px 14px), hover em concreto claro. A marca no topo, em estêncil 24px, volta ao jogo e fica cobalto no hover.

### Gráficos
Fundo branco, eixos e grade em concreto, rótulos em grafite claro, curva em laranja 2px com área sob a curva preenchida a 18%. No resultado da corrida, o gráfico v(t) segue a mesma receita, e a área sob a curva é a distância.

### Câmera
Na corrida, perspectiva de 40°, inclinada 42° da vertical, que segue o carro em um de dois modos escolhidos pelo jogador nas configurações (tecla C no menu ou na pausa, salvo no navegador): **fixa**, ao sul do carro e sem girar, para as setas nunca inverterem (padrão), ou **gira com o carro**, atrás dele e girando junto; suavização independente da taxa de quadros (k = 8) e olhar adiantado até 32m na direção do movimento. No menu, órbita lenta (0,05 rad/s) sobre a maquete inteira; parada quando há preferência por movimento reduzido.

## Do's and Don'ts

### Do:
- **Do** ler toda cor e fonte de `tokens.css` (via `COR`, `FONTE`, `TAMANHO`, `CHANFRO` no JavaScript).
- **Do** construir toda superfície de interface como placa de concreto chanfrada (10px) com sombra de placa e aresta inferior.
- **Do** usar dígitos tabulares em todo número que muda e formatar números em pt-BR.
- **Do** manter materiais 3D foscos e facetados (`MeshLambertMaterial`, `flatShading: true`).
- **Do** usar a borda laranja de 3px para o que pede atenção agora: alerta, seleção, foco.

### Don't:
- **Don't** usar cobalto fora do carro do jogador e da ação principal, nem laranja fora do vetor, zebras, alertas, foco/seleção e curvas de gráfico.
- **Don't** pôr zebra em reta; a borda da reta é a linha branca contínua.
- **Don't** arredondar placas, botões ou campos; o canto da maquete é chanfro ou reto.
- **Don't** usar fundo escuro com neon, HUD com brilho ou tipografia itálica "techno"; o único material emissivo é o vetor, a 0.25.
- **Don't** usar Saira Stencil One em texto corrido, rótulos ou botões.
- **Don't** carregar fontes ou bibliotecas da internet; tudo é servido localmente.
