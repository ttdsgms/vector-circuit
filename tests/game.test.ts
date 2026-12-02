import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { dot, cross, projectOnSegment, segmentIntersection } from '../src/engine/math/vec2.ts';
import { rotation, multiplyVector, determinant, direction } from '../src/engine/math/mat2.ts';
import { passoExato, criarCarro, atualizarCarro, FISICA, velocidadeNaCurva } from '../src/engine/physics/car.ts';
import { criarPista, naPista, maisProximo, deslocarLinha, colidirComMuro, pontoNaDistancia, coordenadasNaPista, raioDaCurva } from '../src/engine/game/track.ts';
import { criarCorrida, atualizarCorrida, ESTADOS, distanciaPorIntegral, classificacao } from '../src/engine/game/race.ts';
import { ordenarPorInsercao, adicionarTempo, formatarTempo } from '../src/engine/game/ranking.ts';

const perto = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) < tol, `${a} ≉ ${b}`);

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
  assert.deepEqual(segmentIntersection([0, -1], [0, 1], [-1, 0], [1, 0])!.point, [0, 0]);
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

test('bordas da pista: deslocamento constante nas retas e na meia-esquadria nos cantos', () => {
  const p = criarPista(quadrado); // anti-horário, largura 12
  const esq = deslocarLinha(p, 6);
  // Canto (100, 0): esquerda é para dentro do quadrado → (94, 6), a 6 m de cada lado.
  perto(esq[1][0], 94);
  perto(esq[1][1], 6);
  const dir = deslocarLinha(p, -6);
  perto(dir[1][0], 106);
  perto(dir[1][1], -6);
  // Nas retas (meio do lado), a borda fica a exatamente meia-largura.
  const meio = deslocarLinha(criarPista({ largura: 12, pontos: [[0, 0], [50, 0], [100, 0], [100, 100], [0, 100]] }), 6)[1];
  perto(meio[0], 50);
  perto(meio[1], 6);
});

test('muro: o carro volta para a face do muro e fica só com a componente paralela da velocidade', () => {
  const p = criarPista(quadrado); // muro a 6 + 8 = 14 m da linha central
  assert.equal(p.muro, 14);
  // De frente (−90° contra um muro horizontal): cos φ = 0, o carro para.
  const frente = criarCarro([50, -20], -Math.PI / 2);
  frente.velocidade = 30;
  perto(colidirComMuro(p, frente)!, 0);
  perto(frente.posicao[0], 50);
  perto(frente.posicao[1], -13); // muro (14) menos meia-largura do carro (1)
  perto(frente.velocidade, 0);
  // De raspão, 30° do muro: sobra v·cos 30°, e o carro fica alinhado ao muro (ângulo 0).
  const raspao = criarCarro([50, -20], -Math.PI / 6);
  raspao.velocidade = 30;
  perto(colidirComMuro(p, raspao)!, Math.cos(Math.PI / 6));
  perto(raspao.velocidade, 30 * Math.cos(Math.PI / 6));
  perto(raspao.angulo, 0);
  // Dentro do corredor: nada acontece.
  const dentro = criarCarro([50, -10], 0);
  dentro.velocidade = 30;
  assert.equal(colidirComMuro(p, dentro), null);
  assert.equal(dentro.velocidade, 30);
});

test('corrida: virando sempre para o mesmo lado, o carro bate no muro e não sai do corredor', () => {
  const pista = criarPista(quadrado);
  const corrida = criarCorrida(pista, 1);
  for (let i = 0; i < 60 * 20; i++) atualizarCorrida(corrida, { acelerar: true, frear: false, direcao: -1 }, 1 / 60);
  assert.ok(corrida.batidas > 0);
  assert.ok(maisProximo(pista, corrida.carro.posicao).distancia <= 13 + 1e-6);
});

// ---------- Robôs ----------
const treino = () => criarPista(JSON.parse(readFileSync(new URL('../src/web/tracks/treino.json', import.meta.url), 'utf-8')));
const parado = { acelerar: false, frear: false, direcao: 0 };

test('velocidade na curva: inverte o raio da trajetória R = v(1 + v/45)/giro', () => {
  for (const v of [10, 30, 60]) perto(velocidadeNaCurva((v * (1 + v / 45)) / FISICA.giro), v, 1e-9);
  assert.equal(velocidadeNaCurva(Infinity), Infinity);
});

