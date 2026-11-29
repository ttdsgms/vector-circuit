// Desenho em Canvas 2D (adaptador da plataforma Web). O núcleo em src/ não conhece o Canvas.
import { rotation, multiplyVector } from '../engine/math/mat2.js';
import { add } from '../engine/math/vec2.js';
import { formatarTempo } from '../engine/game/ranking.js';

const COR = {
  grama: '#2e5e2e',
  gramaGrade: '#295429',
  asfalto: '#4a4d52',
  zebraA: '#c8102e',
  zebraB: '#f2f2f2',
  carro: '#f5c518',
  texto: '#f2f2f2',
  destaque: '#f5c518',
  painel: 'rgba(10, 12, 16, 0.78)',
  alerta: '#ff5a4f',
};
const FONTE = (px, peso = 'bold') => `${peso} ${px}px "Consolas", "Courier New", monospace`;

function caminhoPista(ctx, pontos) {
  ctx.beginPath();
  ctx.moveTo(pontos[0][0], pontos[0][1]);
  for (let i = 1; i < pontos.length; i++) ctx.lineTo(pontos[i][0], pontos[i][1]);
  ctx.closePath();
}

// Câmera: mundo em metros, eixo y para cima (como no plano cartesiano).
function aplicarCamera(ctx, W, H, centro, escala) {
  ctx.setTransform(escala, 0, 0, -escala, W / 2 - centro[0] * escala, H / 2 + centro[1] * escala);
}

