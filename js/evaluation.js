// Evaluación heurística desde la perspectiva fija de MAX = 'X'.
// Los valores terminales (±10) dominan cualquier evaluación no terminal,
// que está acotada al intervalo [-9, 9].

import { WIN_LINES, EMPTY, X, O, winner } from './game.js';

export const TERMINAL_VALUE = 10;

export function terminalValue(board) {
  const w = winner(board);
  if (w === X) return TERMINAL_VALUE;
  if (w === O) return -TERMINAL_VALUE;
  if (board.every((c) => c !== EMPTY)) return 0;
  return null; // no terminal
}

// Puntuación heurística de una posición NO terminal, perspectiva de X.
export function evaluate(board) {
  const tv = terminalValue(board);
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

  // Acotar para que el terminal ±10 siempre domine
  return Math.max(-9, Math.min(9, score));
}
