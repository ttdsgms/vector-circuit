// Matrizes à vista: a tela "Montar Interlagos" (o GPS vira a pista, uma matriz por etapa, com animação)
// e o painel R(θ) da corrida (a matriz que aponta o carro). Todos os números são calculados aqui, nada é fixo.
import { COR, FONTE, TAMANHO } from './estilo/tokens.ts';
import { placa, texto, num, MARGEM } from './render.ts';
import { rotation, multiplyVector, determinant } from '../engine/math/mat2.ts';
import { perimetro, areaComSinal } from '../engine/math/alinhamento.ts';
import type { Montagem } from '../engine/math/alinhamento.ts';
import { distance } from '../engine/math/vec2.ts';
import type { Vec2 } from '../engine/math/vec2.ts';
import type { Carro } from '../engine/physics/car.ts';

type Ctx = CanvasRenderingContext2D;
const [T1, T2, T3, T4] = TAMANHO;
const PONTO = 74; // o ponto acompanhado passo a passo, o mesmo do artigo e dos slides
const n = (v: number, casas: number) => num(v, casas).replace('-', '−');
const graus = (rad: number) => (rad * 180) / Math.PI;

// Matriz (ou vetor coluna) entre colchetes, colunas alinhadas à direita. Devolve a altura usada.
function matriz(ctx: Ctx, x: number, y: number, nome: string, linhas: string[][], tam = T3): number {
  ctx.font = `700 ${tam}px ${FONTE.ui}`;
  const alt = tam * 1.25;
  const h = linhas.length * alt + 8;
  const meio = y + h / 2 + tam * 0.35;
  if (nome) texto(ctx, `${nome} =`, x, meio, tam, { peso: 700 });
  const x0 = x + (nome ? ctx.measureText(`${nome} = `).width : 0);
  const larguras = linhas[0].map((_, j) => Math.max(...linhas.map((l) => ctx.measureText(l[j]).width)));
  const w = larguras.reduce((s, l) => s + l, 0) + (larguras.length - 1) * 22 + 28;
  ctx.strokeStyle = COR.grafite;
  ctx.lineWidth = 2.5;
  for (const [bx, d] of [[x0 + 4, 7], [x0 + w - 4, -7]]) {
    ctx.beginPath();
    ctx.moveTo(bx + d, y);
    ctx.lineTo(bx, y);
    ctx.lineTo(bx, y + h);
    ctx.lineTo(bx + d, y + h);
    ctx.stroke();
  }
  linhas.forEach((l, i) => {
    let cx = x0 + 14;
    l.forEach((s, j) => {
      cx += larguras[j];
      texto(ctx, s, cx, y + 4 + (i + 0.78) * alt, tam, { peso: 500, alinhar: 'right' });
      cx += 22;
    });
  });
  return h;
}

// Texto corrido com quebra de linha. Devolve o y da linha seguinte.
function paragrafo(ctx: Ctx, s: string, x: number, y: number, w: number, tam = T2, cor = COR.grafite): number {
  ctx.font = `500 ${tam}px ${FONTE.ui}`;
  let linha = '';
  for (const palavra of s.split(' ')) {
    const teste = linha ? `${linha} ${palavra}` : palavra;
    if (ctx.measureText(teste).width > w && linha) {
      texto(ctx, linha, x, y, tam, { cor });
      y += tam * 1.4;
      linha = palavra;
    } else linha = teste;
  }
  texto(ctx, linha, x, y, tam, { cor });
  return y + tam * 1.4;
}

function seta(ctx: Ctx, a: Vec2, b: Vec2, cor: string, grossura = 4): void {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const d = Math.hypot(dx, dy);
  if (d < 2) return;
  const [ux, uy] = [dx / d, dy / d];
  const ponta = Math.min(16, d * 0.5);
  ctx.strokeStyle = cor;
  ctx.lineWidth = grossura;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0] - ux * ponta * 0.6, b[1] - uy * ponta * 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(b[0], b[1]);
  ctx.lineTo(b[0] - ux * ponta - uy * ponta * 0.55, b[1] - uy * ponta + ux * ponta * 0.55);
  ctx.lineTo(b[0] - ux * ponta + uy * ponta * 0.55, b[1] - uy * ponta - ux * ponta * 0.55);
  ctx.closePath();
  ctx.fillStyle = cor;
  ctx.fill();
}

// ---------- Tela "Montar Interlagos" ----------

