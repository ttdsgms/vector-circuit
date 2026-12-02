// Jogo Web: entrada (teclado), laço principal com passo fixo e telas.
import { DefaultLoadingManager } from 'three';
import { criarPista } from '../engine/game/track.ts';
import type { DadosPista } from '../engine/game/track.ts';
import { criarCorrida, atualizarCorrida, alternarPausa, resumo, classificacao, ESTADOS } from '../engine/game/race.ts';
import type { Corrida, Resumo, Classificado } from '../engine/game/race.ts';
import { pilotar } from '../engine/game/piloto.ts';
import type { Piloto } from '../engine/game/piloto.ts';
import type { Controles } from '../engine/physics/car.ts';
import { adicionarTempo } from '../engine/game/ranking.ts';
import { criarFuncao } from '../engine/calculus/functions.ts';
import { desenharPlanta, desenharHUD, desenharMedidor, desenharMenu, desenharPausa, desenharResultado, desenharCarregamento } from './render.ts';
import type { ItemMenu, Painel, Retangulo } from './render.ts';
import { formatarTempo } from '../engine/game/ranking.ts';
import { fontesProntas } from './estilo/tokens.ts';
import { criarCena3D } from './render3d.ts';
import type { Cena3D, OpcoesQuadro } from './render3d.ts';
import { PREDEFINICOES } from './tipos.ts';
import { desenharMontagem, desenharMatrizCarro, TOTAL_ETAPAS } from './matrizes.ts';
import { montarPista } from '../engine/math/alinhamento.ts';
import type { Montagem } from '../engine/math/alinhamento.ts';
import type { Vec2 } from '../engine/math/vec2.ts';
import type { Config, Dificuldade, Graficos, Medicao, ModoCamera, NivelSombra, PistaDoMenu, Predefinicao, Rankings } from './tipos.ts';

const DT = 1 / 60; // passo fixo da física (igual na Web e no PS2)
const VOLTAS = 3;
const zoom = criarFuncao('logaritmica'); // z(v) = −0,35·ln(1 + v) + 4
const ALTURA_CAMERA = 240; // m; altura da câmera = 240 / z(v): 60 m parado, ~97 m a 270 km/h

const canvas = document.getElementById('tela') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const canvasCena = document.getElementById('cena') as HTMLCanvasElement;
let cena3d: Cena3D | null = null;
let W = 0;
let H = 0;
// O canvas 2D tem resolução de tela real (devicePixelRatio) e é desenhado em pixels CSS.
let dpr = 1;
function redimensionar(): void {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  for (const c of cenas.values()) c.redimensionar(W, H);
}
const movimentoReduzido = window.matchMedia('(prefers-reduced-motion: reduce)');

// ---------- Entrada ----------
const teclas = new Set<string>();
const ACOES = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ']);
window.addEventListener('keydown', (e) => {
  if (ACOES.has(e.key)) e.preventDefault();
  if (!teclas.has(e.key)) aoPressionar(e.key);
  teclas.add(e.key);
});
window.addEventListener('keyup', (e) => teclas.delete(e.key));
window.addEventListener('blur', () => teclas.clear());

const segurando = (...nomes: string[]): boolean => nomes.some((n) => teclas.has(n) || teclas.has(n.toUpperCase()));
// Piloto automático do jogador (?piloto e benchmark): o mesmo piloto dos robôs.
let pilotoAutomatico = false;
const pilotoDoJogador: Piloto = { ritmo: 0.9, faixa: 0, desvio: 0 };

function lerControles(): Controles {
  if ((pilotoAutomatico || benchmark) && corrida) return pilotar(corrida.pista, corrida.carro, pilotoDoJogador, corrida.robos.map((r) => r.carro));
  let direcao = 0;
  if (segurando('ArrowLeft', 'a')) direcao += 1; // anti-horário (eixo y para cima)
  if (segurando('ArrowRight', 'd')) direcao -= 1;
  return { acelerar: segurando('ArrowUp', 'w'), frear: segurando('ArrowDown', 's'), direcao };
}

