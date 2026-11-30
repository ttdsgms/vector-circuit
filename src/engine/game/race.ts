// Corrida: máquina de estados, voltas por checkpoints, telemetria e, no modo contra robôs, os adversários,
// o contato entre carros e a classificação.
import { segmentIntersection, distance, add, sub, scale, normalize, dot } from '../math/vec2.ts';
import type { Vec2 } from '../math/vec2.ts';
import { direction } from '../math/mat2.ts';
import { criarCarro, atualizarCarro } from '../physics/car.ts';
import type { Carro, Controles } from '../physics/car.ts';
import { naPista, colidirComMuro, maisProximo, pontoNaDistancia } from './track.ts';
import { pilotar } from './piloto.ts';
import type { Piloto } from './piloto.ts';
import type { Pista } from './track.ts';

export const ESTADOS = { CONTAGEM: 'contagem', CORRIDA: 'corrida', PAUSA: 'pausa', RESULTADO: 'resultado' } as const;
export type Estado = (typeof ESTADOS)[keyof typeof ESTADOS];

export interface AmostraTelemetria {
  t: number; // s
  v: number; // m/s
}

// Um adversário: o próprio carro, a contagem de voltas e o piloto automático.
export interface Robo {
  nome: string;
  carro: Carro;
  piloto: Piloto;
  volta: number;
  proximoCheckpoint: number;
  chegada: number | null; // tempo de prova ao cruzar a chegada na última volta
  parado: number; // s quase parado (preso em outro carro)
  fantasma: number; // s restantes atravessando os outros carros para se soltar
}

// Linha da classificação final ou ao vivo.
export interface Classificado {
  nome: string;
  jogador: boolean;
  chegada: number | null;
}

export interface Corrida {
  pista: Pista;
  voltas: number;
  estado: Estado;
  contagem: number;
  tempo: number;
  volta: number;
  inicioVolta: number;
  temposVolta: number[];
  proximoCheckpoint: number;
  carro: Carro;
  naPista: boolean;
  odometro: number;
  batidas: number;
  ultimaBatida: number;
  cosBatida: number;
  telemetria: AmostraTelemetria[];
  robos: Robo[];
}

export interface Resumo {
  tempoTotal: number;
  temposVolta: number[];
  melhorVolta: number | null;
  odometro: number;
  distanciaIntegral: number;
  velocidadeMedia: number;
}
const CONTAGEM_S = 3;
const AMOSTRA_TELEMETRIA_S = 0.1;

const ESPACO_GRID = 9; // m entre posições do grid
const LADO_GRID = 2.6; // m da linha central, alternando esquerda e direita

// Posição k do grid (0 = pole), atrás da largada, em zigue-zague como na Fórmula 1.
function posicaoNoGrid(pista: Pista, k: number): { posicao: Vec2; angulo: number } {
  const s = maisProximo(pista, pista.largada.posicao).s - ESPACO_GRID * k;
  const lado = k % 2 ? -LADO_GRID : LADO_GRID;
  const a = pontoNaDistancia(pista, s - 1);
  const b = pontoNaDistancia(pista, s + 1);
  return { posicao: pontoNaDistancia(pista, s, lado), angulo: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}

// robos: nome e ritmo (0 a 1) de cada adversário. Com robôs, o jogador larga em último.
export function criarCorrida(pista: Pista, voltas = 3, robos: { nome: string; ritmo: number }[] = []): Corrida {
  if (!Number.isInteger(voltas) || voltas < 1) throw new Error('Número de voltas inválido.');
  const largadaJogador = robos.length ? posicaoNoGrid(pista, robos.length) : pista.largada;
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
    carro: criarCarro(largadaJogador.posicao, largadaJogador.angulo),
    naPista: true,
    odometro: 0,
    batidas: 0,
    ultimaBatida: -Infinity, // tempo da última batida (o HUD usa para dar o aviso)
    cosBatida: 1, // cos φ da última batida: fração da velocidade que sobrou
    telemetria: [{ t: 0, v: 0 }],
    robos: robos.map(({ nome, ritmo }, k) => {
      const g = posicaoNoGrid(pista, k);
      const faixa = k % 2 ? -LADO_GRID : LADO_GRID;
      return { nome, carro: criarCarro(g.posicao, g.angulo), piloto: { ritmo, faixa, desvio: faixa }, volta: 1, proximoCheckpoint: 1, chegada: null, parado: 0, fantasma: 0 };
    }),
  };
}

