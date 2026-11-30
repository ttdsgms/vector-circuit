// Pós-processamento, cada efeito ligado pelas opções gráficas:
//  1. Oclusão de ambiente (GTAO): sombra de contato nos cantos, sob o carro, ao pé dos muros e árvores.
//  2. Bloom sutil: só as altas luzes (reflexos do sol na pintura) ganham um halo leve.
//  3. Antisserrilhado por multiamostragem (MSAA) só no desenho da cena.
// A saída aplica o mapeamento de tons do renderer. (A vinheta saiu: o VignetteShader do Three.js
// mistura a borda com cinza, o que clareava os cantos em vez de escurecer.)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';

// A oclusão é medida em metros, então o raio muda com a distância da câmera.
export type ModoPos = 'corrida' | 'menu';
const MODOS: Record<ModoPos, { raioAO: number; intensidadeAO: number }> = {
  corrida: { raioAO: 3, intensidadeAO: 1 },
  menu: { raioAO: 16, intensidadeAO: 0.8 },
};

export interface EfeitosPos { oclusao: boolean; brilho: boolean; antisserrilhado: boolean }

export interface PosProcesso {
  redimensionar: (W: number, H: number) => void;
  desenhar: (modo: ModoPos, efeitos: EfeitosPos, cena: THREE.Scene, camera: THREE.PerspectiveCamera) => void;
}

// Desenha a cena num alvo com MSAA 4× e copia o resultado (já resolvido) para o buffer do composer.
// Assim só a cena paga a multiamostragem; os efeitos de tela cheia rodam em buffers simples
// (com MSAA em todos os buffers, cada efeito custava 4× mais e o modo alto caía para ~20 FPS).
class PassoCena extends Pass {
  msaa = true;
  cena = new THREE.Scene();
  camera: THREE.Camera = new THREE.PerspectiveCamera();
  private alvo = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType });
  private copia = new FullScreenQuad(new THREE.ShaderMaterial({ ...CopyShader, uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms) }));
  constructor() {
    super();
    this.needsSwap = false;
  }
  setSize(w: number, h: number) { this.alvo.setSize(w, h); }
  render(renderer: THREE.WebGLRenderer, _escrita: THREE.WebGLRenderTarget, leitura: THREE.WebGLRenderTarget) {
    renderer.setRenderTarget(this.msaa ? this.alvo : leitura);
    renderer.clear();
    renderer.render(this.cena, this.camera);
    if (!this.msaa) return;
    (this.copia.material as THREE.ShaderMaterial).uniforms.tDiffuse.value = this.alvo.texture;
    renderer.setRenderTarget(leitura);
    this.copia.render(renderer);
  }
}

// Um pós-processamento por renderizador, para todas as pistas: a cena e a câmera chegam a cada quadro.
export function criarPosProcesso(renderer: THREE.WebGLRenderer): PosProcesso {
  // Buffers em ponto flutuante: mantêm a faixa de luz alta para o bloom.
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
  const passoCena = new PassoCena();
  composer.addPass(passoCena);
  const ao = new GTAOPass(passoCena.cena, passoCena.camera, 1, 1);
  // A oclusão é uma sombra macia e já passa por um filtro (denoise): calculada com metade da largura e da altura
  // (¼ dos pixels) fica igual a olho nu, e é misturada na imagem em resolução cheia.
  const tamanhoAO = ao.setSize.bind(ao);
  ao.setSize = (w: number, h: number) => tamanhoAO(Math.ceil(w / 2), Math.ceil(h / 2));
  composer.addPass(ao);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.15, 0.4, 2.5); // força, raio, limiar (luz linear antes do tom)
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let modoAtual: ModoPos | null = null;

  function redimensionar(W: number, H: number) {
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(W, H);
    modoAtual = null;
  }

  function aplicar(modo: ModoPos, efeitos: EfeitosPos) {
    ao.enabled = efeitos.oclusao;
    bloom.enabled = efeitos.brilho;
    passoCena.msaa = efeitos.antisserrilhado;
    if (modo === modoAtual) return;
    modoAtual = modo;
    const m = MODOS[modo];
    ao.updateGtaoMaterial({ radius: m.raioAO, distanceExponent: 1.5, thickness: m.raioAO, scale: 1.2, samples: 8 });
    ao.blendIntensity = m.intensidadeAO;
  }

  function desenhar(modo: ModoPos, efeitos: EfeitosPos, cena: THREE.Scene, camera: THREE.PerspectiveCamera) {
    passoCena.cena = ao.scene = cena;
    passoCena.camera = ao.camera = camera;
    aplicar(modo, efeitos);
    composer.render();
  }

  return { redimensionar, desenhar };
}
