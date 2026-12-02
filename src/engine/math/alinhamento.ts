// Do GPS à pista do jogo, só com matrizes 2x2 (o mesmo caminho do repositório algebra-linear-vector-circuit):
//   1. graus → metros:  p = D·(Δλ, Δφ)            (D diagonal: um fator por eixo)
//   2. centralizar:     p − c                      (c = média dos pontos; translação)
//   3. eixos da pista:  C = (1/n)·Xᵀ·X, C·v = λ·v (autovetores da covariância = PCA)
//   4. alinhar:         R(−θ)·(p − c)              (θ = ângulo do autovetor v₁)
import { rotation, multiplyVector, determinant } from './mat2.ts';
import type { Mat2 } from './mat2.ts';
import { distance, sub } from './vec2.ts';
import type { Vec2 } from './vec2.ts';

const WGS84_A = 6_378_137; // m, semieixo maior do elipsoide WGS84 (o sistema do GPS e do OpenStreetMap)
const WGS84_E2 = 6.69437999014e-3; // excentricidade ao quadrado

// Metros por grau perto da latitude φ0: D = [[N·cos φ0, 0], [0, M]]·π/180,
// com N = a/W e M = a(1 − e²)/W³, W = √(1 − e²·sen²φ0) (raios de curvatura do elipsoide).
export function metrosPorGrau(phi0Graus: number): Mat2 {
  const phi = (phi0Graus * Math.PI) / 180;
  const w = Math.sqrt(1 - WGS84_E2 * Math.sin(phi) ** 2);
  const grau = Math.PI / 180;
  return [[(WGS84_A / w) * Math.cos(phi) * grau, 0], [0, ((WGS84_A * (1 - WGS84_E2)) / w ** 3) * grau]];
}

export function centroide(pontos: Vec2[]): Vec2 {
  const n = pontos.length;
  return [pontos.reduce((s, p) => s + p[0], 0) / n, pontos.reduce((s, p) => s + p[1], 0) / n];
}

// Covariância de pontos já centralizados: C = (1/n)·Xᵀ·X.
export function covariancia(centrados: Vec2[]): Mat2 {
  const n = centrados.length;
  let xx = 0, xy = 0, yy = 0;
  for (const [x, y] of centrados) { xx += x * x; xy += x * y; yy += y * y; }
  return [[xx / n, xy / n], [xy / n, yy / n]];
}

// Autovalores de C simétrica: det(C − λI) = λ² − tr·λ + det = 0 (Bhaskara). Autovetor de cada λ: (C − λI)·v = 0.
// Devolve [λ₁, v₁] e [λ₂, v₂], com λ₁ ≥ λ₂, vetores unitários com x ≥ 0 (sentido fixo, como no Python).
export function autovetores(c: Mat2): [{ lambda: number; v: Vec2 }, { lambda: number; v: Vec2 }] {
  const tr = c[0][0] + c[1][1];
  const raiz = Math.sqrt(Math.max(0, tr * tr - 4 * determinant(c)));
  const par = (lambda: number) => {
    const a = c[0][0] - lambda, b = c[0][1], d = c[1][1] - lambda;
    let v: Vec2 = Math.abs(a) + Math.abs(b) >= Math.abs(b) + Math.abs(d) ? [b, -a] : [d, -b];
    const n = Math.hypot(v[0], v[1]);
    v = n === 0 ? [1, 0] : [v[0] / n, v[1] / n];
    if (v[0] < 0 || (v[0] === 0 && v[1] < 0)) v = [-v[0], -v[1]];
    return { lambda, v };
  };
  if (raiz < 1e-9 * Math.max(1, tr)) return [{ lambda: tr / 2, v: [1, 0] }, { lambda: tr / 2, v: [0, 1] }];
  return [par((tr + raiz) / 2), par((tr - raiz) / 2)];
}

export const perimetro = (p: Vec2[]): number => p.reduce((s, a, i) => s + distance(a, p[(i + 1) % p.length]), 0);
// Fórmula do cadarço: A = ½·Σ det[pᵢ pᵢ₊₁]. Positiva: os pontos andam no sentido anti-horário.
export const areaComSinal = (p: Vec2[]): number =>
  p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0) / 2;

export interface Montagem {
  graus: Vec2[]; // (Δλ, Δφ) em graus, a partir do 1º ponto
  D: Mat2;
  metros: Vec2[]; // D·graus
  centro: Vec2;
  centrados: Vec2[]; // metros − centro
  C: Mat2;
  eixos: ReturnType<typeof autovetores>;
  theta: number; // rad, ângulo de v₁ com o leste
  R: Mat2; // R(−θ)
  alinhados: Vec2[]; // R(−θ)·centrados: a pista do jogo
}

// gps: [latitude, longitude] em graus, na ordem do traçado.
export function montarPista(gps: Vec2[]): Montagem {
  const [lat0, lon0] = gps[0];
  const graus = gps.map(([lat, lon]): Vec2 => [lon - lon0, lat - lat0]);
  const D = metrosPorGrau(lat0);
  const metros = graus.map((g) => multiplyVector(D, g));
  const centro = centroide(metros);
  const centrados = metros.map((p) => sub(p, centro));
  const C = covariancia(centrados);
  const eixos = autovetores(C);
  const theta = Math.atan2(eixos[0].v[1], eixos[0].v[0]);
  const R = rotation(-theta);
  return { graus, D, metros, centro, centrados, C, eixos, theta, R, alinhados: centrados.map((p) => multiplyVector(R, p)) };
}
