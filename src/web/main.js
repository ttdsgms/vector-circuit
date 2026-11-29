// Jogo Web: entrada (teclado), laço principal com passo fixo e telas.
import { criarPista } from '../engine/game/track.js';
import { criarCorrida, atualizarCorrida, alternarPausa, resumo, ESTADOS } from '../engine/game/race.js';
import { adicionarTempo } from '../engine/game/ranking.js';
import { criarFuncao } from '../engine/calculus/functions.js';
import { desenharMundo, desenharMinimapa, desenharHUD, desenharMenu, desenharResultado } from './render.js';

const DT = 1 / 60; // passo fixo da física (igual na Web e no PS2)
const VOLTAS = 3;
const zoom = criarFuncao('logaritmica'); // z(v) = −0,35·ln(1 + v) + 4  (pixels por metro)

const canvas = document.getElementById('tela');
const ctx = canvas.getContext('2d');
let W = 0;
let H = 0;
// shortcut: ignora devicePixelRatio (um pouco borrado em telas HiDPI); corrigir se incomodar.
function redimensionar() {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
}

// ---------- Entrada ----------
const teclas = new Set();
const ACOES = { ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, ' ': 1 };
window.addEventListener('keydown', (e) => {
  if (ACOES[e.key]) e.preventDefault();
  if (!teclas.has(e.key)) aoPressionar(e.key);
  teclas.add(e.key);
});
window.addEventListener('keyup', (e) => teclas.delete(e.key));
window.addEventListener('blur', () => teclas.clear());

const segurando = (...nomes) => nomes.some((n) => teclas.has(n) || teclas.has(n.toUpperCase()));
function lerControles() {
  let direcao = 0;
  if (segurando('ArrowLeft', 'a')) direcao += 1; // anti-horário (eixo y para cima)
  if (segurando('ArrowRight', 'd')) direcao -= 1;
  return { acelerar: segurando('ArrowUp', 'w'), frear: segurando('ArrowDown', 's'), direcao };
}

// ---------- Estado da aplicação ----------
let tela = 'menu'; // 'menu' | 'jogo' | 'resultado'
let pistas = [];
let selecionada = 0;
let mensagem = '';
let corrida = null;
let arquivoAtual = null;
let ultimoResumo = null;
let recorde = false;
let escala = 4;

const lerRankings = () => {
  try { return JSON.parse(localStorage.getItem('vector-circuit:ranking')) ?? {}; } catch { return {}; }
};
let rankings = lerRankings();

async function carregarLista() {
  try {
    const lista = await (await fetch('web/tracks/index.json')).json();
    pistas = await Promise.all(lista.map(async (p) => {
      const dados = await (await fetch(`web/tracks/${p.arquivo}`)).json();
      return { ...p, dados, comprimento: criarPista(dados).comprimento };
    }));
  } catch (erro) {
    mensagem = `Erro ao carregar pistas: ${erro.message}. Rode "npm start" e abra http://localhost:8080/`;
  }
}

function iniciarCorrida() {
  const p = pistas[selecionada];
  if (!p) return;
  arquivoAtual = p.arquivo;
  corrida = criarCorrida(criarPista(p.dados), VOLTAS);
  tela = 'jogo';
}

function terminarCorrida() {
  ultimoResumo = resumo(corrida);
  const anterior = rankings[arquivoAtual] ?? [];
  recorde = !anterior.length || ultimoResumo.tempoTotal < anterior[0].tempo;
  rankings[arquivoAtual] = adicionarTempo(anterior, {
    tempo: ultimoResumo.tempoTotal,
    data: new Date().toLocaleDateString('pt-BR'),
  });
  localStorage.setItem('vector-circuit:ranking', JSON.stringify(rankings));
  tela = 'resultado';
}

function aoPressionar(tecla) {
  const t = tecla.toLowerCase();
  if (tela === 'menu') {
    if (t === 'arrowup' || t === 'w') selecionada = (selecionada + pistas.length - 1) % pistas.length;
    if (t === 'arrowdown' || t === 's') selecionada = (selecionada + 1) % pistas.length;
    if (t === 'enter') iniciarCorrida();
    if (t === 'l') window.location.href = 'lab.html';
  } else if (tela === 'jogo') {
    if (t === 'p') alternarPausa(corrida);
    if (t === 'escape') {
      if (corrida.estado === ESTADOS.PAUSA) tela = 'menu';
      else alternarPausa(corrida);
    }
  } else if (tela === 'resultado' && t === 'enter') {
    tela = 'menu';
  }
}

// ---------- Laço principal ----------
let anterior = performance.now();
let acumulador = 0;
function quadro(agora) {
  acumulador += Math.min(0.25, (agora - anterior) / 1000);
  anterior = agora;

  if (tela === 'jogo') {
    while (acumulador >= DT) {
      atualizarCorrida(corrida, lerControles(), DT);
      acumulador -= DT;
      if (corrida.estado === ESTADOS.RESULTADO) { terminarCorrida(); break; }
    }
    // Suaviza o zoom em direção ao valor dado pela função logarítmica.
    escala += (zoom.avaliar(1 + Math.abs(corrida.carro.velocidade)) - escala) * 0.05;
    desenharMundo(ctx, W, H, corrida.pista, corrida.carro, escala);
    desenharMinimapa(ctx, W, corrida.pista, corrida.carro);
    desenharHUD(ctx, W, H, corrida);
  } else {
    acumulador = 0;
  }
  if (tela === 'menu') desenharMenu(ctx, W, H, pistas, selecionada, rankings, mensagem);
  if (tela === 'resultado') {
    desenharMundo(ctx, W, H, corrida.pista, corrida.carro, escala);
    desenharResultado(ctx, W, H, ultimoResumo, corrida.telemetria, recorde);
  }
  requestAnimationFrame(quadro);
}

window.addEventListener('resize', redimensionar);
redimensionar();
await carregarLista();
requestAnimationFrame(quadro);