interface Etapa {
  titulo: string;
  frase: string;
  fonte: Vec2[]; // os pontos antes da etapa
  mapa: (t: number) => (p: Vec2) => Vec2; // t de 0 a 1: a animação da etapa (affim: grade e pontos juntos)
  passoGrade: number; // espaçamento da grade, nas unidades de `fonte`
  rotuloGrade: string;
  eixos?: (t: number) => { v: Vec2; cor: string; rotulo: string }[]; // autovetores (já em metros)
  conta: (ctx: Ctx, x: number, y: number, w: number, t: number) => void; // a matriz e os números, no painel
}

export const TOTAL_ETAPAS = 6;

function etapas(m: Montagem, pistaDoJogo: Vec2[]): Etapa[] {
  const s = m.D[1][1]; // na etapa 1 os graus são desenhados com 1° = M metros nos dois eixos
  const p = (lista: Vec2[]) => lista[PONTO];
  const vetor = (v: Vec2, casas: number, un = '') => [[n(v[0], casas) + un], [n(v[1], casas) + un]];
  const eixosPCA = (giro: number, t: number) => m.eixos.map((e, i) => ({
    v: multiplyVector(rotation(giro), [e.v[0] * 1.5 * Math.sqrt(e.lambda) * t, e.v[1] * 1.5 * Math.sqrt(e.lambda) * t]),
    cor: i ? COR.salviaEscura : COR.cobalto, rotulo: i ? 'v₂' : 'v₁',
  }));
  // Legenda embaixo da conta: texto corrido, em cinza. Devolve o y da linha seguinte.
  const legenda = (ctx: Ctx, s2: string, x: number, y: number, w: number) => paragrafo(ctx, s2, x, y, w, T2, COR.grafiteClaro);
  const N = m.graus.length;
  const theta = n(graus(m.theta), 1);
  return [
    {
      titulo: '1. O mapa do GPS',
      frase: `O GPS diz onde cada ponto da pista está usando graus: quanto ele fica para o leste e para o norte do primeiro ponto. Juntando ${N} pontos, temos o desenho de Interlagos. Cada ponto é um vetor: uma seta com dois números.`,
      fonte: m.graus, mapa: () => (g) => [g[0] * s, g[1] * s], passoGrade: 0.002, rotuloGrade: 'cada quadradinho: 0,002°',
      conta: (ctx, x, y, w) => {
        y += matriz(ctx, x, y, `p${sub(PONTO)}`, vetor(p(m.graus), 5, '°')) + 30;
        legenda(ctx, `É o ponto laranja: ${n(p(m.graus)[0], 5)}° para o leste e ${n(p(m.graus)[1], 5)}° para o norte.`, x, y, w);
      },
    },
    {
      titulo: '2. Trocar graus por metros (matriz D)',
      frase: 'O carro anda em metros, não em graus. A matriz D multiplica cada ponto e faz essa troca. Olhe a pista: ela fica um pouco mais estreita, porque aqui um grau para o leste vale menos metros que um grau para o norte.',
      fonte: m.graus, mapa: (t) => (g) => [g[0] * (s + (m.D[0][0] - s) * t), g[1] * m.D[1][1]], passoGrade: 0.002, rotuloGrade: 'cada quadradinho: 0,002°',
      conta: (ctx, x, y, w) => {
        y += matriz(ctx, x, y, 'D', [[n(m.D[0][0], 0), '0'], ['0', n(m.D[1][1], 0)]]) + 30;
        y = legenda(ctx, `1 grau para o leste = ${n(m.D[0][0], 0)} m. 1 grau para o norte = ${n(m.D[1][1], 0)} m.`, x, y, w) + 8;
        y += matriz(ctx, x, y, `D·p${sub(PONTO)}`, vetor(p(m.metros), 1, ' m')) + 30;
        legenda(ctx, `O ponto laranja agora está a ${n(p(m.metros)[0], 0)} m para o leste.`, x, y, w);
      },
    },
    {
      titulo: '3. Levar a pista para o meio',
      frase: `Primeiro achamos o centro da pista, c: a média dos ${N} pontos. Depois tiramos c de todos os pontos. Olhe: a pista desliza até o centro dela ficar no cruzamento dos eixos.`,
      fonte: m.metros, mapa: (t) => (q) => [q[0] - m.centro[0] * t, q[1] - m.centro[1] * t], passoGrade: 100, rotuloGrade: 'cada quadradinho: 100 m',
      conta: (ctx, x, y, w) => {
        y += matriz(ctx, x, y, 'c', vetor(m.centro, 1, ' m')) + 30;
        y = legenda(ctx, 'O centro da pista, medido a partir do primeiro ponto.', x, y, w) + 8;
        y += matriz(ctx, x, y, `p${sub(PONTO)} − c`, vetor(p(m.centrados), 1, ' m')) + 30;
        legenda(ctx, 'O ponto laranja, agora medido a partir do centro.', x, y, w);
      },
    },
    {
      titulo: '4. Para que lado a pista é comprida?',
      frase: 'A matriz C mede para que lado os pontos se espalham. Dela saem duas setas especiais, os autovetores: a azul (v₁) aponta para onde a pista é mais comprida, e a verde (v₂), para onde ela é mais estreita.',
      fonte: m.centrados, mapa: () => (q) => q, passoGrade: 100, rotuloGrade: 'cada quadradinho: 100 m',
      eixos: (t) => eixosPCA(0, t),
      conta: (ctx, x, y, w) => {
        y += matriz(ctx, x, y, 'C', m.C.map((l) => l.map((v) => n(v, 0)))) + 30;
        y = legenda(ctx, `Os autovalores dizem o quanto: λ₁ = ${n(m.eixos[0].lambda, 0)} e λ₂ = ${n(m.eixos[1].lambda, 0)}. A pista se espalha ${n(m.eixos[0].lambda / m.eixos[1].lambda, 1)} vezes mais na direção da seta azul.`, x, y, w) + 4;
        legenda(ctx, `A seta azul está a θ = ${theta}° do leste.`, x, y, w);
      },
    },
    {
      titulo: '5. Girar a pista (matriz R)',
      frase: `A matriz R gira todos os pontos de uma vez, ${theta}°, até a seta azul ficar deitada. Olhe os números da matriz mudando junto com o giro. Girar não estica nem amassa: a pista continua do mesmo tamanho.`,
      fonte: m.centrados, mapa: (t) => { const r = rotation(-m.theta * t); return (q) => multiplyVector(r, q); }, passoGrade: 100, rotuloGrade: 'cada quadradinho: 100 m',
      eixos: (t) => eixosPCA(-m.theta * t, 1),
      conta: (ctx, x, y, w, t) => {
        const r = rotation(-m.theta * t);
        y += matriz(ctx, x, y, `R(−${n(graus(m.theta * t), 1)}°)`, r.map((l) => l.map((v) => n(v, 3)))) + 30;
        const girados = m.centrados.map((q) => multiplyVector(r, q));
        y = legenda(ctx, `O determinante de R é ${n(determinant(r), 3)}: o tamanho não muda.`, x, y, w) + 4;
        legenda(ctx, `Volta da pista antes: ${n(perimetro(m.centrados), 1)} m. Agora: ${n(perimetro(girados), 1)} m.`, x, y, w);
      },
    },
    {
      titulo: '6. Pronto: é a pista do jogo',
      frase: 'A faixa escura é a pista em que o carro corre. A linha clara por cima é a conta que o jogo acabou de fazer, a partir do GPS. As duas ficam uma em cima da outra.',
      fonte: m.alinhados, mapa: () => (q) => q, passoGrade: 100, rotuloGrade: 'cada quadradinho: 100 m',
      conta: (ctx, x, y, w) => {
        const dif = Math.max(...m.alinhados.map((q, i) => distance(q, pistaDoJogo[i])));
        const area = areaComSinal(m.alinhados);
        y = legenda(ctx, `A maior diferença entre as duas é de ${n(dif * 1000, 0)} mm, menos de 1 centímetro.`, x, y + 6, w) + 4;
        // campo de futebol oficial: 105 m × 68 m
        y = legenda(ctx, `A área dentro da pista é de ${n(area, 0)} m², uns ${n(area / (105 * 68), 0)} campos de futebol.`, x, y, w) + 4;
        y = legenda(ctx, area > 0 ? 'Essa área deu positiva: a volta é no sentido anti-horário.' : 'Essa área deu negativa: a volta é no sentido horário.', x, y, w) + 20;
        texto(ctx, 'Enter: correr em Interlagos', x, y, T2, { peso: 700 });
      },
    },
  ];
}
const sub = (k: number) => String(k).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]);

