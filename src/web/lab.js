// Laboratório matemático: interface para os quatro módulos de Cálculo.
import { TIPOS_FUNCAO, criarFuncao, tabela, imagemNoIntervalo } from '../engine/calculus/functions.js';
import { limite, continuidade, CASOS_LIMITE } from '../engine/calculus/limits.js';
import { derivar } from '../engine/calculus/derivative.js';
import { integrar } from '../engine/calculus/integral.js';
import { parse, evaluate, formatNumber } from '../engine/calculus/expr.js';

const $ = (id) => document.getElementById(id);
const fmt = (v) => (v === null || v === undefined || Number.isNaN(v) ? 'indefinido' : v === Infinity ? '+∞' : v === -Infinity ? '−∞' : formatNumber(v));
const lista = (dl, pares) => {
  dl.replaceChildren(...pares.flatMap(([k, v]) => {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = k;
    dd.textContent = v;
    return [dt, dd];
  }));
};
const lerNumero = (el, nome) => {
  const v = Number(el.value);
  if (el.value.trim() === '' || !Number.isFinite(v)) throw new Error(`${nome} precisa ser um número.`);
  return v;
};

// Gráfico de f em [a, b]; com `area`, preenche a região entre a curva e o eixo x.
function plotar(canvas, f, a, b, area = false) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const n = 400;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const x = a + ((b - a) * i) / n;
    const y = f(x);
    pts.push([x, Number.isFinite(y) ? y : null]);
  }
  const ys = pts.map((p) => p[1]).filter((y) => y !== null);
  let yMin = Math.min(0, ...ys);
  let yMax = Math.max(0, ...ys);
  if (yMax - yMin < 1e-9) { yMin -= 1; yMax += 1; }
  const m = 36;
  const X = (x) => m + ((x - a) / (b - a)) * (W - 2 * m);
  const Y = (y) => H - m - ((y - yMin) / (yMax - yMin)) * (H - 2 * m);

  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = '#3a424d';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(m, Y(0)); ctx.lineTo(W - m, Y(0));
  if (a <= 0 && b >= 0) { ctx.moveTo(X(0), m); ctx.lineTo(X(0), H - m); }
  ctx.stroke();
  ctx.fillStyle = '#9aa3ad';
  ctx.font = '12px Consolas, monospace';
  ctx.fillText(formatNumber(a), m, H - 12);
  ctx.fillText(formatNumber(b), W - m - 20, H - 12);
  ctx.fillText(formatNumber(Number(yMax.toFixed(3))), 4, m);
  ctx.fillText(formatNumber(Number(yMin.toFixed(3))), 4, H - m);

  if (area) {
    ctx.fillStyle = 'rgba(245,197,24,0.25)';
    ctx.beginPath();
    ctx.moveTo(X(a), Y(0));
    pts.forEach(([x, y]) => y !== null && ctx.lineTo(X(x), Y(y)));
    ctx.lineTo(X(b), Y(0));
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#f5c518';
  ctx.lineWidth = 2;
  ctx.beginPath();
  let desenhando = false;
  for (const [x, y] of pts) {
    if (y === null) { desenhando = false; continue; }
    if (desenhando) ctx.lineTo(X(x), Y(y)); else ctx.moveTo(X(x), Y(y));
    desenhando = true;
  }
  ctx.stroke();
}

// ---------- 1. Funções ----------
const selTipo = $('tipo-funcao');
for (const [id, def] of Object.entries(TIPOS_FUNCAO)) selTipo.add(new Option(def.nome, id));
selTipo.value = 'quadratica';

function montarParametros() {
  const def = TIPOS_FUNCAO[selTipo.value];
  $('params-funcao').replaceChildren(...Object.entries(def.params).map(([nome, valor]) => {
    const label = document.createElement('label');
    label.textContent = `${nome} = `;
    const input = document.createElement('input');
    Object.assign(input, { type: 'number', step: 'any', value: valor, name: nome });
    label.append(input);
    return label;
  }));
}

