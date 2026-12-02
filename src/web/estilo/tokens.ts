// Lê os tokens de tokens.css para usar no Three.js e no Canvas 2D (uma fonte só de verdade).
const css = getComputedStyle(document.documentElement);
const ler = (nome: string): string => css.getPropertyValue(`--${nome}`).trim();

export const COR = Object.fromEntries(
  ['grafite', 'grafite-claro', 'salvia', 'salvia-escura', 'concreto', 'concreto-claro', 'cobalto', 'laranja', 'nevoa', 'mesa', 'brita', 'branco-zebra', 'papel', 'laranja-queimado']
    .map((n) => [n.replace(/-(\w)/g, (_, c) => c.toUpperCase()), ler(n)]),
);

export const FONTE = {
  ui: ler('fonte-ui'),
  estencil: ler('fonte-estencil'),
};

export const TAMANHO = [1, 2, 3, 4, 5].map((i) => parseFloat(ler(`t-${i}`)));
export const CHANFRO = parseFloat(ler('chanfro'));

// Garante que a Saira carregou antes do primeiro texto no Canvas (o Canvas não espera sozinho).
export const fontesProntas = Promise.all([
  document.fonts.load(`500 16px ${FONTE.ui}`),
  document.fonts.load(`700 16px ${FONTE.ui}`),
  document.fonts.load(`16px ${FONTE.estencil}`),
]);
