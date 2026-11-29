// Vetores 2D representados como arrays [x, y].

export const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const scale = (a, k) => [a[0] * k, a[1] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
// Produto vetorial 2D (componente z de a × b): sinal indica o lado.
export const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
export const length = (a) => Math.hypot(a[0], a[1]);
export const distance = (a, b) => length(sub(a, b));

export function normalize(a) {
  const len = length(a);
  if (len === 0) return [0, 0];
  return [a[0] / len, a[1] / len];
}

// Projeção do ponto p sobre o segmento AB: t = (AP·AB)/(AB·AB), limitado a [0, 1].
export function projectOnSegment(p, a, b) {
  const ab = sub(b, a);
  const abLen2 = dot(ab, ab);
  let t = abLen2 === 0 ? 0 : dot(sub(p, a), ab) / abLen2;
  if (t < 0) t = 0;
  if (t > 1) t = 1;
  const point = add(a, scale(ab, t));
  return { t, point, distance: distance(p, point) };
}

// Interseção dos segmentos P1P2 e Q1Q2 resolvendo P1 + t·r = Q1 + u·s.
export function segmentIntersection(p1, p2, q1, q2) {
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
