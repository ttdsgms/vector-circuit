// Cena 3D com Three.js: Interlagos realista (materiais PBR, céu HDRI, sombras e pós-processamento). O motor continua 2D no plano (x, y) em metros;
// aqui o plano vira o chão do Three.js: (x, y) → (x, altura, −y).
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { COR } from './estilo/tokens.ts';
import { ponto, cor, sobrepor, textura, faixa, muro, curvas, pbr, semRepeticao, definirAnisotropia, texturasCarregadas } from './cena-util.ts';
import {
  criarTerreno, criarArvores, criarBoxes, criarPortico, criarBrita, criarPneus, ladoDaArquibancada, RETA,
} from './cenario.ts';
import { escolherTrechos, criarArquibancadas, criarPlacas, ocupado } from './arquibancadas.ts';
import { criarCarro, criarVetor, girarRodas, modeloCarregado } from './carro3d.ts';
import { criarPosProcesso } from './posprocesso.ts';
import type { PosProcesso } from './posprocesso.ts';
import type { Pista } from '../engine/game/track.ts';
import type { Carro } from '../engine/physics/car.ts';
import type { Vec2 } from '../engine/math/vec2.ts';
import type { Graficos, ModoCamera, NivelSombra } from './tipos.ts';

const INCLINACAO = (42 * Math.PI) / 180; // câmera de corrida: 42° fora da vertical (fixa ao sul do carro, ou atrás dele se girar)
const ESCALA_VETOR = 0.5; // metros de seta por m/s: 75 m/s (270 km/h) → 37,5 m
const DIRECAO_SOL = new THREE.Vector3(-90, 120, 70).normalize(); // sol de fim de tarde vindo de sudoeste: sombras longas
const NEBLINA = '#c3d0dc'; // névoa atmosférica no horizonte, no tom do céu HDRI
const MAX_PARTICULAS = 180;

// Onde o HUD deve escrever a velocidade: ponta do vetor e carro em pixels de tela.
export interface PontaNaTela {
  x: number;
  y: number;
  carro: { x: number; y: number };
  visivel: boolean;
}

export interface OpcoesQuadro {
  camera: ModoCamera; // fixa, gira (alta, atrás do carro) ou perseguicao (baixa, logo atrás)
  graficos: Graficos; // opções gráficas do jogador
  foraDaPista: boolean; // levanta poeira
  batidas: number; // contador de batidas: quando aumenta, solta lascas de concreto
  robos: { carro: Carro; cor: string }[]; // adversários (vazio contra o relógio)
  seta: boolean; // mostra a seta laranja do vetor velocidade
}

export interface Cena3D {
  redimensionar: (W: number, H: number) => void;
  desenhar: (estado: Carro, alturaCamera: number, opcoes: OpcoesQuadro) => PontaNaTela;
  desenharOrbita: (estado: Carro, t: number, reduzido: boolean, graficos: Graficos) => void;
  // Espera texturas, céu e carro, envia as texturas para a GPU e compila os shaders sem travar a página.
  preparar: (graficos: Graficos) => Promise<void>;
  // Para o medidor de desempenho: resolução do 3D em uso (já com a dinâmica) e o custo do último quadro.
  estatisticas: () => { resolucao: number; triangulos: number; chamadas: number };
}

