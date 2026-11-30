// O carro low poly e o vetor velocidade.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { COR } from './estilo/tokens.ts';
import { cor, fosco } from './cena-util.ts';

const RAIO_RODA = 0.4;

// Carro de corrida low poly, como uma miniatura de resina pintada: facetas planas e verniz brilhante
// na pintura (cobalto no jogador, a cor de cada robô nos adversários). Frente em +x.
// As rodas ficam em `carro.userData.rodas` para girarem.
// robo: o modelo realista só aparece de perto; de longe fica o carro simples (LOD), para os adversários
// não multiplicarem o custo do modelo de ~150 mil triângulos.
export function criarCarro(corPintura: string = COR.cobalto, robo = false): THREE.Group {
  const carro = new THREE.Group();
  const simples = new THREE.Group();
  carro.add(simples);
  const pintura = new THREE.MeshPhysicalMaterial({
    color: cor(corPintura), roughness: 0.42, clearcoat: 0.9, clearcoatRoughness: 0.18, flatShading: true,
  });
  const branco = new THREE.MeshPhysicalMaterial({ color: cor(COR.brancoZebra), roughness: 0.5, clearcoat: 0.5, flatShading: true });
  const escuro = fosco(COR.grafite);
  const peca = (geometria: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometria, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    simples.add(m);
    return m;
  };

  // Monocoque: perfil lateral extrudado.
  const perfil = new THREE.Shape();
  [[-2.2, 0.22], [1.1, 0.22], [1.25, 0.5], [0.3, 0.68], [-0.35, 1.02], [-1.25, 0.98], [-2.2, 0.72]]
    .forEach(([x, y], i) => (i ? perfil.lineTo(x, y) : perfil.moveTo(x, y)));
  const corpo = new THREE.ExtrudeGeometry(perfil, { depth: 0.86, bevelEnabled: false });
  corpo.translate(0, 0, -0.43);
  peca(corpo, pintura);

  // Bico: pirâmide de quatro faces saindo do monocoque até a asa dianteira.
  const bico = new THREE.ConeGeometry(0.42, 1.5, 4, 1);
  bico.rotateZ(-Math.PI / 2).rotateX(Math.PI / 4).scale(1, 0.55, 1);
  peca(bico, pintura, 1.95, 0.36, 0);

  // Sidepods, tampa do motor e entrada de ar.
  peca(new THREE.BoxGeometry(1.7, 0.42, 0.42), pintura, -0.55, 0.45, 0.62);
  peca(new THREE.BoxGeometry(1.7, 0.42, 0.42), pintura, -0.55, 0.45, -0.62);
  peca(new THREE.CylinderGeometry(0.16, 0.26, 0.55, 4).rotateZ(Math.PI / 2).rotateX(Math.PI / 4), escuro, -0.55, 1.1, 0);

  // Cockpit: capacete e halo.
  peca(new THREE.IcosahedronGeometry(0.21, 0), branco, -0.05, 0.92, 0);
  const halo = new THREE.TorusGeometry(0.36, 0.04, 3, 8, Math.PI);
  halo.rotateZ(-Math.PI / 2).rotateY(Math.PI / 2);
  peca(halo, escuro, 0.05, 0.98, 0);

  // Asas com placas laterais.
  peca(new THREE.BoxGeometry(0.55, 0.07, 2.1), branco, 2.55, 0.2, 0);
  peca(new THREE.BoxGeometry(0.62, 0.3, 0.05), escuro, 2.55, 0.3, 1.05);
  peca(new THREE.BoxGeometry(0.62, 0.3, 0.05), escuro, 2.55, 0.3, -1.05);
  peca(new THREE.BoxGeometry(0.62, 0.09, 1.85), branco, -2.15, 1.32, 0);
  peca(new THREE.BoxGeometry(0.4, 0.07, 1.85), branco, -2.0, 1.48, 0);
  peca(new THREE.BoxGeometry(0.75, 0.62, 0.05), escuro, -2.12, 1.1, 0.93);
  peca(new THREE.BoxGeometry(0.75, 0.62, 0.05), escuro, -2.12, 1.1, -0.93);

  // Rodas: pneu de 10 faces e cubo claro, num grupo que gira em torno do eixo (z).
  const pneu = new THREE.CylinderGeometry(RAIO_RODA, RAIO_RODA, 0.4, 10).rotateX(Math.PI / 2);
  const cubo = new THREE.CylinderGeometry(0.17, 0.17, 0.42, 6).rotateX(Math.PI / 2);
  const claro = fosco(COR.concreto);
  carro.userData.rodas = [[1.5, 1.0], [1.5, -1.0], [-1.45, 1.02], [-1.45, -1.02]].map(([x, z]) => {
    const roda = new THREE.Group();
    const p = new THREE.Mesh(pneu, escuro);
    p.castShadow = true;
    roda.add(p, new THREE.Mesh(cubo, claro));
    roda.position.set(x, RAIO_RODA, z);
    simples.add(roda);
    return roda;
  });
  trocarPeloModelo(carro, simples, robo ? corPintura : null);
  return carro;
}