function atualizarFuncao() {
  $('erro-funcao').textContent = '';
  try {
    const params = {};
    for (const input of $('params-funcao').querySelectorAll('input')) params[input.name] = lerNumero(input, input.name);
    const a = lerNumero($('fa'), 'a');
    const b = lerNumero($('fb'), 'b');
    const f = criarFuncao(selTipo.value, params);
    const img = imagemNoIntervalo(f, a, b);
    $('formula-funcao').textContent = f.formula;
    lista($('info-funcao'), [
      ['Tipo', f.nome],
      ['Domínio', f.dominio.texto],
      ['Imagem (em ℝ)', f.imagem],
      [`Imagem em [${a}, ${b}]`, img ? `[${fmt(Number(img.min.toFixed(4)))}, ${fmt(Number(img.max.toFixed(4)))}] (amostrada)` : 'vazia (fora do domínio)'],
      ['No jogo', f.aplicacao],
    ]);
    const passo = (b - a) / 4;
    const linhas = tabela(f, [0, 1, 2, 3, 4].map((i) => a + i * passo));
    $('tabela-funcao').tBodies[0].replaceChildren(...linhas.map((l) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${fmt(Number(l.t.toFixed(4)))}</td><td>${l.y === null ? 'fora do domínio' : l.y.toFixed(4)}</td>`;
      return tr;
    }));
    plotar($('grafico-funcao'), f.avaliar, a, b);
  } catch (e) {
    $('erro-funcao').textContent = e.message;
  }
}
selTipo.addEventListener('change', () => { montarParametros(); atualizarFuncao(); });
$('form-funcao').addEventListener('input', atualizarFuncao);
montarParametros();
atualizarFuncao();

// ---------- 2. Limites ----------
const selCaso = $('caso-limite');
CASOS_LIMITE.forEach((c, i) => selCaso.add(new Option(c.titulo, i)));

function lerPonto(texto) {
  const t = texto.trim().toLowerCase().replace(',', '.');
  if (['inf', '+inf', '∞', '+∞'].includes(t)) return Infinity;
  if (['-inf', '−inf', '-∞', '−∞'].includes(t)) return -Infinity;
  const v = Number(t);
  if (t === '' || !Number.isFinite(v)) throw new Error('O ponto precisa ser um número, inf ou -inf.');
  return v;
}

function mostrarLimite(f, a, titulo, interpretacao) {
  const L = limite(f, a);
  const c = Number.isFinite(a) ? continuidade(f, a) : null;
  $('titulo-limite').textContent = titulo;
  const [esq, dir] = L.laterais.length === 2 ? L.laterais : [L.laterais[0], null];
  $('tabela-limite').tBodies[0].replaceChildren(...esq.tabela.map((p, i) => {
    const tr = document.createElement('tr');
    const q = dir?.tabela[i];
    tr.innerHTML = `<td>${p.x}</td><td>${fmt(p.y)}</td><td>${q ? q.x : ''}</td><td>${q ? fmt(q.y) : ''}</td>`;
    return tr;
  }));
  const pares = L.laterais.length === 2
    ? [['Limite à esquerda', fmt(esq.valor ?? NaN) + (esq.motivo ? ` (${esq.motivo})` : '')], ['Limite à direita', fmt(dir.valor ?? NaN) + (dir.motivo ? ` (${dir.motivo})` : '')]]
    : [['Aproximação', a > 0 ? 'x = 10, 100, …, 10⁷' : 'x = −10, −100, …, −10⁷']];
  pares.push(['Resultado', L.existe ? `o limite existe e vale ${fmt(L.valor)}` : `o limite não existe: ${L.motivo ?? ''}`]);
  if (c) pares.push(['Continuidade em a', c.continua ? 'contínua' : `descontínua (${c.motivo})`]);
  if (interpretacao) pares.push(['Interpretação', interpretacao]);
  lista($('info-limite'), pares);
}

function calcularLimite(usarExpressao) {
  $('erro-limite').textContent = '';
  try {
    if (usarExpressao && $('expr-limite').value.trim()) {
      const expr = parse($('expr-limite').value);
      const a = lerPonto($('ponto-limite').value);
      mostrarLimite((x) => evaluate(expr, x), a, `lim x→${fmt(a)} de ${$('expr-limite').value}`);
    } else {
      const c = CASOS_LIMITE[selCaso.value];
      mostrarLimite(c.f, c.a, c.titulo, c.interpretacao);
    }
  } catch (e) {
    $('erro-limite').textContent = e.message;
  }
}
selCaso.addEventListener('change', () => { $('expr-limite').value = ''; calcularLimite(false); });
$('form-limite').addEventListener('submit', (e) => { e.preventDefault(); calcularLimite(true); });
calcularLimite(false);

// ---------- 3. Derivadas ----------
function calcularDerivada() {
  $('erro-derivada').textContent = '';
  try {
    const r = derivar($('expr-derivada').value, lerNumero($('x0-derivada'), 'x₀'));
    const v = r.verificacao;
    lista($('info-derivada'), [
      ['f(x)', r.funcao],
      ["f'(x)", r.derivada],
      ['Regras usadas', r.regras.join('\n')],
      [`f'(${v.x0}) simbólica`, v.simbolica.toFixed(8)],
      [`f'(${v.x0}) numérica`, `${v.numerica.toFixed(8)}  (diferença central, h = 10⁻⁵)`],
      ['Conferência', v.diferenca < 1e-4 ? `✔ diferença ${v.diferenca.toExponential(2)}` : `✘ diferença ${v.diferenca}`],
    ]);
    $('info-derivada').querySelectorAll('dd')[2].style.whiteSpace = 'pre-line';
  } catch (e) {
    $('erro-derivada').textContent = e.message;
    $('info-derivada').replaceChildren();
  }
}
$('form-derivada').addEventListener('submit', (e) => { e.preventDefault(); calcularDerivada(); });
document.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => { $('expr-derivada').value = b.dataset.d; calcularDerivada(); }));
calcularDerivada();

