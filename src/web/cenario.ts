// Cenário de Interlagos: terreno com grama, árvores, boxes, pórtico, brita e pneus (arquibancadas, público e
// placas ficam em arquibancadas.ts).
// Materiais físicos (PBR) com as texturas CC0 do Poly Haven (ver web/realista/CREDITOS.md).
import * as THREE from 'three';
import { maisProximo } from '../engine/game/track.ts';
import type { Pista } from '../engine/game/track.ts';
import type { Vec2 } from '../engine/math/vec2.ts';
import { COR } from './estilo/tokens.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ponto, cor, aleatorio, pontoEm, faixa, curvas, sobrepor, pbr, semRepeticao, textura } from './cena-util.ts';

const fosco = (hex: string, aspereza = 0.85) => new THREE.MeshStandardMaterial({ color: cor(hex), roughness: aspereza });

export function criarTerreno(pista: Pista, centro: Vec2, lado: number): THREE.Mesh {
  const seg = Math.round(lado / 8); // malha mais densa: relevo liso, sem facetas
  const g = new THREE.PlaneGeometry(lado, lado, seg, seg);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  const ruido = (x: number, z: number) => Math.sin(x * 0.021 + Math.sin(z * 0.013) * 2) * Math.cos(z * 0.017 + Math.sin(x * 0.011) * 1.5);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + centro[0];
    const z = pos.getZ(i) - centro[1];
    const dist = maisProximo(pista, [x, -z]).distancia;
    // Plano numa faixa larga: os triângulos têm 16 m, e um vértice alto perto da pista faria a grama furar o asfalto.
    const longe = THREE.MathUtils.smoothstep(dist, pista.muro + 30, pista.muro + 90);
    const borda = 1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(pos.getX(i)), Math.abs(pos.getZ(i))), lado / 2 - 60, lado / 2); // relevo some na borda, onde o chão continua plano
    pos.setY(i, (ruido(x, z) * 0.5 + 0.5) * 4 * longe * borda - 0.02);
  }
  // Variação de cor em manchas grandes (dezenas de metros), para a grama não parecer um ladrilho repetido.
  const cores: number[] = [];
  const mancha = (x: number, z: number) => 0.5 + 0.5 * Math.sin(x * 0.012 + Math.cos(z * 0.009) * 3) * Math.sin(z * 0.011 + Math.cos(x * 0.007) * 2);
  for (let i = 0; i < pos.count; i++) {
    const v = 0.78 + 0.3 * mancha(pos.getX(i) + centro[0], pos.getZ(i) - centro[1]);
    cores.push(v * 0.62, v * 0.95, v * 0.42); // puxa a textura (folhas secas) para um gramado verde
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  g.computeVertexNormals();
  const terreno = new THREE.Mesh(g, semRepeticao(pbr('grama', [lado / 6, lado / 6], { vertexColors: true })));
  terreno.position.set(centro[0], 0, -centro[1]);
  terreno.receiveShadow = true;
  return terreno;
}

// Folhagem desenhada num canvas: centenas de tufos de folhas em verdes de tons diferentes, com vãos escuros.
// Serve de cor e de relevo (bump) nas copas; a cor de cada árvore (instância) multiplica por cima.
function texturaFolhagem(): THREE.CanvasTexture {
  const sorteio = aleatorio(11);
  return textura(256, 256, (c) => {
    c.fillStyle = '#2f4523';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) {
      const x = sorteio() * 256;
      const y = sorteio() * 256;
      const r = 2 + sorteio() * 6;
      c.fillStyle = `hsl(${88 + sorteio() * 30}, ${35 + sorteio() * 25}%, ${20 + sorteio() * 30}%)`;
      c.beginPath();
      c.ellipse(x, y, r, r * (0.5 + sorteio() * 0.4), sorteio() * Math.PI, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = 'rgba(16, 24, 12, 0.55)'; // vãos entre os tufos: sombra dentro da copa
    for (let i = 0; i < 260; i++) c.fillRect(sorteio() * 256, sorteio() * 256, 2 + sorteio() * 3, 2 + sorteio() * 3);
  }, false);
}

// Casca: listras verticais em marrons, para o tronco não ser um cilindro liso.
function texturaCasca(): THREE.CanvasTexture {
  const sorteio = aleatorio(5);
  return textura(64, 256, (c) => {
    c.fillStyle = '#4d3c2c';
    c.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 90; i++) {
      c.fillStyle = sorteio() < 0.5 ? 'rgba(30, 22, 15, 0.6)' : 'rgba(120, 100, 78, 0.45)';
      c.fillRect(sorteio() * 64, sorteio() * 256, 1 + sorteio() * 2.5, 20 + sorteio() * 90);
    }
  }, false);
}

