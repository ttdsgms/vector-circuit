// Física do carro (1 grau de liberdade na direção do carro + rotação).
//
// Modelo: dv/dt = a − k·v  (aceleração constante do motor menos atrito proporcional à velocidade).
// Solução exata para a e k constantes durante um passo dt:
//   v(t) = a/k + (v₀ − a/k)·e^(−k·t)
//   Δs   = ∫₀^dt v(t) dt = (a/k)·dt + (v₀ − a/k)·(1 − e^(−k·dt))/k
// Por isso o jogo não acumula erro de integração na velocidade, mesmo com dt grande.
import { add, scale } from '../math/vec2.ts';
import type { Vec2 } from '../math/vec2.ts';
import { direction } from '../math/mat2.ts';

export const FISICA = {
  aceleracao: 9, // m/s² - função constante
  freio: 14, // m/s²
  re: 4, // m/s²
  velocidadeMaxRe: 8, // m/s
  kPista: 0.12, // 1/s - atrito no asfalto (velocidade terminal 9/0,12 = 75 m/s)
  kGrama: 1.2, // 1/s - atrito fora da pista (terminal 7,5 m/s)
  giro: 2.4, // rad/s em baixa velocidade
};

export interface Carro {
  posicao: Vec2;
  angulo: number; // rad, anti-horário a partir do eixo x
  velocidade: number; // m/s ao longo da direção do carro (negativa = ré)
}

export interface Controles {
  acelerar: boolean;
  frear: boolean;
  direcao: number; // −1 (direita) … 1 (esquerda)
}

export function criarCarro(posicao: Vec2, angulo: number): Carro {
  return { posicao, angulo, velocidade: 0 };
}

// Velocidade e deslocamento exatos após dt (solução da EDO acima).
export function passoExato(v0: number, a: number, k: number, dt: number): { v: number; ds: number } {
  const vt = a / k; // velocidade terminal = lim t→∞ v(t)
  const decaimento = Math.exp(-k * dt);
  return {
    v: vt + (v0 - vt) * decaimento,
    ds: vt * dt + ((v0 - vt) * (1 - decaimento)) / k,
  };
}

const V_GIRO_PLENO = 6; // m/s: abaixo disso o giro cresce com a velocidade
const V_ESTABILIDADE = 45; // m/s: o giro cai como 1/(1 + v/45) em alta
const fatorGiro = (v: number): number => Math.min(1, v / V_GIRO_PLENO) / (1 + v / V_ESTABILIDADE);

// Maior velocidade que faz uma curva de raio R com o volante todo virado.
// Raio da trajetória = v/ω, com ω = giro·fatorGiro(v) = giro/(1 + v/45) (para v ≥ 6). Então
//   R = v(1 + v/45)/giro  ⇔  v²/45 + v − giro·R = 0  ⇒  v = (45/2)·(√(1 + 4·giro·R/45) − 1)  (raiz positiva).
export function velocidadeNaCurva(raio: number): number {
  if (!Number.isFinite(raio)) return Infinity;
  return (V_ESTABILIDADE / 2) * (Math.sqrt(1 + (4 * FISICA.giro * raio) / V_ESTABILIDADE) - 1);
}

export function atualizarCarro(carro: Carro, controles: Controles, dt: number, naPista: boolean): Carro {
  const k = naPista ? FISICA.kPista : FISICA.kGrama;
  let a = 0;
  if (controles.acelerar) a += FISICA.aceleracao;
  if (controles.frear) a -= carro.velocidade > 0.5 ? FISICA.freio : FISICA.re;

  let { v, ds } = passoExato(carro.velocidade, a, k, dt);
  // O freio para o carro; a ré só começa num novo toque abaixo de 0,5 m/s.
  if (controles.frear && carro.velocidade > 0.5 && v < 0) {
    v = 0;
    ds = (carro.velocidade * dt) / 2;
  }
  if (v < -FISICA.velocidadeMaxRe) v = -FISICA.velocidadeMaxRe;

  // Giro proporcional à velocidade em baixa e reduzido em alta (estabilidade).
  carro.angulo += controles.direcao * FISICA.giro * fatorGiro(Math.abs(carro.velocidade)) * Math.sign(carro.velocidade) * dt;

  // Posição: p ← p + Δs·R(θ)·(1, 0)
  carro.posicao = add(carro.posicao, scale(direction(carro.angulo), ds));
  carro.velocidade = v;
  return carro;
}