// ---------- 4. Integrais ----------
function calcularIntegral() {
  $('erro-integral').textContent = '';
  try {
    const a = lerNumero($('ia'), 'a');
    const b = lerNumero($('ib'), 'b');
    const r = integrar($('expr-integral').value, a, b);
    const d = r.definida;
    lista($('info-integral'), [
      ['f(x)', r.funcao],
      ['∫f(x) dx', r.primitiva],
      ['Regras usadas', r.regras.join('\n')],
      [`F(${b}) − F(${a})`, `${d.Fb.toFixed(6)} − ${d.Fa.toFixed(6)} = ${d.valor.toFixed(6)}`],
      ['Simpson (n = 1000)', d.numerica.toFixed(6)],
      ['Conferência', d.diferenca < 1e-6 ? `✔ diferença ${d.diferenca.toExponential(2)}` : `✘ diferença ${d.diferenca}`],
      ['No jogo', 'Se f é a velocidade v(t) em m/s, a integral é o deslocamento em metros (área sob a curva).'],
    ]);
    $('info-integral').querySelectorAll('dd')[2].style.whiteSpace = 'pre-line';
    plotar($('grafico-integral'), (x) => evaluate(r.expr, x), Math.min(a, b), Math.max(a, b), true);
  } catch (e) {
    $('erro-integral').textContent = e.message;
    $('info-integral').replaceChildren();
  }
}
$('form-integral').addEventListener('submit', (e) => { e.preventDefault(); calcularIntegral(); });
document.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => { $('expr-integral').value = b.dataset.i; calcularIntegral(); }));
calcularIntegral();