// Um renderizador (contexto WebGL), um pós-processamento e um céu por canvas, divididos entre as pistas.
// Assim os shaders já compilados e as texturas já enviadas para a GPU servem para todas: trocar de pista
// não refaz nada disso (antes, cada troca criava um renderizador novo e o jogo travava ~3 s).
interface Renderizador { renderer: THREE.WebGLRenderer; pos: PosProcesso; ceu: Promise<{ fundo: THREE.Texture; ambiente: THREE.Texture } | null> }
const renderizadores = new WeakMap<HTMLCanvasElement, Renderizador>();
function renderizadorDe(canvas: HTMLCanvasElement): Renderizador {
  const existente = renderizadores.get(canvas);
  if (existente) return existente;
  // Sem MSAA no quadro da tela: o antisserrilhado, quando ligado, é feito no alvo do pós-processamento.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.info.autoReset = false; // zerado uma vez por quadro em renderizar(), não a cada passo
  definirAnisotropia(Math.min(8, renderer.capabilities.getMaxAnisotropy())); // 8×: igual a olho nu, metade das leituras do 16×
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; // curva de cinema com contraste e cor (o AgX deixava a cena acinzentada)
  renderer.toneMappingExposure = 0.85;
  // Céu real (HDRI do Poly Haven): fundo visível no menu e luz ambiente/reflexos em todos os materiais PBR.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const ceu = new HDRLoader().loadAsync('web/realista/ceu.hdr').then((hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    return { fundo: hdr as THREE.Texture, ambiente: pmrem.fromEquirectangular(hdr).texture };
  }).catch((erro) => { console.warn('Céu HDRI não carregou; fica a cor da névoa.', erro); return null; });
  const novo = { renderer, pos: criarPosProcesso(renderer), ceu };
  renderizadores.set(canvas, novo);
  return novo;
}

// Partículas low poly (poeira da grama e lascas das batidas), num único InstancedMesh.
function criarParticulas() {
  const malha = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.35), new THREE.MeshStandardMaterial({ roughness: 1 }), MAX_PARTICULAS);
  malha.castShadow = true;
  malha.frustumCulled = false;
  type Particula = { p: THREE.Vector3; v: THREE.Vector3; vida: number; total: number; gravidade: number };
  const lista: (Particula | null)[] = Array(MAX_PARTICULAS).fill(null);
  const m = new THREE.Matrix4();
  const escondida = new THREE.Matrix4().makeScale(0, 0, 0);
  const giro = new THREE.Quaternion();
  for (let i = 0; i < MAX_PARTICULAS; i++) malha.setMatrixAt(i, escondida);
  let proxima = 0;

  function emitir(origem: THREE.Vector3, velocidade: THREE.Vector3, corHex: string, vida: number, gravidade: number) {
    const i = proxima;
    proxima = (proxima + 1) % MAX_PARTICULAS;
    lista[i] = { p: origem.clone(), v: velocidade, vida, total: vida, gravidade };
    malha.setColorAt(i, cor(corHex).multiplyScalar(0.85 + Math.random() * 0.25));
    if (malha.instanceColor) malha.instanceColor.needsUpdate = true;
  }

  function atualizar(dt: number) {
    lista.forEach((q, i) => {
      if (!q) return;
      q.vida -= dt;
      if (q.vida <= 0) {
        lista[i] = null;
        malha.setMatrixAt(i, escondida);
        return;
      }
      q.v.y -= q.gravidade * dt;
      q.v.multiplyScalar(Math.exp(-1.5 * dt)); // arrasto do ar
      q.p.addScaledVector(q.v, dt);
      if (q.p.y < 0.1) { q.p.y = 0.1; q.v.y = Math.abs(q.v.y) * 0.3; }
      const s = (q.vida / q.total) * 1.2;
      giro.setFromEuler(new THREE.Euler(q.vida * 5, q.vida * 3, 0));
      m.compose(q.p, giro, new THREE.Vector3(s, s, s));
      malha.setMatrixAt(i, m);
    });
    malha.instanceMatrix.needsUpdate = true;
  }
  return { malha, emitir, atualizar };
}

