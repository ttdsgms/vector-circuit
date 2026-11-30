// Expressões matemáticas como árvores: leitura (parse), avaliação e escrita.
// Nós: num, var, add, sub, mul, div, pow, neg, fn (sen, cos, exp, ln, abs).

export class ErroExpressao extends Error {}

// ---------- Tipos da árvore ----------

export type NomeFuncao = 'sen' | 'cos' | 'exp' | 'ln' | 'abs';
export type NoNum = { type: 'num'; value: number; label?: string }; // label: 'e' ou 'π' para exibir
export type NoVar = { type: 'var'; name: string };
export type NoBinario = { type: 'add' | 'sub' | 'mul' | 'div' | 'pow'; a: No; b: No };
export type NoNeg = { type: 'neg'; a: No };
export type NoFn = { type: 'fn'; name: NomeFuncao; arg: No };
export type No = NoNum | NoVar | NoBinario | NoNeg | NoFn;

type Token = { kind: 'num'; value: number } | { kind: 'id'; value: string } | { kind: '+' | '-' | '*' | '/' | '^' | '(' | ')' };

// ---------- Construtores com simplificações básicas ----------

export const num = (value: number): NoNum => ({ type: 'num', value });
export const variable = (name = 'x'): NoVar => ({ type: 'var', name });
const isNum = (n: No): n is NoNum => n.type === 'num';
const ehValor = (n: No, v: number): boolean => n.type === 'num' && n.value === v; // não é guarda de tipo: falso não exclui num

export function add(a: No, b: No): No {
  if (isNum(a) && isNum(b)) return num(a.value + b.value);
  if (ehValor(a, 0)) return b;
  if (ehValor(b, 0)) return a;
  return { type: 'add', a, b };
}

export function sub(a: No, b: No): No {
  if (isNum(a) && isNum(b)) return num(a.value - b.value);
  if (ehValor(b, 0)) return a;
  if (ehValor(a, 0)) return neg(b);
  return { type: 'sub', a, b };
}

export function mul(a: No, b: No): No {
  if (isNum(a) && isNum(b)) return num(a.value * b.value);
  if (ehValor(a, 0) || ehValor(b, 0)) return num(0);
  if (ehValor(a, 1)) return b;
  if (ehValor(b, 1)) return a;
  if (ehValor(a, -1)) return neg(b);
  if (ehValor(b, -1)) return neg(a);
  if (isNum(b)) return mul(b, a); // constante sempre à esquerda
  if (isNum(a) && b.type === 'mul' && isNum(b.a)) return mul(num(a.value * b.a.value), b.b);
  return { type: 'mul', a, b };
}

export function div(a: No, b: No): No {
  if (ehValor(b, 0)) throw new ErroExpressao('Divisão por zero.');
  if (ehValor(a, 0)) return num(0);
  if (ehValor(b, 1)) return a;
  if (isNum(a) && isNum(b) && Number.isInteger(a.value / b.value)) return num(a.value / b.value);
  return { type: 'div', a, b };
}

export function pow(a: No, b: No): No {
  if (ehValor(b, 0)) return num(1);
  if (ehValor(b, 1)) return a;
  if (isNum(a) && isNum(b)) return num(a.value ** b.value);
  return { type: 'pow', a, b };
}

export function neg(a: No): No {
  if (isNum(a)) return num(-a.value);
  if (a.type === 'neg') return a.a;
  return { type: 'neg', a };
}

export const fn = (name: NomeFuncao, arg: No): NoFn => ({ type: 'fn', name, arg });

// ---------- Leitura de texto ----------

const FUNCOES: Record<string, NomeFuncao | 'sqrt'> = { sen: 'sen', sin: 'sen', cos: 'cos', exp: 'exp', ln: 'ln', abs: 'abs', sqrt: 'sqrt', raiz: 'sqrt' };

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === ' ') { i++; continue; }
    if (/[0-9.,]/.test(c)) {
      let j = i;
      while (j < text.length && /[0-9.,]/.test(text[j])) j++;
      const raw = text.slice(i, j).replace(',', '.');
      const value = Number(raw);
      if (!Number.isFinite(value)) throw new ErroExpressao(`Número inválido: "${raw}".`);
      tokens.push({ kind: 'num', value });
      i = j;
    } else if (/[a-zA-Zπ]/.test(c)) {
      let j = i;
      while (j < text.length && /[a-zA-Zπ]/.test(text[j])) j++;
      tokens.push({ kind: 'id', value: text.slice(i, j).toLowerCase() });
      i = j;
    } else if ('+-*/^()'.includes(c)) {
      tokens.push({ kind: c as '+' | '-' | '*' | '/' | '^' | '(' | ')' });
      i++;
    } else {
      throw new ErroExpressao(`Caractere inválido: "${c}".`);
    }
  }
  return tokens;
}

