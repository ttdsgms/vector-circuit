// Aula 4 — Integrais indefinidas (por regras) e definidas (Teorema Fundamental do Cálculo).
import { num, variable, add, sub, mul, div, pow, neg, fn, containsVar, ErroExpressao, parse, evaluate, toString } from './expr.ts';
import { derive } from './derivative.ts';
import type { No, NoVar } from './expr.ts';

export const REGRAS_INTEGRAL = {
  constante: 'Constante: ∫c dx = c·x + C',
  potencia: 'Potência: ∫xⁿ dx = xⁿ⁺¹/(n+1) + C, n ≠ −1',
  logaritmica: 'Potência n = −1: ∫1/x dx = ln|x| + C',
  soma: 'Soma/subtração: ∫(f ± g) dx = ∫f dx ± ∫g dx',
  constanteMultiplicativa: 'Constante multiplicativa: ∫c·f dx = c·∫f dx',
  exponencial: 'Exponencial: ∫eˣ dx = eˣ + C, ∫aˣ dx = aˣ/ln a + C',
  trigonometrica: 'Trigonométrica: ∫sen x dx = −cos x + C, ∫cos x dx = sen x + C',
  substituicao: 'Substituição linear: u = kx + b, du = k dx  →  ∫f(u) dx = (1/k)·F(u) + C',
};

export type RegraIntegral = keyof typeof REGRAS_INTEGRAL;

export interface ResultadoIntegral {
  funcao: string;
  primitiva: string;
  regras: string[];
  expr: No;
  arvorePrimitiva: No;
  definida?: { a: number; b: number; Fa: number; Fb: number; valor: number; numerica: number; diferenca: number };
}

const naoSuportada = (node: No) =>
  new ErroExpressao(`Não há regra implementada para integrar ${toString(node)} (ex.: exige integração por partes).`);

// Se u = k·x + b, devolve k (≠ 0); caso contrário null.
function coeficienteLinear(u: No): number | null {
  if (!containsVar(u)) return null;
  const du = derive(u);
  if (containsVar(du)) return null;
  const k = evaluate(du, 0);
  return k === 0 ? null : k;
}

// Aplica a substituição u = kx + b: divide F(u) por k e registra a regra quando u ≠ x.
function substituir(F: No, u: No, regras: Set<RegraIntegral>): No | null {
  const k = coeficienteLinear(u);
  if (k === null) return null;
  if (u.type !== 'var') regras.add('substituicao');
  return div(F, num(k));
}