// Mesma escala em todas as etapas: só assim dá para ver o que cada matriz muda.
function camera(m: Montagem, x: number, y: number, w: number, h: number): (q: Vec2) => Vec2 {
  const todos = [...m.graus.map((g): Vec2 => [g[0] * m.D[1][1], g[1] * m.D[1][1]]), ...m.metros, ...m.alinhados, ...m.centrados];
  const xs = todos.map((q) => q[0]);
  const ys = todos.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const esc = Math.min(w / (x1 - x0), h / (y1 - y0)) * 0.9;
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  return (q) => [x + w / 2 + (q[0] - cx) * esc, y + h / 2 - (q[1] - cy) * esc];
}

export function desenharMontagem(ctx: Ctx, W: number, H: number, m: Montagem, pistaDoJogo: Vec2[], etapa: number, t: number): void {
  const lista = etapas(m, pistaDoJogo);
  const e = lista[etapa];
  ctx.fillStyle = COR.nevoa;
  ctx.fillRect(0, 0, W, H);
  texto(ctx, 'Montar Interlagos com matrizes', MARGEM * 2, MARGEM + T4, T4, { estencil: true });

  // Painel da direita: etapa, explicação e a conta.
  const pw = Math.min(460, W * 0.38);
  const px = W - MARGEM - pw;
  const py = MARGEM;
  const ph = H - MARGEM * 2 - 50;
  placa(ctx, px, py, pw, ph);
  texto(ctx, `Etapa ${etapa + 1} de ${lista.length}`, px + 24, py + 38, T2, { peso: 700, cor: COR.grafiteClaro });
  for (let i = 0; i < lista.length; i++) { // trilha das etapas
    ctx.fillStyle = i <= etapa ? COR.laranja : COR.concreto;
    ctx.fillRect(px + pw - 24 - (lista.length - i) * 22, py + 28, 16, 8);
  }
  let y = paragrafo(ctx, e.titulo, px + 24, py + 80, pw - 48, T3) + 4;
  y = paragrafo(ctx, e.frase, px + 24, y, pw - 48, T2, COR.grafite) + 10;
  e.conta(ctx, px + 24, y, pw - 48, t);

  // Desenho: grade da etapa deformada pela mesma matriz que move os pontos.
  const ax = MARGEM;
  const ay = MARGEM + T4 + 24;
  const aw = px - MARGEM * 2;
  const ah = H - ay - MARGEM - 50;
  placa(ctx, ax, ay, aw, ah, { cor: COR.papel });
  const tela = camera(m, ax, ay, aw, ah);
  const mapa = e.mapa(t);
  const ver = (q: Vec2) => tela(mapa(q));
  ctx.save();
  ctx.beginPath();
  ctx.rect(ax, ay, aw, ah - 3);
  ctx.clip();
  const xs = e.fonte.map((q) => q[0]);
  const ys = e.fonte.map((q) => q[1]);
  const g = e.passoGrade;
  const [gx0, gx1, gy0, gy1] = [Math.floor(Math.min(...xs) / g) - 2, Math.ceil(Math.max(...xs) / g) + 2, Math.floor(Math.min(...ys) / g) - 2, Math.ceil(Math.max(...ys) / g) + 2];
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(46, 52, 64, 0.16)';
  ctx.beginPath();
  for (let i = gx0; i <= gx1; i++) { ctx.moveTo(...ver([i * g, gy0 * g])); ctx.lineTo(...ver([i * g, gy1 * g])); }
  for (let j = gy0; j <= gy1; j++) { ctx.moveTo(...ver([gx0 * g, j * g])); ctx.lineTo(...ver([gx1 * g, j * g])); }
  ctx.stroke();
  // Eixos x e y do plano (fixos): o que se move são os pontos.
  const o = tela([0, 0]);
  ctx.strokeStyle = 'rgba(46, 52, 64, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ax, o[1]); ctx.lineTo(ax + aw, o[1]);
  ctx.moveTo(o[0], ay); ctx.lineTo(o[0], ay + ah);
  ctx.stroke();
  texto(ctx, 'x (leste)', ax + aw - 12, o[1] + 22, T1, { alinhar: 'right', cor: COR.grafiteClaro });
  texto(ctx, 'y (norte)', o[0] + 8, ay + 20, T1, { cor: COR.grafiteClaro });

  const tracado = (pontos: Vec2[], cor: string, largura: number) => {
    ctx.beginPath();
    pontos.forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q)));
    ctx.closePath();
    ctx.strokeStyle = cor;
    ctx.lineWidth = largura;
    ctx.lineJoin = 'round';
    ctx.stroke();
  };
  if (etapa === lista.length - 1) tracado(pistaDoJogo.map(tela), COR.grafite, 14); // o asfalto do jogo
  tracado(e.fonte.map(ver), etapa === lista.length - 1 ? COR.concretoClaro : COR.grafite, 3);

  for (const eixo of e.eixos?.(t) ?? []) {
    const ponta = tela(eixo.v);
    seta(ctx, o, ponta, eixo.cor, 5);
    texto(ctx, eixo.rotulo, ponta[0] + 10, ponta[1] - 8, T3, { peso: 700, cor: eixo.cor });
  }
  // O ponto acompanhado: o vetor da origem até ele.
  const pp = ver(e.fonte[PONTO]);
  seta(ctx, o, pp, COR.laranja, 3);
  ctx.beginPath();
  ctx.arc(pp[0], pp[1], 7, 0, Math.PI * 2);
  ctx.fillStyle = COR.laranja;
  ctx.fill();
  texto(ctx, `p${sub(PONTO)}`, pp[0] + 10, pp[1] - 12, T2, { peso: 700 });
  ctx.restore();
  texto(ctx, e.rotuloGrade, ax + 16, ay + ah - 16, T1, { cor: COR.grafiteClaro });

  const ajuda = '← → etapas    Espaço repete a animação    Enter avança    Esc volta ao menu';
  ctx.font = `500 ${T1}px ${FONTE.ui}`;
  const hw = ctx.measureText(ajuda).width + 32;
  placa(ctx, (W - hw) / 2, H - MARGEM - 34, hw, 34, { cor: COR.concreto });
  texto(ctx, ajuda, W / 2, H - MARGEM - 12, T1, { alinhar: 'center' });
}