export function parse(text: string): No {
  if (typeof text !== 'string' || text.trim() === '') throw new ErroExpressao('Expressão vazia.');
  const tokens = tokenize(text);
  let pos = 0;
  let varName: string | null = null;
  const peek = () => tokens[pos];
  const expect = (kind: Token['kind']) => {
    if (peek()?.kind !== kind) throw new ErroExpressao(`Esperado "${kind}".`);
    pos++;
  };

  function expression(): No {
    let node = term();
    while (peek() && (peek()!.kind === '+' || peek()!.kind === '-')) {
      const op = tokens[pos++].kind;
      node = op === '+' ? add(node, term()) : sub(node, term());
    }
    return node;
  }

  function term(): No {
    let node = unary();
    for (;;) {
      const t = peek();
      if (t && (t.kind === '*' || t.kind === '/')) {
        pos++;
        node = t.kind === '*' ? mul(node, unary()) : div(node, unary());
      } else if (t && (t.kind === 'num' || t.kind === 'id' || t.kind === '(')) {
        node = mul(node, unary()); // multiplicação implícita: 2x, 3sen(x)
      } else {
        return node;
      }
    }
  }

  function unary(): No {
    if (peek()?.kind === '-') { pos++; return neg(unary()); }
    if (peek()?.kind === '+') { pos++; return unary(); }
    return power();
  }

  function power(): No {
    const base = primary();
    if (peek()?.kind === '^') {
      pos++;
      const exponent = unary();
      if (base.type === 'num' && base.label === 'e') return fn('exp', exponent);
      return pow(base, exponent);
    }
    return base;
  }

  function primary(): No {
    const t = tokens[pos++];
    if (!t) throw new ErroExpressao('Expressão incompleta.');
    if (t.kind === 'num') return num(t.value);
    if (t.kind === '(') {
      const node = expression();
      expect(')');
      return node;
    }
    if (t.kind === 'id') {
      if (FUNCOES[t.value]) {
        expect('(');
        const arg = expression();
        expect(')');
        const name = FUNCOES[t.value];
        return name === 'sqrt' ? pow(arg, num(0.5)) : fn(name, arg);
      }
      if (t.value === 'e') return { ...num(Math.E), label: 'e' };
      if (t.value === 'pi' || t.value === 'π') return { ...num(Math.PI), label: 'π' };
      if (t.value === 'x' || t.value === 't') {
        if (varName && varName !== t.value) throw new ErroExpressao('Use apenas uma variável (x ou t).');
        varName = t.value;
        return variable(t.value);
      }
      throw new ErroExpressao(`Nome desconhecido: "${t.value}". Use x ou t, sen, cos, exp, ln, abs, sqrt, e, pi.`);
    }
    throw new ErroExpressao(`Símbolo inesperado: "${t.kind}".`);
  }

  const result = expression();
  if (pos < tokens.length) throw new ErroExpressao(`Símbolo inesperado: "${tokens[pos].kind}".`);
  return result;
}

// ---------- Avaliação ----------

export function evaluate(node: No, x: number): number {
  switch (node.type) {
    case 'num': return node.value;
    case 'var': return x;
    case 'add': return evaluate(node.a, x) + evaluate(node.b, x);
    case 'sub': return evaluate(node.a, x) - evaluate(node.b, x);
    case 'mul': return evaluate(node.a, x) * evaluate(node.b, x);
    case 'div': {
      const d = evaluate(node.b, x);
      return d === 0 ? NaN : evaluate(node.a, x) / d;
    }
    case 'pow': return evaluate(node.a, x) ** evaluate(node.b, x);
    case 'neg': return -evaluate(node.a, x);
    case 'fn': {
      const u = evaluate(node.arg, x);
      if (node.name === 'sen') return Math.sin(u);
      if (node.name === 'cos') return Math.cos(u);
      if (node.name === 'exp') return Math.exp(u);
      if (node.name === 'ln') return u > 0 ? Math.log(u) : NaN;
      return Math.abs(u); // 'abs'
    }
  }
  throw new ErroExpressao(`Nó desconhecido: ${(node as No).type}`);
}

export function containsVar(node: No): boolean {
  if (node.type === 'var') return true;
  if (node.type === 'num') return false;
  if (node.type === 'fn') return containsVar(node.arg);
  if (node.type === 'neg') return containsVar(node.a);
  return containsVar(node.a) || containsVar(node.b);
}

// ---------- Escrita ----------

const PREC: Record<No['type'], number> = { add: 1, sub: 1, mul: 2, div: 2, neg: 3, pow: 4, num: 5, var: 5, fn: 5 };

export function formatNumber(v: number): string {
  if (Number.isInteger(v)) return String(v);
  return String(Number(v.toFixed(6)));
}

export function toString(node: No): string {
  const wrap = (child: No, minPrec: number) => {
    const s = toString(child);
    const p = child.type === 'num' && child.value < 0 ? 3 : PREC[child.type];
    return p < minPrec ? `(${s})` : s;
  };
  switch (node.type) {
    case 'num': return node.label ?? formatNumber(node.value);
    case 'var': return node.name;
    case 'add': return `${toString(node.a)} + ${wrap(node.b, 1)}`;
    case 'sub': return `${toString(node.a)} - ${wrap(node.b, 2)}`;
    case 'mul': {
      const a = wrap(node.a, 2);
      const b = wrap(node.b, 4); // evita "t*-exp(t)"
      const juntar = node.a.type === 'num' && !node.a.label && node.a.value >= 0 &&
        ['var', 'fn', 'pow'].includes(node.b.type);
      return juntar ? `${a}${b}` : `${a}*${b}`;
    }
    case 'div': return `${wrap(node.a, 2)}/${wrap(node.b, 3)}`;
    case 'pow': return `${wrap(node.a, 5)}^${wrap(node.b, 5)}`;
    case 'neg': return `-${wrap(node.a, 3)}`;
    case 'fn':
      if (node.name === 'abs') return `|${toString(node.arg)}|`;
      return `${node.name}(${toString(node.arg)})`;
  }
  throw new ErroExpressao(`Nó desconhecido: ${(node as No).type}`);
}
