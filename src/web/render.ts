// Camada 2D sobre a maquete 3D: HUD, planta (minimapa), menu, pausa e resultado.
// Linguagem: placas de concreto com canto chanfrado, Saira e Saira Stencil, laranja só para o vetor e alertas.
import { formatarTempo } from '../engine/game/ranking.ts';
import { COR, FONTE, TAMANHO, CHANFRO } from './estilo/tokens.ts';
import type { Pista } from '../engine/game/track.ts';
import type { Carro } from '../engine/physics/car.ts';
import type { Vec2 } from '../engine/math/vec2.ts';
import { classificacao } from '../engine/game/race.ts';
import type { Corrida, Resumo, AmostraTelemetria, Classificado } from '../engine/game/race.ts';
import type { PontaNaTela } from './render3d.ts';
import type { Medicao, PistaDoMenu, Rankings } from './tipos.ts';

type Ctx = CanvasRenderingContext2D;
interface OpcoesTexto {
  estencil?: boolean;
  peso?: number;
  cor?: string;
  alinhar?: CanvasTextAlign;
}

const [T1, T2, T3, T4, T5] = TAMANHO;
export const MARGEM = 24;
export const num = (v: number, casas = 1): string => v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

// Placa de concreto: cantos superior esquerdo e inferior direito chanfrados, sombra macia deslocada.
export function placa(ctx: Ctx, x: number, y: number, w: number, h: number, { borda = null, cor = COR.concretoClaro }: { borda?: string | null; cor?: string } = {}): void {
  const c = Math.min(CHANFRO, h / 3);
  const contorno = () => {
    ctx.beginPath();
    ctx.moveTo(x + c, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h - c);
    ctx.lineTo(x + w - c, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + c);
    ctx.closePath();
  };
  ctx.save();
  ctx.shadowColor = 'rgba(46, 52, 64, 0.28)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  contorno();
  ctx.fillStyle = cor;
  ctx.fill();
  ctx.restore();
  // Aresta inferior mais escura: a espessura da placa.
  ctx.fillStyle = COR.concreto;
  ctx.fillRect(x, y + h - 3, w - c, 3);
  if (borda) {
    contorno();
    ctx.strokeStyle = borda;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

export function texto(ctx: Ctx, s: string, x: number, y: number, tamanho: number, { estencil = false, peso = 500, cor = COR.grafite, alinhar = 'left' }: OpcoesTexto = {}): void {
  ctx.font = estencil ? `${tamanho}px ${FONTE.estencil}` : `${peso} ${tamanho}px ${FONTE.ui}`;
  ctx.fillStyle = cor;
  ctx.textAlign = alinhar;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

// Algarismos tabulares: cada dígito ocupa a largura do "0", para o cronômetro não tremer.
export function textoTabular(ctx: Ctx, s: string, x: number, y: number, tamanho: number, opcoes: OpcoesTexto = {}): number {
  ctx.font = opcoes.estencil ? `${tamanho}px ${FONTE.estencil}` : `${opcoes.peso ?? 500} ${tamanho}px ${FONTE.ui}`;
  const celula = ctx.measureText('0').width;
  const largura = [...s].reduce((soma, ch) => soma + (/\d/.test(ch) ? celula : ctx.measureText(ch).width), 0);
  let cx = opcoes.alinhar === 'right' ? x - largura : x;
  for (const ch of s) {
    const w = /\d/.test(ch) ? celula : ctx.measureText(ch).width;
    texto(ctx, ch, cx + w / 2, y, tamanho, { ...opcoes, alinhar: 'center' });
    cx += w;
  }
  return largura;
}

function triangulo(ctx: Ctx, x: number, y: number, tam: number, cor: string): void {
  ctx.beginPath();
  ctx.moveTo(x, y - tam);
  ctx.lineTo(x + tam * 1.2, y);
  ctx.lineTo(x, y + tam);
  ctx.closePath();
  ctx.fillStyle = cor;
  ctx.fill();
}

// ---------- Corrida ----------

// Planta da pista: traçado, carro, seta do norte (quando a pista tem norte real) e barra de 200 m.
// Devolve a base da planta (onde o painel da matriz começa).
export function desenharPlanta(ctx: Ctx, W: number, pista: Pista, carro: Carro, norte?: Vec2, outros: { posicao: Vec2; cor: string }[] = []): number {
  const tam = Math.min(220, Math.max(160, W * 0.17));
  const x0 = W - MARGEM - tam;
  const y0 = MARGEM;
  placa(ctx, x0, y0, tam, tam);
  const xs = pista.pontos.map((p) => p[0]);
  const ys = pista.pontos.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const interno = tam - 40;
  const esc = interno / Math.max(maxX - minX, maxY - minY);
  const ox = x0 + 20 + (interno - (maxX - minX) * esc) / 2;
  const oy = y0 + 14 + interno - (interno - (maxY - minY) * esc) / 2;
  const tela = ([x, y]: Vec2): Vec2 => [ox + (x - minX) * esc, oy - (y - minY) * esc];
  ctx.beginPath();
  pista.pontos.forEach((p, i) => (i ? ctx.lineTo(...tela(p)) : ctx.moveTo(...tela(p))));
  ctx.closePath();
  ctx.strokeStyle = COR.grafite;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  for (const o of outros) {
    ctx.beginPath();
    ctx.arc(...tela(o.posicao), 4, 0, Math.PI * 2);
    ctx.fillStyle = o.cor;
    ctx.fill();
  }
  const [cx, cy] = tela(carro.posicao);
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fillStyle = COR.cobalto;
  ctx.fill();
  ctx.strokeStyle = COR.concretoClaro;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Barra de escala de 200 m (a pista está em metros reais).
  const barra = 200 * esc;
  const by = y0 + tam - 14;
  ctx.fillStyle = COR.grafite;
  ctx.fillRect(x0 + 14, by - 3, barra, 3);
  ctx.fillRect(x0 + 14, by - 7, 2, 7);
  ctx.fillRect(x0 + 14 + barra - 2, by - 7, 2, 7);
  texto(ctx, '200 m', x0 + 20 + barra, by, T1);

  if (norte) {
    // Seta do norte no canto: o traçado foi girado pela PCA, então o norte não aponta para cima.
    const nx = x0 + tam - 40;
    const ny = y0 + tam - 20;
    const [ux, uy] = [norte[0], -norte[1]];
    ctx.beginPath();
    ctx.moveTo(nx + ux * 11, ny + uy * 11);
    ctx.lineTo(nx - uy * 5 - ux * 6, ny + ux * 5 - uy * 6);
    ctx.lineTo(nx + uy * 5 - ux * 6, ny - ux * 5 - uy * 6);
    ctx.closePath();
    ctx.fillStyle = COR.grafite;
    ctx.fill();
    texto(ctx, 'N', nx + ux * 20, ny + uy * 20 + 5, T1, { peso: 700, alinhar: 'center' });
  }
  return y0 + tam;
}

// seta: a velocidade fica escrita na ponta da seta laranja; sem ela, num velocímetro no canto inferior direito.
// Medidor de desempenho, no canto inferior esquerdo: uma linha por número, algarismos tabulares.
export function desenharMedidor(ctx: Ctx, H: number, m: Medicao): void {
  const linhas: [string, string][] = [
    ['FPS', num(m.fps, 0)],
    ['Quadro', `${num(m.ms)} ms (pior ${num(m.piorMs)})`],
    ['CPU (JS)', `${num(m.cpuMs)} ms`],
    ['Resolução 3D', `${Math.round(m.resolucao * 100)}%`],
    ['Triângulos', m.triangulos.toLocaleString('pt-BR')],
    ['Chamadas de desenho', String(m.chamadas)],
  ];
  const w = 300;
  const h = 18 + linhas.length * 22;
  const x = MARGEM;
  const y = H - MARGEM - h;
  placa(ctx, x, y, w, h);
  linhas.forEach(([rotulo, valor], i) => {
    const by = y + 30 + i * 22;
    texto(ctx, rotulo, x + 14, by, T1);
    textoTabular(ctx, valor, x + w - 14, by, T1, { peso: 700, alinhar: 'right' });
  });
}

export function desenharHUD(ctx: Ctx, W: number, H: number, corrida: Corrida, ponta: PontaNaTela, seta = true): void {
  // Tempo, voltas e, contra os robôs, a posição: canto superior esquerdo.
  const w = 250;
  const comRobos = corrida.robos.length > 0;
  placa(ctx, MARGEM, MARGEM, w, comRobos ? 140 : 112);
  textoTabular(ctx, formatarTempo(corrida.tempo), MARGEM + 18, MARGEM + 48, T4, { estencil: true });
  texto(ctx, `Volta ${corrida.volta} de ${corrida.voltas}`, MARGEM + 18, MARGEM + 76, T2, { peso: 700 });
  const melhor = corrida.temposVolta.length ? formatarTempo(Math.min(...corrida.temposVolta)) : 'ainda não';
  texto(ctx, `Melhor volta ${melhor}`, MARGEM + 18, MARGEM + 98, T2, { cor: COR.grafiteClaro });
  if (comRobos) {
    const posicao = classificacao(corrida).findIndex((c) => c.jogador) + 1;
    texto(ctx, `Posição ${posicao}º de ${corrida.robos.length + 1}`, MARGEM + 18, MARGEM + 126, T2, { peso: 700 });
  }

  const velocidade = Math.round(Math.abs(corrida.carro.velocidade) * 3.6);
  if (!seta) {
    const vw = 190;
    const vx = W - MARGEM - vw;
    const vy = H - MARGEM - 96;
    placa(ctx, vx, vy, vw, 96);
    textoTabular(ctx, String(velocidade), vx + vw - 70, vy + 66, T5, { estencil: true, alinhar: 'right' });
    texto(ctx, 'km/h', vx + vw - 18, vy + 66, T2, { peso: 700, alinhar: 'right', cor: COR.grafiteClaro });
  }

  // Velocidade escrita na ponta do vetor: é o vetor que ela mede.
  const kmh = `${velocidade} km/h`;
  if (seta) {
    ctx.font = `700 ${T3}px ${FONTE.ui}`;
    const lw = Math.max(ctx.measureText('000 km/h').width, ctx.measureText(kmh).width) + 24;
    // A placa fica depois da ponta, na direção do vetor; parado, abaixo do carro.
    const dx = ponta.x - ponta.carro.x;
    const dy = ponta.y - ponta.carro.y;
    const d = Math.hypot(dx, dy) || 1;
    const [ux, uy] = ponta.visivel ? [dx / d, dy / d] : [0, 1];
    const ref = ponta.visivel ? ponta : ponta.carro;
    const cx = ref.x + ux * (lw / 2 + 14);
    const cy = ref.y + uy * (20 + 14) + (ponta.visivel ? 0 : 12);
    const px = Math.min(Math.max(cx - lw / 2, MARGEM), W - lw - MARGEM);
    const py = Math.min(Math.max(cy - 20, MARGEM + (comRobos ? 158 : 130)), H - 60);
    placa(ctx, px, py, lw, 40);
    textoTabular(ctx, kmh, px + 12, py + 29, T3, { peso: 700 });
  }

  // Avisos curtos na base, só quando acontecem.
  const aviso = corrida.tempo - corrida.ultimaBatida < 1.4
    ? `Batida no muro: ficou só a parte da velocidade paralela ao muro (cos φ = ${num(corrida.cosBatida, 2)}).`
    : !corrida.naPista && corrida.estado === 'corrida' ? 'Fora da pista: a grama freia o carro.' : null;
  if (aviso) {
    ctx.font = `500 ${T2}px ${FONTE.ui}`;
    const aw = ctx.measureText(aviso).width + 40;
    placa(ctx, (W - aw) / 2, H - MARGEM - 48, aw, 48, { borda: COR.laranja });
    texto(ctx, aviso, W / 2, H - MARGEM - 18, T2, { alinhar: 'center' });
  }

  if (corrida.estado === 'contagem' || corrida.tempo < 0.8) {
    const largada = corrida.estado === 'contagem';
    const s = largada ? String(Math.ceil(corrida.contagem)) : 'Vai!';
    placa(ctx, W / 2 - 110, H * 0.3 - 92, 220, 132);
    texto(ctx, s, W / 2, H * 0.3 + 12, 112, { estencil: true, alinhar: 'center' });
  }
}

// ---------- Menu ----------

// Um item de menu. `valor` mostra a escolha atual de uma configuração (← → trocam);
// `detalhe` é a linha menor embaixo do rótulo; `lateral` fica à direita (ex.: recorde da pista).
export interface ItemMenu {
  rotulo: string;
  detalhe?: string;
  valor?: string;
  lateral?: string;
}
export interface Retangulo { x: number; y: number; w: number; h: number }
export type Painel = 'inicio' | 'pistas' | 'configuracoes' | 'controles' | 'creditos';

const AJUDA_MENU = '↑ ↓ escolhem    ← → mudam a opção    Enter confirma    Esc volta    O mouse também funciona';
// Medidas dos itens: normais, ou compactas quando a lista não cabe na altura da tela (ex.: configurações em 768 px).
const MEDIDAS = {
  normal: { altura: 52, comDetalhe: 68, espaco: 10, linha: 34 },
  compacto: { altura: 44, comDetalhe: 60, espaco: 6, linha: 29 },
};
const medidas = (compacto: boolean) => (compacto ? MEDIDAS.compacto : MEDIDAS.normal);
const alturaItem = (item: ItemMenu, compacto: boolean) => (item.detalhe ? medidas(compacto).comDetalhe : medidas(compacto).altura);
const alturaItens = (itens: ItemMenu[], compacto = false) =>
  itens.reduce((soma, i) => soma + alturaItem(i, compacto) + medidas(compacto).espaco, -medidas(compacto).espaco);

// Coluna de botões em placas. Devolve o retângulo de cada item, para o mouse.
function desenharItens(ctx: Ctx, x: number, y: number, w: number, itens: ItemMenu[], foco: number, compacto = false): Retangulo[] {
  const { linha, espaco } = medidas(compacto);
  return itens.map((item, i) => {
    const h = alturaItem(item, compacto);
    const sel = i === foco;
    placa(ctx, x, y, w, h, { borda: sel ? COR.laranja : null });
    if (sel) triangulo(ctx, x + 18, y + linha - 8, 7, COR.laranja);
    texto(ctx, item.rotulo, x + 38, y + linha, T3, { peso: 700 });
    if (item.detalhe) texto(ctx, item.detalhe, x + 38, y + linha + 22, T1, { cor: COR.grafiteClaro });
    // ‹ valor ›: as setas indicam que ← → (ou o clique) trocam a opção.
    if (item.valor !== undefined) texto(ctx, `‹  ${item.valor}  ›`, x + w - 18, y + linha, T2, { peso: 700, alinhar: 'right' });
    else if (item.lateral) textoTabular(ctx, item.lateral, x + w - 18, y + linha, T2, { peso: 700, alinhar: 'right', cor: COR.grafiteClaro });
    const r = { x, y, w, h };
    y += h + espaco;
    return r;
  });
}

function ajuda(ctx: Ctx, W: number, H: number, s = AJUDA_MENU): void {
  ctx.font = `500 ${T1}px ${FONTE.ui}`;
  const w = ctx.measureText(s).width + 32;
  placa(ctx, (W - w) / 2, H - MARGEM - 34, w, 34, { cor: COR.concreto });
  texto(ctx, s, W / 2, H - MARGEM - 12, T1, { alinhar: 'center' });
}

// Placa de texto (controles, créditos): título e linhas. "#texto" é subtítulo; "tecla|ação" vira duas colunas.
const LINHA_TEXTO = 26;
function quadroDeTexto(ctx: Ctx, x: number, y: number, w: number, titulo: string, linhas: string[]): void {
  placa(ctx, x, y, w, 64 + linhas.length * LINHA_TEXTO + 10);
  texto(ctx, titulo, x + 24, y + 42, T3, { peso: 700 });
  linhas.forEach((l, i) => {
    const ly = y + 76 + i * LINHA_TEXTO;
    if (!l) return;
    if (l.startsWith('#')) return texto(ctx, l.slice(1), x + 24, ly, T2, { peso: 700 });
    const [a, b] = l.split('|');
    if (b === undefined) return texto(ctx, a, x + 24, ly, T2);
    texto(ctx, a, x + 24, ly, T2, { peso: 700 });
    texto(ctx, b, x + 190, ly, T2, { cor: COR.grafiteClaro });
  });
}
const alturaQuadro = (linhas: string[]) => 64 + linhas.length * LINHA_TEXTO + 10;

const LINHAS_CONTROLES = [
  '#Na corrida',
  '↑ ou W|acelerar',
  '↓ ou S|frear e dar ré',
  '← → ou A D|virar',
  'Esc ou P|pausar',
  'M|mostrar a matriz do carro',
  '',
  '#Nos menus',
  '↑ ↓|escolher',
  '← →|mudar a opção (câmera, gráficos)',
  'Enter ou Espaço|confirmar',
  'Esc|voltar uma tela',
  'Mouse|passar por cima escolhe, clique confirma',
];
const LINHAS_CREDITOS = [
  '#Jogo',
  'Tiago França Lima, projeto acadêmico (UniCatólica RN, 2026.2).',
  'Motor matemático, física e regras próprios, em TypeScript.',
  '',
  '#Recursos de terceiros',
  'Desenho 3D: Three.js (licença MIT).',
  'Carro: "2026 Cadillac MAC-26", de Dave Love SketchFab (CC-BY 4.0),',
  'com as marcas reais removidas.',
  'Texturas e céu: Poly Haven (CC0).',
  'Traçado de Interlagos: © colaboradores do OpenStreetMap (ODbL).',
  'Fontes: Saira e Saira Stencil One (OFL).',
];

const TITULOS: Record<Painel, string> = { inicio: '', pistas: 'Escolha a pista', configuracoes: 'Configurações', controles: 'Controles', creditos: 'Créditos' };
const LARGURAS: Record<Painel, number> = { inicio: 340, pistas: 460, configuracoes: 520, controles: 340, creditos: 340 };

// Menu principal e suas telas: a maquete 3D gira atrás; a coluna de botões fica embaixo, à esquerda.
export function desenharMenu(
  ctx: Ctx, W: number, H: number, painel: Painel, itens: ItemMenu[], foco: number,
  pistas: PistaDoMenu[], selecionada: number, rankings: Rankings, mensagem: string, titulo = TITULOS[painel],
): Retangulo[] {
  const base = H - MARGEM - 34 - 24; // acima da linha de ajuda
  const compacto = base - alturaItens(itens) - 62 < MARGEM; // a lista com o título não cabe: itens mais baixos
  // Em telas baixas, a lista longa das configurações sobe até o topo: aí o logo sai para não ficar por baixo do título.
  const topoDaLista = base - alturaItens(itens, compacto) - 62;
  if (painel === 'inicio' || topoDaLista > MARGEM * 2 + T5 + 8) texto(ctx, 'VECTOR CIRCUIT', MARGEM * 2, MARGEM * 2 + T5, T5, { estencil: true });
  const subtitulo = 'Interlagos com o traçado real, medido em metros. Três voltas contra o relógio.';
  if (painel === 'inicio') { // só na tela inicial: nas outras, o espaço vai para a lista
    ctx.font = `500 ${T2}px ${FONTE.ui}`;
    placa(ctx, MARGEM * 2, MARGEM * 2 + T5 + 14, ctx.measureText(subtitulo).width + 36, 40);
    texto(ctx, subtitulo, MARGEM * 2 + 18, MARGEM * 2 + T5 + 40, T2);
  }

  if (mensagem) {
    ctx.font = `500 ${T2}px ${FONTE.ui}`;
    const mw = Math.min(W - MARGEM * 4, ctx.measureText(mensagem).width + 40);
    placa(ctx, MARGEM * 2, MARGEM * 2 + T5 + 70, mw, 48, { borda: COR.laranja });
    texto(ctx, mensagem, MARGEM * 2 + 20, MARGEM * 2 + T5 + 100, T2);
  }

  const x = MARGEM * 2;
  const w = Math.min(LARGURAS[painel], W - MARGEM * 4);
  const yItens = base - alturaItens(itens, compacto);
  if (painel === 'controles' || painel === 'creditos') {
    // Telas de texto: o quadro fica acima do botão "Voltar".
    const linhas = painel === 'controles' ? LINHAS_CONTROLES : LINHAS_CREDITOS;
    quadroDeTexto(ctx, x, yItens - 16 - alturaQuadro(linhas), Math.min(620, W - MARGEM * 4), TITULOS[painel], linhas);
  } else if (titulo) {
    ctx.font = `700 ${T3}px ${FONTE.ui}`;
    placa(ctx, x, yItens - 62, ctx.measureText(titulo).width + 40, 46, { cor: COR.grafite });
    texto(ctx, titulo, x + 20, yItens - 30, T3, { peso: 700, cor: COR.concretoClaro });
  }
  const retangulos = desenharItens(ctx, x, yItens, w, itens, foco, compacto);

  // Na escolha de pista, os melhores tempos da pista em foco ficam no canto direito.
  const sel = pistas[selecionada];
  const ranking = painel === 'pistas' && sel ? rankings[sel.arquivo] ?? [] : [];
  if (ranking.length && W > 900) {
    const rw = 300;
    const rh = 56 + ranking.length * 28;
    const rx = W - MARGEM * 2 - rw;
    const ry = base - rh;
    placa(ctx, rx, ry, rw, rh);
    texto(ctx, `Melhores tempos em ${sel.nome.split(' (')[0]}`, rx + 18, ry + 34, T2, { peso: 700 });
    ranking.forEach((r, i) => {
      const ly = ry + 64 + i * 28;
      texto(ctx, `${i + 1}`, rx + 18, ly, T2, { peso: 700, cor: COR.grafiteClaro });
      textoTabular(ctx, formatarTempo(r.tempo), rx + 44, ly, T2);
      texto(ctx, r.data, rx + rw - 18, ly, T1, { cor: COR.grafiteClaro, alinhar: 'right' });
    });
  }
  ajuda(ctx, W, H);
  return retangulos;
}

// Tela de carregamento: fundo da névoa, o nome do jogo e uma placa com a etapa e a barra de progresso.
// A faixa listrada corre na barra enquanto uma etapa demora (mostra que o jogo não travou).
export function desenharCarregamento(ctx: Ctx, W: number, H: number, etapa: string, fracao: number, detalhe: string, t: number): void {
  ctx.fillStyle = COR.nevoa;
  ctx.fillRect(0, 0, W, H);
  const w = Math.min(560, W - MARGEM * 4);
  const x = (W - w) / 2;
  const y = H / 2 - 20;
  texto(ctx, 'VECTOR CIRCUIT', W / 2, y - 40, T5, { estencil: true, alinhar: 'center' });
  placa(ctx, x, y, w, 124);
  texto(ctx, etapa, x + 24, y + 40, T2, { peso: 700 });
  texto(ctx, `${Math.round(fracao * 100)}%`, x + w - 24, y + 40, T2, { peso: 700, alinhar: 'right' });
  // Barra: trilho escuro, preenchimento cobalto e listras que se movem dentro do trecho que falta.
  const bx = x + 24;
  const by = y + 58;
  const bw = w - 48;
  const bh = 14;
  ctx.fillStyle = COR.concreto;
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = COR.cobalto;
  ctx.fillRect(bx, by, bw * fracao, bh);
  if (fracao < 1) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(bx + bw * fracao, by, bw * (1 - fracao), bh);
    ctx.clip();
    ctx.fillStyle = 'rgba(46, 52, 64, 0.18)';
    const passo = 20;
    for (let sx = bx - passo * 2 + ((t * 40) % passo); sx < bx + bw; sx += passo) {
      ctx.beginPath();
      ctx.moveTo(sx, by + bh);
      ctx.lineTo(sx + bh, by);
      ctx.lineTo(sx + bh + passo / 2, by);
      ctx.lineTo(sx + passo / 2, by + bh);
      ctx.fill();
    }
    ctx.restore();
  }
  texto(ctx, detalhe || 'Só na primeira vez: depois, trocar de pista é instantâneo.', x + 24, y + 102, T1, { cor: COR.grafiteClaro });
}

// Pausa (e as configurações abertas a partir dela): véu sobre a corrida e botões no centro.
export function desenharPausa(ctx: Ctx, W: number, H: number, titulo: string, itens: ItemMenu[], foco: number): Retangulo[] {
  ctx.fillStyle = 'rgba(46, 52, 64, 0.5)';
  ctx.fillRect(0, 0, W, H);
  const w = Math.min(titulo === 'Pausa' ? 360 : 520, W - MARGEM * 4);
  const x = (W - w) / 2;
  const compacto = alturaItens(itens) + 150 > H;
  const y = (H - alturaItens(itens, compacto)) / 2 + 30;
  texto(ctx, titulo, W / 2, y - 28, T4, { estencil: true, alinhar: 'center', cor: COR.concretoClaro });
  const r = desenharItens(ctx, x, y, w, itens, foco, compacto);
  ajuda(ctx, W, H, '↑ ↓ escolhem    ← → mudam a opção    Enter confirma    Esc volta');
  return r;
}


// ---------- Resultado ----------

// classificados: ordem de chegada na corrida contra robôs (vazio contra o relógio).
export function desenharResultado(
  ctx: Ctx, W: number, H: number, r: Resumo, telemetria: AmostraTelemetria[], recorde: boolean, itens: ItemMenu[], foco: number,
  classificados: Classificado[] = [],
): Retangulo[] {
  ctx.fillStyle = 'rgba(175, 195, 214, 0.55)';
  ctx.fillRect(0, 0, W, H);
  const w = Math.min(600, W - MARGEM * 4);
  const linhas = [
    ...classificados.map((c, i) => [`${i + 1}º  ${c.nome}`, c.chegada === null ? 'ainda na pista' : formatarTempo(c.chegada)]),
    ...(classificados.length ? [['', '']] : []), // respiro entre a classificação e os seus tempos
    ['Tempo total', formatarTempo(r.tempoTotal)],
    ...r.temposVolta.map((t, i) => [`Volta ${i + 1}${t === r.melhorVolta ? ', a melhor' : ''}`, formatarTempo(t)]),
    ['Velocidade média', `${num(r.velocidadeMedia * 3.6)} km/h`],
  ];
  const gh = classificados.length ? 90 : 140; // com a classificação, o gráfico encolhe para caber em 768 px
  const h = 96 + linhas.length * 30 + 24 + gh + 40;
  const hb = alturaItens(itens) + 16; // botões abaixo do quadro
  const x = (W - w) / 2;
  let y = Math.max(MARGEM, (H - h - hb) / 2);
  placa(ctx, x, y, w, h);
  const posicao = classificados.findIndex((c) => c.jogador) + 1;
  texto(ctx, posicao ? `Você chegou em ${posicao}º` : 'Corrida concluída', x + 28, y + 56, T4, { estencil: true });
  if (recorde) texto(ctx, 'Novo recorde nesta pista', x + w - 28, y + 54, T2, { peso: 700, alinhar: 'right' });
  y += 96;
  linhas.forEach(([rotulo, valor], i) => {
    const voce = classificados[i]?.jogador; // a sua linha na classificação fica em negrito
    texto(ctx, rotulo, x + 28, y, T2, voce ? { peso: 700 } : { cor: COR.grafiteClaro });
    textoTabular(ctx, valor, x + w - 28, y, T2, { peso: 700, alinhar: 'right' });
    y += 30;
  });

  // Velocidade ao longo da corrida; a área sob a curva é a distância percorrida.
  y += 10;
  const gx = x + 28;
  const gw = w - 56;
  const tMax = telemetria[telemetria.length - 1].t || 1;
  const vMax = Math.max(10, ...telemetria.map((p) => Math.abs(p.v)));
  ctx.beginPath();
  ctx.moveTo(gx, y + gh);
  telemetria.forEach((p) => ctx.lineTo(gx + (p.t / tMax) * gw, y + gh - (Math.abs(p.v) / vMax) * gh));
  ctx.lineTo(gx + gw, y + gh);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 106, 19, 0.18)';
  ctx.fill();
  ctx.strokeStyle = COR.laranja;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = COR.grafite;
  ctx.fillRect(gx, y + gh, gw, 1.5);
  texto(ctx, `${Math.round(vMax * 3.6)} km/h`, gx + 4, y + 14, T1, { cor: COR.grafiteClaro });
  y += gh + 26;
  texto(ctx, `A área sob a curva é a distância: ∫|v| dt = ${num(r.distanciaIntegral)} m (odômetro: ${num(r.odometro)} m).`, gx, y, T1);
  return desenharItens(ctx, x, y + 40, w, itens, foco);
}
