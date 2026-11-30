// Aula 2 — Limites numéricos: laterais, bilaterais, no infinito, infinitos e continuidade.

const PASSOS = 7; // h = 10⁻¹ … 10⁻⁷ (ou x = 10¹ … 10⁷ no infinito)
const GRANDE = 1e6;

export type Lado = 'esquerda' | 'direita';
type Classificacao =
  | { tipo: 'finito'; valor: number; motivo?: undefined }
  | { tipo: 'infinito'; valor: number; motivo?: undefined }
  | { tipo: 'indefinido' | 'nao_converge'; motivo: string; valor?: undefined };
export type LimiteLateral = Classificacao & { lado: Lado; tabela: { x: number; y: number }[] };
export interface ResultadoLimite {
  a: number;
  laterais: LimiteLateral[];
  existe: boolean;
  tipo: string;
  valor?: number;
  motivo?: string;
}
export interface CasoLimite {
  id: string;
  titulo: string;
  f: (x: number) => number;
  a: number;
  interpretacao: string;
}
type F = (x: number) => number;

const arredondar = (v: number): number => {
  const r = Math.round(v * 1e6) / 1e6;
  return Object.is(r, -0) ? 0 : r;
};

// Pontos de aproximação: lado 'esquerda' (x → a⁻) ou 'direita' (x → a⁺).
function pontos(a: number, lado: Lado): number[] {
  const xs: number[] = [];
  for (let k = 1; k <= PASSOS; k++) {
    if (a === Infinity) xs.push(10 ** k);
    else if (a === -Infinity) xs.push(-(10 ** k));
    else xs.push(lado === 'esquerda' ? a - 10 ** -k : a + 10 ** -k);
  }
  return xs;
}

// Classifica a sequência de valores f(xₖ).
function classificar(valores: number[]): Classificacao {
  const ult = valores.slice(-3);
  if (ult.some(Number.isNaN)) return { tipo: 'indefinido', motivo: 'f não está definida perto do ponto' };
  const [y1, y2, y3] = ult;
  if (Math.abs(y3) > GRANDE && Math.abs(y3) >= Math.abs(y2) && Math.abs(y2) >= Math.abs(y1) && Math.sign(y3) === Math.sign(y2)) {
    return { tipo: 'infinito', valor: y3 > 0 ? Infinity : -Infinity };
  }
  if (Math.abs(y3 - y2) < 1e-5 * Math.max(1, Math.abs(y3))) return { tipo: 'finito', valor: arredondar(y3) };
  return { tipo: 'nao_converge', motivo: 'os valores oscilam e não se aproximam de um número' };
}

export function limiteLateral(f: F, a: number, lado: Lado): LimiteLateral {
  const xs = pontos(a, lado);
  const tabela = xs.map((x) => ({ x, y: f(x) }));
  return { lado, tabela, ...classificar(tabela.map((p) => p.y)) };
}

// Limite bilateral (ou no infinito). Existe se os laterais forem finitos e iguais.
export function limite(f: F, a: number): ResultadoLimite {
  if (typeof f !== 'function') throw new Error('f precisa ser uma função.');
  if (typeof a !== 'number' || Number.isNaN(a)) throw new Error('O ponto a precisa ser um número ou ±Infinity.');

  if (!Number.isFinite(a)) {
    const lat = limiteLateral(f, a, a > 0 ? 'esquerda' : 'direita');
    return { a, laterais: [lat], existe: lat.tipo === 'finito', valor: lat.valor, tipo: lat.tipo, motivo: lat.motivo };
  }

  const esq = limiteLateral(f, a, 'esquerda');
  const dir = limiteLateral(f, a, 'direita');
  const base = { a, laterais: [esq, dir] };
  // Os dois laterais finitos (ou infinitos) têm `valor` definido; a união de tipos garante isso.
  if (esq.tipo === 'finito' && dir.tipo === 'finito') {
    if (Math.abs(esq.valor - dir.valor) < 1e-4) return { ...base, existe: true, tipo: 'finito', valor: arredondar((esq.valor + dir.valor) / 2) };
    return { ...base, existe: false, tipo: 'inexistente', motivo: `limites laterais diferentes (${esq.valor} ≠ ${dir.valor})` };
  }
  if (esq.tipo === 'infinito' && dir.tipo === 'infinito' && esq.valor === dir.valor) {
    return { ...base, existe: false, tipo: 'infinito', valor: esq.valor, motivo: `f cresce sem limite (${esq.valor > 0 ? '+' : '−'}∞)` };
  }
  const motivo = esq.tipo !== dir.tipo || esq.valor !== dir.valor
    ? `limites laterais diferentes (${descrever(esq)} à esquerda, ${descrever(dir)} à direita)`
    : esq.motivo;
  return { ...base, existe: false, tipo: 'inexistente', motivo };
}

