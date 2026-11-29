// Pista: linha central (polígono fechado, em metros) + largura.
import { sub, add, scale, normalize, distance, projectOnSegment } from '../math/vec2.js';
import { rotation, multiplyVector } from '../math/mat2.js';

const NUM_CHECKPOINTS = 4;

export function criarPista(dados) {
  if (!dados || !Array.isArray(dados.pontos) || dados.pontos.length < 3) {
    throw new Error('A pista precisa de pelo menos 3 pontos.');
  }
  const pontos = dados.pontos.map(([x, y]) => [Number(x), Number(y)]);
  if (pontos.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y))) throw new Error('Ponto de pista inválido.');
  if (distance(pontos[0], pontos.at(-1)) < 1e-9) pontos.pop(); // polígono fechado sem repetir o 1º ponto
  const largura = Number(dados.largura) || 12;

  // Comprimento acumulado (perímetro) ao longo da linha central.
  const acumulado = [0];
  for (let i = 0; i < pontos.length; i++) {
    acumulado.push(acumulado[i] + distance(pontos[i], pontos[(i + 1) % pontos.length]));
  }

  const normal90 = rotation(Math.PI / 2);
  const checkpoints = [];
  for (let c = 0; c < NUM_CHECKPOINTS; c++) {
    const i = Math.floor((pontos.length * c) / NUM_CHECKPOINTS);
    const prox = pontos[(i + 1) % pontos.length];
    const meio = scale(add(pontos[i], prox), 0.5); // linha no meio do segmento, nunca num vértice
    const tangente = normalize(sub(prox, pontos[i]));
    const normal = multiplyVector(normal90, tangente); // gira a tangente 90°
    const meia = largura / 2 + 8;
    checkpoints.push({ indice: i, centro: meio, a: add(meio, scale(normal, meia)), b: sub(meio, scale(normal, meia)) });
  }

  const tangente0 = normalize(sub(pontos[1], pontos[0]));
  const largadaPos = add(checkpoints[0].centro, scale(tangente0, 3)); // logo depois da linha de chegada
  return {
    nome: dados.nome ?? 'Pista',
    fonte: dados.fonte ?? '',
    pontos,
    largura,
    comprimento: acumulado.at(-1),
    acumulado,
    checkpoints,
    largada: { posicao: largadaPos, angulo: Math.atan2(tangente0[1], tangente0[0]) },
  };
}

// Ponto mais próximo da linha central (projeção em cada segmento).
export function maisProximo(pista, p) {
  const n = pista.pontos.length;
  let melhor = null;
  for (let i = 0; i < n; i++) {
    const proj = projectOnSegment(p, pista.pontos[i], pista.pontos[(i + 1) % n]);
    if (!melhor || proj.distance < melhor.distancia) {
      const seg = pista.acumulado[i + 1] - pista.acumulado[i];
      melhor = { distancia: proj.distance, segmento: i, ponto: proj.point, s: pista.acumulado[i] + proj.t * seg };
    }
  }
  return melhor;
}

export const naPista = (pista, p) => maisProximo(pista, p).distancia <= pista.largura / 2;
