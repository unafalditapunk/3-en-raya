// Agentes: aleatorio (con semilla), Minimax y Minimax con poda alfa-beta.
// Todos comparten reglas, evaluación, orden de acciones (índice ascendente)
// y desempate determinista (gana la primera acción de igual valor).
// Perspectiva fija: MAX = 'X'. Un ply = una acción/turno individual.

import { X, O, EMPTY, result, legalMoves, applyMove, isTerminal } from './game.js';
import { evaluate } from './evaluation.js';

// PRNG determinista (mulberry32) para partidas reproducibles.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function now() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

// Búsqueda minimax recursiva. maximizing = (turn === 'X').
// Cada llamada cuenta 1 nodo (incluye terminales y cortes).
// prune=true activa la poda alfa-beta y cuenta cada corte en m.prunes.
function minimax(board, turn, depth, alpha, beta, m, prune) {
  m.nodes++;

  // Terminal ANTES del corte por profundidad
  const res = result(board);
  if (res !== null) return res === 'draw' ? 0 : res === X ? 10 : -10;
  if (depth <= 0) return evaluate(board);

  const maximizing = turn === X;
  const moves = legalMoves(board);
  let best = maximizing ? -Infinity : Infinity;

  for (const mv of moves) {
    const child = applyMove({ board, turn }, mv);
    const val = minimax(child.board, child.turn, depth - 1, alpha, beta, m, prune);
    if (maximizing) {
      if (val > best) best = val;
      if (val > alpha) alpha = val;
    } else {
      if (val < best) best = val;
      if (val < beta) beta = val;
    }
    if (prune && beta <= alpha) { m.prunes++; break; }
  }
  return best;
}

// Decide una jugada. Devuelve {move, value, nodes, prunes, time_ms}.
// depth: entero >= 0 o 'full' (búsqueda completa, profundidad Infinity).
// agent: 'random' | 'minimax' | 'alphabeta'
export function chooseMove(state, agent, { depth = 2, rng = Math.random } = {}) {
  const t0 = now();
  const m = { nodes: 0, prunes: 0 };

  if (isTerminal(state.board)) {
    return { move: null, value: result(state.board) === 'draw' ? 0 : result(state.board) === X ? 10 : result(state.board) === O ? -10 : null, nodes: 0, prunes: 0, time_ms: now() - t0 };
  }

  const moves = legalMoves(state.board);
  if (moves.length === 0) {
    return { move: null, value: 0, nodes: 0, prunes: 0, time_ms: now() - t0 };
  }

  if (agent === 'random') {
    const mv = moves[Math.floor(rng() * moves.length) % moves.length];
    return { move: mv, value: null, nodes: 0, prunes: 0, time_ms: now() - t0 };
  }

  const d = depth === 'full' ? Infinity : depth;
  const prune = agent === 'alphabeta';
  const maximizing = state.turn === X;
  let bestMove = moves[0];
  let bestVal = maximizing ? -Infinity : Infinity;

  for (const mv of moves) {
    const child = applyMove(state, mv);
    const val = minimax(child.board, child.turn, d - 1, -Infinity, Infinity, m, prune);
    m.nodes++; // la expansión raíz también es una llamada de decisión
    if (maximizing ? val > bestVal : val < bestVal) {
      bestVal = val;
      bestMove = mv;
    }
  }

  return { move: bestMove, value: bestVal, nodes: m.nodes, prunes: m.prunes, time_ms: now() - t0 };
}

// Ejecuta una partida completa entre dos configuraciones de agente.
// agentSpec = {type:'random'|'minimax'|'alphabeta'|'human', depth, seed}
// Devuelve {winner:'X'|'O'|'draw', plies:[{player,move,value,nodes,prunes,time_ms}], seed}
export function playGame(specX, specO, seed = 1) {
  const rng = mulberry32(seed);
  let state = { board: Array(9).fill(EMPTY), turn: X };
  const plies = [];
  let guard = 0;
  while (!isTerminal(state.board) && guard++ < 20) {
    const spec = state.turn === X ? specX : specO;
    const agentRng = spec.type === 'random' ? mulberry32((seed * 7919 + plies.length * 104729) >>> 0) : rng;
    const dec = chooseMove(state, spec.type, { depth: spec.depth ?? 'full', rng: agentRng });
    if (dec.move === null) break;
    plies.push({ player: state.turn, move: dec.move, value: dec.value, nodes: dec.nodes, prunes: dec.prunes, time_ms: dec.time_ms });
    state = applyMove(state, dec.move);
  }
  return { winner: result(state.board) ?? 'draw', plies, seed, finalBoard: state.board };
}
