// Rubik's Cube solver entry for make.fun rubiks-cube-solver-01-run-20261129.
// Two-phase Kociemba (kit's cube.mjs + twophase.mjs, MIT) driven by a deterministic,
// node-budgeted multi-attempt search: forward, inverse-cube, and reversed move-order
// attempts, with a conditional escalation for cubes that stay long. No wall-clock,
// no randomness, no network: every budget is a node count, so two runs write
// identical bytes.
//
// Pipeline per cube (best = shortest verified solution wins):
//   1. forward, first solution <= 22 (fallback, = house baseline behaviour)
//   2. forward, keep searching, maxLength 22, 20M nodes
//   3. inverse cube, maxLength 20, 5M nodes (solution inverted back)
//   4. reversed move order, maxLength 20, 20M nodes
//   5. escalation, ONLY if best is still >= 21 and fewer than 2 escalations
//      have been spent on this set: forward, maxLength 20, 100M nodes
// (A forward maxLength-20 keep-searching attempt was measured to add nothing
// over attempt 2 on the practice set and was cut for wall-time margin.)
// Early stop: once best <= 16 moves, move on (16 is already >= 812 pts at par 14).
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { initTables as initTablesRev, solve as solveRev } from './twophase-rev.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const N20M = 20000000;
const N5M = 5000000;
const N100M = 100000000;
const MAX_ESCALATIONS = 2;

// Invert a move list: reverse order, each move m (face*3 + power) -> face*3 + (2 - power).
// Power 0 (quarter) <-> 2 (counter-quarter); power 1 (half) stays 1.
function invertMoves(moves) {
  const out = new Array(moves.length);
  for (let i = 0; i < moves.length; i++) {
    const m = moves[moves.length - 1 - i];
    out[i] = (m / 3 | 0) * 3 + (2 - (m % 3));
  }
  return out;
}

// The inverse cube: icp[cp[i]] = i, ico[cp[i]] = (3 - co[i]) % 3,
// iep[ep[i]] = i, ieo[ep[i]] = eo[i]. Solving the inverse and inverting the
// solution solves the original cube.
function inverseCube(cube) {
  const inv = new Cube();
  for (let i = 0; i < 8; i++) {
    inv.cp[cube.cp[i]] = i;
    inv.co[cube.cp[i]] = (3 - cube.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    inv.ep[cube.ep[i]] = i;
    inv.eo[cube.ep[i]] = cube.eo[i];
  }
  return inv;
}

// Verify a move list really solves this cube (replay). Returns the list or null.
function verified(cube, moves) {
  if (moves === null || moves === undefined) return null;
  if (!cube.clone().apply(moves).isSolved()) return null;
  return moves;
}

function solveCube(cube, state) {
  let best = null;
  const consider = (moves) => {
    const v = verified(cube, moves);
    if (v !== null && (best === null || v.length < best.length)) best = v;
  };

  // Attempt 1: first solution <= 22 (fallback, always succeeds on these cubes).
  consider(solve(cube, { maxLength: 22, first: true }).moves);
  if (best !== null && best.length <= 16) return best;

  // Attempt 2: keep searching, maxLength 22, 20M nodes.
  consider(solve(cube, { maxLength: 22, nodes: N20M, first: false }).moves);
  if (best !== null && best.length <= 16) return best;

  // Attempt 3: inverse cube, maxLength 20, 5M nodes; invert the solution back.
  {
    const inv = inverseCube(cube);
    const r = solve(inv, { maxLength: 20, nodes: N5M, first: false });
    if (r.moves !== null) consider(invertMoves(r.moves));
  }
  if (best !== null && best.length <= 16) return best;

  // Attempt 4: reversed move order, maxLength 20, 20M nodes.
  consider(solveRev(cube, { maxLength: 20, nodes: N20M, first: false }).moves);
  if (best !== null && best.length <= 16) return best;

  // Attempt 5: escalation, only for cubes still >= 21 and only twice per set.
  if ((best === null || best.length >= 21) && state.escalations < MAX_ESCALATIONS) {
    state.escalations++;
    consider(solve(cube, { maxLength: 20, nodes: N100M, first: false }).moves);
  }

  return best;
}

initTables();
initTablesRev();

const state = { escalations: 0 };
for (const id of readdirSync(I).sort()) {
  const raw = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(raw);
  let moves = null;
  if (cube !== null) moves = solveCube(cube, state);
  // Always write a solution file, even if every attempt failed: an empty move
  // string is valid format (0 points) and keeps the instance answered.
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (moves ?? []).map(moveName).join(' ') + '\n');
  console.error(`${id}: ${moves === null ? 'NONE' : moves.length + ' moves'} (escalations used: ${state.escalations})`);
}
