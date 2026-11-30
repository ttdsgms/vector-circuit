// Arquibancadas pelo circuito, público e placas de publicidade.
// Pensado para o FPS: as arquibancadas de todos os lugares viram uma malha por material (geometrias unidas),
// e o público e as placas são InstancedMesh. Assim o cenário inteiro custa poucas chamadas de desenho.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { coordenadasNaPista, maisProximo, raioDaCurva } from '../engine/game/track.ts';
import type { Pista } from '../engine/game/track.ts';
import type { Vec2 } from '../engine/math/vec2.ts';
import { COR, FONTE } from './estilo/tokens.ts';
import { ponto, cor, aleatorio, pontoEm, pbr, textura, ALTURA_MURO } from './cena-util.ts';
import { geometriaAoLongo, RETA } from './cenario.ts';

// Um trecho ocupado ao lado da pista: de s0 a s1 (m ao longo dela), no lado dado (+1 esquerda), até `fundo` m da linha central.
export interface Trecho { s0: number; s1: number; lado: number; fundo: number }

const DEGRAUS = 5;
const PROFUNDIDADE = 3; // m de cada degrau
const ALTURA_DEGRAU = 1.4;
const COMPRIMENTO = 90; // m de cada arquibancada nova
const ALTURA_COBERTURA = DEGRAUS * ALTURA_DEGRAU + 4.4;
const fundoDa = (pista: Pista) => pista.muro + 3 + DEGRAUS * PROFUNDIDADE + 1.5; // degraus + corredor de trás

// Ponto a d metros da linha central, no lado dado, na posição s.
function aoLado(pista: Pista, s: number, lado: number, d: number): Vec2 {
  const { p, tan } = pontoEm(pista, s);
  return [p[0] - tan[1] * lado * d, p[1] + tan[0] * lado * d];
}

// Cabe uma arquibancada entre s0 e s1? O trecho precisa ser quase reto (raio ≥ 70 m, senão os degraus
// se dobram por dentro da curva) e nenhum outro pedaço da pista pode passar por trás dela.
function cabe(pista: Pista, s0: number, s1: number, lado: number, fundo: number): boolean {
  for (let s = s0; s <= s1; s += 10) {
    if (raioDaCurva(pista, s) < 70) return false;
    for (const d of [pista.muro + 2, (pista.muro + fundo) / 2, fundo + 2]) {
      if (maisProximo(pista, aoLado(pista, s, lado, d)).distancia < d - 1) return false;
    }
  }
  return true;
}

// Onde pôr as arquibancadas: a da reta principal e até `quantas` outras, perto das curvas lentas
// (é onde o público quer estar: frenagem e ultrapassagem). Escolha gulosa pela nota, com espaço entre elas.
export function escolherTrechos(pista: Pista, ladoPrincipal: number, quantas = 4): Trecho[] {
  const fundo = fundoDa(pista);
  const L = pista.comprimento;
  const trechos: Trecho[] = [];
  if (cabe(pista, RETA.inicio, RETA.fim, ladoPrincipal, fundo)) trechos.push({ s0: RETA.inicio, s1: RETA.fim, lado: ladoPrincipal, fundo });
  const candidatos: { s0: number; lado: number; nota: number }[] = [];
  for (let s0 = 0; s0 + COMPRIMENTO < L - 30; s0 += 10) {
    if (s0 < RETA.fim + 40) continue; // a reta principal já tem arquibancada e boxes
    let nota = 0;
    for (let s = s0 - 80; s <= s0 + COMPRIMENTO + 80; s += 10) if (raioDaCurva(pista, s) < 60) nota++;
    if (!nota) continue; // longe de curva lenta não há o que ver: sem arquibancada (a pista de treino fica só com a da reta)
    for (const lado of [1, -1]) candidatos.push({ s0, lado, nota });
  }
  candidatos.sort((a, b) => b.nota - a.nota || a.s0 - b.s0);
  for (const c of candidatos) {
    if (trechos.length >= quantas + 1) break;
    const meio = c.s0 + COMPRIMENTO / 2;
    if (trechos.some((t) => Math.abs((t.s0 + t.s1) / 2 - meio) < 160)) continue;
    if (!cabe(pista, c.s0, c.s0 + COMPRIMENTO, c.lado, fundo)) continue;
    trechos.push({ s0: c.s0, s1: c.s0 + COMPRIMENTO, lado: c.lado, fundo });
  }
  return trechos;
}

