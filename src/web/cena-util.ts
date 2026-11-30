// Utilitários da cena 3D: conversão plano → 3D, materiais foscos, texturas desenhadas e faixas ao longo da pista.
import * as THREE from 'three';
import { deslocarLinha } from '../engine/game/track.ts';
import type { Pista } from '../engine/game/track.ts';
import type { Vec2 } from '../engine/math/vec2.ts';

export const ALTURA_MURO = 1.1;
export const ponto = ([x, y]: Vec2, h = 0): THREE.Vector3 => new THREE.Vector3(x, h, -y);
export const cor = (hex: string): THREE.Color => new THREE.Color(hex);
export const fosco = (hex: string, extra: THREE.MeshLambertMaterialParameters = {}): THREE.MeshLambertMaterial =>
  new THREE.MeshLambertMaterial({ color: cor(hex), flatShading: true, ...extra });
// Camada pintada sobre outra (zebra, asfalto, linhas, quadriculado): o deslocamento de polígono
// garante a ordem na profundidade mesmo vista de longe. Quanto maior `nivel`, mais por cima.
export function sobrepor<M extends THREE.Material>(material: M, nivel: number): M {
  Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -nivel, polygonOffsetUnits: -nivel * 4 });
  return material;
}

// Gerador pseudoaleatório com semente fixa: a maquete sai igual em toda execução.
export function aleatorio(semente: number): () => number {
  let s = semente >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let anisotropia = 1;
// O renderer informa a anisotropia máxima: nitidez das texturas vistas de lado, de longe.
export const definirAnisotropia = (v: number): void => { anisotropia = v; };

// Textura repetida desenhada num canvas. `nitida` mantém os pixels duros (zebra, quadriculado);
// sem ela a textura é suavizada (granulado do asfalto e da brita).
export function textura(largura: number, altura: number, desenhar: (ctx: CanvasRenderingContext2D) => void, nitida = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = largura;
  c.height = altura;
  desenhar(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (nitida) t.magFilter = THREE.NearestFilter;
  t.anisotropy = anisotropia;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Faixa fechada entre os deslocamentos dEsq e dDir da linha central. `usar(i)` escolhe quais
// segmentos entram (zebras só nas curvas). A textura se repete a cada `passoU` metros.
export function faixa(
  pista: Pista, dEsq: number, dDir: number, altura: number, material: THREE.Material,
  passoU = 1, usar: (segmento: number) => boolean = () => true,
): THREE.Mesh {
  const esq = deslocarLinha(pista, dEsq);
  const dir = deslocarLinha(pista, dDir);
  const n = pista.pontos.length;
  const pos: number[] = [];
  const uv: number[] = [];
  const ind: number[] = [];
  for (let i = 0; i <= n; i++) {
    const k = i % n; // o último par repete o primeiro, para a textura fechar a volta sem emenda
    const u = pista.acumulado[i] / passoU;
    pos.push(...ponto(esq[k], altura).toArray(), ...ponto(dir[k], altura).toArray());
    uv.push(u, 1, u, 0);
    if (i < n && usar(i)) ind.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(ind);
  const malha = new THREE.Mesh(g, material);
  malha.receiveShadow = true;
  return malha;
}

// Muro contínuo a `d` metros da linha central: face voltada para a pista, topo e face de trás.
export function muro(pista: Pista, d: number, material: THREE.Material): THREE.Mesh {
  const lado = Math.sign(d);
  const frente = deslocarLinha(pista, d);
  const tras = deslocarLinha(pista, d + lado * 0.6);
  const n = frente.length;
  const pos: number[] = [];
  const uv: number[] = [];
  // Quadrilátero a-b-c-e com coordenadas de textura em metros/2 (a textura de concreto repete a cada 2 m).
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, e: THREE.Vector3, u0: number, u1: number, v0: number, v1: number) => {
    pos.push(...a.toArray(), ...b.toArray(), ...c.toArray(), ...a.toArray(), ...c.toArray(), ...e.toArray());
    uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const f0 = ponto(frente[i]); const f1 = ponto(frente[j]);
    const t0 = ponto(tras[i]); const t1 = ponto(tras[j]);
    const alto = (v: THREE.Vector3) => v.clone().setY(ALTURA_MURO);
    const [u0, u1] = [pista.acumulado[i] / 2, pista.acumulado[i + 1] / 2];
    quad(f0, f1, alto(f1), alto(f0), u0, u1, 0, ALTURA_MURO / 2);
    quad(alto(f0), alto(f1), alto(t1), alto(t0), u0, u1, 0, 0.3);
    quad(t1, t0, alto(t0), alto(t1), u1, u0, 0, ALTURA_MURO / 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// Curvatura em cada vértice: ângulo entre os segmentos vizinhos (rad). Zebra onde a pista vira.
export function curvas(pista: Pista, limiar = 0.07): (segmento: number) => boolean {
  const { pontos } = pista;
  const n = pontos.length;
  const vira = pontos.map((p, i) => {
    const a = pontos[(i - 1 + n) % n];
    const b = pontos[(i + 1) % n];
    const t1 = Math.atan2(p[1] - a[1], p[0] - a[0]);
    const t2 = Math.atan2(b[1] - p[1], b[0] - p[0]);
    return Math.abs(Math.atan2(Math.sin(t2 - t1), Math.cos(t2 - t1))) > limiar;
  });
  return (i: number) => vira[i] || vira[(i + 1) % n];
}

// Ponto e tangente a `s` metros da largada, ao longo da linha central.
export function pontoEm(pista: Pista, s: number): { p: Vec2; tan: Vec2 } {
  const { pontos, acumulado, comprimento } = pista;
  s = ((s % comprimento) + comprimento) % comprimento;
  let i = 0;
  while (acumulado[i + 1] < s) i++;
  const a = pontos[i];
  const b = pontos[(i + 1) % pontos.length];
  const t = (s - acumulado[i]) / (acumulado[i + 1] - acumulado[i]);
  const tan: Vec2 = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(tan[0], tan[1]);
  return { p: [a[0] + tan[0] * t, a[1] + tan[1] * t], tan: [tan[0] / len, tan[1] / len] };
}

// Granulado: tons de branco a cinza claro, multiplicados pela cor do material (asfalto, brita).
// `contraste` é a variação máxima de brilho; `trilhos` desenha faixas mais escuras ao longo da pista
// (a borracha deixada na trajetória dos carros).
export function granulado(semente: number, contraste: number, trilhos = false): THREE.CanvasTexture {
  const sorteio = aleatorio(semente);
  return textura(128, 64, (c) => {
    const img = c.createImageData(128, 64);
    for (let i = 0; i < 128 * 64; i++) {
      const y = Math.floor(i / 128);
      const trilho = trilhos && (Math.abs(y - 22) < 5 || Math.abs(y - 42) < 5) ? 0.93 : 1;
      const v = Math.round(255 * (1 - sorteio() * contraste) * trilho);
      img.data.set([v, v, v, 255], i * 4);
    }
    c.putImageData(img, 0, 0);
  }, false);
}

// ---------- Materiais realistas (PBR) ----------

// As texturas do Poly Haven ficam em web/realista/<nome>-cor|normal|aspereza.jpg (ver CREDITOS.md).
// Cada material recebe a sua cópia (com a repetição dele); quando a imagem chega, todas as cópias são avisadas.
const carregador = new THREE.TextureLoader();
const copias = new Map<string, { carregada: boolean; lista: THREE.Texture[]; original: THREE.Texture; pronta: Promise<void> }>();
function mapa(arquivo: string, cores: boolean, repetir: [number, number]): THREE.Texture {
  let item = copias.get(arquivo);
  if (!item) {
    const novo = { carregada: false, lista: [] as THREE.Texture[], original: new THREE.Texture(), pronta: Promise.resolve() };
    novo.pronta = new Promise((pronto) => {
      novo.original = carregador.load(`web/realista/${arquivo}`, () => {
        novo.carregada = true;
        for (const c of novo.lista) c.needsUpdate = true;
        pronto();
      }, undefined, () => pronto()); // se uma textura falhar, o carregamento segue (o material fica sem ela)
    });
    copias.set(arquivo, novo);
    item = novo;
  }
  const t = item.original.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = anisotropia;
  if (cores) t.colorSpace = THREE.SRGBColorSpace; // só a cor é sRGB; normal e aspereza são dados lineares
  t.repeat.set(...repetir);
  if (item.carregada) t.needsUpdate = true;
  item.lista.push(t);
  return t;
}

// Resolve quando todas as texturas pedidas até agora chegaram (ou falharam).
export const texturasCarregadas = (): Promise<unknown> => Promise.all([...copias.values()].map((i) => i.pronta));

// Material físico com os três mapas de uma textura. `repetir` ajusta quantas vezes a textura cabe numa
// unidade de UV (as faixas da pista usam UV em metros/largura; o terreno, em fração do tamanho).
export function pbr(nome: string, repetir: [number, number] = [1, 1], extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: mapa(`${nome}-cor.jpg`, true, repetir),
    normalMap: mapa(`${nome}-normal.jpg`, false, repetir),
    roughnessMap: mapa(`${nome}-aspereza.jpg`, false, repetir),
    ...extra,
  });
}

// Quebra a repetição de uma textura ladrilhada (técnica de "variação de textura" de Inigo Quilez).
// Um ruído suave, de baixa frequência, escolhe em cada região um deslocamento diferente para ler o ladrilho;
// entre duas regiões as duas leituras se misturam. Assim o mesmo pedaço nunca se repete em grade.
// Vale para os três mapas (cor, normal e aspereza), que usam o mesmo UV. Um segundo ruído, mais largo,
// clareia e escurece o gramado em manchas grandes, como grama de alturas e umidades diferentes.
export function semRepeticao<M extends THREE.MeshStandardMaterial>(material: M): M {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        float ruidoValor(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
          float b = fract(sin(dot(i + vec2(1, 0), vec2(127.1, 311.7))) * 43758.5453);
          float c = fract(sin(dot(i + vec2(0, 1), vec2(127.1, 311.7))) * 43758.5453);
          float d = fract(sin(dot(i + vec2(1, 1), vec2(127.1, 311.7))) * 43758.5453);
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        vec4 lerVariado(sampler2D t, vec2 uv) {
          float l = ruidoValor(uv * 1.1) * 8.0; // regiões menores que um ladrilho: a grade some
          float ia = floor(l), f = fract(l);
          vec2 dx = dFdx(uv), dy = dFdy(uv); // derivadas do UV contínuo: mipmap certo, sem costura
          vec4 a = textureGrad(t, uv + sin(vec2(3.0, 7.0) * ia), dx, dy);
          vec4 b = textureGrad(t, uv + sin(vec2(3.0, 7.0) * (ia + 1.0)), dx, dy);
          return mix(a, b, smoothstep(0.2, 0.8, f));
        }`)
      // os trechos do Three.js chegam como #include: abre cada um e troca só a leitura da textura
      .replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment
        // As manchas se desfazem com a distância da câmera (150 → 700 m): de longe a textura já virou uma cor
        // quase lisa e só sobravam as manchas, que pareciam uma textura borrada de baixa resolução.
        .replace('texture2D( map, vMapUv )', 'lerVariado( map, vMapUv ) * vec4(vec3(mix(0.72 + 0.5 * ruidoValor(vMapUv * 0.09), 0.97, smoothstep(150.0, 700.0, length(vViewPosition)))), 1.0)'))
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps
        .replaceAll('texture2D( normalMap, vNormalMapUv )', 'lerVariado( normalMap, vNormalMapUv )'))
      .replace('#include <roughnessmap_fragment>', THREE.ShaderChunk.roughnessmap_fragment
        .replace('texture2D( roughnessMap, vRoughnessMapUv )', 'lerVariado( roughnessMap, vRoughnessMapUv )'));
  };
  material.customProgramCacheKey = () => 'semRepeticao';
  return material;
}
