// Agentes: aleatorio (con semilla), Minimax y Minimax con poda alfa-beta.
// Todos comparten reglas, evaluación, orden de acciones (índice ascendente)
// y desempate determinista (gana la primera acción de igual valor).
// Perspectiva fija: MAX = 'X'. Un ply = una acción/turno individual.

(function () {
  'use strict';
  const TTT = (globalThis.TTT = globalThis.TTT || {});
  const { X, O, result, getCurrentPlayer, initialState, getLegalMoves, applyMove, isTerminal, utility, evaluate } = TTT;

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
  // prune=true activa la poda alfa-beta. m.prunes cuenta cada corte (beta <= alpha);
  // m.prunesEffective cuenta solo los cortes que dejan al menos un hermano sin
  // visitar (el corte en el último hijo no ahorra nada). m.maxPly registra la
  // mayor profundidad realmente alcanzada.
  function minimax(board, turn, depth, ply, alpha, beta, m, prune) {
    m.nodes++;
    if (ply > m.maxPly) m.maxPly = ply;

    // Terminal ANTES del corte por profundidad
    const tv = utility({ board, turn }, ply);
    if (tv !== null) return tv;
    if (depth <= 0) return evaluate({ board, turn });

    const maximizing = turn === X;
    let best = maximizing ? -Infinity : Infinity;

    const moves = getLegalMoves({ board, turn });
    for (let i = 0; i < moves.length; i++) {
      const mv = moves[i];
      const child = applyMove({ board, turn }, mv);
      const val = minimax(child.board, child.turn, depth - 1, ply + 1, alpha, beta, m, prune);
      if (maximizing) {
        if (val > best) best = val;
        if (val > alpha) alpha = val;
      } else {
        if (val < best) best = val;
        if (val < beta) beta = val;
      }
      if (prune && beta <= alpha) {
        m.prunes++;
        if (i < moves.length - 1) m.prunesEffective++;
        break;
      }
    }
    return best;
  }

  // Decide una jugada. Devuelve {move, value, nodes, prunes, prunes_effective,
  // max_depth_reached, time_ms}.
  // depth: entero >= 1 o 'full' (búsqueda completa, profundidad Infinity).
  // agent: 'random' | 'minimax' | 'alphabeta'
  function chooseMove(state, agent, { depth = 2, rng = Math.random } = {}) {
    const t0 = now();
    const m = { nodes: 0, prunes: 0, prunesEffective: 0, maxPly: 0 };

    if (isTerminal(state)) {
      return { move: null, value: utility(state, 0), nodes: 0, prunes: 0, prunes_effective: 0, max_depth_reached: 0, time_ms: now() - t0 };
    }

    const moves = getLegalMoves(state);

    if (agent === 'random') {
      const mv = moves[Math.floor(rng() * moves.length) % moves.length];
      return { move: mv, value: null, nodes: 0, prunes: 0, prunes_effective: 0, max_depth_reached: 0, time_ms: now() - t0 };
    }

    const d = depth === 'full' ? Infinity : depth;
    const prune = agent === 'alphabeta';
    const maximizing = getCurrentPlayer(state) === X;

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

    return {
      move: bestMove, value: bestVal, nodes: m.nodes, prunes: m.prunes,
      prunes_effective: m.prunesEffective, max_depth_reached: m.maxPly, time_ms: now() - t0,
    };
  }

  // Valor minimax exacto de cada jugada legal (sin poda: con alfa-beta los
  // valores de las jugadas no elegidas serían cotas). Muestra por qué el agente
  // elige lo que elige y qué jugadas empatan.
  function moveValues(state, depth = 'full') {
    const d = depth === 'full' ? Infinity : depth;
    const m = { nodes: 0, prunes: 0, prunesEffective: 0, maxPly: 0 };
    return getLegalMoves(state).map((mv) => {
      const c = applyMove(state, mv);
      return { move: mv, value: minimax(c.board, c.turn, d - 1, 1, -Infinity, Infinity, m, false) };
    });
  }

  // Interfaz común de agente: act(estado) -> decisión. El ciclo del juego no
  // sabe qué agente tiene delante: le pasa lo que percibe y aplica lo que decide.
  // spec = {type:'random'|'minimax'|'alphabeta', depth}
  function createAgent({ type, depth = 'full' }, seed = 1) {
    const rng = mulberry32(seed);
    return { type, depth, act: (state) => chooseMove(state, type, { depth, rng }) };
  }

  // Ciclo agente-entorno: percibir el estado, decidir con act() y actuar.
  // Devuelve {winner:'X'|'O'|'draw', plies:[{player,move,value,nodes,prunes,time_ms}], seed}
  function playGame(specX, specO, seed = 1, start = initialState()) {
    const agents = { [X]: createAgent(specX, seed), [O]: createAgent(specO, seed + 1) };
    let state = { board: start.board.slice(), turn: start.turn };
    const plies = [];
    while (!isTerminal(state)) {
      const mover = getCurrentPlayer(state);   // percibir
      const dec = agents[mover].act(state);    // decidir
      plies.push({ player: mover, ...dec });
      state = applyMove(state, dec.move);      // actuar
    }
    return { winner: result(state.board), plies, seed, finalBoard: state.board };
  }

  Object.assign(TTT, { mulberry32, chooseMove, moveValues, createAgent, playGame });
})();