// p está dentro de algum trecho ocupado? (as árvores não nascem ali)
export function ocupado(pista: Pista, trechos: Trecho[], p: Vec2): boolean {
  const { s, lateral } = coordenadasNaPista(pista, p);
  return trechos.some((t) => s > t.s0 - 8 && s < t.s1 + 8 && Math.sign(lateral) === t.lado && Math.abs(lateral) < t.fundo + 8);
}

const metal = () => new THREE.MeshStandardMaterial({ color: cor('#9aa1a9'), roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide });

// Arquibancadas cobertas: degraus de concreto, fileiras de assentos, cobertura metálica sobre pilares e o público.
export function criarArquibancadas(pista: Pista, trechos: Trecho[]): THREE.Group {
  const concreto: THREE.BufferGeometry[] = [];
  const assentos: THREE.BufferGeometry[] = [];
  const cobertura: THREE.BufferGeometry[] = [];
  const lugares: { p: Vec2; h: number }[] = [];
  const sorteio = aleatorio(7);
  const pilar = new THREE.BoxGeometry(0.45, 1, 0.45).toNonIndexed().translate(0, 0.5, 0);
  for (const { s0, s1, lado, fundo } of trechos) {
    for (let k = 0; k < DEGRAUS; k++) {
      const d0 = pista.muro + 3 + k * PROFUNDIDADE;
      const h = ALTURA_DEGRAU * (k + 1);
      concreto.push(geometriaAoLongo(pista, lado, d0, d0 + PROFUNDIDADE, h, 0, s0, s1));
      assentos.push(geometriaAoLongo(pista, lado, d0 + 0.3, d0 + 1.5, h + 0.35, h, s0, s1));
      // Público sentado atrás de cada fileira; ~3 em cada 4 lugares ocupados.
      for (let s = s0 + 1; s < s1 - 1; s += 0.75) if (sorteio() < 0.75) lugares.push({ p: aoLado(pista, s, lado, d0 + 1.95), h });
    }
    concreto.push(geometriaAoLongo(pista, lado, fundo - 1.5, fundo, ALTURA_COBERTURA, 0, s0, s1)); // parede do fundo
    cobertura.push(geometriaAoLongo(pista, lado, pista.muro + 2, fundo + 0.5, ALTURA_COBERTURA + 0.3, ALTURA_COBERTURA, s0, s1));
    for (let s = s0; s <= s1; s += 15) { // pilares na frente segurando a cobertura em balanço
      const q = ponto(aoLado(pista, s, lado, pista.muro + 2.4));
      cobertura.push(pilar.clone().scale(1, ALTURA_COBERTURA, 1).translate(q.x, 0, q.z));
    }
  }
  const grupo = new THREE.Group();
  if (!trechos.length) return grupo;
  const malha = (gs: THREE.BufferGeometry[], material: THREE.Material) => {
    const m = new THREE.Mesh(mergeGeometries(gs), material);
    m.castShadow = m.receiveShadow = true;
    grupo.add(m);
  };
  malha(concreto, pbr('concreto', [1, 1], { side: THREE.DoubleSide }));
  malha(assentos, new THREE.MeshStandardMaterial({ color: cor(COR.grafiteClaro), roughness: 0.6, side: THREE.DoubleSide }));
  malha(cobertura, metal());
  grupo.add(criarPublico(lugares, sorteio));
  return grupo;
}

