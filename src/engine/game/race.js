// Corrida contra o tempo: máquina de estados, voltas por checkpoints e telemetria.
import { segmentIntersection, distance } from '../math/vec2.js';
import { criarCarro, atualizarCarro } from '../physics/car.js';
import { naPista } from './track.js';

export const ESTADOS = { CONTAGEM: 'contagem', CORRIDA: 'corrida', PAUSA: 'pausa', RESULTADO: 'resultado' };
const CONTAGEM_S = 3;
const AMOSTRA_TELEMETRIA_S = 0.1;

export function criarCorrida(pista, voltas = 3) {
  if (!Number.isInteger(voltas) || voltas < 1) throw new Error('Número de voltas inválido.');
  return {
    pista,
    voltas,
    estado: ESTADOS.CONTAGEM,
    contagem: CONTAGEM_S,
    tempo: 0,
    volta: 1,
    inicioVolta: 0,
    temposVolta: [],
    proximoCheckpoint: 1, // a largada fica logo depois do checkpoint 0
    carro: criarCarro(pista.largada.posicao, pista.largada.angulo),
    naPista: true,
    odometro: 0,
    telemetria: [{ t: 0, v: 0 }],
  };
}

export function alternarPausa(c) {
  if (c.estado === ESTADOS.CORRIDA) c.estado = ESTADOS.PAUSA;
  else if (c.estado === ESTADOS.PAUSA) c.estado = ESTADOS.CORRIDA;
}

// Um passo de simulação de dt segundos (passo fixo).
export function atualizarCorrida(c, controles, dt) {
  if (c.estado === ESTADOS.CONTAGEM) {
    c.contagem -= dt;
    if (c.contagem <= 0) c.estado = ESTADOS.CORRIDA;
    return c;
  }
  if (c.estado !== ESTADOS.CORRIDA) return c;

  const anterior = c.carro.posicao;
  c.naPista = naPista(c.pista, anterior);
  atualizarCarro(c.carro, controles, dt, c.naPista);
  c.tempo += dt;
  c.odometro += distance(anterior, c.carro.posicao);

  if (c.tempo - c.telemetria.at(-1).t >= AMOSTRA_TELEMETRIA_S - 1e-9) {
    c.telemetria.push({ t: c.tempo, v: c.carro.velocidade });
  }

  // Checkpoint cruzado se o segmento do movimento intersecta a linha do checkpoint.
  const cp = c.pista.checkpoints[c.proximoCheckpoint];
  if (segmentIntersection(anterior, c.carro.posicao, cp.a, cp.b)) {
    if (c.proximoCheckpoint === 0) {
      c.temposVolta.push(c.tempo - c.inicioVolta);
      c.inicioVolta = c.tempo;
      if (c.volta === c.voltas) {
        c.estado = ESTADOS.RESULTADO;
        c.telemetria.push({ t: c.tempo, v: c.carro.velocidade });
      } else {
        c.volta++;
      }
    }
    c.proximoCheckpoint = (c.proximoCheckpoint + 1) % c.pista.checkpoints.length;
  }
  return c;
}

// Distância percorrida = ∫|v| dt, pela regra dos trapézios sobre a telemetria.
export function distanciaPorIntegral(telemetria) {
  let total = 0;
  for (let i = 1; i < telemetria.length; i++) {
    const dt = telemetria[i].t - telemetria[i - 1].t;
    total += ((Math.abs(telemetria[i].v) + Math.abs(telemetria[i - 1].v)) / 2) * dt;
  }
  return total;
}

export function resumo(c) {
  const melhorVolta = c.temposVolta.length ? Math.min(...c.temposVolta) : null;
  return {
    tempoTotal: c.tempo,
    temposVolta: c.temposVolta,
    melhorVolta,
    odometro: c.odometro,
    distanciaIntegral: distanciaPorIntegral(c.telemetria),
    velocidadeMedia: c.tempo > 0 ? c.odometro / c.tempo : 0,
  };
}
