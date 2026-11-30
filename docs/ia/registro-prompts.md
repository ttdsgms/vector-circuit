# Uso de inteligência artificial

Este projeto foi desenvolvido com apoio de inteligência artificial generativa, o que o enunciado de CDI permite ("Aceitam-se quaisquer linguagens, plataformas e ferramentas de IA").

## Ferramentas

A ideia do projeto, as decisões e a revisão final foram do aluno. As ferramentas de IA foram usadas como apoio:

- **ChatGPT** (OpenAI): apoio no planejamento, como interlocutor para discutir os enunciados e comparar alternativas de jogo e de arquitetura.
- **Claude Code** (Anthropic): apoio na implementação do código, dos testes e da documentação, seguindo as decisões e revisões do aluno.

## Como a IA foi usada

| Etapa | Objetivo | Resultado |
|---|---|---|
| Planejamento | Definir um projeto que atendesse às três disciplinas | Jogo de corrida com motor matemático próprio, versão Web primeiro |
| Motor matemático | Implementar vetores, matrizes e os quatro módulos de Cálculo | `src/engine/` com testes automatizados |
| Jogo Web | Construir o jogo jogável e o laboratório de Cálculo | `src/index.html`, `src/lab.html` e `src/web/` |
| Pista real | Usar o traçado de Interlagos gerado no projeto de Álgebra Linear | `src/web/tracks/interlagos.json` |
| Documentação | Escrever o README, os exemplos e o roteiro de apresentação | `README.md`, `scripts/exemplos.ts`, `docs/` |
| Organização | Reorganizar as pastas para deixar o projeto mais claro | Estrutura atual de `src/` |
| Versão 3D | Trocar o desenho 2D por uma cena 3D com câmera inclinada | `src/web/render3d.ts` (Three.js) |
| TypeScript | Converter todo o projeto para TypeScript, com tipos em modo estrito | `tsconfig.json`, todos os `.ts` |
| Identidade visual | Criar um design system próprio (maquete low poly) e muros com colisão | `DESIGN.md`, `src/web/estilo/`, `colidirComMuro` |

## Ajustes feitos durante o desenvolvimento

Os erros encontrados pelos testes ou pela execução foram corrigidos ao longo do trabalho. Por exemplo:

- a contagem de voltas falhava em pistas com curvas fechadas; os checkpoints foram reposicionados;
- a escrita de algumas expressões matemáticas saía ambígua; foram acrescentados parênteses;
- a pista real passou a usar um modelo mais preciso da Terra.

## Validação

- **Automática:** testes (`npm test`), exemplos (`npm run exemplos`) e execução do jogo e do laboratório no navegador.
- **Humana:** o aluno revisou o código e os resultados e conferiu cálculos à mão, por exemplo ∫₀⁸ (5 + 3t) dt = 136.
