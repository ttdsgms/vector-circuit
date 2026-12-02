// Tipos compartilhados pela camada Web (main.ts e render.ts).
import type { DadosPista, Pista } from '../engine/game/track.ts';
import type { EntradaRanking } from '../engine/game/ranking.ts';
import type { Vec2 } from '../engine/math/vec2.ts';

export type ModoCamera = 'fixa' | 'gira' | 'perseguicao'; // perseguição: baixa e logo atrás do carro, como nos jogos de corrida
export type NivelSombra = 'desligadas' | 'baixas' | 'medias' | 'altas';

// Opções gráficas, uma a uma. As predefinições abaixo só preenchem todas de uma vez.
export interface Graficos {
  resolucao: number; // fração da resolução da tela usada no 3D (0,5 a 1); o HUD fica sempre nítido
  sombras: NivelSombra; // tamanho do mapa de sombras: 1024, 2048 ou 4096 px
  oclusao: boolean; // oclusão de ambiente (GTAO): sombra de contato nos cantos e sob o carro
  brilho: boolean; // bloom: halo nos reflexos fortes
  antisserrilhado: boolean; // MSAA 4×: bordas sem serrilhado
  fpsAlvo: number; // resolução dinâmica: abaixo deste FPS o 3D perde resolução (até metade) até voltar a ele; 0 desliga
}
export type Predefinicao = 'alta' | 'media' | 'baixa' | 'minima';
export const PREDEFINICOES: Record<Predefinicao, Graficos> = {
  alta: { resolucao: 1, sombras: 'altas', oclusao: true, brilho: true, antisserrilhado: true, fpsAlvo: 30 },
  media: { resolucao: 1, sombras: 'medias', oclusao: false, brilho: true, antisserrilhado: true, fpsAlvo: 30 },
  baixa: { resolucao: 0.75, sombras: 'baixas', oclusao: false, brilho: false, antisserrilhado: false, fpsAlvo: 60 },
  minima: { resolucao: 0.5, sombras: 'desligadas', oclusao: false, brilho: false, antisserrilhado: false, fpsAlvo: 0 }, // máquinas bem fracas
};

// Dificuldade dos robôs: o quanto eles arriscam nas curvas.
export type Dificuldade = 'facil' | 'medio' | 'dificil';

// Configurações do jogador, salvas no navegador.
export interface Config {
  camera: ModoCamera;
  graficos: Graficos;
  dificuldade: Dificuldade;
  seta: boolean; // seta laranja do vetor velocidade; desligada, a velocidade vai para um velocímetro no HUD
  matriz: boolean; // painel R(θ) na corrida (tecla M): a matriz que aponta o carro
  medidor: boolean; // medidor de desempenho no canto da corrida (FPS, tempo de quadro, resolução, triângulos)
}

// O que o medidor de desempenho mostra (médias da última meia segundo).
export interface Medicao { fps: number; ms: number; piorMs: number; cpuMs: number; resolucao: number; triangulos: number; chamadas: number }

// Uma pista da lista do menu: o que veio de tracks/index.json mais a pista já montada.
export interface PistaDoMenu {
  arquivo: string;
  nome: string;
  descricao: string;
  dados: DadosPista;
  pista: Pista;
  comprimento: number;
  norte?: Vec2;
}

export interface Recorde extends EntradaRanking {
  data: string;
}

// Melhores tempos por arquivo de pista.
export type Rankings = Record<string, Recorde[]>;