// ---------- Estado da aplicação ----------
let tela: 'menu' | 'jogo' | 'resultado' | 'montagem' = 'menu';
// Tela "Montar Interlagos": etapa aberta e quando a animação dela começou (ms).
const montagem = { etapa: 0, inicio: 0, pista: -1, conta: null as Montagem | null };
let pistas: PistaDoMenu[] = [];
let selecionada = 0;
let mensagem = '';
let corrida: Corrida | null = null;
let arquivoAtual = '';
let ultimoResumo: Resumo | null = null;
let recorde = false;
let escala = 4;
let carregando = true;
let carga = { etapa: 'Lendo as pistas', fracao: 0, detalhe: '' }; // o que a tela de carregamento mostra
const cenas = new Map<PistaDoMenu, Cena3D>(); // cada pista é montada uma vez só e guardada
// Benchmark: o piloto automático faz as voltas e cada quadro da corrida (sem contagem nem pausa) entra na medida.
let benchmark: { tempos: number[] } | null = null;
let ultimoBenchmark: { fps: string; detalhe: string } | null = null; // mostrado no próprio item das configurações
// Modo de corrida: contra 3 robôs (o jogador larga em último) ou sozinho contra o relógio (vale para o ranking).
let modo: 'robos' | 'relogio' = 'robos';
let ultimaClassificacao: Classificado[] = [];
const ROBOS = [
  { nome: 'Robô Vermelho', cor: '#c8463d' },
  { nome: 'Robô Verde', cor: '#4f8f5b' },
  { nome: 'Robô Amarelo', cor: '#e0b43a' },
];
// Ritmo de cada robô (fração da velocidade-limite das curvas), do 1º do grid ao último:
// o mais lento larga na frente, então o jogador tem com quem disputar desde a largada.
const RITMOS: Record<Dificuldade, number[]> = { facil: [0.68, 0.72, 0.76], medio: [0.8, 0.85, 0.9], dificil: [0.92, 0.97, 1.02] };
const ORDEM_DIFICULDADES: Dificuldade[] = ['facil', 'medio', 'dificil'];
const NOME_DIFICULDADE: Record<Dificuldade, string> = { facil: 'fácil', medio: 'médio', dificil: 'difícil' };

// Lê um JSON salvo no navegador; se não existir ou estiver corrompido, devolve o padrão.
function lerSalvo<T>(chave: string, padrao: T): T {
  try {
    return JSON.parse(localStorage.getItem(chave) ?? 'null') ?? padrao;
  } catch {
    return padrao;
  }
}

// Configurações do jogador, salvas no navegador. camera: 'fixa' (não gira), 'gira' (alta, atrás do carro)
// ou 'perseguicao' (baixa, logo atrás do carro).
const salvo = lerSalvo<{ camera?: ModoCamera; graficos?: Partial<Graficos> | string; dificuldade?: Dificuldade; seta?: boolean; medidor?: boolean; matriz?: boolean }>('vector-circuit:config', {});
// Versões antigas salvavam só 'alta' ou 'leve': vira a predefinição correspondente.
const graficosSalvos = typeof salvo.graficos === 'string' ? PREDEFINICOES[salvo.graficos === 'leve' ? 'baixa' : 'alta'] : salvo.graficos;
let config: Config = {
  camera: salvo.camera ?? 'fixa',
  graficos: { ...PREDEFINICOES.alta, ...graficosSalvos },
  dificuldade: ORDEM_DIFICULDADES.includes(salvo.dificuldade as Dificuldade) ? salvo.dificuldade! : 'medio',
  seta: salvo.seta ?? true,
  medidor: salvo.medidor ?? false,
  matriz: salvo.matriz ?? false,
};
function salvarConfig(nova: Config): void {
  config = nova;
  localStorage.setItem('vector-circuit:config', JSON.stringify(config));
}
const ORDEM_CAMERAS: ModoCamera[] = ['fixa', 'gira', 'perseguicao'];
const NOME_CAMERA: Record<ModoCamera, string> = { fixa: 'fixa', gira: 'gira com o carro', perseguicao: 'atrás do carro' };
const DICA_CAMERA: Record<ModoCamera, string> = {
  fixa: 'Vista do alto que não gira: as setas nunca invertem.',
  gira: 'Vista do alto, atrás do carro, girando junto com ele.',
  perseguicao: 'Baixa e logo atrás do carro, como nos jogos de corrida.',
};
const NIVEIS_SOMBRA: NivelSombra[] = ['desligadas', 'baixas', 'medias', 'altas'];
const NOME_SOMBRA: Record<NivelSombra, string> = { desligadas: 'desligadas', baixas: 'baixas', medias: 'médias', altas: 'altas' };
const RESOLUCOES = [0.25, 0.33, 0.4, 0.5, 0.67, 0.75, 0.85, 1]; // os degraus baixos são para máquinas bem fracas
const PREDEFINICOES_ORDEM: Predefinicao[] = ['minima', 'baixa', 'media', 'alta'];
const NOME_PREDEFINICAO: Record<Predefinicao, string> = { minima: 'mínima', baixa: 'baixa', media: 'média', alta: 'alta' };
const predefinicaoAtual = (): Predefinicao | null =>
  PREDEFINICOES_ORDEM.find((p) => JSON.stringify(PREDEFINICOES[p]) === JSON.stringify(config.graficos)) ?? null;
const simNao = (v: boolean) => (v ? 'ligado' : 'desligado');
const mudarGraficos = (parcial: Partial<Graficos>) => salvarConfig({ ...config, graficos: { ...config.graficos, ...parcial } });

const rankings: Rankings = lerSalvo<Rankings>('vector-circuit:ranking', {});

const mensagemDe = (erro: unknown): string => (erro instanceof Error ? erro.message : String(erro));

