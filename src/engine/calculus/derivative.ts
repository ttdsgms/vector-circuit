// Aula 3 — Derivadas simbólicas por regras de derivação.
import { num, add, sub, mul, div, pow, neg, fn, containsVar, ErroExpressao, parse, evaluate, toString } from './expr.ts';
import type { No } from './expr.ts';

export const REGRAS_DERIVADA = {
  constante: 'Constante: (c)\' = 0',
  potencia: 'Potência: (xⁿ)\' = n·xⁿ⁻¹',
  soma: 'Soma/subtração: (f ± g)\' = f\' ± g\'',
  constanteMultiplicativa: 'Constante multiplicativa: (c·f)\' = c·f\'',
  produto: 'Produto: (f·g)\' = f\'·g + f·g\'',
  quociente: 'Quociente: (f/g)\' = (f\'·g − f·g\')/g²',
  cadeia: 'Cadeia: (f(u))\' = f\'(u)·u\'',
  exponencial: 'Exponencial: (eᵘ)\' = eᵘ·u\'',
  trigonometrica: 'Trigonométrica: (sen u)\' = cos u·u\', (cos u)\' = −sen u·u\'',
  logaritmica: 'Logarítmica: (ln u)\' = u\'/u',
};

// Deriva a árvore em relação à variável; registra as regras usadas em `regras`.
export type RegraDerivada = keyof typeof REGRAS_DERIVADA;

export interface ResultadoDerivada {
  funcao: string;
  derivada: string;
  regras: string[];
  expr: No;
  arvoreDerivada: No;
  verificacao?: { x0: number; simbolica: number; numerica: number; diferenca: number };
}

export function derive(node: No, regras: Set<RegraDerivada> = new Set()): No {
  if (!containsVar(node)) {
    regras.add('constante');
    return num(0);
  }
  switch (node.type) {
    case 'var':
      regras.add('potencia');
      return num(1);
    case 'add':
      regras.add('soma');
      return add(derive(node.a, regras), derive(node.b, regras));
    case 'sub':
      regras.add('soma');
      return sub(derive(node.a, regras), derive(node.b, regras));
    case 'neg':
      regras.add('constanteMultiplicativa');
      return neg(derive(node.a, regras));
    case 'mul': {
      if (!containsVar(node.a)) {
        regras.add('constanteMultiplicativa');
        return mul(node.a, derive(node.b, regras));
      }
      if (!containsVar(node.b)) {
        regras.add('constanteMultiplicativa');
        return mul(node.b, derive(node.a, regras));
      }
      regras.add('produto');
      return add(mul(derive(node.a, regras), node.b), mul(node.a, derive(node.b, regras)));
    }
    case 'div': {
      if (!containsVar(node.b)) {
        regras.add('constanteMultiplicativa');
        return div(derive(node.a, regras), node.b);
      }
      regras.add('quociente');
      const numerador = sub(mul(derive(node.a, regras), node.b), mul(node.a, derive(node.b, regras)));
      return div(numerador, pow(node.b, num(2)));
    }
    case 'pow': {
      const baseVar = containsVar(node.a);
      const expVar = containsVar(node.b);
      if (baseVar && !expVar) {
        regras.add('potencia');
        const externa = mul(node.b, pow(node.a, sub(node.b, num(1))));
        return cadeia(externa, node.a, regras);
      }
      if (!baseVar && expVar) {
        // aᵘ = e^(u·ln a)  →  (aᵘ)' = aᵘ·ln(a)·u'
        const base = evaluate(node.a, 0);
        if (!(base > 0)) throw new ErroExpressao('Base de aᵘ precisa ser positiva.');
        regras.add('exponencial');
        const externa = mul(num(Math.log(base)), node);
        return cadeia(externa, node.b, regras);
      }
      throw new ErroExpressao('Derivada de f(x)^g(x) com variável na base e no expoente não é suportada.');
    }
    case 'fn': {
      const u = node.arg;
      let externa;
      if (node.name === 'sen') { regras.add('trigonometrica'); externa = fn('cos', u); }
      else if (node.name === 'cos') { regras.add('trigonometrica'); externa = neg(fn('sen', u)); }
      else if (node.name === 'exp') { regras.add('exponencial'); externa = node; }
      else if (node.name === 'ln') { regras.add('logaritmica'); externa = div(num(1), u); }
      else throw new ErroExpressao('Derivada de |u| não é suportada (não é derivável onde u = 0).');
      return cadeia(externa, u, regras);
    }
  }
  throw new ErroExpressao(`Nó desconhecido: ${(node as No).type}`);
}

// Regra da cadeia: f'(u)·u'. Só é registrada quando u não é a própria variável.
function cadeia(externa: No, u: No, regras: Set<RegraDerivada>): No {
  if (u.type === 'var') return externa;
  regras.add('cadeia');
  return mul(externa, derive(u, regras));
}

// Derivada numérica por diferença central, usada para verificar o resultado simbólico.
export function numericDerivative(f: (x: number) => number, x: number, h = 1e-5): number {
  return (f(x + h) - f(x - h)) / (2 * h);
}

// Interface de alto nível: texto → derivada, regras e verificação em x0.
export function derivar(texto: string, x0?: number): ResultadoDerivada {
  const expr = parse(texto);
  const regras = new Set<RegraDerivada>();
  const derivada = derive(expr, regras);
  const resultado: ResultadoDerivada = {
    funcao: toString(expr),
    derivada: toString(derivada),
    regras: [...regras].map((r) => REGRAS_DERIVADA[r]),
    expr,
    arvoreDerivada: derivada,
  };
  if (x0 !== undefined) {
    const simbolica = evaluate(derivada, x0);
    const numerica = numericDerivative((x) => evaluate(expr, x), x0);
    resultado.verificacao = { x0, simbolica, numerica, diferenca: Math.abs(simbolica - numerica) };
  }
  return resultado;
}
