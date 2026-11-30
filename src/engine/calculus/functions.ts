// Aula 1 — Tipos de funções usados no jogo: fórmula, domínio, imagem, tabela.
import { parse, evaluate, toString, formatNumber as fmt } from './expr.ts';
import type { No } from './expr.ts';

export type Params = Record<string, number>;
export interface Dominio {
  texto: string;
  contem: (t: number) => boolean;
}
interface DefinicaoFuncao {
  nome: string;
  params: Params; // valores padrão
  validar?: (p: Params) => void;
  formula: (p: Params) => string;
  dominio: (p: Params) => Dominio;
  imagem: (p: Params) => string;
  aplicacao: string; // onde a função aparece no jogo
}
export interface Funcao {
  tipo: string;
  nome: string;
  params: Params;
  formula: string;
  expr: No;
  dominio: Dominio;
  imagem: string;
  aplicacao: string;
  avaliar: (t: number) => number;
}

const REAIS: Dominio = { texto: 'ℝ (todos os reais)', contem: () => true };

function exigirNumeros(params: Params, nomes: string[]): void {
  for (const n of nomes) {
    if (typeof params[n] !== 'number' || !Number.isFinite(params[n])) {
      throw new Error(`Parâmetro "${n}" precisa ser um número finito.`);
    }
  }
}

function exigirNaoZero(params: Params, nome: string, motivo: string): void {
  if (params[nome] === 0) throw new Error(`Parâmetro "${nome}" não pode ser 0 (${motivo}).`);
}

export const TIPOS_FUNCAO: Record<string, DefinicaoFuncao> = {
  constante: {
    nome: 'Constante',
    params: { c: 9 },
    formula: (p) => `${fmt(p.c)}`,
    dominio: () => REAIS,
    imagem: (p) => `{${fmt(p.c)}}`,
    aplicacao: 'Aceleração do motor com acelerador pressionado: a(t) = 9 m/s².',
  },
  afim: {
    nome: 'Afim',
    params: { a: 9, b: 5 },
    validar: (p) => exigirNaoZero(p, 'a', 'seria constante'),
    formula: (p) => `${fmt(p.a)}*t + ${fmt(p.b)}`,
    dominio: () => REAIS,
    imagem: () => 'ℝ',
    aplicacao: 'Velocidade com aceleração constante (sem atrito): v(t) = a·t + v₀.',
  },
  quadratica: {
    nome: 'Quadrática',
    params: { a: 4.5, b: 5, c: 0 },
    validar: (p) => exigirNaoZero(p, 'a', 'seria afim'),
    formula: (p) => `${fmt(p.a)}*t^2 + ${fmt(p.b)}*t + ${fmt(p.c)}`,
    dominio: () => REAIS,
    imagem: (p) => {
      const yv = p.c - (p.b * p.b) / (4 * p.a); // ordenada do vértice
      return p.a > 0 ? `[${fmt(yv)}, +∞)` : `(−∞, ${fmt(yv)}]`;
    },
    aplicacao: 'Posição com aceleração constante: s(t) = (a/2)·t² + v₀·t + s₀.',
  },
  exponencial: {
    nome: 'Exponencial',
    params: { A: 75, k: 0.12 },
    validar: (p) => { exigirNaoZero(p, 'A', 'seria constante'); exigirNaoZero(p, 'k', 'seria constante'); },
    formula: (p) => `${fmt(p.A)}*exp(-${fmt(p.k)}*t)`,
    dominio: () => REAIS,
    imagem: (p) => (p.A > 0 ? '(0, +∞)' : '(−∞, 0)'),
    aplicacao: 'Velocidade do carro ao soltar o acelerador (atrito): v(t) = v₀·e^(−k·t).',
  },
  logaritmica: {
    nome: 'Logarítmica',
    params: { a: -0.35, b: 4 },
    validar: (p) => exigirNaoZero(p, 'a', 'seria constante'),
    formula: (p) => `${fmt(p.a)}*ln(t) + ${fmt(p.b)}`,
    dominio: () => ({ texto: '(0, +∞)', contem: (t) => t > 0 }),
    imagem: () => 'ℝ',
    aplicacao: 'Zoom da câmera em função da velocidade: z(v) = a·ln(1 + v) + b (afasta a câmera em alta velocidade).',
  },
  trigonometrica: {
    nome: 'Trigonométrica',
    params: { A: 1, w: 1 },
    validar: (p) => { exigirNaoZero(p, 'A', 'seria constante'); exigirNaoZero(p, 'w', 'seria constante'); },
    formula: (p) => `${fmt(p.A)}*sen(${fmt(p.w)}*t)`,
    dominio: () => REAIS,
    imagem: (p) => `[${fmt(-Math.abs(p.A))}, ${fmt(Math.abs(p.A))}]`,
    aplicacao: 'Componente y da direção do carro: d(θ) = (cos θ, sen θ).',
  },
  modular: {
    nome: 'Modular',
    params: { c: 0 },
    formula: (p) => `abs(t - ${fmt(p.c)})`,
    dominio: () => REAIS,
    imagem: () => '[0, +∞)',
    aplicacao: 'Distância lateral do carro ao centro da pista (em metros) — fora da pista se maior que a meia-largura.',
  },
};

// Cria uma função do tipo pedido com parâmetros validados.
export function criarFuncao(tipo: string, params: Params = {}): Funcao {
  const def = TIPOS_FUNCAO[tipo];
  if (!def) throw new Error(`Tipo de função desconhecido: "${tipo}".`);
  const p = { ...def.params, ...params };
  exigirNumeros(p, Object.keys(def.params));
  def.validar?.(p);
  const formula = def.formula(p).replace('+ -', '- ');
  const expr = parse(formula);
  const dominio = def.dominio(p);
  return {
    tipo,
    nome: def.nome,
    params: p,
    formula: `f(t) = ${toString(expr)}`, // texto já simplificado (ex.: sem "+ 0")
    expr,
    dominio,
    imagem: def.imagem(p),
    aplicacao: def.aplicacao,
    avaliar: (t) => (dominio.contem(t) ? evaluate(expr, t) : NaN),
  };
}

// Tabela de entradas/saídas; pontos fora do domínio ficam marcados.
export function tabela(funcao: Funcao, entradas: number[]): { t: number; y: number | null; noDominio: boolean }[] {
  return entradas.map((t) => {
    const y = funcao.avaliar(t);
    return { t, y: Number.isFinite(y) ? y : null, noDominio: funcao.dominio.contem(t) };
  });
}

// Imagem aproximada em [a, b] por amostragem (mínimo e máximo dos valores amostrados).
export function imagemNoIntervalo(funcao: Funcao, a: number, b: number, n = 400): { min: number; max: number } | null {
  if (!(a < b)) throw new Error('Intervalo inválido: é preciso a < b.');
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i <= n; i++) {
    const y = funcao.avaliar(a + ((b - a) * i) / n);
    if (!Number.isFinite(y)) continue;
    if (y < min) min = y;
    if (y > max) max = y;
  }
  return min === Infinity ? null : { min, max };
}