// Árvores de dois tipos, para o bosque não parecer uma cópia só: copas redondas (70%) e pinheiros (30%).
// Cada tipo é um InstancedMesh (uma chamada de desenho para todas). `livre` tira as árvores de cima das
// arquibancadas e dos boxes.
export function criarArvores(pista: Pista, centro: Vec2, lado: number, livre: (p: Vec2) => boolean = () => true, quantidade = 650): THREE.Group {
  const sorteio = aleatorio(42);
  // Copa redonda: esfera irregular (vértices deslocados).
  const copa = new THREE.IcosahedronGeometry(1, 2);
  const forma = aleatorio(3);
  const pc = copa.attributes.position;
  // Deslocamento pela posição (não pelo índice): vértices repetidos da mesma quina andam juntos, sem rachar a copa.
  const desloc = new Map<string, number>();
  for (let i = 0; i < pc.count; i++) {
    const chave = `${pc.getX(i).toFixed(3)},${pc.getY(i).toFixed(3)},${pc.getZ(i).toFixed(3)}`;
    if (!desloc.has(chave)) desloc.set(chave, 0.85 + forma() * 0.3);
    const k = desloc.get(chave)!;
    pc.setXYZ(i, pc.getX(i) * k, pc.getY(i) * k * 0.85, pc.getZ(i) * k);
  }
  copa.computeVertexNormals();
  copa.translate(0, 1.7, 0);
  // Pinheiro: três cones empilhados, cada um mais estreito.
  const pinheiro = mergeGeometries([
    new THREE.ConeGeometry(1.0, 1.7, 9).translate(0, 1.75, 0),
    new THREE.ConeGeometry(0.78, 1.5, 9).translate(0, 2.55, 0),
    new THREE.ConeGeometry(0.52, 1.3, 9).translate(0, 3.3, 0),
  ]);
  const tronco = new THREE.CylinderGeometry(0.16, 0.24, 1.5, 8);
  tronco.translate(0, 0.75, 0);

  const folhagem = texturaFolhagem();
  folhagem.repeat.set(2, 2);
  const casca = texturaCasca();
  casca.repeat.set(2, 1);
  const materialCopa = new THREE.MeshStandardMaterial({ map: folhagem, bumpMap: folhagem, bumpScale: 2.5, roughness: 0.88 });
  const copas = new THREE.InstancedMesh(copa, materialCopa, quantidade);
  const pinheiros = new THREE.InstancedMesh(pinheiro, materialCopa, quantidade);
  const troncos = new THREE.InstancedMesh(tronco, new THREE.MeshStandardMaterial({ map: casca, roughness: 0.95 }), quantidade);
  copas.castShadow = pinheiros.castShadow = troncos.castShadow = true;
  const m = new THREE.Matrix4();
  const tom = new THREE.Color();
  let [n, nCopas, nPinheiros] = [0, 0, 0];
  for (let tentativa = 0; n < quantidade && tentativa < quantidade * 8; tentativa++) {
    const x = centro[0] + (sorteio() - 0.5) * (lado - 80);
    const y = centro[1] + (sorteio() - 0.5) * (lado - 80);
    if (maisProximo(pista, [x, y]).distancia < pista.muro + 10 || !livre([x, y])) continue;
    const s = 2.2 + sorteio() * 2.4;
    const ehPinheiro = sorteio() < 0.3;
    m.compose(ponto([x, y]), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sorteio() * 6.3), new THREE.Vector3(s, s * (0.9 + sorteio() * 0.5), s));
    troncos.setMatrixAt(n, m);
    // Tom de cada árvore: mais claro ou mais escuro, puxando ao amarelo (copas) ou ao azul (pinheiros).
    const v = 0.85 + sorteio() * 0.4;
    const puxa = (sorteio() - 0.3) * 0.25;
    if (ehPinheiro) {
      pinheiros.setMatrixAt(nPinheiros, m);
      pinheiros.setColorAt(nPinheiros++, tom.setRGB(v * 0.62, v * 0.78, v * (0.72 + puxa)));
    } else {
      copas.setMatrixAt(nCopas, m);
      copas.setColorAt(nCopas++, tom.setRGB(v * (1 + puxa), v, v * (0.85 - puxa)));
    }
    n++;
  }
  troncos.count = n;
  copas.count = nCopas;
  pinheiros.count = nPinheiros;
  const grupo = new THREE.Group();
  grupo.add(copas, pinheiros, troncos);
  return grupo;
}

// ---------- Peças ao longo da reta principal ----------

export const RETA = { inicio: 20, fim: 220 }; // trecho da reta principal (m depois da linha de chegada)