// Modelo realista (Sketchfab, CC-BY 4.0, ver web/realista/CREDITOS.md), sem as marcas reais nas texturas.
// Carregado uma vez e clonado para cada carro (os clones dividem geometria e texturas).
// Enquanto carrega (ou se falhar), fica o carro simples. O modelo é escalado para o mesmo
// comprimento dele, então câmera, vetor e colisão não mudam.
// shortcut: o modelo tem as quatro rodas numa malha só, então não giram; separar por roda se for preciso.
let modeloBase: Promise<THREE.Group> | null = null;
function carregarModelo(referencia: THREE.Object3D): Promise<THREE.Group> {
  modeloBase ??= new GLTFLoader().loadAsync('web/realista/carro/carro.gltf').then((gltf) => {
    const modelo = gltf.scene;
    modelo.rotation.y = Math.PI / 2; // o modelo aponta para −z; o jogo usa a frente em +x
    const antes = new THREE.Box3().setFromObject(referencia);
    const caixa = new THREE.Box3().setFromObject(modelo);
    modelo.scale.setScalar((antes.max.x - antes.min.x) / (caixa.max.x - caixa.min.x));
    caixa.setFromObject(modelo);
    modelo.position.set(-(caixa.min.x + caixa.max.x) / 2, -caixa.min.y, -(caixa.min.z + caixa.max.z) / 2);
    modelo.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      if ((o.material as THREE.Material).name === 'gm_cadillac_decals') o.visible = false; // decalques de patrocínio (já apagados)
    });
    const base = new THREE.Group();
    base.add(modelo);
    return base;
  });
  return modeloBase;
}

// Resolve quando o modelo realista chegou e já foi posto nos carros criados (ou falhou: ficam os simples).
// O .then de cada carro foi registrado antes, então já rodou quando este resolve.
export const modeloCarregado = (): Promise<unknown> => (modeloBase ?? Promise.resolve()).then(() => undefined, () => undefined);

// tinta: cor sólida da carroceria dos robôs (no jogador fica a pintura original).
function trocarPeloModelo(carro: THREE.Group, simples: THREE.Group, tinta: string | null): void {
  carregarModelo(simples).then((base) => {
    const modelo = base.clone(true);
    if (tinta) {
      modelo.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || (o.material as THREE.Material).name !== 'gm_cadillac_paint') return;
        const material = (o.material as THREE.MeshStandardMaterial).clone();
        material.map = null; // a pintura original é quase toda preta: sem ela, a carroceria fica na cor sólida do robô
        material.color.set(tinta);
        o.material = material;
      });
      const lod = new THREE.LOD();
      carro.remove(simples);
      lod.addLevel(modelo, 0);
      lod.addLevel(simples, 70); // m da câmera
      carro.add(lod);
    } else {
      simples.visible = false;
      carro.add(modelo);
    }
  }).catch((erro) => console.warn('Carro realista não carregou; usando o simples.', erro));
}

// Gira as rodas pela distância percorrida: ângulo = Δs / r (rolamento sem deslizar).
export function girarRodas(carro: THREE.Group, deslocamento: number): void {
  for (const roda of carro.userData.rodas as THREE.Group[]) roda.rotation.z -= deslocamento / RAIO_RODA;
}

// O vetor velocidade: haste e ponta piramidal laranja, saindo da frente do carro.
export function criarVetor(): { vetor: THREE.Group; haste: THREE.Mesh; ponta: THREE.Mesh } {
  const material = fosco(COR.laranja, { emissive: cor(COR.laranja), emissiveIntensity: 0.3 });
  const haste = new THREE.Mesh(new THREE.BoxGeometry(1, 0.22, 0.45).translate(0.5, 0, 0), material);
  const ponta = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.4, 4).rotateZ(-Math.PI / 2).rotateX(Math.PI / 4).translate(1.2, 0, 0), material);
  haste.castShadow = ponta.castShadow = true;
  const vetor = new THREE.Group();
  vetor.add(haste, ponta);
  return { vetor, haste, ponta };
}
