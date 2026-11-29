import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dot, cross, projectOnSegment, segmentIntersection } from '../src/engine/math/vec2.js';
import { rotation, multiplyVector, determinant, direction } from '../src/engine/math/mat2.js';
import { passoExato, criarCarro, atualizarCarro, FISICA } from '../src/engine/physics/car.js';
import { criarPista, naPista } from '../src/engine/game/track.js';
import { criarCorrida, atualizarCorrida, ESTADOS, distanciaPorIntegral } from '../src/engine/game/race.js';
import { ordenarPorInsercao, adicionarTempo, formatarTempo } from '../src/engine/game/ranking.js';

const perto = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) < tol, `${a} ≉ ${b}`);

test('rotação: R(45°)·(1,0) e det R = 1', () => {
  const v = multiplyVector(rotation(Math.PI / 4), [1, 0]);
  perto(v[0], Math.SQRT1_2);
  perto(v[1], Math.SQRT1_2);
  perto(determinant(rotation(1.234)), 1);
  perto(direction(Math.PI)[0], -1);
});

test('produto escalar, vetorial, projeção e interseção', () => {
  assert.equal(dot([1, 2], [3, 4]), 11);
  assert.equal(cross([1, 0], [0, 1]), 1);
  const p = projectOnSegment([5, 3], [0, 0], [10, 0]);
  assert.deepEqual(p.point, [5, 0]);
  assert.equal(p.distance, 3);
  assert.deepEqual(segmentIntersection([0, -1], [0, 1], [-1, 0], [1, 0]).point, [0, 0]);
  assert.equal(segmentIntersection([0, 0], [1, 0], [0, 1], [1, 1]), null);
});

test('passo exato da física bate com a integração numérica fina', () => {
  const { v, ds } = passoExato(10, 9, 0.12, 2);
  let vn = 10;
  let sn = 0;
  const h = 1e-5;
  for (let t = 0; t < 2 - h / 2; t += h) {
    const dv = 9 - 0.12 * vn;
    sn += vn * h + 0.5 * dv * h * h;
    vn += dv * h;
  }
  perto(v, vn, 1e-3);
  perto(ds, sn, 1e-3);
});

test('acelerando sempre, o carro tende à velocidade terminal a/k = 75 m/s', () => {
  const carro = criarCarro([0, 0], 0);
  for (let i = 0; i < 60 * 120; i++) atualizarCarro(carro, { acelerar: true, frear: false, direcao: 0 }, 1 / 60, true);
  perto(carro.velocidade, FISICA.aceleracao / FISICA.kPista, 1e-3);
  assert.ok(carro.posicao[0] > 0);
  perto(carro.posicao[1], 0);
});

test('fora da pista o atrito é maior; freio não vira ré', () => {
  const a = criarCarro([0, 0], 0);
  const b = criarCarro([0, 0], 0);
  a.velocidade = b.velocidade = 40;
  atualizarCarro(a, { acelerar: false, frear: false, direcao: 0 }, 1, true);
  atualizarCarro(b, { acelerar: false, frear: false, direcao: 0 }, 1, false);
  assert.ok(b.velocidade < a.velocidade);
  const c = criarCarro([0, 0], 0);
  c.velocidade = 1;
  atualizarCarro(c, { acelerar: false, frear: true, direcao: 0 }, 1, true);
  assert.equal(c.velocidade, 0);
});

const quadrado = { nome: 'Quadrado', largura: 12, pontos: [[0, 0], [100, 0], [100, 100], [0, 100]] };

test('pista: comprimento, dentro/fora, checkpoints', () => {
  const p = criarPista(quadrado);
  assert.equal(p.comprimento, 400);
  assert.equal(naPista(p, [50, 5]), true);
  assert.equal(naPista(p, [50, 7]), false);
  assert.equal(p.checkpoints.length, 4);
  assert.throws(() => criarPista({ pontos: [[0, 0]] }));
});

test('corrida completa: voltas contadas por checkpoints na ordem', () => {
  const pista = criarPista(quadrado);
  const corrida = criarCorrida(pista, 2);
  const dt = 1 / 60;
  // Piloto automático: aponta para o próximo vértice do quadrado.
  let alvo = 1;
  for (let i = 0; i < 60 * 300 && corrida.estado !== ESTADOS.RESULTADO; i++) {
    const [x, y] = corrida.carro.posicao;
    const [tx, ty] = pista.pontos[alvo];
    if (Math.hypot(tx - x, ty - y) < 4) alvo = (alvo + 1) % 4;
    corrida.carro.angulo = Math.atan2(ty - y, tx - x);
    atualizarCorrida(corrida, { acelerar: corrida.carro.velocidade < 15, frear: false, direcao: 0 }, dt);
  }
  assert.equal(corrida.estado, ESTADOS.RESULTADO);
  assert.equal(corrida.temposVolta.length, 2);
  // ∫|v|dt (trapézios) ≈ odômetro (soma dos |Δp|)
  perto(distanciaPorIntegral(corrida.telemetria), corrida.odometro, corrida.odometro * 0.01);
});

test('ranking: ordenação por inserção, limite e formatação', () => {
  const r = ordenarPorInsercao([{ tempo: 3 }, { tempo: 1 }, { tempo: 2 }]);
  assert.deepEqual(r.map((e) => e.tempo), [1, 2, 3]);
  const top = adicionarTempo([{ tempo: 1 }, { tempo: 2 }], { tempo: 1.5 }, 2);
  assert.deepEqual(top.map((e) => e.tempo), [1, 1.5]);
  assert.throws(() => adicionarTempo([], { tempo: -1 }));
  assert.equal(formatarTempo(83.456), '01:23.46');
});