// coresRobos: os carros dos adversários já nascem na cena (escondidos fora da corrida), para os shaders
// deles serem compilados no carregamento e não na largada.
export function criarCena3D(canvas: HTMLCanvasElement, pista: Pista, coresRobos: string[] = []): Cena3D {
  const { renderer, pos, ceu } = renderizadorDe(canvas);
  const cena = new THREE.Scene();
  cena.background = cor(NEBLINA);
  const neblina = new THREE.Fog(cor(NEBLINA), 300, 1800);
  cena.fog = neblina;
  let fundoCorrida: THREE.Texture | THREE.Color = cor(NEBLINA);
  const ceuPronto = ceu.then((c) => {
    if (!c) return;
    cena.environment = c.ambiente;
    fundoCorrida = c.fundo;
  });
  // Céu do menu: degradê do azul no alto até a cor da névoa no horizonte. A câmera do menu vê só ~40° do céu,
  // e o HDRI de 2K esticado nesse pedaço ficava borrado; o degradê não tem resolução e emenda na névoa.
  const ceuMenu = textura(1, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512); // equirretangular: y = 0 é o zênite, 256 o horizonte
    g.addColorStop(0, '#7f9fc4');
    g.addColorStop(0.3, '#9fb9d4');
    g.addColorStop(0.47, NEBLINA);
    g.addColorStop(1, NEBLINA);
    c.fillStyle = g;
    c.fillRect(0, 0, 1, 512);
  }, false);
  ceuMenu.mapping = THREE.EquirectangularReflectionMapping;
  ceuMenu.colorSpace = THREE.SRGBColorSpace;
  cena.environmentIntensity = 0.8;
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 5000);

  // Terreno com relevo em volta da pista e um chão de grama que segue até o horizonte, sob a névoa.
  const xs = pista.pontos.map((p) => p[0]);
  const ys = pista.pontos.map((p) => p[1]);
  const centro: Vec2 = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const extensao = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const lado = Math.ceil((extensao + 360) / 16) * 16;
  const horizonte = new THREE.Mesh(new THREE.PlaneGeometry(lado * 12, lado * 12), semRepeticao(pbr('grama', [lado * 2, lado * 2], { color: new THREE.Color(0.58, 0.88, 0.39) })));
  horizonte.rotation.x = -Math.PI / 2;
  horizonte.position.copy(ponto(centro, -0.3)); // abaixo do terreno (que desce a −0,02 m na borda)
  horizonte.receiveShadow = true;
  cena.add(horizonte, criarTerreno(pista, centro, lado));

  // Pista: zebras nas curvas, asfalto com granulado e marcas de borracha, linhas de borda e muros.
  const meia = pista.largura / 2;
  const zebra = sobrepor(new THREE.MeshStandardMaterial({
    map: textura(2, 1, (c) => { c.fillStyle = COR.laranja; c.fillRect(0, 0, 1, 1); c.fillStyle = COR.brancoZebra; c.fillRect(1, 0, 1, 1); }),
    roughness: 0.55, // tinta de zebra: mais lisa que o asfalto
  }), 1);
  const naCurva = curvas(pista);
  cena.add(faixa(pista, meia + 1.6, meia - 0.2, 0.03, zebra, 4, naCurva));
  cena.add(faixa(pista, -meia + 0.2, -meia - 1.6, 0.03, zebra, 4, naCurva));
  cena.add(faixa(pista, meia, -meia, 0.04, sobrepor(pbr('asfalto'), 2), pista.largura)); // UV em larguras: textura quadrada de 12 × 12 m
  const linha = sobrepor(new THREE.MeshStandardMaterial({ color: cor(COR.brancoZebra), roughness: 0.5 }), 3);
  cena.add(faixa(pista, meia - 0.3, meia - 0.55, 0.05, linha), faixa(pista, -meia + 0.55, -meia + 0.3, 0.05, linha));
  const concreto = pbr('concreto', [1, 1], { color: cor('#e6e6e2') });
  cena.add(muro(pista, pista.muro, concreto), muro(pista, -pista.muro, concreto));

  // Linha de chegada quadriculada, atravessando a pista no checkpoint 0.
  const cp0 = pista.checkpoints[0];
  const xadrez = textura(pista.largura, 2, (c) => {
    for (let i = 0; i < pista.largura; i++) for (let j = 0; j < 2; j++) {
      c.fillStyle = (i + j) % 2 ? COR.grafite : COR.brancoZebra;
      c.fillRect(i, j, 1, 1);
    }
  });
  const chegada = new THREE.Mesh(new THREE.PlaneGeometry(pista.largura, 2), sobrepor(new THREE.MeshStandardMaterial({ map: xadrez, roughness: 0.5 }), 4));
  chegada.rotation.order = 'YXZ';
  chegada.rotation.set(-Math.PI / 2, pista.largada.angulo + Math.PI / 2, 0);
  chegada.position.copy(ponto(cp0.centro, 0.06));
  chegada.receiveShadow = true;

  // Cenário de Interlagos: arquibancada de um lado da reta, boxes do outro, pórtico, brita e pneus nas curvas.
  const ladoArquibancada = ladoDaArquibancada(pista);
  const trechos = escolherTrechos(pista, ladoArquibancada);
  const boxes = { s0: RETA.inicio, s1: RETA.fim, lado: -ladoArquibancada, fundo: pista.muro + 26 };
  const ocupados = [...trechos, boxes];
  cena.add(
    chegada, criarArvores(pista, centro, lado, (p) => !ocupado(pista, ocupados, p)), criarArquibancadas(pista, trechos), criarPlacas(pista, trechos),
    criarBoxes(pista, -ladoArquibancada), criarPortico(pista), criarBrita(pista), criarPneus(pista),
  );

  const carro = criarCarro();
  const { vetor, haste, ponta } = criarVetor();
  const particulas = criarParticulas();
  cena.add(carro, vetor, particulas.malha);
  const carrosRobos = coresRobos.map((c) => criarCarro(c, true));
  if (carrosRobos.length) cena.add(...carrosRobos);

  function posicionarRobos(robos: OpcoesQuadro['robos']) {
    robos.forEach((r, i) => {
      if (!carrosRobos[i]) cena.add(carrosRobos[i] = criarCarro(r.cor, true));
      carrosRobos[i].position.copy(ponto(r.carro.posicao));
      carrosRobos[i].rotation.y = r.carro.angulo;
    });
    carrosRobos.forEach((c, i) => { c.visible = i < robos.length; });
  }

  // Luz: o céu HDRI dá a luz ambiente e os reflexos; o sol direto (quente, de fim de tarde) dá as sombras.
  const sol = new THREE.DirectionalLight(0xffe6c8, 3.2);
  sol.castShadow = true;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.3;
  cena.add(sol, sol.target);

  // Mapa de sombras por nível: tamanho (px) e raio do filtro (borda macia).
  const SOMBRAS: Record<Exclude<NivelSombra, 'desligadas'>, { tamanho: number; raio: number }> = {
    baixas: { tamanho: 1024, raio: 1 }, medias: { tamanho: 2048, raio: 2 }, altas: { tamanho: 4096, raio: 3 },
  };
  let graficosAtuais = '';
  let resolucaoAtual = 0;
  let largura = 1;
  let altura = 1;

  // Resolução dinâmica (como nos consoles): a cada segundo compara o FPS com o alvo. Abaixo dele, o 3D
  // perde 10% de resolução (até metade da escolhida); bem acima (+30%, folga para não oscilar), recupera.
  let escala = 1;
  let quadrosNaJanela = 0;
  let inicioJanela = performance.now();
  function ajustarEscala(g: Graficos) {
    if (!g.fpsAlvo) { escala = 1; return; }
    quadrosNaJanela++;
    const agora = performance.now();
    const passou = agora - inicioJanela;
    if (passou < 1000) return;
    const fps = (quadrosNaJanela * 1000) / passou;
    quadrosNaJanela = 0;
    inicioJanela = agora;
    if (passou > 3000) return; // aba escondida ou carregamento: não é falta de desempenho
    if (fps < g.fpsAlvo * 0.95) escala = Math.max(0.5, escala - 0.1);
    else if (fps > g.fpsAlvo * 1.3) escala = Math.min(1, escala + 0.1);
  }

  function aplicarGraficos(g: Graficos) {
    ajustarEscala(g);
    // Resolução do 3D: fração da resolução real da tela (o canvas é esticado; o HUD 2D continua nítido).
    const resolucao = g.resolucao * escala;
    if (resolucao !== resolucaoAtual) {
      resolucaoAtual = resolucao;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * resolucao);
      renderer.setSize(largura, altura, false);
      pos.redimensionar(largura, altura);
    }
    const chave = JSON.stringify(g);
    if (chave === graficosAtuais) return;
    graficosAtuais = chave;
    sol.castShadow = g.sombras !== 'desligadas'; // muda o número de luzes com sombra: o Three.js recompila os materiais
    if (g.sombras !== 'desligadas') {
      const { tamanho, raio } = SOMBRAS[g.sombras];
      sol.shadow.mapSize.set(tamanho, tamanho);
      sol.shadow.radius = raio;
      sol.shadow.map?.dispose();
      sol.shadow.map = null; // o Three.js recria o mapa com o tamanho novo
    }
  }

  const olhar = new THREE.Vector3();
  const posCamera = new THREE.Vector3();
  let primeiroQuadro = true;
  let anguloCamera = 0; // direção suavizada da câmera de perseguição
  let ultimoQuadro = performance.now();
  let posicaoAnterior: THREE.Vector3 | null = null;
  let batidasVistas = 0;

  function redimensionar(W: number, H: number) {
    largura = W;
    altura = H;
    renderer.setSize(W, H, false);
    pos.redimensionar(W, H);
    resolucaoAtual = 0; // reaplica a resolução no próximo quadro
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  }

  function posicionarCarro(estado: Carro, seta = true) {
    carro.position.copy(ponto(estado.posicao));
    carro.rotation.y = estado.angulo; // girar em y leva +x para (cos θ, 0, −sen θ) = direção do motor
    const v = estado.velocidade;
    const comprimento = Math.abs(v) * ESCALA_VETOR;
    vetor.visible = seta && comprimento > 0.6;
    const sentido = Math.sign(v) || 1;
    const dir = new THREE.Vector3(Math.cos(estado.angulo) * sentido, 0, -Math.sin(estado.angulo) * sentido);
    vetor.position.copy(carro.position).addScaledVector(dir, sentido > 0 ? 2.9 : 2.6).setY(0.45);
    vetor.rotation.y = Math.atan2(-dir.z, dir.x);
    haste.scale.x = comprimento;
    ponta.position.x = comprimento;
    return vetor.position.clone().addScaledVector(dir, comprimento + 2.4);
  }

  // A área com sombra acompanha o que a câmera mostra. O sol fica longe, acima das nuvens,
  // para que elas também projetem sombra na pista.
  let meiaSombra = 0;
  function iluminarEm(alvo: THREE.Vector3, meia: number) {
    const distancia = Math.max(800, meia * 3);
    if (meia !== meiaSombra) {
      meiaSombra = meia;
      Object.assign(sol.shadow.camera, { left: -meia, right: meia, top: meia, bottom: -meia, near: 1, far: distancia * 2 });
      sol.shadow.camera.updateProjectionMatrix();
    }
    sol.position.copy(alvo).addScaledVector(DIRECAO_SOL, distancia);
    sol.target.position.copy(alvo);
  }

  function passo(): number {
    const agora = performance.now();
    const dt = Math.min(0.1, (agora - ultimoQuadro) / 1000);
    ultimoQuadro = agora;
    return dt;
  }

  // Sem nenhum efeito, desenha direto na tela (o caminho mais barato); senão passa pelo pós-processamento.
  function renderizar(g: Graficos, modo: 'corrida' | 'menu') {
    renderer.info.reset(); // soma a cena, as sombras e todos os passos do pós-processamento do quadro
    aplicarGraficos(g);
    if (g.oclusao || g.brilho || g.antisserrilhado) pos.desenhar(modo, g, cena, camera);
    else renderer.render(cena, camera);
  }

  // Câmera de corrida: segue o carro, suavizada e olhando um pouco à frente do movimento.
  // fixa: sempre ao sul do carro; gira: no alto, atrás do carro; perseguicao: baixa e logo atrás, olhando à frente.
  function desenhar(estado: Carro, alturaCamera: number, opcoes: OpcoesQuadro): PontaNaTela {
    const dt = passo();
    const ponteira = posicionarCarro(estado, opcoes.seta);
    posicionarRobos(opcoes.robos);

    // Rodas: giram pela distância percorrida desde o último quadro (Δs = |Δp|, com o sinal da velocidade).
    if (posicaoAnterior) girarRodas(carro, posicaoAnterior.distanceTo(carro.position) * Math.sign(estado.velocidade));
    posicaoAnterior = carro.position.clone();

    // Poeira ao correr na grama e lascas de concreto a cada batida nova.
    const v = Math.abs(estado.velocidade);
    if (opcoes.foraDaPista && v > 4) {
      for (let k = 0; k < Math.min(4, v / 8); k++) {
        const atras = new THREE.Vector3(-Math.cos(estado.angulo) * 2.2, 0.3, Math.sin(estado.angulo) * 2.2);
        particulas.emitir(carro.position.clone().add(atras), new THREE.Vector3((Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3), '#9a8f78', 0.9, 2); // terra e grama
      }
    }
    if (opcoes.batidas > batidasVistas) {
      for (let k = 0; k < 24; k++) {
        particulas.emitir(carro.position.clone().setY(0.8), new THREE.Vector3((Math.random() - 0.5) * 10, 3 + Math.random() * 5, (Math.random() - 0.5) * 10), COR.concreto, 1.1, 14);
      }
    }
    batidasVistas = opcoes.batidas;
    particulas.atualizar(dt);

    const perseguicao = opcoes.camera === 'perseguicao';
    let desejada: THREE.Vector3, alvo: THREE.Vector3;
    if (perseguicao) {
      // Baixa e logo atrás: presa ao carro, só a direção é suavizada (a câmera abre um pouco nas curvas).
      // Mais rápido, ela recua um pouco: 7 m parado, 8,5 m a 270 km/h, sempre 2,4 m acima do chão.
      if (primeiroQuadro) anguloCamera = estado.angulo;
      const diferenca = Math.atan2(Math.sin(estado.angulo - anguloCamera), Math.cos(estado.angulo - anguloCamera)); // menor giro
      anguloCamera += diferenca * (1 - Math.exp(-6 * dt));
      const atras = new THREE.Vector3(Math.cos(anguloCamera), 0, -Math.sin(anguloCamera));
      const dirCarro = new THREE.Vector3(Math.cos(estado.angulo), 0, -Math.sin(estado.angulo));
      desejada = carro.position.clone().addScaledVector(atras, -(7 + 1.5 * Math.min(1, v / 75))).setY(2.4);
      alvo = carro.position.clone().addScaledVector(dirCarro, 10).setY(1);
    } else {
      alvo = carro.position.clone();
      const frente = Math.min(v * ESCALA_VETOR * 0.8, 32) * Math.sign(estado.velocidade); // acompanha o vetor
      alvo.x += Math.cos(estado.angulo) * frente;
      alvo.z -= Math.sin(estado.angulo) * frente;
      const recuo = alturaCamera * Math.tan(INCLINACAO);
      desejada = opcoes.camera === 'gira'
        ? new THREE.Vector3(alvo.x - Math.cos(estado.angulo) * recuo, alturaCamera, alvo.z + Math.sin(estado.angulo) * recuo)
        : new THREE.Vector3(alvo.x, alturaCamera, alvo.z + recuo);
    }
    if (primeiroQuadro) { posCamera.copy(desejada); olhar.copy(alvo); primeiroQuadro = false; }
    // Suavização independente da taxa de quadros: fração = 1 − e^(−k·dt).
    if (perseguicao) { posCamera.copy(desejada); olhar.copy(alvo); } // já suavizada pelo ângulo
    else { posCamera.lerp(desejada, 1 - Math.exp(-8 * dt)); olhar.lerp(alvo, 1 - Math.exp(-8 * dt)); }
    camera.position.copy(posCamera);
    camera.lookAt(olhar);
    // O campo de visão abre com a velocidade (até 270 km/h): 40°→48° do alto, 58°→72° na perseguição.
    const rapidez = Math.min(1, v / 75);
    camera.fov = perseguicao ? 58 + 14 * rapidez : 40 + 8 * rapidez;
    camera.near = perseguicao ? 0.1 : 0.5;
    camera.updateProjectionMatrix();
    neblina.near = 300;
    neblina.far = 1800;
    cena.background = fundoCorrida;
    cena.backgroundIntensity = 0.9;
    iluminarEm(olhar, perseguicao ? 80 : Math.round(THREE.MathUtils.clamp(alturaCamera * 1.6, 70, 180) / 10) * 10);
    renderizar(opcoes.graficos, 'corrida');
    const emPixels = (p: THREE.Vector3) => { const q = p.clone().project(camera); return { x: (q.x * 0.5 + 0.5) * largura, y: (-q.y * 0.5 + 0.5) * altura }; };
    return { ...emPixels(ponteira), carro: emPixels(carro.position), visivel: vetor.visible };
  }

  // Menu: a câmera orbita devagar sobre a maquete inteira (parada com movimento reduzido).
  function desenharOrbita(estado: Carro, t: number, reduzido: boolean, graficos: Graficos) {
    passo();
    posicionarCarro({ ...estado, velocidade: 0 });
    posicionarRobos([]);
    const ang = reduzido ? 0.7 : 0.7 + t * 0.05;
    const r = lado * 0.75;
    const c = ponto(centro);
    camera.position.set(c.x + Math.cos(ang) * r, lado * 0.32, c.z + Math.sin(ang) * r); // mais baixa: mostra o céu no horizonte
    camera.lookAt(c.x, 0, c.z - lado * 0.05);
    camera.fov = 40;
    camera.near = 20; // de longe, um plano próximo maior dá mais precisão de profundidade às camadas da pista
    camera.updateProjectionMatrix();
    // Névoa mais perto que na corrida: o chão distante (onde a grama, vista de lado, fica borrada) some
    // aos poucos na cor do horizonte, sem emenda com o céu.
    neblina.near = lado * 0.9;
    neblina.far = lado * 3;
    cena.background = ceuMenu;
    cena.backgroundIntensity = 1; // na mesma luz da névoa, senão o horizonte faz um degrau
    iluminarEm(c, Math.round(lado * 0.6));
    renderizar(graficos, 'menu');
    primeiroQuadro = true;
    posicaoAnterior = null;
  }

  async function preparar(graficos: Graficos) {
    aplicarGraficos(graficos); // sombras ligadas ou não mudam os shaders
    await Promise.all([ceuPronto, texturasCarregadas(), modeloCarregado()]);
    cena.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      for (const m of [o.material].flat() as THREE.Material[]) {
        for (const valor of Object.values(m)) if (valor instanceof THREE.Texture) renderer.initTexture(valor);
      }
    });
    await renderer.compileAsync(cena, camera);
  }

  const estatisticas = () => ({ resolucao: resolucaoAtual, triangulos: renderer.info.render.triangles, chamadas: renderer.info.render.calls });
  return { redimensionar, desenhar, desenharOrbita, preparar, estatisticas };
}
