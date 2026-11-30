// Exemplos executáveis dos quatro módulos de Cálculo (npm run exemplos).
import { criarFuncao, tabela, TIPOS_FUNCAO } from '../src/engine/calculus/functions.ts';
import { limite, CASOS_LIMITE } from '../src/engine/calculus/limits.ts';
import { derivar } from '../src/engine/calculus/derivative.ts';
import { integrar } from '../src/engine/calculus/integral.ts';

const fmt = (v: number): string | number => (v === Infinity ? '+∞' : v === -Infinity ? '−∞' : v);

console.log('=== Aula 1 — Funções ===');
for (const tipo of Object.keys(TIPOS_FUNCAO)) {
  const f = criarFuncao(tipo);
  const t = tabela(f, [0, 1, 2]).map((l) => `f(${l.t}) = ${l.y === null ? 'fora do domínio' : Number(l.y.toFixed(4))}`).join('; ');
  console.log(`${f.nome.padEnd(15)} ${f.formula.padEnd(32)} D = ${f.dominio.texto.padEnd(20)} Im = ${f.imagem.padEnd(12)} ${t}`);
}

console.log('\n=== Aula 2 — Limites ===');
for (const c of CASOS_LIMITE) {
  const L = limite(c.f, c.a);
  console.log(`${c.titulo}\n  → ${L.existe ? `existe, vale ${L.valor}` : `não existe: ${L.motivo}`}${L.tipo === 'infinito' ? ` (${fmt(L.valor!)})` : ''}`);
}

console.log('\n=== Aula 3 — Derivadas ===');
for (const f of ['5', 'x^3', 't^2 + 3t', 't*exp(-t)', 't/(1 + t)', 'sen(2t)', 'ln(x^2 + 1)']) {
  const r = derivar(f, 1);
  console.log(`(${r.funcao})' = ${r.derivada}   [${r.regras.map((s) => s.split(':')[0]).join(', ')}]   conferência em x=1: Δ = ${r.verificacao!.diferenca.toExponential(1)}`);
}

console.log('\n=== Aula 4 — Integrais ===');
for (const [f, a, b] of [['3', 0, 2], ['x^2', 0, 3], ['t + 2', 0, 4], ['exp(x)', 0, 1], ['sen(x)', 0, Math.PI], ['cos(3x + 1)', 0, 1], ['5 + 3t', 0, 8]] as [string, number, number][]) {
  const r = integrar(f, a, b);
  console.log(`∫(${r.funcao}) dx = ${r.primitiva}   ∫[${Number(a.toFixed(4))}, ${Number(b.toFixed(4))}] = ${r.definida!.valor.toFixed(6)} (Simpson ${r.definida!.numerica.toFixed(6)})   [${r.regras.map((s) => s.split(':')[0]).join(', ')}]`);
}
for (const entrada of ['x*exp(x)', '1/x em [-1, 1]']) {
  try {
    if (entrada.includes('[')) integrar('1/x', -1, 1); else integrar(entrada);
  } catch (e) {
    console.log(`Entrada ${entrada}: erro tratado → ${e instanceof Error ? e.message : e}`);
  }
}