// O público: um bloco de corpo e cabeça por pessoa, na cor da roupa. Sem sombra própria (custaria um
// passo a mais no mapa de sombras para milhares de peças que, de longe, nem se distinguem).
function criarPublico(lugares: { p: Vec2; h: number }[], sorteio: () => number): THREE.InstancedMesh {
  const corpo = new THREE.BoxGeometry(0.46, 0.75, 0.36).translate(0, 0.375, 0);
  const cabeca = new THREE.BoxGeometry(0.24, 0.26, 0.24).translate(0, 0.9, 0);
  const pessoa = mergeGeometries([corpo, cabeca]);
  const roupas = ['#d8443c', '#3f7fbf', '#f2c14e', '#f4f4f0', '#2e3440', '#5c9e57', '#e07b39', '#8e5ea2', '#3fa7a0'].map(cor);
  const publico = new THREE.InstancedMesh(pessoa, new THREE.MeshStandardMaterial({ roughness: 0.85 }), lugares.length);
  const m = new THREE.Matrix4();
  const giro = new THREE.Quaternion();
  lugares.forEach(({ p, h }, i) => {
    giro.setFromAxisAngle(new THREE.Vector3(0, 1, 0), sorteio() * 0.6 - 0.3);
    const alt = 0.85 + sorteio() * 0.25;
    m.compose(ponto(p, h), giro, new THREE.Vector3(1, alt, 1));
    publico.setMatrixAt(i, m);
    publico.setColorAt(i, roupas[Math.floor(sorteio() * roupas.length)]);
  });
  publico.receiveShadow = true;
  return publico;
}

// Placas de publicidade atrás do muro, nas retas. Os anúncios são do próprio jogo (o motor matemático),
// sem marcas reais.
const ANUNCIOS: { texto: string; fundo: string; letra: string }[] = [
  { texto: 'VECTOR CIRCUIT', fundo: COR.grafite, letra: COR.concretoClaro },
  { texto: 'dv/dt = a − k·v', fundo: COR.cobalto, letra: '#ffffff' },
  { texto: '∫ |v| dt', fundo: COR.concretoClaro, letra: COR.grafite },
  { texto: 'R(θ)·(1, 0)', fundo: COR.salviaEscura, letra: '#ffffff' },
];

export function criarPlacas(pista: Pista, trechos: Trecho[]): THREE.Group {
  const grupo = new THREE.Group();
  const d = pista.muro + 0.9;
  const porAnuncio: THREE.Matrix4[][] = ANUNCIOS.map(() => []);
  let k = 0;
  for (let s = 0; s < pista.comprimento; s += 28) {
    if (s > RETA.inicio - 30 && s < RETA.fim + 30) continue; // reta principal: arquibancada e boxes
    if (raioDaCurva(pista, s - 14) < 250 || raioDaCurva(pista, s) < 250 || raioDaCurva(pista, s + 14) < 250) continue; // só nas retas
    const lado = k % 2 ? 1 : -1;
    if (trechos.some((t) => t.lado === lado && s > t.s0 - 10 && s < t.s1 + 10)) continue;
    const q = aoLado(pista, s, lado, d);
    if (maisProximo(pista, q).distancia < d - 0.5) continue; // outro pedaço da pista logo atrás
    const { tan } = pontoEm(pista, s);
    const m = new THREE.Matrix4().compose(
      ponto(q, ALTURA_MURO + 0.75), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(tan[1], tan[0])), new THREE.Vector3(1, 1, 1),
    );
    porAnuncio[k % ANUNCIOS.length].push(m);
    k++;
  }
  const placa = new THREE.BoxGeometry(6, 1.3, 0.15);
  ANUNCIOS.forEach((a, i) => {
    if (!porAnuncio[i].length) return;
    const arte = textura(512, 128, (c) => {
      c.fillStyle = a.fundo;
      c.fillRect(0, 0, 512, 128);
      c.fillStyle = a.letra;
      c.font = `700 64px ${FONTE.ui}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(a.texto, 256, 68, 480);
    }, false);
    const placas = new THREE.InstancedMesh(placa, new THREE.MeshStandardMaterial({ map: arte, roughness: 0.55 }), porAnuncio[i].length);
    porAnuncio[i].forEach((m, j) => placas.setMatrixAt(j, m));
    placas.receiveShadow = true;
    grupo.add(placas);
  });
  return grupo;
}
