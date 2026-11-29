[![make.fun](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129/badge)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)

# Rubik's Cube solver — make.fun bounty entry

A deterministic Rubik's Cube solver for make.fun's
[Build the best Rubik's Cube solver, 29 November 2026](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)
bounty ($175 in USDC).

## What it does

`main.ts` reads one scrambled 3×3×3 cube per instance from `/input/<id>/cube.txt`
(54-letter Kociemba facelet string) and writes the shortest solution it can find
to `/output/<id>/solution.txt` — moves separated by single spaces, half-turn metric.

## How it works

Herbert Kociemba's two-phase algorithm (the kit's `cube.mjs` + `twophase.mjs`,
MIT, cubejs 1.3.2) driven by a deterministic, node-budgeted multi-attempt search
written for this entry:

1. forward, first solution ≤ 22 moves (fallback — the house baseline's behaviour);
2. forward, keep searching, maxLength 22, 20M nodes;
3. inverse cube, maxLength 20, 5M nodes (solution inverted back);
4. reversed move order (faces 5→0, powers 2→0), maxLength 20, 20M nodes;
5. escalation: only for cubes still ≥ 21 moves, at most twice per set,
   forward, maxLength 20, 100M nodes.

Every solution is replay-verified before it is written. No wall-clock, no
randomness, no network: every search budget is a node count, so two runs write
identical bytes.

## Local results (practice set, kit's own checker)

- House baseline (two-phase, first ≤ 22): **564,967**
- This entry: **675,038** (+110,071, +19.5%), wall ~30 s for 10 cubes
- Two extra random sets drawn with the kit generator: 699,846 and 728,531

## Grade locally

```bash
node <kit>/cli/makefun.mjs grade-local --kit <kit> --bot . --driver process
```

Node 22+, standard library only, no dependencies.