async function carregarLista(): Promise<void> {
  try {
    const lista: { arquivo: string; nome: string; descricao: string }[] = await (await fetch('web/tracks/index.json')).json();
    pistas = await Promise.all(lista.map(async (p) => {
      const dados: DadosPista = await (await fetch(`web/tracks/${p.arquivo}`)).json();
      const pista = criarPista(dados);
      return { ...p, dados, pista, comprimento: pista.comprimento, norte: dados.norte };
    }));
  } catch (erro) {
    mensagem = `Erro ao carregar pistas: ${mensagemDe(erro)}. Rode "npm start" e abra http://localhost:8080/`;
  }
}

// A maquete da pista escolhida (no menu ela já aparece em órbita). Todas são montadas no carregamento;
// depois, trocar de pista só troca qual cena é desenhada.
function prepararCena(p: PistaDoMenu): Cena3D | null {
  let c = cenas.get(p);
  if (!c) {
    try {
      c = criarCena3D(canvasCena, p.pista, ROBOS.map((r) => r.cor));
      c.redimensionar(W, H);
      cenas.set(p, c);
    } catch (erro) {
      mensagem = `O 3D não abriu neste navegador (WebGL indisponível): ${mensagemDe(erro)}`;
      return null;
    }
  }
  cena3d = c;
  return c;
}

// Dá um quadro para a tela de carregamento aparecer antes do próximo trabalho pesado.
const respirar = () => new Promise<void>((pronto) => requestAnimationFrame(() => setTimeout(pronto, 0)));

// Carregamento: lê as pistas, monta todas as maquetes, espera texturas, céu e carro, envia tudo para a GPU
// e desenha cada pista uma vez (aquece sombras e pós-processamento). Depois disso nada mais trava.
async function carregarTudo(): Promise<void> {
  DefaultLoadingManager.onProgress = (_url, prontos, total) => { carga.detalhe = `${prontos} de ${total} arquivos`; };
  await Promise.all([carregarLista(), fontesProntas]);
  const passos = pistas.length * 2;
  let feitos = 0;
  const etapa = async (nome: string) => {
    carga = { ...carga, etapa: nome, fracao: feitos++ / passos };
    await respirar();
  };
  for (const p of pistas) {
    await etapa(`Montando ${p.nome}`);
    if (!prepararCena(p)) return; // sem WebGL: a mensagem de erro aparece no menu
  }
  for (const p of pistas) {
    await etapa(`Preparando ${p.nome}: texturas, céu, carro e shaders`);
    const c = cenas.get(p)!;
    await c.preparar(config.graficos);
    c.desenharOrbita({ ...p.pista.largada, velocidade: 0 }, 0, true, config.graficos);
  }
  carga = { ...carga, etapa: 'Pronto', fracao: 1 };
  await respirar();
}

function iniciarCorrida(): void {
  const p = pistas[selecionada];
  if (!p || !prepararCena(p)) return;
  arquivoAtual = p.arquivo;
  const robos = modo === 'robos' ? ROBOS.map((r, i) => ({ nome: r.nome, ritmo: RITMOS[config.dificuldade][i] })) : [];
  corrida = criarCorrida(p.pista, VOLTAS, robos);
  pilotoDoJogador.desvio = 0;
  tela = 'jogo';
  pausaEmConfig = false;
  foco = 0;
}

// Com os robôs na pista: a carga de uma corrida de verdade.
function iniciarBenchmark(): void {
  benchmark = { tempos: [] };
  modo = 'robos';
  iniciarCorrida();
}

// FPS médio e o quadro do pior 5% (p95), o mesmo cálculo do ?medir.
function medida(tempos: number[]): { fps: number; p95: number } {
  const total = tempos.reduce((s, t) => s + t, 0);
  const ordenados = [...tempos].sort((a, b) => a - b);
  return { fps: tempos.length / (total / 1000), p95: ordenados[Math.floor(ordenados.length * 0.95)] ?? 0 };
}

function terminarCorrida(c: Corrida): void {
  if (benchmark) {
    // Tempo do piloto automático não vai para o ranking; o resultado aparece nas configurações.
    const { fps, p95 } = medida(benchmark.tempos);
    const nome = predefinicaoAtual() ? NOME_PREDEFINICAO[predefinicaoAtual()!] : 'personalizada';
    if (benchmark.tempos.length) ultimoBenchmark = { // sem quadros medidos (corrida só simulada) não há resultado
      fps: `${fps.toFixed(1).replace('.', ',')} FPS`,
      detalhe: `Pior 5% dos quadros: ${p95.toFixed(0)} ms. Gráficos ${nome}, ${Math.round(config.graficos.resolucao * 100)}%. Enter repete.`,
    };
    benchmark = null;
    tela = 'menu';
    irPara('configuracoes', 2); // o próprio item "Benchmark", na lista de categorias
    return;
  }
  const r = resumo(c);
  ultimoResumo = r;
  ultimaClassificacao = c.robos.length ? classificacao(c) : [];
  // O ranking é do modo contra o relógio: com robôs, o tráfego muda o tempo.
  recorde = false;
  if (!c.robos.length) {
    const anterior = rankings[arquivoAtual] ?? [];
    recorde = !anterior.length || r.tempoTotal < anterior[0].tempo;
    rankings[arquivoAtual] = adicionarTempo(anterior, { tempo: r.tempoTotal, data: new Date().toLocaleDateString('pt-BR') });
    localStorage.setItem('vector-circuit:ranking', JSON.stringify(rankings));
  }
  tela = 'resultado';
  foco = 0;
}