// ---------- Painel da corrida: R(θ) ----------

// Abaixo da planta, no canto direito. O desenho usa a orientação da planta (x para a direita, y para cima).
export function desenharMatrizCarro(ctx: Ctx, W: number, topo: number, carro: Carro): void {
  const w = 236;
  const h = 326;
  const x = W - MARGEM - w;
  const y = topo;
  placa(ctx, x, y, w, h);
  const r = rotation(carro.angulo);
  const theta = graus(Math.atan2(r[1][0], r[0][0]));
  texto(ctx, 'A matriz do carro', x + 16, y + 30, T2, { peso: 700 });

  // Círculo de raio 1: as colunas de R(θ) são a frente (laranja) e a esquerda (azul) do carro.
  const raio = 46;
  const [cx, cy] = [x + 16 + raio + 4, y + 50 + raio + 6];
  ctx.strokeStyle = 'rgba(46, 52, 64, 0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, raio, 0, Math.PI * 2);
  ctx.moveTo(cx - raio - 6, cy); ctx.lineTo(cx + raio + 6, cy);
  ctx.moveTo(cx, cy - raio - 6); ctx.lineTo(cx, cy + raio + 6);
  ctx.stroke();
  ctx.strokeStyle = COR.grafiteClaro; // arco do ângulo θ
  ctx.beginPath();
  ctx.arc(cx, cy, 16, 0, -theta * Math.PI / 180, theta > 0);
  ctx.stroke();
  seta(ctx, [cx, cy], [cx + r[0][1] * raio, cy - r[1][1] * raio], COR.cobalto, 3.5);
  seta(ctx, [cx, cy], [cx + r[0][0] * raio, cy - r[1][0] * raio], COR.laranja, 4);
  const lx = cx + raio + 18;
  texto(ctx, `θ = ${n(theta, 0)}°`, lx, cy - 18, T3, { peso: 700 });
  texto(ctx, 'frente', lx, cy + 10, T1, { peso: 700, cor: COR.laranjaQueimado });
  texto(ctx, 'esquerda', lx, cy + 30, T1, { peso: 700, cor: COR.cobalto });

  const mh = matriz(ctx, x + 16, cy + raio + 18, 'R(θ)', r.map((l) => l.map((v) => n(v, 2))), T2);
  paragrafo(ctx, 'Virar o volante muda θ. A matriz gira a seta laranja, e o carro anda para onde ela aponta.', x + 16, cy + raio + 18 + mh + 24, w - 32, T1, COR.grafiteClaro);
}
