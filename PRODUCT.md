# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, weighted equally:

- **Evaluators:** the professors of Algoritmos e Estruturas de Dados (AED) and Cálculo Diferencial e Integral (CDI) at UniCatólica RN, 2026.2. They open the game and the math lab, play a lap, read the code and want to see the mathematics actually working. AED is a live presentation where the student runs the game and explains the code; CDI is evaluated from the repository.
- **Players:** anyone who opens the game to race. It must work as a real game, not a calculator dressed as one.

## Product Purpose

VECTOR CIRCUIT is a time-attack racing game (3 laps against the clock) built on a math engine written from scratch: vectors, matrices, functions, limits, derivatives and integrals. It ships with a math lab (`src/lab.html`) where each of the four Calculus modules takes free input, computes and checks its result. Success means a complete, playable game and a lab that makes the math verifiable.

## Positioning

- **Visible mathematics:** the physics and geometry are the project's own and can be inspected (the lab, and the math surfaced in the game itself).
- **Real track data:** Interlagos is reconstructed from OpenStreetMap data at real scale by the companion repository `algebra-linear-vector-circuit`.
- **Engine separated from the platform:** `src/engine/` has no browser dependency so a PlayStation 2 port (AthenaEnv) is possible later. The PS2 port is not a current priority.

## Operating Context

- Run locally with `npm start` and opened in a desktop browser; also shown live in a classroom presentation.
- Input today is the keyboard (arrows/WASD, Enter, P/Esc, L). Other controls are undecided.

## Capabilities and Constraints

- Desktop/notebook is the target. Mobile may come later and is not a priority.
- Must work without internet: libraries and fonts are served locally.
- The code must stay explainable live by the student; avoid unnecessary complexity.
- Stack: plain JavaScript ES modules, no build step; Three.js 0.187.0 for the 3D scene; Node only for the static server and tests (`node --test`).
- The engine (`src/engine/`) must not depend on the browser or on Three.js.
- Undecided: walls with collision, sound, gamepad support.

## Brand Commitments

- Name: VECTOR CIRCUIT.
- Language of the interface and docs: Portuguese (Brazil).

## Evidence on Hand

- Real track: `src/web/tracks/interlagos.json` (296 points, OpenStreetMap, ODbL), reconstructed perimeter 4,300.5 m against 4,309 m official.
- Synthetic training track: `src/web/tracks/treino.json` (not real data; must stay labeled as such).
- Tests: 37 automated tests; executable examples via `npm run exemplos`.
- No player testimonials, scores from other people or benchmarks exist; do not invent any.

## Product Principles

1. The math is the engine, not decoration: whatever the game shows about the math must be computed, not faked.
2. A game first: playable and readable at a glance while racing.
3. Explainable over clever: every part should be something the student can walk through live.
4. Works in the room: offline, on a classroom computer, with a keyboard.

## Accessibility & Inclusion

No product-specific requirement established beyond keyboard operation of every screen.
