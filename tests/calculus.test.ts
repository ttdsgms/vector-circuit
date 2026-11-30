import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, evaluate, toString, ErroExpressao } from '../src/engine/calculus/expr.ts';
import { derivar, REGRAS_DERIVADA } from '../src/engine/calculus/derivative.ts';
import type { RegraDerivada } from '../src/engine/calculus/derivative.ts';
import { integrar, REGRAS_INTEGRAL } from '../src/engine/calculus/integral.ts';
import type { RegraIntegral } from '../src/engine/calculus/integral.ts';
import { criarFuncao, tabela, imagemNoIntervalo, TIPOS_FUNCAO } from '../src/engine/calculus/functions.ts';
import { limite, continuidade, CASOS_LIMITE } from '../src/engine/calculus/limits.ts';

const perto = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${a} ≉ ${b}`);

// ---------- Expressões ----------
test('parse/avaliação: precedência, implícita, funções', () => {
  perto(evaluate(parse('2 + 3*x^2'), 2), 14);
  perto(evaluate(parse('-x^2'), 3), -9);
  perto(evaluate(parse('2x'), 4), 8);
  perto(evaluate(parse('e^t'), 1), Math.E);
  perto(evaluate(parse('sen(pi/2)'), 0), 1);
  perto(evaluate(parse('sqrt(x)'), 9), 3);
  assert.ok(Number.isNaN(evaluate(parse('ln(x)'), -1)));
});

test('parse rejeita entradas inválidas', () => {
  for (const ruim of ['', '2 +', 'x $ 2', 'foo(x)', '(x', 'x + t', '1/0']) {
    assert.throws(() => parse(ruim), ErroExpressao, ruim);
  }
});

test('toString gera texto que relê no mesmo valor', () => {
  for (const s of ['x^2 - 3x + 1', '(x + 1)/(x - 1)', 'sen(2x)*exp(-x)', '-(x + 2)^3']) {
    const e = parse(s);
    perto(evaluate(parse(toString(e)), 0.7), evaluate(e, 0.7));
  }
});

// ---------- Derivadas ----------
const casosDerivada: [string, string | null, RegraDerivada][] = [
  ['5', '0', 'constante'],
  ['x^3', '3x^2', 'potencia'],
  ['t^2 + 3t', '2t + 3', 'soma'],
  ['t*exp(-t)', null, 'produto'],
  ['t/(1 + t)', null, 'quociente'],
  ['sen(2t)', '2cos(2t)', 'cadeia'],
  ['ln(x)', '1/x', 'logaritmica'],
  ['2^x', null, 'exponencial'],
];

for (const [f, esperado, regra] of casosDerivada) {
  test(`derivada de ${f} usa a regra ${regra}`, () => {
    const r = derivar(f, 0.8);
    if (esperado) assert.equal(r.derivada, esperado);
    assert.ok(r.regras.includes(REGRAS_DERIVADA[regra]), r.regras.join(' | '));
    assert.ok(r.verificacao!.diferenca < 1e-6, `simbólica ${r.verificacao!.simbolica} vs numérica ${r.verificacao!.numerica}`);
  });
}

test('derivada confere com a numérica em vários pontos', () => {
  for (const f of ['x^2*sen(x)', 'exp(3x)/(x^2 + 1)', 'cos(x^2)', 'ln(x^2 + 1)', '(2x + 1)^5']) {
    for (const x0 of [-1.3, 0.2, 2.1]) assert.ok(derivar(f, x0).verificacao!.diferenca < 1e-4, `${f} em ${x0}`);
  }
});

test('derivada não suportada gera erro claro', () => {
  assert.throws(() => derivar('x^x'), ErroExpressao);
  assert.throws(() => derivar('abs(x)'), ErroExpressao);
});

// ---------- Integrais ----------
const casosIntegral: [string, string | null, RegraIntegral][] = [
  ['3', '3x + C', 'constante'],
  ['x^2', 'x^3/3 + C', 'potencia'],
  ['t + 2', 't^2/2 + 2t + C', 'soma'],
  ['exp(x)', 'exp(x) + C', 'exponencial'],
  ['sen(x)', '-cos(x) + C', 'trigonometrica'],
  ['cos(3x + 1)', null, 'substituicao'],
  ['1/x', 'ln(|x|) + C', 'logaritmica'],
  ['5*x^4', null, 'constanteMultiplicativa'],
];

for (const [f, esperado, regra] of casosIntegral) {
  test(`integral de ${f} usa a regra ${regra}`, () => {
    const r = integrar(f);
    if (esperado) assert.equal(r.primitiva, esperado);
    assert.ok(r.regras.includes(REGRAS_INTEGRAL[regra]), r.regras.join(' | '));
    // Verificação: F'(x) = f(x)
    const F = (x: number) => evaluate(r.arvorePrimitiva, x);
    for (const x of [0.5, 1.7]) perto((F(x + 1e-5) - F(x - 1e-5)) / 2e-5, evaluate(r.expr, x), 1e-4);
  });
}

test('integral definida do jogo: ∫₀⁸ (5 + 3t) dt = 136 m', () => {
  const r = integrar('5 + 3t', 0, 8);
  perto(r.definida!.valor, 136);
  assert.ok(r.definida!.diferenca < 1e-9);
});

test('integral definida confere com Simpson', () => {
  for (const [f, a, b] of [['sen(x)', 0, Math.PI], ['exp(-0.12x)', 0, 10], ['1/(2x + 1)', 0, 3], ['2^x', -1, 2]] as [string, number, number][]) {
    assert.ok(integrar(f, a, b).definida!.diferenca < 1e-8, f);
  }
  perto(integrar('sen(x)', 0, Math.PI).definida!.valor, 2);
});

test('integral: casos não suportados, impróprios e entradas inválidas', () => {
  assert.throws(() => integrar('x*exp(x)'), ErroExpressao); // exigiria partes
  assert.throws(() => integrar('1/x', -1, 1), /imprópria/);
  assert.throws(() => integrar('x', 0, Infinity), ErroExpressao);
});

// ---------- Funções ----------
test('sete tipos de função com domínio e imagem', () => {
  assert.ok(Object.keys(TIPOS_FUNCAO).length >= 5);
  const q = criarFuncao('quadratica', { a: 1, b: -4, c: 3 });
  assert.equal(q.imagem, '[-1, +∞)');
  perto(q.avaliar(2), -1);
  const l = criarFuncao('logaritmica');
  assert.equal(l.dominio.contem(0), false);
  assert.equal(tabela(l, [0, 1])[0].y, null);
  const s = criarFuncao('trigonometrica', { A: 2, w: 1 });
  const img = imagemNoIntervalo(s, 0, 4)!;
  perto(img.max, 2, 1e-3);
  perto(img.min, 2 * Math.sin(4), 1e-9);
});

test('funções rejeitam parâmetros inválidos', () => {
  assert.throws(() => criarFuncao('afim', { a: 0 }), /não pode ser 0/);
  assert.throws(() => criarFuncao('constante', { c: NaN }), /número finito/);
  assert.throws(() => criarFuncao('inexistente'), /desconhecido/);
  assert.throws(() => imagemNoIntervalo(criarFuncao('modular'), 3, 1), /Intervalo/);
});

// ---------- Limites ----------
const caso = (id: string) => CASOS_LIMITE.find((c) => c.id === id)!;

test('limites dos casos do jogo', () => {
  assert.equal(limite(caso('frenagem').f, Infinity).valor, 0);
  assert.equal(limite(caso('velocidade-terminal').f, Infinity).valor, 75);
  const removivel = limite(caso('removivel').f, 2);
  assert.equal(removivel.existe, true);
  assert.equal(removivel.valor, 4);
  const atrito = limite(caso('atrito-pista').f, 6);
  assert.equal(atrito.existe, false);
  assert.match(atrito.motivo!, /diferentes/);
  const inf = limite(caso('infinito').f, 0);
  assert.equal(inf.existe, false);
  assert.equal(inf.laterais[1].valor, Infinity);
  assert.equal(inf.laterais[0].valor, -Infinity);
});

test('limite infinito bilateral, oscilante e continuidade', () => {
  const r = limite((x) => 1 / (x * x), 0);
  assert.equal(r.tipo, 'infinito');
  assert.equal(r.valor, Infinity);
  assert.equal(limite((x) => Math.sin(1 / x), 0).existe, false);
  assert.equal(continuidade((x) => x * x, 3).continua, true);
  assert.equal(continuidade(caso('removivel').f, 2).continua, false);
  assert.throws(() => limite('x' as unknown as (x: number) => number, 0)); // valida entrada de quem chama sem tipos
});