// ---------- Menus ----------
// Cada tela é uma lista de opções; a mesma navegação serve para o menu, a pausa e o resultado:
// ↑ ↓ mudam o foco, ← → ajustam uma configuração, Enter/Espaço/clique escolhem, Esc volta uma tela.
interface Opcao extends ItemMenu {
  escolher?: () => void;
  ajustar?: (passo: 1 | -1) => void;
}
let painel: Painel = 'inicio';
let pausaEmConfig = false; // na pausa: true quando as configurações estão abertas por cima dela
// Categoria aberta dentro das configurações (no menu e na pausa); null é a lista de categorias.
type SecaoConfig = 'jogo' | 'graficos';
let secaoConfig: SecaoConfig | null = null;
const NOME_SECAO: Record<SecaoConfig, string> = { jogo: 'Câmera e HUD', graficos: 'Gráficos' };
const tituloConfig = () => (secaoConfig ? `Configurações › ${NOME_SECAO[secaoConfig]}` : 'Configurações');
let foco = 0;
let areas: Retangulo[] = []; // onde cada opção foi desenhada no último quadro (para o mouse)

function irPara(novo: Painel, focoInicial = 0): void {
  painel = novo;
  foco = focoInicial;
  secaoConfig = null;
}
// Sai de uma categoria: volta à lista com o foco na categoria de onde veio.
function sairDaSecao(): void {
  foco = secaoConfig === 'graficos' ? 1 : 0;
  secaoConfig = null;
}
function voltarAoMenu(): void {
  benchmark = null; // sair pela pausa cancela o benchmark
  tela = 'menu';
  irPara('inicio');
}

const ciclo = <T,>(lista: T[], atual: T, passo: number): T => lista[(lista.indexOf(atual) + passo + lista.length) % lista.length];
// A explicação (detalhe) aparece só na opção em foco: a lista fica curta e cabe em telas baixas.
function opcoesDeConfig(voltar: () => void): Opcao[] {
  const abrir = (s: SecaoConfig) => () => { secaoConfig = s; foco = 0; };
  const lista: Opcao[] = secaoConfig === null ? [
    { rotulo: NOME_SECAO.jogo, detalhe: 'Câmera na corrida e seta da velocidade.', escolher: abrir('jogo') },
    { rotulo: NOME_SECAO.graficos, detalhe: 'Predefinição, resolução do 3D, sombras e efeitos.', escolher: abrir('graficos') },
    // Só no menu principal: na pausa ele trocaria a corrida em andamento.
    ...(tela === 'menu' ? [{
      rotulo: 'Benchmark', lateral: ultimoBenchmark?.fps, escolher: iniciarBenchmark,
      detalhe: ultimoBenchmark?.detalhe ?? 'O carro dá as 3 voltas sozinho, com os robôs, e o jogo mede o FPS.',
    }] : []),
    { rotulo: 'Voltar', escolher: voltar },
  ] : [...(secaoConfig === 'jogo' ? opcoesDoJogo() : opcoesGraficas()), { rotulo: 'Voltar', escolher: sairDaSecao }];
  return lista.map((o, i) => (i === foco ? o : { ...o, detalhe: undefined }));
}
function opcoesDoJogo(): Opcao[] {
  return [
    {
      rotulo: 'Câmera na corrida', valor: NOME_CAMERA[config.camera], detalhe: DICA_CAMERA[config.camera],
      ajustar: (p) => salvarConfig({ ...config, camera: ciclo(ORDEM_CAMERAS, config.camera, p) }),
    },
    {
      rotulo: 'Seta da velocidade', valor: simNao(config.seta),
      detalhe: config.seta ? 'O vetor velocidade na pista, com a velocidade na ponta.' : 'Sem a seta: a velocidade fica num velocímetro no canto.',
      ajustar: () => salvarConfig({ ...config, seta: !config.seta }),
    },
    {
      rotulo: 'Matriz do carro', valor: simNao(config.matriz),
      detalhe: 'R(θ) ao lado da planta: as colunas da matriz são a frente e a esquerda do carro. Tecla M na corrida.',
      ajustar: () => salvarConfig({ ...config, matriz: !config.matriz }),
    },
    {
      rotulo: 'Medidor de desempenho', valor: simNao(config.medidor),
      detalhe: 'FPS, tempo de quadro, resolução do 3D, triângulos e chamadas de desenho na corrida.',
      ajustar: () => salvarConfig({ ...config, medidor: !config.medidor }),
    },
  ];
}
function opcoesGraficas(): Opcao[] {
  return [
    {
      rotulo: 'Predefinição gráfica', valor: NOME_PREDEFINICAO[predefinicaoAtual() ?? 'media'] + (predefinicaoAtual() ? '' : ' (alterada)'),
      detalhe: 'Preenche todas as opções abaixo de uma vez.',
      ajustar: (p) => salvarConfig({ ...config, graficos: { ...PREDEFINICOES[ciclo(PREDEFINICOES_ORDEM, predefinicaoAtual() ?? 'media', p)] } }),
    },
    {
      rotulo: 'Resolução do 3D', valor: `${Math.round(config.graficos.resolucao * 100)}%`, detalhe: 'Menos pixels por quadro: o maior ganho de desempenho.',
      ajustar: (p) => mudarGraficos({ resolucao: ciclo(RESOLUCOES, config.graficos.resolucao, p) }),
    },
    {
      rotulo: 'Resolução dinâmica', valor: config.graficos.fpsAlvo ? `manter ${config.graficos.fpsAlvo} FPS` : 'desligada',
      detalhe: 'Abaixo do alvo, o 3D perde resolução (até metade) até o FPS voltar.',
      ajustar: (p) => mudarGraficos({ fpsAlvo: ciclo([0, 30, 60], config.graficos.fpsAlvo, p) }),
    },
    {
      rotulo: 'Sombras', valor: NOME_SOMBRA[config.graficos.sombras], detalhe: 'Mais altas: bordas mais nítidas, com mais custo.',
      ajustar: (p) => mudarGraficos({ sombras: ciclo(NIVEIS_SOMBRA, config.graficos.sombras, p) }),
    },
    {
      rotulo: 'Oclusão de ambiente', valor: simNao(config.graficos.oclusao), detalhe: 'Sombra de contato nos cantos e sob o carro. O efeito mais pesado.',
      ajustar: () => mudarGraficos({ oclusao: !config.graficos.oclusao }),
    },
    {
      rotulo: 'Brilho nos reflexos', valor: simNao(config.graficos.brilho), detalhe: 'Halo suave nos reflexos fortes do sol.',
      ajustar: () => mudarGraficos({ brilho: !config.graficos.brilho }),
    },
    {
      rotulo: 'Antisserrilhado', valor: simNao(config.graficos.antisserrilhado), detalhe: 'Bordas lisas (MSAA 4×).',
      ajustar: () => mudarGraficos({ antisserrilhado: !config.graficos.antisserrilhado }),
    },
  ];
}