// Distância livre até o resto da pista, olhando para um lado da reta (lado = +1 esquerda, −1 direita).
function folga(pista: Pista, lado: number): number {
  let min = Infinity;
  for (let s = RETA.inicio; s < RETA.fim; s += 10) {
    const { p, tan } = pontoEm(pista, s);
    const q: Vec2 = [p[0] - tan[1] * lado * (pista.muro + 24), p[1] + tan[0] * lado * (pista.muro + 24)];
    min = Math.min(min, maisProximo(pista, q).distancia);
  }
  return min;
}

// Lado da reta principal com mais espaço livre: a arquibancada vai nele, os boxes no outro.
export function ladoDaArquibancada(pista: Pista): number {
  return folga(pista, 1) > folga(pista, -1) ? 1 : -1;
}

// Bloco que acompanha a pista entre s0 e s1: vai de d0 a d1 metros da linha central (no `lado` dado),
// de `base` até h. Faces: frente (voltada para a pista), topo, fundo e as duas pontas.
export function geometriaAoLongo(
  pista: Pista, lado: number, d0: number, d1: number, h: number, base = 0, s0 = RETA.inicio, s1 = RETA.fim,
): THREE.BufferGeometry {
  type Amostra = { s: number; p: Vec2; n: Vec2 };
  const amostras: Amostra[] = [];
  for (let s = s0; s <= s1; s += 4) {
    const { p, tan } = pontoEm(pista, s);
    amostras.push({ s, p, n: [-tan[1] * lado, tan[0] * lado] });
  }
  const em = ({ p, n }: Amostra, d: number, y: number) => ponto([p[0] + n[0] * d, p[1] + n[1] * d], y);
  const pos: number[] = [];
  const uv: number[] = [];
  // Quadrilátero a-b-c-e; a textura repete a cada 3 m (u ao longo da reta, v na outra direção).
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, e: THREE.Vector3, u0: number, u1: number, v0: number, v1: number) => {
    pos.push(...a.toArray(), ...b.toArray(), ...c.toArray(), ...a.toArray(), ...c.toArray(), ...e.toArray());
    uv.push(u0 / 3, v0 / 3, u1 / 3, v0 / 3, u1 / 3, v1 / 3, u0 / 3, v0 / 3, u1 / 3, v1 / 3, u0 / 3, v1 / 3);
  };
  for (let i = 0; i + 1 < amostras.length; i++) {
    const [A, B] = [amostras[i], amostras[i + 1]];
    quad(em(A, d0, h), em(B, d0, h), em(B, d1, h), em(A, d1, h), A.s, B.s, d0, d1); // topo
    quad(em(A, d0, base), em(B, d0, base), em(B, d0, h), em(A, d0, h), A.s, B.s, base, h); // frente
    quad(em(B, d1, base), em(A, d1, base), em(A, d1, h), em(B, d1, h), B.s, A.s, base, h); // fundo
  }
  for (const [ponta, sentido] of [[amostras[0], 1], [amostras[amostras.length - 1], -1]] as const) {
    const cantos: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] = [em(ponta, d0, base), em(ponta, d1, base), em(ponta, d1, h), em(ponta, d0, h)];
    if (sentido < 0) cantos.reverse();
    quad(...cantos, d0, d1, base, h);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function blocoAoLongo(pista: Pista, lado: number, d0: number, d1: number, h: number, material: THREE.Material, base = 0): THREE.Mesh {
  const m = new THREE.Mesh(geometriaAoLongo(pista, lado, d0, d1, h, base), material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

const dupla = (hex: string, aspereza = 0.8) => new THREE.MeshStandardMaterial({ color: cor(hex), roughness: aspereza, side: THREE.DoubleSide });
const concretoPBR = (tom = '#ffffff') => pbr('concreto', [1, 1], { color: cor(tom), side: THREE.DoubleSide });

// Boxes do outro lado da reta: pit lane de asfalto, prédio das garagens com abertura escura e cobertura.
export function criarBoxes(pista: Pista, lado: number): THREE.Group {
  const grupo = new THREE.Group();
  if (folga(pista, lado) < pista.muro + 30) return grupo;
  const m = pista.muro + 0.7; // logo atrás do muro dos boxes
  const asfalto = sobrepor(pbr('pitlane', [0.5, 0.5], { side: THREE.DoubleSide }), 2);
  grupo.add(blocoAoLongo(pista, lado, m, m + 11, 0.04, asfalto, 0.03));
  grupo.add(blocoAoLongo(pista, lado, m + 11.2, m + 11.4, 0.06, dupla(COR.brancoZebra), 0.04)); // limite do pit lane
  grupo.add(blocoAoLongo(pista, lado, m + 12, m + 24, 6, concretoPBR('#e8e8e4')));
  grupo.add(blocoAoLongo(pista, lado, m + 11.95, m + 12.4, 4.2, dupla('#1c1f24', 0.4), 0.02)); // portas das garagens (vidro escuro)
  grupo.add(blocoAoLongo(pista, lado, m + 11, m + 25, 6.6, new THREE.MeshStandardMaterial({ color: cor('#8d949c'), roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide }), 6)); // cobertura metálica com beiral
  grupo.add(blocoAoLongo(pista, lado, m + 15, m + 23, 9, concretoPBR(), 6.6)); // sala de controle
  return grupo;
}

// Pórtico de largada sobre a linha de chegada: dois pilares atrás dos muros e uma viga com o painel de luzes.
export function criarPortico(pista: Pista): THREE.Group {
  const grupo = new THREE.Group();
  const cp = pista.checkpoints[0];
  const ang = pista.largada.angulo;
  const n: Vec2 = [-Math.sin(ang), Math.cos(ang)];
  const vao = pista.muro + 1.2;
  const claro = pbr('concreto', [0.3, 1.5], { color: cor('#f0f0ec') });
  for (const lado of [1, -1]) {
    const pilar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 9, 0.9), claro);
    pilar.position.copy(ponto([cp.centro[0] + n[0] * lado * vao, cp.centro[1] + n[1] * lado * vao], 4.5));
    pilar.castShadow = true;
    grupo.add(pilar);
  }
  const viga = new THREE.Group();
  viga.add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, vao * 2 + 0.9), claro));
  const painel = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.6, 6), fosco('#16191d', 0.5));
  painel.position.y = -0.9;
  viga.add(painel);
  for (let i = 0; i < 5; i++) {
    const luz = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 8).rotateZ(Math.PI / 2), claro);
    luz.position.set(-0.66, -0.9, (i - 2) * 1.05);
    viga.add(luz);
  }
  viga.children.forEach((c) => { c.castShadow = true; });
  viga.position.copy(ponto(cp.centro, 9));
  viga.rotation.y = ang; // a viga atravessa a pista ao longo da normal
  grupo.add(viga);
  return grupo;
}

