// Agentes: aleatorio (con semilla), Minimax y Minimax con poda alfa-beta.
// Todos comparten reglas, evaluación, orden de acciones (índice ascendente)
// y desempate determinista (gana la primera acción de igual valor).
// Perspectiva fija: MAX = 'X'. Un ply = una acción/turno individual.

(function () {
  'use strict';
  const TTT = (globalThis.TTT = globalThis.TTT || {});
  const { X, EMPTY, result, legalMoves, applyMove, isTerminal, terminalValue, evaluate } = TTT;

  // PRNG determinista (mulberry32) para partidas reproducibles.
  function mulberry32(seed) {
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
  // ply = jugadas desde la raíz de la decisión (para preferir ganar antes).
  // prune=true activa la poda alfa-beta y cuenta cada corte en m.prunes.
  function minimax(board, turn, depth, ply, alpha, beta, m, prune) {
    m.nodes++;

    // Terminal ANTES del corte por profundidad
    const tv = terminalValue(board, ply);
    if (tv !== null) return tv;
    if (depth <= 0) return evaluate(board);

    const maximizing = turn === X;
    let best = maximizing ? -Infinity : Infinity;

    for (const mv of legalMoves(board)) {
      const child = applyMove({ board, turn }, mv);
      const val = minimax(child.board, child.turn, depth - 1, ply + 1, alpha, beta, m, prune);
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
  // depth: entero >= 1 o 'full' (búsqueda completa, profundidad Infinity).
  // agent: 'random' | 'minimax' | 'alphabeta'
  function chooseMove(state, agent, { depth = 2, rng = Math.random } = {}) {
    const t0 = now();
    const m = { nodes: 0, prunes: 0 };

    if (isTerminal(state.board)) {
      return { move: null, value: terminalValue(state.board, 0), nodes: 0, prunes: 0, time_ms: now() - t0 };
    }

    const moves = legalMoves(state.board);

    if (agent === 'random') {
      const mv = moves[Math.floor(rng() * moves.length) % moves.length];
      return { move: mv, value: null, nodes: 0, prunes: 0, time_ms: now() - t0 };
    }

    const d = depth === 'full' ? Infinity : depth;
    const prune = agent === 'alphabeta';
    const maximizing = state.turn === X;

    // La raíz es una llamada más: cuenta 1 nodo, igual que en el árbol de BFS.
    m.nodes++;

    // La raíz se recorre aquí (y no dentro de minimax) solo para recordar qué
    // jugada produjo el mejor valor. Alfa y beta se van actualizando entre los
    // hijos de la raíz, exactamente igual que en cualquier otro nivel: sin esto
    // el segundo y siguientes hijos se buscaban con la ventana (-inf, +inf) y,
    // a profundidad 2, alfa-beta no podía podar nada.
    let alpha = -Infinity;
    let beta = Infinity;
    let bestMove = moves[0];
    let bestVal = maximizing ? -Infinity : Infinity;

    for (const mv of moves) {
      const child = applyMove(state, mv);
      const val = minimax(child.board, child.turn, d - 1, 1, alpha, beta, m, prune);
      // Desigualdad estricta: ante empate se queda la primera jugada (menor índice).
      if (maximizing ? val > bestVal : val < bestVal) {
        bestVal = val;
        bestMove = mv;
      }
      if (maximizing) alpha = Math.max(alpha, bestVal);
      else beta = Math.min(beta, bestVal);
    }

    return { move: bestMove, value: bestVal, nodes: m.nodes, prunes: m.prunes, time_ms: now() - t0 };
  }

  // Ejecuta una partida completa entre dos configuraciones de agente.
  // agentSpec = {type:'random'|'minimax'|'alphabeta', depth}
  // Devuelve {winner:'X'|'O'|'draw', plies:[{player,move,value,nodes,prunes,time_ms}], seed}
  function playGame(specX, specO, seed = 1) {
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

  Object.assign(TTT, { mulberry32, chooseMove, playGame });
})();