export function integrate(node: No, regras: Set<RegraIntegral> = new Set(), x: NoVar = variable('x')): No {
  if (!containsVar(node)) {
    regras.add('constante');
    return mul(node, x);
  }
  switch (node.type) {
    case 'var':
      regras.add('potencia');
      return div(pow(node, num(2)), num(2));
    case 'add':
      regras.add('soma');
      return add(integrate(node.a, regras, x), integrate(node.b, regras, x));
    case 'sub':
      regras.add('soma');
      return sub(integrate(node.a, regras, x), integrate(node.b, regras, x));
    case 'neg':
      regras.add('constanteMultiplicativa');
      return neg(integrate(node.a, regras, x));
    case 'mul':
      if (!containsVar(node.a)) {
        regras.add('constanteMultiplicativa');
        return mul(node.a, integrate(node.b, regras, x));
      }
      if (!containsVar(node.b)) {
        regras.add('constanteMultiplicativa');
        return mul(node.b, integrate(node.a, regras, x));
      }
      throw naoSuportada(node);
    case 'div':
      if (!containsVar(node.b)) {
        regras.add('constanteMultiplicativa');
        return div(integrate(node.a, regras, x), node.b);
      }
      if (!containsVar(node.a)) {
        // c/u = c·u^(−1) com u linear
        const F = substituir(fn('ln', fn('abs', node.b)), node.b, regras);
        if (F) {
          regras.add('logaritmica');
          if (!(node.a.type === 'num' && node.a.value === 1)) regras.add('constanteMultiplicativa');
          return mul(node.a, F);
        }
      }
      throw naoSuportada(node);
    case 'pow': {
      const u = node.a;
      if (containsVar(u) && !containsVar(node.b)) {
        const n = evaluate(node.b, 0);
        const F = n === -1
          ? fn('ln', fn('abs', u))
          : div(pow(u, num(n + 1)), num(n + 1));
        const resultado = substituir(F, u, regras);
        if (resultado) {
          regras.add(n === -1 ? 'logaritmica' : 'potencia');
          return resultado;
        }
      }
      if (!containsVar(u) && containsVar(node.b)) {
        const a = evaluate(u, 0);
        if (a > 0 && a !== 1) {
          const resultado = substituir(div(node, num(Math.log(a))), node.b, regras);
          if (resultado) {
            regras.add('exponencial');
            return resultado;
          }
        }
      }
      throw naoSuportada(node);
    }
    case 'fn': {
      const u = node.arg;
      let F = null;
      if (node.name === 'exp') { F = node; regras.add('exponencial'); }
      else if (node.name === 'sen') { F = neg(fn('cos', u)); regras.add('trigonometrica'); }
      else if (node.name === 'cos') { F = fn('sen', u); regras.add('trigonometrica'); }
      const resultado = F && substituir(F, u, regras);
      if (resultado) return resultado;
      throw naoSuportada(node);
    }
  }
  throw naoSuportada(node);
}

// Regra de Simpson composta, usada para conferir a integral definida simbólica.
export function simpson(f: (x: number) => number, a: number, b: number, n = 1000): number {
  if (n % 2 === 1) n++;
  const h = (b - a) / n;
  let soma = f(a) + f(b);
  for (let i = 1; i < n; i++) soma += (i % 2 === 0 ? 2 : 4) * f(a + i * h);
  return (soma * h) / 3;
}

// Interface de alto nível: texto → primitiva, regras e (opcional) integral definida em [a, b].
export function integrar(texto: string, a?: number, b?: number): ResultadoIntegral {
  const expr = parse(texto);
  const regras = new Set<RegraIntegral>();
  const nomeVar = acharVariavel(expr) ?? 'x';
  const primitiva = integrate(expr, regras, variable(nomeVar));
  const resultado: ResultadoIntegral = {
    funcao: toString(expr),
    primitiva: `${toString(primitiva)} + C`,
    regras: [...regras].map((r) => REGRAS_INTEGRAL[r]),
    expr,
    arvorePrimitiva: primitiva,
  };
  if (a !== undefined && b !== undefined) {
    if (!Number.isFinite(a) || !Number.isFinite(b)) throw new ErroExpressao('Limites de integração precisam ser números finitos.');
    // Integral imprópria: o integrando precisa ser contínuo em [a, b] para usar F(b) − F(a).
    const f = (t: number) => evaluate(expr, t);
    for (let i = 0; i <= 2000; i++) {
      const t = a + ((b - a) * i) / 2000;
      if (!Number.isFinite(f(t))) {
        throw new ErroExpressao(`O integrando não é definido/contínuo em x = ${Number(t.toFixed(4))}, dentro de [${a}, ${b}] (integral imprópria).`);
      }
    }
    const Fb = evaluate(primitiva, b);
    const Fa = evaluate(primitiva, a);
    const numerica = simpson(f, a, b);
    resultado.definida = { a, b, Fa, Fb, valor: Fb - Fa, numerica, diferenca: Math.abs(Fb - Fa - numerica) };
  }
  return resultado;
}

function acharVariavel(node: No): string | null {
  if (node.type === 'var') return node.name;
  if (node.type === 'num') return null;
  if (node.type === 'fn') return acharVariavel(node.arg);
  if (node.type === 'neg') return acharVariavel(node.a);
  return acharVariavel(node.a) ?? acharVariavel(node.b);
}
