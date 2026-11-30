// Laboratório matemático: interface para os quatro módulos de Cálculo.
import { TIPOS_FUNCAO, criarFuncao, tabela, imagemNoIntervalo } from '../engine/calculus/functions.ts';
import { limite, continuidade, CASOS_LIMITE } from '../engine/calculus/limits.ts';
import { derivar } from '../engine/calculus/derivative.ts';
import { integrar } from '../engine/calculus/integral.ts';
import { parse, evaluate, formatNumber } from '../engine/calculus/expr.ts';
import { COR, FONTE, fontesProntas } from './estilo/tokens.ts';
import type { Params } from '../engine/calculus/functions.ts';

// Atalhos para os elementos da página (os ids existem em lab.html).
const $ = (id: string): HTMLElement => document.getElementById(id)!;
const entrada = (id: string) => $(id) as HTMLInputElement;
const tabelaEl = (id: string) => $(id) as HTMLTableElement;
const canvasEl = (id: string) => $(id) as HTMLCanvasElement;
const mensagemDe = (erro: unknown): string => (erro instanceof Error ? erro.message : String(erro));

// Exibição em português: vírgula decimal, ×10ⁿ, expoentes sobrescritos, sinal de menos e "·" na multiplicação.
// Só muda o que aparece na tela; as entradas continuam como o usuário digitou.
const SOBRESCRITO: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻', ',': '˒' };
function exibir(texto: string | number): string {
  return String(texto)
    .replace(/(\d(?:\.\d+)?)e([+-]?)(\d+)/g, (_: string, m: string, s: string, e: string) => Number(m) === 0 ? '0' : `${m}×10${[...(s === '-' ? '-' : '') + String(Number(e))].map((c) => SOBRESCRITO[c]).join('')}`)
    .replace(/(\d)\.(\d)/g, '$1,$2')
    .replace(/\^\(?(-?[\d,]+)\)?/g, (_: string, e: string) => [...e].map((c) => SOBRESCRITO[c] ?? c).join(''))
    .replace(/(^|[\s(=\[,|*])-/g, '$1−')
    .replace(/ - /g, ' − ')
    .replace(/\*/g, '·');
}
const fmt = (v: number | null | undefined): string => (v === null || v === undefined || Number.isNaN(v) ? 'indefinido' : v === Infinity ? '+∞' : v === -Infinity ? '−∞' : formatNumber(v));
const lista = (dl: HTMLElement, pares: [string, string][]): void => {
  dl.replaceChildren(...pares.flatMap(([k, v]) => {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = k;
    dd.textContent = exibir(v);
    return [dt, dd];
  }));
};
const lerNumero = (el: HTMLInputElement, nome: string): number => {
  const v = Number(el.value);
  if (el.value.trim() === '' || !Number.isFinite(v)) throw new Error(`${nome} precisa ser um número.`);
  return v;
};

// Gráfico de f em [a, b]; com `area`, preenche a região entre a curva e o eixo x.
function plotar(canvas: HTMLCanvasElement, f: (x: number) => number, a: number, b: number, area = false): void {
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;
  const n = 400;
  const pts: [number, number | null][] = [];
  for (let i = 0; i <= n; i++) {
    const x = a + ((b - a) * i) / n;
    const y = f(x);
    pts.push([x, Number.isFinite(y) ? y : null]);
  }
  const ys = pts.map((p) => p[1]).filter((y): y is number => y !== null);
  let yMin = Math.min(0, ...ys);
  let yMax = Math.max(0, ...ys);
  if (yMax - yMin < 1e-9) { yMin -= 1; yMax += 1; }
  const m = 36;
  const X = (x: number) => m + ((x - a) / (b - a)) * (W - 2 * m);
  const Y = (y: number) => H - m - ((y - yMin) / (yMax - yMin)) * (H - 2 * m);

  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = COR.concreto;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(m, Y(0)); ctx.lineTo(W - m, Y(0));
  if (a <= 0 && b >= 0) { ctx.moveTo(X(0), m); ctx.lineTo(X(0), H - m); }
  ctx.stroke();
  ctx.fillStyle = COR.grafiteClaro;
  ctx.font = `500 12px ${FONTE.ui}`;
  ctx.fillText(formatNumber(a), m, H - 12);
  ctx.fillText(formatNumber(b), W - m - 20, H - 12);
  ctx.fillText(formatNumber(Number(yMax.toFixed(3))), 4, m);
  ctx.fillText(formatNumber(Number(yMin.toFixed(3))), 4, H - m);

  if (area) {
    ctx.fillStyle = 'rgba(255, 106, 19, 0.18)';
    ctx.beginPath();
    ctx.moveTo(X(a), Y(0));
    pts.forEach(([x, y]) => y !== null && ctx.lineTo(X(x), Y(y)));
    ctx.lineTo(X(b), Y(0));
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = COR.laranja;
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
const selTipo = $('tipo-funcao') as HTMLSelectElement;
for (const [id, def] of Object.entries(TIPOS_FUNCAO)) selTipo.add(new Option(def.nome, id));
selTipo.value = 'quadratica';

function montarParametros(): void {
  const def = TIPOS_FUNCAO[selTipo.value];
  $('params-funcao').replaceChildren(...Object.entries(def.params).map(([nome, valor]) => {
    const label = document.createElement('label');
    label.textContent = `${nome} = `;
    const input = document.createElement('input');
    Object.assign(input, { type: 'number', step: 'any', value: String(valor), name: nome });
    label.append(input);
    return label;
  }));
}

function atualizarFuncao(): void {
  $('erro-funcao').textContent = '';
  try {
    const params: Params = {};
    for (const input of $('params-funcao').querySelectorAll('input')) params[input.name] = lerNumero(input, input.name);
    const a = lerNumero(entrada('fa'), 'a');
    const b = lerNumero(entrada('fb'), 'b');
    const f = criarFuncao(selTipo.value, params);
    const img = imagemNoIntervalo(f, a, b);
    $('formula-funcao').textContent = exibir(f.formula);
    lista($('info-funcao'), [
      ['Tipo', f.nome],
      ['Domínio', f.dominio.texto],
      ['Imagem (em ℝ)', f.imagem],
      [`Imagem em [${a}, ${b}]`, img ? `[${fmt(Number(img.min.toFixed(4)))}, ${fmt(Number(img.max.toFixed(4)))}] (amostrada)` : 'vazia (fora do domínio)'],
      ['No jogo', f.aplicacao],
    ]);
    const passo = (b - a) / 4;
    const linhas = tabela(f, [0, 1, 2, 3, 4].map((i) => a + i * passo));
    tabelaEl('tabela-funcao').tBodies[0].replaceChildren(...linhas.map((l) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${exibir(fmt(Number(l.t.toFixed(4))))}</td><td>${l.y === null ? 'fora do domínio' : exibir(l.y.toFixed(4))}</td>`;
      return tr;
    }));
    plotar(canvasEl('grafico-funcao'), f.avaliar, a, b);
  } catch (e) {
    $('erro-funcao').textContent = mensagemDe(e);
  }
}
selTipo.addEventListener('change', () => { montarParametros(); atualizarFuncao(); });
$('form-funcao').addEventListener('input', atualizarFuncao);
montarParametros();
atualizarFuncao();

// ---------- 2. Limites ----------
const selCaso = $('caso-limite') as HTMLSelectElement;
CASOS_LIMITE.forEach((c, i) => selCaso.add(new Option(c.titulo, String(i))));

function lerPonto(texto: string): number {
  const t = texto.trim().toLowerCase().replace(',', '.');
  if (['inf', '+inf', '∞', '+∞'].includes(t)) return Infinity;
  if (['-inf', '−inf', '-∞', '−∞'].includes(t)) return -Infinity;
  const v = Number(t);
  if (t === '' || !Number.isFinite(v)) throw new Error('O ponto precisa ser um número, inf ou -inf.');
  return v;
}

function mostrarLimite(f: (x: number) => number, a: number, titulo: string, interpretacao?: string): void {
  const L = limite(f, a);
  const c = Number.isFinite(a) ? continuidade(f, a) : null;
  $('titulo-limite').textContent = exibir(titulo);
  const esq = L.laterais[0];
  const dir = L.laterais.length === 2 ? L.laterais[1] : null;
  // No infinito só há um lado: as colunas da direita somem em vez de ficarem vazias.
  $('tabela-limite').querySelectorAll('th').forEach((th, i) => { th.hidden = !dir && i >= 2; });
  $('tabela-limite').querySelector('th')!.textContent = dir ? 'x (esquerda)' : 'x';
  tabelaEl('tabela-limite').tBodies[0].replaceChildren(...esq.tabela.map((p, i) => {
    const tr = document.createElement('tr');
    const q = dir?.tabela[i];
    tr.innerHTML = `<td>${exibir(p.x)}</td><td>${exibir(fmt(p.y))}</td>${q ? `<td>${exibir(q.x)}</td><td>${exibir(fmt(q.y))}</td>` : ''}`;
    return tr;
  }));
  const pares: [string, string][] = dir
    ? [['Limite à esquerda', fmt(esq.valor ?? NaN) + (esq.motivo ? ` (${esq.motivo})` : '')], ['Limite à direita', fmt(dir.valor ?? NaN) + (dir.motivo ? ` (${dir.motivo})` : '')]]
    : [['Aproximação', a > 0 ? 'x = 10, 100, …, 10⁷' : 'x = −10, −100, …, −10⁷']];
  pares.push(['Resultado', L.existe ? `o limite existe e vale ${fmt(L.valor)}` : `o limite não existe: ${L.motivo ?? ''}`]);
  if (c) pares.push(['Continuidade em a', c.continua ? 'contínua' : `descontínua (${c.motivo})`]);
  if (interpretacao) pares.push(['Interpretação', interpretacao]);
  lista($('info-limite'), pares);
}

function calcularLimite(usarExpressao: boolean): void {
  $('erro-limite').textContent = '';
  try {
    const exprLimite = entrada('expr-limite').value;
    if (usarExpressao && exprLimite.trim()) {
      const expr = parse(exprLimite);
      const a = lerPonto(entrada('ponto-limite').value);
      mostrarLimite((x) => evaluate(expr, x), a, `lim x→${fmt(a)} de ${exprLimite}`);
    } else {
      const c = CASOS_LIMITE[Number(selCaso.value)];
      mostrarLimite(c.f, c.a, c.titulo, c.interpretacao);
    }
  } catch (e) {
    $('erro-limite').textContent = mensagemDe(e);
  }
}
selCaso.addEventListener('change', () => { entrada('expr-limite').value = ''; calcularLimite(false); });
$('form-limite').addEventListener('submit', (e) => { e.preventDefault(); calcularLimite(true); });
calcularLimite(false);

// ---------- 3. Derivadas ----------
function calcularDerivada(): void {
  $('erro-derivada').textContent = '';
  try {
    const r = derivar(entrada('expr-derivada').value, lerNumero(entrada('x0-derivada'), 'x₀'));
    const v = r.verificacao!; // x₀ foi informado, então a verificação existe
    lista($('info-derivada'), [
      ['f(x)', r.funcao],
      ["f'(x)", r.derivada],
      ['Regras usadas', r.regras.join('\n')],
      [`f'(${v.x0}) simbólica`, v.simbolica.toFixed(8)],
      [`f'(${v.x0}) numérica`, `${v.numerica.toFixed(8)}  (diferença central, h = 10⁻⁵)`],
      ['Conferência', v.diferenca < 1e-4 ? `confere: diferença de ${v.diferenca.toExponential(2)}` : `não confere: diferença de ${v.diferenca}`],
    ]);
    $('info-derivada').querySelectorAll<HTMLElement>('dd')[2].style.whiteSpace = 'pre-line';
  } catch (e) {
    $('erro-derivada').textContent = mensagemDe(e);
    $('info-derivada').replaceChildren();
  }
}
$('form-derivada').addEventListener('submit', (e) => { e.preventDefault(); calcularDerivada(); });
document.querySelectorAll<HTMLElement>('[data-d]').forEach((b) => b.addEventListener('click', () => { entrada('expr-derivada').value = b.dataset.d!; calcularDerivada(); }));
calcularDerivada();

// ---------- 4. Integrais ----------
function calcularIntegral(): void {
  $('erro-integral').textContent = '';
  try {
    const a = lerNumero(entrada('ia'), 'a');
    const b = lerNumero(entrada('ib'), 'b');
    const r = integrar(entrada('expr-integral').value, a, b);
    const d = r.definida!; // a e b foram informados, então a integral definida existe
    lista($('info-integral'), [
      ['f(x)', r.funcao],
      ['∫f(x) dx', r.primitiva],
      ['Regras usadas', r.regras.join('\n')],
      [`F(${b}) − F(${a})`, `${d.Fb.toFixed(6)} − ${d.Fa.toFixed(6)} = ${d.valor.toFixed(6)}`],
      ['Simpson (n = 1000)', d.numerica.toFixed(6)],
      ['Conferência', d.diferenca < 1e-6 ? `confere: diferença de ${d.diferenca.toExponential(2)}` : `não confere: diferença de ${d.diferenca}`],
      ['No jogo', 'Se f é a velocidade v(t) em m/s, a integral é o deslocamento em metros (área sob a curva).'],
    ]);
    $('info-integral').querySelectorAll<HTMLElement>('dd')[2].style.whiteSpace = 'pre-line';
    plotar(canvasEl('grafico-integral'), (x) => evaluate(r.expr, x), Math.min(a, b), Math.max(a, b), true);
  } catch (e) {
    $('erro-integral').textContent = mensagemDe(e);
    $('info-integral').replaceChildren();
  }
}
$('form-integral').addEventListener('submit', (e) => { e.preventDefault(); calcularIntegral(); });
document.querySelectorAll<HTMLElement>('[data-i]').forEach((b) => b.addEventListener('click', () => { entrada('expr-integral').value = b.dataset.i!; calcularIntegral(); }));
calcularIntegral();

// Os gráficos são desenhados no Canvas, que não espera a fonte: redesenha quando a Saira chega.
fontesProntas.then(() => { atualizarFuncao(); calcularIntegral(); });