function descrever(lat: LimiteLateral): string {
  if (lat.tipo === 'finito') return String(lat.valor);
  if (lat.tipo === 'infinito') return lat.valor > 0 ? '+∞' : '−∞';
  return lat.motivo;
}

// f é contínua em a se f(a) existe e é igual ao limite de f(x) quando x → a.
export function continuidade(f: F, a: number): { a: number; fa: number | null; limite: ResultadoLimite; continua: boolean; motivo?: string } {
  const L = limite(f, a);
  const fa = f(a);
  const definida = Number.isFinite(fa);
  const continua = definida && L.existe && L.valor !== undefined && Math.abs(L.valor - fa) < 1e-4;
  let motivo: string | undefined;
  if (!definida) motivo = 'f(a) não está definida';
  else if (!L.existe) motivo = `o limite não existe: ${L.motivo}`;
  else if (!continua) motivo = `f(a) = ${fa} ≠ limite ${L.valor}`;
  return { a, fa: definida ? fa : null, limite: L, continua, motivo };
}

// Casos do jogo, usados no laboratório, nos exemplos e nos testes.
export const CASOS_LIMITE: CasoLimite[] = [
  {
    id: 'frenagem',
    titulo: 'Frenagem por atrito: v(t) = 75·exp(−0,12t), t → +∞',
    f: (t) => 75 * Math.exp(-0.12 * t),
    a: Infinity,
    interpretacao: 'Sem acelerar, a velocidade tende a 0: o carro para, mas nunca "passa" de 0 (não anda de ré sozinho).',
  },
  {
    id: 'velocidade-terminal',
    titulo: 'Velocidade terminal: v(t) = 75 − 75·exp(−0,12t), t → +∞',
    f: (t) => 75 - 75 * Math.exp(-0.12 * t),
    a: Infinity,
    interpretacao: 'Acelerando sempre, a velocidade tende a a/k = 9/0,12 = 75 m/s (270 km/h): é a velocidade máxima do carro.',
  },
  {
    id: 'atrito-pista',
    titulo: 'Atrito × distância ao centro: k(d) = 0,12 se d ≤ 6, 1,2 se d > 6; d → 6',
    f: (d) => (d <= 6 ? 0.12 : 1.2),
    a: 6,
    interpretacao: 'Na borda da pista (meia-largura 6 m) os limites laterais são 0,12 e 1,2: o limite não existe e o atrito muda de uma vez ao sair do asfalto para a grama.',
  },
  {
    id: 'removivel',
    titulo: 'Velocidade média: (t² − 4)/(t − 2), t → 2',
    f: (t) => (t === 2 ? NaN : (t * t - 4) / (t - 2)),
    a: 2,
    interpretacao: 'Velocidade média entre 2 s e t para s(t) = t². Em t = 2 é 0/0, mas o limite é 4 = s\'(2): a velocidade instantânea.',
  },
  {
    id: 'infinito',
    titulo: 'Tempo para percorrer 100 m: T(v) = 100/v, v → 0',
    f: (v) => (v === 0 ? NaN : 100 / v),
    a: 0,
    interpretacao: 'À direita (v → 0⁺) o tempo cresce sem limite (+∞); à esquerda (v negativa, de ré) vai a −∞: o limite não existe.',
  },
];