export function desenharMundo(ctx, W, H, pista, carro, escala) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = COR.grama;
  ctx.fillRect(0, 0, W, H);
  aplicarCamera(ctx, W, H, carro.posicao, escala);

  // Grade de 50 m: dá noção de velocidade e escala.
  const meiaW = W / 2 / escala + 50;
  const meiaH = H / 2 / escala + 50;
  const [cx, cy] = carro.posicao;
  ctx.strokeStyle = COR.gramaGrade;
  ctx.lineWidth = 1.5 / escala;
  ctx.beginPath();
  for (let x = Math.floor((cx - meiaW) / 50) * 50; x < cx + meiaW; x += 50) { ctx.moveTo(x, cy - meiaH); ctx.lineTo(x, cy + meiaH); }
  for (let y = Math.floor((cy - meiaH) / 50) * 50; y < cy + meiaH; y += 50) { ctx.moveTo(cx - meiaW, y); ctx.lineTo(cx + meiaW, y); }
  ctx.stroke();

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  caminhoPista(ctx, pista.pontos);
  ctx.lineWidth = pista.largura + 2.4;
  ctx.strokeStyle = COR.zebraA;
  ctx.setLineDash([]);
  ctx.stroke();
  ctx.strokeStyle = COR.zebraB;
  ctx.setLineDash([3, 3]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = pista.largura;
  ctx.strokeStyle = COR.asfalto;
  ctx.stroke();
  ctx.lineWidth = 0.35;
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.setLineDash([4, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Linha de chegada quadriculada, só na largura do asfalto.
  const cp0 = pista.checkpoints[0];
  const dir = [cp0.b[0] - cp0.a[0], cp0.b[1] - cp0.a[1]];
  const comp = Math.hypot(dir[0], dir[1]);
  const u = [dir[0] / comp, dir[1] / comp];
  const ini = add(cp0.centro, [-u[0] * pista.largura / 2, -u[1] * pista.largura / 2]);
  const fim = add(cp0.centro, [u[0] * pista.largura / 2, u[1] * pista.largura / 2]);
  ctx.lineCap = 'butt';
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(...ini); ctx.lineTo(...fim); ctx.stroke();
  ctx.strokeStyle = '#111';
  ctx.setLineDash([1, 1]);
  ctx.stroke();
  ctx.setLineDash([]);

  desenharCarro(ctx, carro);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// Cantos do carro (4,6 m × 2 m) girados por R(θ) e transladados para a posição.
export function cantosCarro(carro) {
  const R = rotation(carro.angulo);
  const locais = [[2.3, 1], [-2.3, 1], [-2.3, -1], [2.3, -1]];
  return locais.map((c) => add(carro.posicao, multiplyVector(R, c)));
}

function desenharCarro(ctx, carro) {
  const cantos = cantosCarro(carro);
  ctx.fillStyle = COR.carro;
  ctx.beginPath();
  cantos.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
  ctx.closePath();
  ctx.fill();
  // Para-brisa: indica a frente do carro.
  const R = rotation(carro.angulo);
  const vidro = [[1.1, 0.8], [0.4, 0.8], [0.4, -0.8], [1.1, -0.8]].map((c) => add(carro.posicao, multiplyVector(R, c)));
  ctx.fillStyle = '#1b2430';
  ctx.beginPath();
  vidro.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
  ctx.closePath();
  ctx.fill();
}

export function desenharMinimapa(ctx, W, pista, carro) {
  const tam = Math.min(220, W * 0.25);
  const xs = pista.pontos.map((p) => p[0]);
  const ys = pista.pontos.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const esc = (tam - 24) / Math.max(maxX - minX, maxY - minY);
  const ox = W - tam - 16;
  const oy = 16;
  ctx.fillStyle = COR.painel;
  ctx.fillRect(ox, oy, tam, tam);
  const tela = ([x, y]) => [ox + 12 + (x - minX) * esc, oy + tam - 12 - (y - minY) * esc];
  ctx.beginPath();
  pista.pontos.forEach((p, i) => (i ? ctx.lineTo(...tela(p)) : ctx.moveTo(...tela(p))));
  ctx.closePath();
  ctx.strokeStyle = '#9aa3ad';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = COR.destaque;
  ctx.beginPath();
  ctx.arc(...tela(carro.posicao), 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function texto(ctx, s, x, y, px, cor = COR.texto, alinhar = 'left', peso) {
  ctx.font = FONTE(px, peso);
  ctx.fillStyle = cor;
  ctx.textAlign = alinhar;
  ctx.fillText(s, x, y);
}

export function desenharHUD(ctx, W, H, corrida) {
  ctx.fillStyle = COR.painel;
  ctx.fillRect(16, 16, 260, 118);
  texto(ctx, `VOLTA ${String(corrida.volta).padStart(2, '0')}/${String(corrida.voltas).padStart(2, '0')}`, 30, 44, 20, COR.destaque);
  texto(ctx, `TEMPO  ${formatarTempo(corrida.tempo)}`, 30, 72, 18);
  texto(ctx, `VOLTA  ${formatarTempo(corrida.tempo - corrida.inicioVolta)}`, 30, 96, 18);
  const melhor = Math.min(...corrida.temposVolta); // melhor volta desta corrida
  texto(ctx, `MELHOR ${formatarTempo(melhor)}`, 30, 120, 18, '#9aa3ad');

  const kmh = Math.abs(corrida.carro.velocidade) * 3.6;
  ctx.fillStyle = COR.painel;
  ctx.fillRect(W - 236, H - 96, 220, 80);
  texto(ctx, `${Math.round(kmh)}`, W - 96, H - 38, 44, COR.texto, 'right');
  texto(ctx, 'KM/H', W - 30, H - 38, 16, '#9aa3ad', 'right');
  ctx.fillStyle = '#2a2f36';
  ctx.fillRect(W - 220, H - 30, 188, 6);
  ctx.fillStyle = COR.destaque;
  ctx.fillRect(W - 220, H - 30, Math.min(188, (188 * kmh) / 270), 6);

  if (!corrida.naPista) texto(ctx, 'FORA DA PISTA', W / 2, 60, 22, COR.alerta, 'center');
  if (corrida.estado === 'contagem') {
    texto(ctx, String(Math.ceil(corrida.contagem)), W / 2, H / 2 - 40, 96, COR.destaque, 'center');
  } else if (corrida.tempo < 1) {
    texto(ctx, 'VAI!', W / 2, H / 2 - 40, 96, COR.destaque, 'center');
  }
  if (corrida.estado === 'pausa') {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, W, H);
    texto(ctx, 'PAUSA', W / 2, H / 2, 56, COR.destaque, 'center');
    texto(ctx, 'P continua  ·  Esc volta ao menu', W / 2, H / 2 + 44, 18, COR.texto, 'center');
  }
}

export function desenharMenu(ctx, W, H, pistas, selecionada, rankings, mensagem) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#10141a';
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  texto(ctx, 'VECTOR CIRCUIT', cx, H * 0.2, Math.min(64, W / 12), COR.destaque, 'center');
  texto(ctx, 'corrida contra o tempo · 3 voltas', cx, H * 0.2 + 36, 18, '#9aa3ad', 'center', 'normal');

  let y = H * 0.36;
  pistas.forEach((p, i) => {
    const sel = i === selecionada;
    if (sel) {
      ctx.fillStyle = 'rgba(245,197,24,0.12)';
      ctx.fillRect(cx - 300, y - 30, 600, 58);
    }
    texto(ctx, `${sel ? '▶ ' : '  '}${p.nome}`, cx - 280, y, 22, sel ? COR.destaque : COR.texto);
    const ranking = rankings[p.arquivo] ?? [];
    texto(ctx, ranking.length ? `recorde ${formatarTempo(ranking[0].tempo)}` : 'sem recorde', cx + 280, y, 16, '#9aa3ad', 'right', 'normal');
    if (p.comprimento) texto(ctx, `${(p.comprimento / 1000).toFixed(2)} km`, cx - 250, y + 20, 14, '#9aa3ad', 'left', 'normal');
    y += 66;
  });

  const sel = pistas[selecionada];
  const ranking = sel ? rankings[sel.arquivo] ?? [] : [];
  if (ranking.length) {
    y += 10;
    texto(ctx, 'MELHORES TEMPOS', cx, y, 16, COR.destaque, 'center');
    ranking.forEach((r, i) => texto(ctx, `${i + 1}. ${formatarTempo(r.tempo)}   ${r.data}`, cx, y + 26 + i * 22, 16, COR.texto, 'center', 'normal'));
  }

  texto(ctx, '↑↓ escolher pista · Enter correr · L laboratório matemático', cx, H - 70, 16, COR.texto, 'center', 'normal');
  texto(ctx, 'Dirigir: setas ou WASD · P pausa', cx, H - 44, 16, '#9aa3ad', 'center', 'normal');
  if (mensagem) texto(ctx, mensagem, cx, H - 100, 16, COR.alerta, 'center', 'normal');
}

export function desenharResultado(ctx, W, H, r, telemetria, recorde) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(10,12,16,0.92)';
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  let y = H * 0.14;
  texto(ctx, 'CORRIDA CONCLUÍDA', cx, y, 40, COR.destaque, 'center');
  if (recorde) texto(ctx, 'NOVO RECORDE!', cx, y + 34, 20, COR.alerta, 'center');
  y += 80;
  const linhas = [
    ['Tempo total', formatarTempo(r.tempoTotal)],
    ...r.temposVolta.map((t, i) => [`Volta ${i + 1}${t === r.melhorVolta ? ' (melhor)' : ''}`, formatarTempo(t)]),
    ['Velocidade média', `${(r.velocidadeMedia * 3.6).toFixed(1)} km/h`],
    ['Distância (odômetro Σ|Δp|)', `${r.odometro.toFixed(1)} m`],
    ['Distância (∫|v| dt, trapézios)', `${r.distanciaIntegral.toFixed(1)} m`],
  ];
  for (const [rotulo, valor] of linhas) {
    texto(ctx, rotulo, cx - 260, y, 18, '#9aa3ad', 'left', 'normal');
    texto(ctx, valor, cx + 260, y, 18, COR.texto, 'right');
    y += 28;
  }

  // Gráfico v(t): a área sob a curva é a distância percorrida.
  const gx = cx - 260;
  const gy = y + 20;
  const gw = 520;
  const gh = Math.max(80, Math.min(180, H - gy - 80));
  ctx.fillStyle = '#1a1f27';
  ctx.fillRect(gx, gy, gw, gh);
  const tMax = telemetria.at(-1).t || 1;
  const vMax = Math.max(10, ...telemetria.map((p) => Math.abs(p.v)));
  ctx.beginPath();
  ctx.moveTo(gx, gy + gh);
  telemetria.forEach((p) => ctx.lineTo(gx + (p.t / tMax) * gw, gy + gh - (Math.abs(p.v) / vMax) * gh));
  ctx.lineTo(gx + gw, gy + gh);
  ctx.closePath();
  ctx.fillStyle = 'rgba(245,197,24,0.25)';
  ctx.fill();
  ctx.strokeStyle = COR.destaque;
  ctx.lineWidth = 2;
  ctx.stroke();
  texto(ctx, `v(t) · máx ${(vMax * 3.6).toFixed(0)} km/h · área = distância`, gx + 8, gy + 18, 13, COR.texto, 'left', 'normal');
  texto(ctx, 'Enter volta ao menu', cx, H - 30, 16, '#9aa3ad', 'center', 'normal');
}