test('coordenadas de pista: s e lateral com sinal batem com pontoNaDistancia', () => {
  const p = criarPista(quadrado); // anti-horário: a esquerda de quem anda é o lado de dentro
  const q = pontoNaDistancia(p, 130, 2.5); // 30 m no 2º lado (x = 100, subindo), 2,5 m à esquerda
  perto(q[0], 97.5);
  perto(q[1], 30);
  const c = coordenadasNaPista(p, q);
  perto(c.s, 130);
  perto(c.lateral, 2.5);
  perto(pontoNaDistancia(p, 430)[0], 30); // s dá a volta
  assert.equal(raioDaCurva(p, 50), Infinity); // no meio do lado: reta
});

test('grid: com robôs, o jogador larga em último, atrás e na pista', () => {
  const pista = treino();
  const c = criarCorrida(pista, 1, [{ nome: 'A', ritmo: 0.9 }, { nome: 'B', ritmo: 0.9 }, { nome: 'C', ritmo: 0.9 }]);
  assert.equal(c.robos.length, 3);
  for (const carro of [c.carro, ...c.robos.map((r) => r.carro)]) assert.ok(naPista(pista, carro.posicao));
  assert.deepEqual(classificacao(c).map((x) => x.nome), ['A', 'B', 'C', 'Você']);
  assert.equal(criarCorrida(pista, 1).robos.length, 0); // contra o relógio: sem robôs
});

test('robôs: dão a volta sem bater no muro, e quem arrisca mais nas curvas chega antes', () => {
  const pista = treino();
  const c = criarCorrida(pista, 1, [{ nome: 'Lento', ritmo: 0.75 }, { nome: 'Rápido', ritmo: 1 }]);
  let encostou = false;
  for (let i = 0; i < 60 * 90 && c.robos.some((r) => r.chegada === null); i++) {
    atualizarCorrida(c, parado, 1 / 60);
    encostou ||= c.robos.some((r) => maisProximo(pista, r.carro.posicao).distancia >= pista.muro - 1 - 1e-6);
  }
  assert.ok(c.robos.every((r) => r.chegada !== null), 'os dois terminam a volta');
  assert.equal(encostou, false);
  assert.ok(c.robos[1].chegada! < c.robos[0].chegada!);
  assert.deepEqual(classificacao(c).map((x) => x.nome), ['Rápido', 'Lento', 'Você']);
});

test('robô não fica preso atrás de um carro parado atravessado na pista', () => {
  const pista = criarPista(quadrado);
  const c = criarCorrida(pista, 1, [{ nome: 'A', ritmo: 0.9 }]);
  // O jogador para atravessado 6 m à frente do robô, na mesma linha: ele desvia ou, preso, vira fantasma.
  c.carro.posicao = pontoNaDistancia(pista, maisProximo(pista, c.robos[0].carro.posicao).s + 6, 2.6);
  c.carro.angulo = Math.PI / 2;
  const s0 = maisProximo(pista, c.robos[0].carro.posicao).s;
  for (let i = 0; i < 60 * 15; i++) atualizarCorrida(c, parado, 1 / 60);
  assert.ok(maisProximo(pista, c.robos[0].carro.posicao).s > s0 + 30, 'o robô seguiu em frente');
});

test('montagem de Interlagos: GPS × D, centraliza, R(−θ) da PCA dá a pista do jogo', async () => {
  const { montarPista, perimetro, areaComSinal } = await import('../src/engine/math/alinhamento.ts');
  const dados = JSON.parse(readFileSync(new URL('../src/web/tracks/interlagos.json', import.meta.url), 'utf-8'));
  const m = montarPista(dados.gps);
  m.alinhados.forEach((p, i) => { perto(p[0], dados.pontos[i][0], 0.006); perto(p[1], dados.pontos[i][1], 0.006); });
  perto((m.theta * 180) / Math.PI, 88.8078, 1e-3); // ângulo do eixo principal no repositório de Álgebra Linear
  perto(determinant(m.R), 1);
  perto(perimetro(m.alinhados), perimetro(m.centrados), 1e-6); // girar não muda o comprimento
  perto(areaComSinal(m.alinhados), areaComSinal(m.centrados), 1e-3); // nem a área
  assert.ok(m.eixos[0].lambda > m.eixos[1].lambda);
});
