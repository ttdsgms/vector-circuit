// Matrizes 2x2 representadas como [[a, b], [c, d]].

export function rotation(theta) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  return [
    [c, -s],
    [s, c],
  ];
}

export function multiplyVector(m, v) {
  return [m[0][0] * v[0] + m[0][1] * v[1], m[1][0] * v[0] + m[1][1] * v[1]];
}

export function multiply(a, b) {
  return [
    [a[0][0] * b[0][0] + a[0][1] * b[1][0], a[0][0] * b[0][1] + a[0][1] * b[1][1]],
    [a[1][0] * b[0][0] + a[1][1] * b[1][0], a[1][0] * b[0][1] + a[1][1] * b[1][1]],
  ];
}

export const determinant = (m) => m[0][0] * m[1][1] - m[0][1] * m[1][0];

// Vetor direção do carro: R(θ)·(1, 0).
export const direction = (theta) => multiplyVector(rotation(theta), [1, 0]);