function opcoesAtuais(): Opcao[] {
  if (tela === 'jogo' && corrida?.estado === ESTADOS.PAUSA) {
    if (pausaEmConfig) return opcoesDeConfig(() => { pausaEmConfig = false; foco = 2; });
    return [
      { rotulo: 'Continuar', escolher: () => corrida && alternarPausa(corrida) },
      { rotulo: 'Reiniciar a corrida', escolher: iniciarCorrida },
      { rotulo: 'Configurações', escolher: () => { pausaEmConfig = true; secaoConfig = null; foco = 0; } },
      { rotulo: 'Voltar ao menu', escolher: voltarAoMenu },
    ];
  }
  if (tela === 'resultado') {
    return [
      { rotulo: 'Correr de novo', escolher: iniciarCorrida },
      { rotulo: 'Escolher outra pista', escolher: () => { tela = 'menu'; irPara('pistas', selecionada); } },
      { rotulo: 'Voltar ao menu', escolher: voltarAoMenu },
    ];
  }
  if (tela !== 'menu' || carregando) return [];
  const voltar = { rotulo: 'Voltar', escolher: () => irPara('inicio') };
  switch (painel) {
    case 'inicio':
      return [
        { rotulo: 'Corrida contra robôs', escolher: () => { modo = 'robos'; irPara('pistas', selecionada); } },
        { rotulo: 'Contra o relógio', escolher: () => { modo = 'relogio'; irPara('pistas', selecionada); } },
        ...(pistas.some((p) => p.dados.gps) ? [{ rotulo: 'Montar Interlagos com matrizes', escolher: abrirMontagem }] : []),
        { rotulo: 'Configurações', escolher: () => irPara('configuracoes') },
        { rotulo: 'Controles', escolher: () => irPara('controles') },
        { rotulo: 'Laboratório de cálculo', escolher: () => { window.location.href = 'lab.html'; } },
        { rotulo: 'Créditos', escolher: () => irPara('creditos') },
      ];
    case 'pistas':
      return [
        ...pistas.map((p, i): Opcao => {
          const ranking = rankings[p.arquivo] ?? [];
          return {
            rotulo: p.nome, detalhe: `${(p.comprimento / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km, ${p.descricao}`,
            lateral: ranking.length ? formatarTempo(ranking[0].tempo) : 'Sem recorde',
            escolher: () => { selecionada = i; iniciarCorrida(); },
          };
        }),
        // A dificuldade fica aqui, na montagem da corrida (vale para a próxima largada).
        ...(modo === 'robos' ? [{
          rotulo: 'Dificuldade dos robôs', valor: NOME_DIFICULDADE[config.dificuldade],
          detalhe: { facil: 'Robôs cautelosos nas curvas.', medio: 'Robôs firmes; o mais rápido exige uma boa volta.', dificil: 'Robôs no limite das curvas.' }[config.dificuldade],
          ajustar: (passo: 1 | -1) => salvarConfig({ ...config, dificuldade: ciclo(ORDEM_DIFICULDADES, config.dificuldade, passo) }),
        }] : []),
        voltar,
      ];
    case 'configuracoes':
      return opcoesDeConfig(() => irPara('inicio', indiceNoInicio('Configurações')));
    default: // controles e créditos: só o "Voltar"
      return [voltar];
  }
}

