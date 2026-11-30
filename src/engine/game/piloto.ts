// Piloto automático dos robôs (e do ?piloto / benchmark).
//
// Direção: mira um ponto à frente na pista (mais longe quanto mais rápido), na sua faixa lateral.
// Velocidade: olha a pista à frente e, para cada trecho a d metros com raio R, calcula a maior velocidade
// que permite chegar lá ainda freando a tempo:  v² ≤ v_curva(R)² + 2·a_freio·d  (Torricelli).
// O ritmo (0 a 1) escala a velocidade de curva: é a dificuldade do robô.
// Tráfego: os outros carros são vistos em coordenadas de pista (s ao longo dela, lateral com sinal),
// o que funciona também em curva.
import { FISICA, velocidadeNaCurva } from '../physics/car.ts';
import type { Carro, Controles } from '../physics/car.ts';
import { coordenadasNaPista, pontoNaDistancia, raioDaCurva } from './track.ts';
import type { Pista } from './track.ts';

const V_MAX = FISICA.aceleracao / FISICA.kPista; // velocidade terminal na reta
const FREIO_PLANEJADO = FISICA.freio * 0.8; // m/s²: margem para a frenagem não chegar justa
const PASSO_OLHAR = 6; // m entre os trechos examinados à frente
const MESMA_LINHA = 2.4; // m de diferença lateral abaixo da qual os carros se tocariam

export interface Piloto {
  ritmo: number; // fração da velocidade de curva que o robô arrisca
  faixa: number; // linha preferida: deslocamento lateral (m, + à esquerda)
  desvio: number; // linha atual; se afasta da preferida para ultrapassar e volta devagar
}

export function pilotar(pista: Pista, carro: Carro, piloto: Piloto, outros: Carro[] = []): Controles {
  const L = pista.comprimento;
  const eu = coordenadasNaPista(pista, carro.posicao);
  const v = Math.max(0, carro.velocidade);
  const limiteFaixa = pista.largura / 2 - 1.6;

  // Tráfego: carros mais lentos à frente (até onde preciso para frear) e os que estão do meu lado.
  const visao = (v * v) / (2 * FREIO_PLANEJADO) + 20;
  const trafego: { adiante: number; lateral: number; v: number }[] = [];
  for (const outro of outros) {
    const ele = coordenadasNaPista(pista, outro.posicao);
    const adiante = ((((ele.s - eu.s) % L) + L * 1.5) % L) - L / 2; // diferença em s, em [−L/2, L/2)
    const aoLado = adiante > -5 && adiante <= 5;
    if (aoLado || (adiante > 0 && adiante <= visao && outro.velocidade <= v + 2)) {
      trafego.push({ adiante: Math.max(0, adiante), lateral: ele.lateral, v: Math.max(0, outro.velocidade) });
    }
  }
  // Espaço livre numa faixa: distância até o carro mais próximo que ocupa aquela linha.
  const livre = (lateral: number) => Math.min(Infinity, ...trafego.filter((o) => Math.abs(o.lateral - lateral) < MESMA_LINHA).map((o) => o.adiante));

  // Escolha de faixa: volta devagar à linha preferida (~2 s) se ela estiver livre; troca de faixa só
  // quando outra tiver bem mais espaço (15 m), para não ficar zigue-zagueando.
  const voltando = piloto.desvio + (piloto.faixa - piloto.desvio) * 0.01;
  let faixa = livre(voltando) >= livre(piloto.desvio) ? voltando : piloto.desvio;
  let espaco = livre(faixa);
  for (const k of [-1, 0, 1]) {
    const candidata = k * limiteFaixa;
    if (livre(candidata) > espaco + 15) { faixa = candidata; espaco = livre(candidata); }
  }
  piloto.desvio = faixa;

  // Na linha em que estou agora: chego no carro da frente já com a velocidade dele (Torricelli, parando
  // 7 m atrás). Nunca abaixo de 5 m/s: parado o carro não esterça e ficaria preso atrás de um carro parado.
  let limite = V_MAX;
  for (const o of trafego) {
    if (o.adiante <= 0 || Math.abs(o.lateral - eu.lateral) >= MESMA_LINHA) continue;
    limite = Math.min(limite, Math.max(5, Math.sqrt(o.v * o.v + 2 * FREIO_PLANEJADO * Math.max(0, o.adiante - 7))));
  }

  // Direção: erro de ângulo até o ponto mirado, em [−π, π].
  const alvo = pontoNaDistancia(pista, eu.s + Math.max(9, v * 0.45), faixa);
  const desejado = Math.atan2(alvo[1] - carro.posicao[1], alvo[0] - carro.posicao[0]);
  const erro = Math.atan2(Math.sin(desejado - carro.angulo), Math.cos(desejado - carro.angulo));

  // Velocidade: a menor velocidade permitida pelos trechos à frente, até a distância de frenagem.
  const alcance = (v * v) / (2 * FREIO_PLANEJADO) + 30;
  for (let d = 0; d <= alcance; d += PASSO_OLHAR) {
    const vc = velocidadeNaCurva(raioDaCurva(pista, eu.s + d)) * piloto.ritmo;
    limite = Math.min(limite, Math.sqrt(vc * vc + 2 * FREIO_PLANEJADO * d));
  }

  return {
    direcao: Math.max(-1, Math.min(1, erro * 3)),
    acelerar: v < limite - 0.5 && Math.abs(erro) < 1,
    frear: v > limite + 1.5,
  };
}
