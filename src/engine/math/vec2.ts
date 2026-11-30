// Vetores 2D representados como arrays [x, y].

export type Vec2 = [number, number];

export const add = (a: Vec2, b: Vec2): Vec2 => [a[0] + b[0], a[1] + b[1]];
export const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
export const scale = (a: Vec2, k: number): Vec2 => [a[0] * k, a[1] * k];
export const dot = (a: Vec2, b: Vec2): number => a[0] * b[0] + a[1] * b[1];
// Produto vetorial 2D (componente z de a × b): sinal indica o lado.
export const cross = (a: Vec2, b: Vec2): number => a[0] * b[1] - a[1] * b[0];
export const length = (a: Vec2): number => Math.hypot(a[0], a[1]);
export const distance = (a: Vec2, b: Vec2): number => length(sub(a, b));

export function normalize(a: Vec2): Vec2 {
  const len = length(a);
  if (len === 0) return [0, 0];
  return [a[0] / len, a[1] / len];
}

// Projeção do ponto p sobre o segmento AB: t = (AP·AB)/(AB·AB), limitado a [0, 1].
export function projectOnSegment(p: Vec2, a: Vec2, b: Vec2): { t: number; point: Vec2; distance: number } {
  const ab = sub(b, a);
  const abLen2 = dot(ab, ab);
  let t = abLen2 === 0 ? 0 : dot(sub(p, a), ab) / abLen2;
  if (t < 0) t = 0;
  if (t > 1) t = 1;
  const point = add(a, scale(ab, t));
  return { t, point, distance: distance(p, point) };
}

// Interseção dos segmentos P1P2 e Q1Q2 resolvendo P1 + t·r = Q1 + u·s.
export function segmentIntersection(p1: Vec2, p2: Vec2, q1: Vec2, q2: Vec2): { t: number; u: number; point: Vec2 } | null {
  const r = sub(p2, p1);
  const s = sub(q2, q1);
  const denom = cross(r, s);
  if (denom === 0) return null; // paralelos
  const qp = sub(q1, p1);
  const t = cross(qp, s) / denom;
  const u = cross(qp, r) / denom;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, u, point: add(p1, scale(r, t)) };
}