// ---------- Peças das curvas ----------

// Lado de fora de cada curva: −1 quando a pista vira à esquerda (fora = direita), +1 quando vira à direita.
function ladoDeFora(pista: Pista): (i: number) => number {
  const { pontos } = pista;
  const n = pontos.length;
  return (i) => {
    const a = pontos[(i - 1 + n) % n];
    const p = pontos[i];
    const b = pontos[(i + 1) % n];
    const cruz = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]); // produto vetorial 2D
    return cruz > 0 ? -1 : 1;
  };
}

// Caixas de brita no lado de fora das curvas fechadas, entre a zebra e o muro.
export function criarBrita(pista: Pista): THREE.Group {
  const grupo = new THREE.Group();
  const forte = curvas(pista, 0.12);
  const fora = ladoDeFora(pista);
  const meia = pista.largura / 2;
  const material = sobrepor(pbr('brita', [1, 1.2]), 1);
  grupo.add(faixa(pista, pista.muro - 0.4, meia + 1.6, 0.02, material, 6, (i) => forte(i) && fora(i) === 1));
  grupo.add(faixa(pista, -meia - 1.6, -pista.muro + 0.4, 0.02, material, 6, (i) => forte(i) && fora(i) === -1));
  return grupo;
}

// Pilhas de pneus atrás do muro, no lado de fora das curvas fechadas: três pneus, o do meio branco.
export function criarPneus(pista: Pista): THREE.InstancedMesh {
  const forte = curvas(pista, 0.12);
  const fora = ladoDeFora(pista);
  const d = pista.muro + 1.25;
  const lugares: Vec2[] = [];
  for (let i = 0; i < pista.pontos.length; i++) {
    if (!forte(i)) continue;
    const lado = fora(i);
    for (let s = pista.acumulado[i]; s < pista.acumulado[i + 1]; s += 1.3) {
      const { p, tan } = pontoEm(pista, s);
      lugares.push([p[0] - tan[1] * lado * d, p[1] + tan[0] * lado * d]);
    }
  }
  const pneu = new THREE.TorusGeometry(0.42, 0.2, 10, 20).rotateX(Math.PI / 2); // pneu de verdade: um toro deitado
  const pilhas = new THREE.InstancedMesh(pneu, new THREE.MeshStandardMaterial({ roughness: 0.92 }), lugares.length * 3);
  const m = new THREE.Matrix4();
  const cores = [cor(COR.grafite), cor(COR.brancoZebra), cor(COR.grafite)];
  lugares.forEach((q, k) => {
    for (let nivel = 0; nivel < 3; nivel++) {
      m.makeTranslation(ponto(q, 0.21 + nivel * 0.42));
      pilhas.setMatrixAt(k * 3 + nivel, m);
      pilhas.setColorAt(k * 3 + nivel, cores[nivel]);
    }
  });
  pilhas.castShadow = pilhas.receiveShadow = true;
  return pilhas;
}