// Foco numa opção; na escolha de pista, a maquete do fundo troca junto.
function focar(i: number): void {
  foco = i;
  if (tela === 'menu' && painel === 'pistas' && i < pistas.length) selecionada = i;
}

function voltarUmaTela(): void {
  if (secaoConfig && (tela === 'menu' || pausaEmConfig)) {
    sairDaSecao();
  } else if (tela === 'menu' && painel !== 'inicio') {
    const de = painel;
    irPara('inicio', de === 'pistas' ? (modo === 'robos' ? 0 : 1) : indiceNoInicio({ inicio: '', pistas: '', configuracoes: 'Configurações', controles: 'Controles', creditos: 'Créditos' }[de]));
  } else if (tela === 'jogo' && corrida?.estado === ESTADOS.PAUSA) {
    if (pausaEmConfig) { pausaEmConfig = false; foco = 2; } else alternarPausa(corrida);
  } else if (tela === 'resultado') {
    voltarAoMenu();
  }
}

// Posição de um item na tela inicial (a lista muda se a tela das matrizes existir).
function indiceNoInicio(rotulo: string): number {
  const ant = painel;
  painel = 'inicio';
  const i = opcoesAtuais().findIndex((o) => o.rotulo === rotulo);
  painel = ant;
  return Math.max(0, i);
}

// ---------- Montar Interlagos (matrizes) ----------
function abrirMontagem(): void {
  const i = pistas.findIndex((p) => p.dados.gps);
  if (i < 0) return;
  if (montagem.pista !== i) montagem.conta = montarPista(pistas[i].dados.gps as Vec2[]);
  montagem.pista = i;
  irEtapa(0);
  tela = 'montagem';
}
function irEtapa(e: number): void {
  montagem.etapa = Math.max(0, Math.min(TOTAL_ETAPAS - 1, e));
  montagem.inicio = performance.now();
}
function teclaNaMontagem(t: string): void {
  const ultima = montagem.etapa === TOTAL_ETAPAS - 1;
  if (t === 'escape') { tela = 'menu'; irPara('inicio', indiceNoInicio('Montar Interlagos com matrizes')); }
  else if (t === 'arrowleft' || t === 'a' || t === 'arrowup' || t === 'backspace') irEtapa(montagem.etapa - 1);
  else if (t === ' ') irEtapa(montagem.etapa);
  else if (t === 'enter' && ultima) { selecionada = montagem.pista; modo = 'relogio'; iniciarCorrida(); }
  else if (t === 'enter' || t === 'arrowright' || t === 'd' || t === 'arrowdown') irEtapa(montagem.etapa + 1);
}
// 0 → 1 em 1,6 s, com aceleração e frenagem suaves; sem animação se o sistema pede menos movimento.
const tempoDaEtapa = (agora: number): number => {
  if (movimentoReduzido.matches) return 1;
  const x = Math.min(1, (agora - montagem.inicio) / 1600);
  return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
};

function aoPressionar(tecla: string): void {
  const t = tecla.toLowerCase();
  if (tela === 'montagem') { teclaNaMontagem(t); return; }
  // Na corrida (sem pausa), Esc e P só pausam; as setas são do carro.
  if (tela === 'jogo' && corrida && corrida.estado !== ESTADOS.PAUSA) {
    if (t === 'escape' || t === 'p') { alternarPausa(corrida); pausaEmConfig = false; foco = 0; }
    if (t === 'm') salvarConfig({ ...config, matriz: !config.matriz });
    return;
  }
  if (t === 'p' && tela === 'jogo' && corrida && !pausaEmConfig) { alternarPausa(corrida); return; }
  if (t === 'escape') { voltarUmaTela(); return; }
  const opcoes = opcoesAtuais();
  if (!opcoes.length) return;
  const atual = opcoes[Math.min(foco, opcoes.length - 1)];
  if (t === 'arrowup' || t === 'w') focar((foco + opcoes.length - 1) % opcoes.length);
  else if (t === 'arrowdown' || t === 's') focar((foco + 1) % opcoes.length);
  else if (t === 'arrowleft' || t === 'a') atual.ajustar?.(-1);
  else if (t === 'arrowright' || t === 'd') atual.ajustar?.(1);
  else if (t === 'enter' || t === ' ') (atual.escolher ?? (() => atual.ajustar?.(1)))();
}

