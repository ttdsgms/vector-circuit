// Pista: linha central (polígono fechado, em metros) + largura.
import { sub, add, scale, normalize, distance, projectOnSegment } from '../math/vec2.ts';
import { rotation, multiplyVector } from '../math/mat2.ts';
import type { Vec2 } from '../math/vec2.ts';
import type { Carro } from '../physics/car.ts';

// Pista como vem do arquivo JSON (dados ainda não validados).
export interface DadosPista {
  nome?: string;
  fonte?: string;
  largura?: number;
  norte?: Vec2;
  pontos: unknown[];
  gps?: Vec2[]; // [latitude, longitude] de cada ponto, quando a pista vem de dados reais (tela das matrizes)
}

export interface Checkpoint {
  indice: number; // segmento da linha central onde a linha fica
  centro: Vec2;
  a: Vec2; // pontas da linha, de muro a muro
  b: Vec2;
}

export interface Pista {
  nome: string;
  fonte: string;
  pontos: Vec2[]; // linha central, polígono fechado sem repetir o 1º ponto
  largura: number;
  muro: number; // distância do muro à linha central
  comprimento: number;
  acumulado: number[]; // comprimento acumulado até cada vértice (acumulado[n] = perímetro)
  checkpoints: Checkpoint[];
  largada: { posicao: Vec2; angulo: number };
}

export interface PontoMaisProximo {
  distancia: number;
  segmento: number;
  ponto: Vec2;
  s: number; // posição ao longo da pista (m)
}

const NUM_CHECKPOINTS = 4;
export const RECUO_MURO = 8; // m de área de escape (grama) entre a borda do asfalto e o muro

export function criarPista(dados: DadosPista): Pista {
  if (!dados || !Array.isArray(dados.pontos) || dados.pontos.length < 3) {
    throw new Error('A pista precisa de pelo menos 3 pontos.');
  }
  const pontos = dados.pontos.map((p): Vec2 => {
    const [x, y] = Array.isArray(p) ? p : [];
    return [Number(x), Number(y)];
  });
  if (pontos.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y))) throw new Error('Ponto de pista inválido.');
  if (distance(pontos[0], pontos[pontos.length - 1]) < 1e-9) pontos.pop(); // polígono fechado sem repetir o 1º ponto
  const largura = Number(dados.largura) || 12;

  // Comprimento acumulado (perímetro) ao longo da linha central.
  const acumulado = [0];
  for (let i = 0; i < pontos.length; i++) {
    acumulado.push(acumulado[i] + distance(pontos[i], pontos[(i + 1) % pontos.length]));
  }

  const normal90 = rotation(Math.PI / 2);
  const checkpoints: Checkpoint[] = [];
  for (let c = 0; c < NUM_CHECKPOINTS; c++) {
    const i = Math.floor((pontos.length * c) / NUM_CHECKPOINTS);
    const prox = pontos[(i + 1) % pontos.length];
    const meio = scale(add(pontos[i], prox), 0.5); // linha no meio do segmento, nunca num vértice
    const tangente = normalize(sub(prox, pontos[i]));
    const normal = multiplyVector(normal90, tangente); // gira a tangente 90°
    const meia = largura / 2 + RECUO_MURO; // a linha vai de muro a muro
    checkpoints.push({ indice: i, centro: meio, a: add(meio, scale(normal, meia)), b: sub(meio, scale(normal, meia)) });
  }

  const tangente0 = normalize(sub(pontos[1], pontos[0]));
  const largadaPos = add(checkpoints[0].centro, scale(tangente0, 3)); // logo depois da linha de chegada
  return {
    nome: dados.nome ?? 'Pista',
    fonte: dados.fonte ?? '',
    pontos,
    largura,
    muro: largura / 2 + RECUO_MURO, // distância do muro à linha central
    comprimento: acumulado[acumulado.length - 1],
    acumulado,
    checkpoints,
    largada: { posicao: largadaPos, angulo: Math.atan2(tangente0[1], tangente0[0]) },
  };
}

// Ponto mais próximo da linha central (projeção em cada segmento).
export function maisProximo(pista: Pista, p: Vec2): PontoMaisProximo {
  const n = pista.pontos.length;
  let melhor: PontoMaisProximo | null = null;
  for (let i = 0; i < n; i++) {
    const proj = projectOnSegment(p, pista.pontos[i], pista.pontos[(i + 1) % n]);
    if (!melhor || proj.distance < melhor.distancia) {
      const seg = pista.acumulado[i + 1] - pista.acumulado[i];
      melhor = { distancia: proj.distance, segmento: i, ponto: proj.point, s: pista.acumulado[i] + proj.t * seg };
    }
  }
  return melhor!; // a pista tem pelo menos 3 pontos, então o laço sempre acha um segmento
}