// Checkpoint cruzado se o segmento do movimento intersecta a linha do próximo checkpoint.
// Devolve true quando o cruzamento fecha uma volta (passou pela chegada).
function cruzou(pista: Pista, quem: { proximoCheckpoint: number }, de: Vec2, para: Vec2): boolean {
  const cp = pista.checkpoints[quem.proximoCheckpoint];
  if (!segmentIntersection(de, para, cp.a, cp.b)) return false;
  quem.proximoCheckpoint = (quem.proximoCheckpoint + 1) % pista.checkpoints.length;
  return quem.proximoCheckpoint === 1;
}

const PRESO_S = 1.5; // s quase parado até virar fantasma
const FANTASMA_S = 3; // s atravessando os outros carros

function moverRobo(c: Corrida, r: Robo, dt: number): void {
  // Preso no jogador ou em outro robô (encostado e devagar, o carro quase não esterça): fica fantasma
  // por alguns segundos e passa por dentro, como nos jogos de corrida.
  r.parado = r.carro.velocidade < 3 ? r.parado + dt : 0;
  r.fantasma = r.parado > PRESO_S ? FANTASMA_S : Math.max(0, r.fantasma - dt);
  if (r.fantasma > 0) r.parado = 0;
  const outros = [c.carro, ...c.robos.filter((o) => o !== r).map((o) => o.carro)];
  const de = r.carro.posicao;
  atualizarCarro(r.carro, pilotar(c.pista, r.carro, r.piloto, outros), dt, naPista(c.pista, de));
  colidirComMuro(c.pista, r.carro);
  if (cruzou(c.pista, r, de, r.carro.posicao) && r.chegada === null) {
    if (r.volta === c.voltas) r.chegada = c.tempo;
    else r.volta++;
  }
}

// Contato entre carros. O carro tem 4,75 m × 1,9 m: a distância mínima entre os centros vai de ~1,9 m
// (lado a lado) a ~4,7 m (em fila), conforme o cosseno entre cada frente e a reta que une os centros.
// Se dois se sobrepõem, cada um recua metade da sobreposição ao longo dessa reta, e quem bateu
// na traseira do outro perde 80% da diferença de velocidade (choque quase inelástico; sobra um
// pouco para o carro continuar andando e conseguir esterçar para o lado).
function contatoEntreCarros(carros: Carro[], fantasmas: Set<Carro>): void {
  for (let i = 0; i < carros.length; i++) {
    for (let j = i + 1; j < carros.length; j++) {
      const a = carros[i];
      const b = carros[j];
      const d = distance(a.posicao, b.posicao);
      if (d > 5 || d < 1e-6 || fantasmas.has(a) || fantasmas.has(b)) continue;
      const n = normalize(sub(b.posicao, a.posicao)); // de a para b
      const ca = dot(direction(a.angulo), n); // 1: b bem à frente de a
      const cb = dot(direction(b.angulo), n); // −1: a bem à frente de b
      const minimo = 1.9 + 1.4 * (Math.abs(ca) + Math.abs(cb));
      if (d >= minimo) continue;
      const meia = (minimo - d) / 2;
      a.posicao = add(a.posicao, scale(n, -meia));
      b.posicao = add(b.posicao, scale(n, meia));
      if (ca > 0.5 && a.velocidade > b.velocidade) a.velocidade = b.velocidade + (a.velocidade - b.velocidade) * 0.2;
      if (cb < -0.5 && b.velocidade > a.velocidade) b.velocidade = a.velocidade + (b.velocidade - a.velocidade) * 0.2;
    }
  }
}

