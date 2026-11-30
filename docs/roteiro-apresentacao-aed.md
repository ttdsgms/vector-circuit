# Roteiro da apresentação: AED (AV2)

A apresentação é ao vivo: rodar o jogo, explicar trechos do código e responder perguntas. A professora pode pedir pequenas alterações na hora. Tempo sugerido: cerca de 8 minutos.

## 1. O problema em uma frase (30 s)

> "O VECTOR CIRCUIT simula um carro numa pista e cronometra 3 voltas. O jogador recebe o tempo e o ranking dos melhores tempos."

Entrada: teclado e arquivo da pista. Processamento: física, pista e voltas. Saída: tela do jogo, tempo e ranking.

## 2. Demonstração (2 min)

1. Rodar `npm install` (só na primeira vez), depois `npm start`, e abrir `http://localhost:8080/`.
2. Escolher a pista (↑↓) e apertar Enter. A contagem 3-2-1 aparece.
3. Dirigir uma volta. Mostrar o HUD (volta, tempo, velocidade) e o minimapa.
4. Sair da pista de propósito: aparece "FORA DA PISTA" e o carro perde velocidade.
5. Mostrar a tela de resultado e, no menu, o ranking.

## 3. Os fundamentos no código (4 min)

| Fundamento | Arquivo e função | O que dizer |
|---|---|---|
| **Entrada** | `src/web/main.ts`, `lerControles()` | "Leio as teclas pressionadas e transformo em acelerar, frear e direção." |
| **Laço de repetição** | `src/web/main.ts`, `quadro()` com `while (acumulador >= DT)` | "O laço principal roda a cada quadro. A física avança em passos fixos de 1/60 s, por isso o jogo se comporta igual em qualquer computador." |
| **Condicionais** | `src/engine/game/race.ts`, `atualizarCorrida()`; `src/engine/game/track.ts`, `colidirComMuro()` | "Se o carro cruzou o próximo checkpoint, avanço. Se era a linha de chegada, conto a volta. Se foi a última volta, termino a corrida." |
| **Condicional + física** | `src/engine/physics/car.ts`, `atualizarCarro()` | "Se está na pista, o atrito é pequeno; se não, é 10 vezes maior. Se freou até parar, não vira ré sozinho." |
| **Laço + vetores** | `src/engine/game/track.ts`, `maisProximo()` | "Percorro todos os segmentos da pista e guardo o mais próximo do carro." |
| **Ordenação** | `src/engine/game/ranking.ts`, `ordenarPorInsercao()` | "Ordenação por inserção: pego cada tempo e desloco os maiores para a direita até achar o lugar dele." |
| **Saída** | `src/web/render3d.ts` e `src/web/render.ts` | "A cada quadro, desenho a cena 3D (pista e carro) e, por cima, o HUD em 2D." |
| **Máquina de estados** | `ESTADOS` em `race.ts` | "contagem → corrida ⇄ pausa → resultado." |

## 4. Alterações que podem ser pedidas na hora (treinar antes!)

| Pedido | Onde mudar |
|---|---|
| "Mude para 5 voltas" | `src/web/main.ts`: `const VOLTAS = 3;` |
| "Deixe o carro mais rápido" | `src/engine/physics/car.ts`: `aceleracao: 9` (velocidade máxima = aceleração ÷ kPista) |
| "Ranking com 10 tempos" | `src/engine/game/ranking.ts`: `maximo = 5` em `adicionarTempo` |
| "Grama mais lenta" | `src/engine/physics/car.ts`: `kGrama: 1.2` |
| "Mude a cor do carro" | `src/web/estilo/tokens.css`: `--cobalto` |
| "Afaste o muro da pista" | `src/engine/game/track.ts`: `RECUO_MURO = 8` |
| "Ordene do pior para o melhor" | em `ordenarPorInsercao`, trocar `>` por `<` |

Depois de alterar, pare o servidor e rode `npm start` de novo (ele recompila o TypeScript), depois recarregue a página com F5. `npm test` mostra que nada quebrou, e `npm run tipos` confere os tipos.

## 5. Perguntas prováveis

- **Por que passo fixo?** Para a física não depender da velocidade do computador.
- **Como sabe se está fora da pista?** Projeta o carro em cada segmento da linha central e compara a menor distância com a metade da largura.
- **Por que ordenação por inserção?** O ranking tem só 5 itens e já chega quase ordenado; a inserção é simples e rápida nesse caso.
- **Usou IA?** Sim, desenvolvimento agêntico com Claude Code, registrado em `docs/ia/registro-prompts.md`. "Eu revisei e sei explicar cada parte." Isso precisa ser verdade: estude este roteiro e o código antes.