// Coordenadas de pista: s ao longo da linha central e deslocamento lateral com sinal (+ à esquerda),
// pelo produto vetorial entre a tangente do segmento e o vetor do ponto mais próximo até p.
export function coordenadasNaPista(pista: Pista, p: Vec2): { s: number; lateral: number } {
  const mp = maisProximo(pista, p);
  const a = pista.pontos[mp.segmento];
  const b = pista.pontos[(mp.segmento + 1) % pista.pontos.length];
  const lado = (b[0] - a[0]) * (p[1] - mp.ponto[1]) - (b[1] - a[1]) * (p[0] - mp.ponto[0]);
  return { s: mp.s, lateral: lado < 0 ? -mp.distancia : mp.distancia };
}

// Ponto da linha central a `s` metros da origem (s dá a volta na pista), deslocado `lateral` metros
// para a esquerda (lateral < 0: direita). Busca binária no comprimento acumulado.
export function pontoNaDistancia(pista: Pista, s: number, lateral = 0): Vec2 {
  const { pontos, acumulado, comprimento } = pista;
  const n = pontos.length;
  const sv = ((s % comprimento) + comprimento) % comprimento;
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (acumulado[m] <= sv) lo = m;
    else hi = m - 1;
  }
  const a = pontos[lo];
  const b = pontos[(lo + 1) % n];
  const seg = acumulado[lo + 1] - acumulado[lo];
  const p = add(a, scale(sub(b, a), seg ? (sv - acumulado[lo]) / seg : 0));
  const t = normalize(sub(b, a));
  return add(p, scale([-t[1], t[0]], lateral)); // normal à esquerda = tangente girada 90°
}

// Raio da curva em `s`: círculo pelos pontos 10 m antes, em s e 10 m depois (R = abc / 4·área).
export function raioDaCurva(pista: Pista, s: number): number {
  const a = pontoNaDistancia(pista, s - 10);
  const b = pontoNaDistancia(pista, s);
  const c = pontoNaDistancia(pista, s + 10);
  const area2 = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); // 2·área = |AB × AC|
  if (area2 < 1e-9) return Infinity; // reta
  return (distance(a, b) * distance(b, c) * distance(a, c)) / (2 * area2);
}

export const naPista =(pista: Pista, p: Vec2): boolean => maisProximo(pista, p).distancia <= pista.largura / 2;

// Colisão com o muro: se o carro (meia-largura `raio`) passou do muro, volta para a face do muro
// ao longo da normal. A velocidade vira a sua projeção na direção do muro (v·cos φ, φ = ângulo entre
// o carro e o muro): de raspão quase nada se perde, de frente o carro para. O carro fica alinhado
// ao muro, para deslizar em vez de grudar. Devolve o cosseno usado (ou null sem batida).

export function colidirComMuro(pista: Pista, carro: Carro, raio = 1): number | null {
  const mp = maisProximo(pista, carro.posicao);
  const limite = pista.muro - raio;
  if (mp.distancia <= limite) return null;
  const normal = normalize(sub(carro.posicao, mp.ponto));
  carro.posicao = add(mp.ponto, scale(normal, limite));
  // Direção do muro = tangente do segmento; escolhe o sentido mais próximo de onde o carro apontava.
  const a = pista.pontos[mp.segmento];
  const b = pista.pontos[(mp.segmento + 1) % pista.pontos.length];
  const tangente = normalize(sub(b, a));
  const direcao = [Math.cos(carro.angulo), Math.sin(carro.angulo)];
  const cos = tangente[0] * direcao[0] + tangente[1] * direcao[1]; // produto escalar = cos φ
  carro.velocidade *= Math.abs(cos);
  carro.angulo = Math.atan2(tangente[1], tangente[0]) + (cos < 0 ? Math.PI : 0);
  return Math.abs(cos);
}

// Pontos deslocados de `d` metros para a esquerda da linha central (d < 0: direita), um por vértice.
// Usa a normal média dos dois segmentos vizinhos (junta em "meia-esquadria") para a faixa não
// abrir nem se sobrepor nas curvas. Base da malha 3D da pista e das zebras.
export function deslocarLinha(pista: Pista, d: number): Vec2[] {
  const { pontos } = pista;
  const n = pontos.length;
  const normal90 = rotation(Math.PI / 2);
  return pontos.map((p, i) => {
    const tAnt = normalize(sub(p, pontos[(i - 1 + n) % n]));
    const tProx = normalize(sub(pontos[(i + 1) % n], p));
    const nProx = multiplyVector(normal90, tProx);
    const media = normalize(multiplyVector(normal90, add(tAnt, tProx)));
    // Em curva fechada a junta fica longa; limitar a 3× evita pontas.
    const cos = Math.max(1 / 3, media[0] * nProx[0] + media[1] * nProx[1]);
    return add(p, scale(media, d / cos));
  });
}