// Mouse: passar por cima foca, clicar escolhe (ou, numa configuração, troca a opção).
const dentro = (x: number, y: number) => areas.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
window.addEventListener('mousemove', (e) => {
  const i = dentro(e.clientX, e.clientY);
  if (i >= 0 && i !== foco) focar(i);
});
window.addEventListener('click', (e) => {
  if (tela === 'montagem') { teclaNaMontagem(e.clientX < W / 3 ? 'arrowleft' : 'arrowright'); return; }
  const i = dentro(e.clientX, e.clientY);
  if (i < 0) return;
  focar(i);
  const o = opcoesAtuais()[i];
  if (!o) return;
  if (o.escolher) o.escolher();
  // Numa configuração, clicar na metade esquerda volta a opção; na direita, avança.
  else o.ajustar?.(e.clientX < areas[i].x + areas[i].w / 2 ? -1 : 1);
});

// O que a cena 3D precisa saber da corrida e das configurações a cada quadro.
const opcoesDoQuadro = (c: Corrida): OpcoesQuadro => ({
  camera: config.camera,
  graficos: config.graficos,
  foraDaPista: !c.naPista && c.estado === ESTADOS.CORRIDA,
  batidas: c.batidas,
  robos: c.robos.map((r, i) => ({ carro: r.carro, cor: ROBOS[i].cor })),
  seta: config.seta,
});

// ---------- Laço principal ----------
let anterior = performance.now();
let acumulador = 0;
// Medidor: junta os quadros e mostra as médias a cada meio segundo (número parado dá para ler).
let medicao: Medicao | null = null;
const janela = { inicio: 0, quadros: 0, pior: 0, cpu: 0 };
function medir(agora: number, dt: number, cpu: number): void {
  if (!cena3d) return;
  if (!janela.inicio) janela.inicio = agora;
  janela.quadros++;
  janela.pior = Math.max(janela.pior, dt);
  janela.cpu += cpu;
  const passou = agora - janela.inicio;
  if (passou < 500) return;
  medicao = {
    fps: (janela.quadros * 1000) / passou, ms: passou / janela.quadros, piorMs: janela.pior,
    cpuMs: janela.cpu / janela.quadros, ...cena3d.estatisticas(),
  };
  Object.assign(janela, { inicio: agora, quadros: 0, pior: 0, cpu: 0 });
}

function quadro(agora: number): void {
  const dtQuadro = agora - anterior;
  const inicioCpu = performance.now();
  // Intervalo acima de 1 s é aba escondida ou travamento externo, não um quadro: fica fora da medida.
  if (benchmark && tela === 'jogo' && corrida?.estado === ESTADOS.CORRIDA && agora - anterior < 1000) benchmark.tempos.push(agora - anterior);
  acumulador += Math.min(0.25, (agora - anterior) / 1000);
  anterior = agora;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (tela === 'jogo' && corrida && cena3d) {
    while (acumulador >= DT) {
      atualizarCorrida(corrida, lerControles(), DT);
      acumulador -= DT;
      if (corrida.estado === ESTADOS.RESULTADO) { terminarCorrida(corrida); break; }
    }
    // Suaviza o zoom em direção ao valor dado pela função logarítmica.
    escala += (zoom.avaliar(1 + Math.abs(corrida.carro.velocidade)) - escala) * 0.05;
    const ponta = cena3d.desenhar(corrida.carro, ALTURA_CAMERA / escala, opcoesDoQuadro(corrida));
    const basePlanta = desenharPlanta(ctx, W, corrida.pista, corrida.carro, pistas[selecionada].norte, corrida.robos.map((r, i) => ({ posicao: r.carro.posicao, cor: ROBOS[i].cor })));
    if (config.matriz) desenharMatrizCarro(ctx, W, basePlanta + 16, corrida.carro);
    desenharHUD(ctx, W, H, corrida, ponta, config.seta);
    if (config.medidor) {
      medir(agora, dtQuadro, performance.now() - inicioCpu);
      if (medicao) desenharMedidor(ctx, H, medicao);
    }
    areas = corrida.estado === ESTADOS.PAUSA ? desenharPausa(ctx, W, H, pausaEmConfig ? tituloConfig() : 'Pausa', opcoesAtuais(), foco) : [];
  } else {
    acumulador = 0;
  }
  if (tela === 'montagem' && montagem.conta && !carregando) {
    desenharMontagem(ctx, W, H, montagem.conta, pistas[montagem.pista].pista.pontos, montagem.etapa, tempoDaEtapa(agora));
    areas = [];
  }
  if (carregando) {
    desenharCarregamento(ctx, W, H, carga.etapa, carga.fracao, carga.detalhe, agora / 1000);
  } else if (tela === 'menu') {
    const p = pistas[selecionada];
    const cena = p ? prepararCena(p) : null;
    if (p && cena) cena.desenharOrbita({ ...p.pista.largada, velocidade: 0 }, agora / 1000, movimentoReduzido.matches, config.graficos);
    areas = desenharMenu(ctx, W, H, painel, opcoesAtuais(), foco, pistas, selecionada, rankings, mensagem, painel === 'configuracoes' ? tituloConfig() : undefined);
  }
  if (tela === 'resultado' && corrida && cena3d && ultimoResumo) {
    cena3d.desenhar(corrida.carro, ALTURA_CAMERA / escala, opcoesDoQuadro(corrida));
    areas = desenharResultado(ctx, W, H, ultimoResumo, corrida.telemetria, recorde, opcoesAtuais(), foco, ultimaClassificacao);
  }
  requestAnimationFrame(quadro);
}