// Quanto o carro já andou na prova (m): voltas completas mais a distância desde a chegada.
// Antes do 1º checkpoint da volta, um carro "logo antes da chegada" ainda não a cruzou (largada no grid).
function progresso(pista: Pista, volta: number, proximoCheckpoint: number, posicao: Vec2): number {
  const L = pista.comprimento;
  const s0 = maisProximo(pista, pista.checkpoints[0].centro).s;
  let s = (((maisProximo(pista, posicao).s - s0) % L) + L) % L;
  if (proximoCheckpoint === 1 && s > L / 2) s -= L;
  return (volta - 1) * L + s;
}

// Classificação: quem chegou, pela ordem de chegada; depois os outros, por quem andou mais.
export function classificacao(c: Corrida): Classificado[] {
  const terminou = c.estado === ESTADOS.RESULTADO;
  const todos = [
    { nome: 'Você', jogador: true, chegada: terminou ? c.tempo : null, andou: progresso(c.pista, c.volta, c.proximoCheckpoint, c.carro.posicao) },
    ...c.robos.map((r) => ({ nome: r.nome, jogador: false, chegada: r.chegada, andou: progresso(c.pista, r.volta, r.proximoCheckpoint, r.carro.posicao) })),
  ];
  todos.sort((a, b) => (a.chegada ?? Infinity) - (b.chegada ?? Infinity) || b.andou - a.andou);
  return todos.map(({ nome, jogador, chegada }) => ({ nome, jogador, chegada }));
}

export function alternarPausa(c: Corrida): void {
  if (c.estado === ESTADOS.CORRIDA) c.estado = ESTADOS.PAUSA;
  else if (c.estado === ESTADOS.PAUSA) c.estado = ESTADOS.CORRIDA;
}

// Um passo de simulação de dt segundos (passo fixo).
export function atualizarCorrida(c: Corrida, controles: Controles, dt: number): Corrida {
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
  const cos = colidirComMuro(c.pista, c.carro);
  if (cos !== null) {
    c.batidas++;
    c.ultimaBatida = c.tempo;
    c.cosBatida = cos;
  }
  c.odometro += distance(anterior, c.carro.posicao);

  if (c.tempo - c.telemetria[c.telemetria.length - 1].t >= AMOSTRA_TELEMETRIA_S - 1e-9) {
    c.telemetria.push({ t: c.tempo, v: c.carro.velocidade });
  }

  for (const r of c.robos) moverRobo(c, r, dt);
  if (c.robos.length) contatoEntreCarros([c.carro, ...c.robos.map((r) => r.carro)], new Set(c.robos.filter((r) => r.fantasma > 0).map((r) => r.carro)));

  if (cruzou(c.pista, c, anterior, c.carro.posicao)) {
    c.temposVolta.push(c.tempo - c.inicioVolta);
    c.inicioVolta = c.tempo;
    if (c.volta === c.voltas) {
      c.estado = ESTADOS.RESULTADO;
      c.telemetria.push({ t: c.tempo, v: c.carro.velocidade });
    } else {
      c.volta++;
    }
  }
  return c;
}

// Distância percorrida = ∫|v| dt, pela regra dos trapézios sobre a telemetria.
export function distanciaPorIntegral(telemetria: AmostraTelemetria[]): number {
  let total = 0;
  for (let i = 1; i < telemetria.length; i++) {
    const dt = telemetria[i].t - telemetria[i - 1].t;
    total += ((Math.abs(telemetria[i].v) + Math.abs(telemetria[i - 1].v)) / 2) * dt;
  }
  return total;
}

export function resumo(c: Corrida): Resumo {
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
