// Evaluación heurística desde la perspectiva fija de MAX = 'X'.
//
// Valores terminales ajustados por ply: ganar vale TERMINAL_VALUE - ply y
// perder -(TERMINAL_VALUE - ply), donde ply = número de jugadas desde la raíz
// de la decisión. Así el agente prefiere la victoria más rápida y, si pierde,
// la derrota más lejana. Como un tablero tiene como máximo 9 plies, un
// terminal vale al menos |100 - 9| = 91, y siempre domina a la evaluación no
// terminal, acotada al intervalo [-9, 9].

(function () {
  'use strict';
  const TTT = (globalThis.TTT = globalThis.TTT || {});
  const { WIN_LINES, EMPTY, X, O, winner } = TTT;

  const TERMINAL_VALUE = 100;

  // Antes era terminalValue(board, ply). Ahora utility(state, ply) recibe el
  // estado completo, como en la lista de funciones fundamentales.
  // Valor de una posición terminal vista `ply` jugadas después de la raíz.
  // Devuelve null si la posición no es terminal.
  function utility(state, ply = 0) {
    const board = state.board;
    const w = winner(board);
    if (w === X) return TERMINAL_VALUE - ply;
    if (w === O) return -(TERMINAL_VALUE - ply);
    if (board.every((c) => c !== EMPTY)) return 0;
    return null; // no terminal
  }

  // Antes era evaluate(board). Ahora evaluate(state) recibe el estado completo.
  // Puntuación heurística de una posición NO terminal, perspectiva de X.
  function evaluate(state) {
    const board = state.board;
    const tv = utility(state);
    if (tv !== null) return tv;

    let score = 0;
    let xTwo = 0; // líneas abiertas con 2 marcas de X (amenazas)
    let oTwo = 0;

    for (const line of WIN_LINES) {
      let xs = 0, os = 0;
      for (const i of line) {
        const c = board[i];
        if (c === X) xs++;
        else if (c === O) os++;
      }
      if (xs > 0 && os > 0) continue; // línea muerta
      if (xs === 1) score += 1;
      else if (xs === 2) { score += 3; xTwo++; }
      if (os === 1) score -= 1;
      else if (os === 2) { score -= 3; oTwo++; }
    }

    // Control del centro
    if (board[4] === X) score += 1;
    else if (board[4] === O) score -= 1;

    // Amenazas dobles: dos líneas abiertas de 2 marcas a la vez
    if (xTwo >= 2) score += 4;
    if (oTwo >= 2) score -= 4;

    // Acotar para que cualquier terminal (|valor| >= 91) siempre domine
    return Math.max(-9, Math.min(9, score));
  }

  Object.assign(TTT, { TERMINAL_VALUE, utility, evaluate });
})();