// Atalhos de demonstração e de captura de tela: ?correr começa a corrida, ?acelerar segura o acelerador,
// ?piloto liga o piloto automático, ?camera=fixa|gira|perseguicao e ?graficos=alta|media|baixa|minima (ou ?graficos=alta,sombras:medias,oclusao:0) escolhem sem salvar.
// Câmera e gráficos são lidos antes do carregamento, que já prepara os shaders com eles.
const parametros = new URLSearchParams(location.search);
const cameraPedida = parametros.get('camera');
if (ORDEM_CAMERAS.includes(cameraPedida as ModoCamera)) config = { ...config, camera: cameraPedida as ModoCamera }; // só nesta visita
const graficosPedidos = (parametros.get('graficos') ?? '').split(',');
for (const par of graficosPedidos) {
  if (par in PREDEFINICOES) config = { ...config, graficos: { ...PREDEFINICOES[par as Predefinicao] } };
  if (!par.includes(':')) continue;
  const [chave, valor] = par.split(':'); // ajuste avulso de uma opção, para medir o custo de cada uma
  const atual = (config.graficos as unknown as Record<string, unknown>)[chave];
  const novo = typeof atual === 'boolean' ? valor === '1' : typeof atual === 'number' ? Number(valor) : valor;
  config = { ...config, graficos: { ...config.graficos, [chave]: novo } };
}

window.addEventListener('resize', redimensionar);
redimensionar();
requestAnimationFrame(quadro);
await carregarTudo();
carregando = false;
if (parametros.has('relogio')) modo = 'relogio'; // ?relogio: contra o relógio, sem robôs
if (parametros.has('correr')) iniciarCorrida();
if (parametros.has('benchmark')) iniciarBenchmark();
if (parametros.has('acelerar')) teclas.add('ArrowUp');
pilotoAutomatico = parametros.has('piloto');
if (parametros.has('medidor')) config = { ...config, medidor: true }; // só nesta visita
if (parametros.has('matriz')) config = { ...config, matriz: true }; // só nesta visita
// ?montagem abre a tela das matrizes; ?montagem=5 já na etapa 5 (capturas).
if (parametros.has('montagem')) { abrirMontagem(); irEtapa(Number(parametros.get('montagem') || 1) - 1); }
// ?simular=8 adianta a corrida em 8 s de simulação (mesmo passo fixo), para capturas da corrida em movimento.
if (corrida && parametros.has('simular')) {
  for (let i = 0; i < Number(parametros.get('simular')) * 60 + 180; i++) atualizarCorrida(corrida, lerControles(), DT);
}
// ?painel=pistas|configuracoes|controles|creditos abre uma tela do menu; ?pausar pausa a corrida (capturas).
const painelPedido = parametros.get('painel');
if (tela === 'menu' && ['pistas', 'configuracoes', 'controles', 'creditos'].includes(painelPedido ?? '')) irPara(painelPedido as Painel);
if (corrida && parametros.has('pausar')) alternarPausa(corrida);
const gpu = () => {
  const gl = document.createElement('canvas').getContext('webgl2');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  return info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)).replaceAll('"', '') : '?';
};
// ?medir: depois de 3 s de aquecimento, mede 8 s de quadros e escreve o FPS médio e o pior 5% no console.
if (parametros.has('medir')) {
  const tempos: number[] = [];
  let ultimo = 0;
  const medir = (agora: number) => {
    if (ultimo) tempos.push(agora - ultimo);
    ultimo = agora;
    if (tempos.reduce((s, t) => s + t, 0) < 8000) { requestAnimationFrame(medir); return; }
    const { fps, p95 } = medida(tempos);
    console.log(`MEDIDA fps=${fps.toFixed(1)} p95ms=${p95.toFixed(1)} quadros=${tempos.length} gpu=${gpu()} graficos=${JSON.stringify(config.graficos).replaceAll('"', '')}`);
  };
  setTimeout(() => requestAnimationFrame(medir), 3000);
}
