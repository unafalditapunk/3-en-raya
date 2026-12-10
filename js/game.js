// Reglas del juego de tres en raya.
// Estado: { board: array[9] con 'X' | 'O' | '.', turn: 'X' | 'O' }

export const EMPTY = '.';
export const X = 'X';
export const O = 'O';

export const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // filas
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // columnas
  [0, 4, 8], [2, 4, 6],            // diagonales
];

export function initialState() {
  return { board: Array(9).fill(EMPTY), turn: X };
}

export function cloneState(state) {
  return { board: state.board.slice(), turn: state.turn };
}

export function other(player) {
  return player === X ? O : X;
}

export function winner(board) {
  for (const line of WIN_LINES) {
    const a = board[line[0]];
    if (a !== EMPTY && a === board[line[1]] && a === board[line[2]]) return a;
  }
  return null;
}

// Resultado terminal: 'X' | 'O' | 'draw' | null (partida en curso)
export function result(board) {
  const w = winner(board);
  if (w) return w;
  if (board.every((c) => c !== EMPTY)) return 'draw';
  return null;
}

export function isTerminal(board) {
  return result(board) !== null;
}

export function legalMoves(board) {
  const moves = [];
  for (let i = 0; i < 9; i++) if (board[i] === EMPTY) moves.push(i);
  return moves;
}

// Aplica una jugada y cambia el turno. No muta el estado original.
export function applyMove(state, move) {
  const board = state.board.slice();
  board[move] = state.turn;
  return { board, turn: other(state.turn) };
}

// 'XOX.OX...' -> ['X','O','X','.','O','X','.','.','.']
// Acepta minusculas y espacios.
export function boardFromString(str) {
  const clean = str.toUpperCase().replace(/[\s_]/g, '');
  if (clean.length !== 9) throw new Error(`Tablero inválido: se esperaban 9 casillas, llegaron ${clean.length}`);
  return clean.split('').map((c) => (c === '.' || c === '-' || c === '0' || c === '_' ? EMPTY : c));
}

export function boardToString(board) {
  return board.join('');
}

export function parseState(input) {
  // Acepta {board: 'XOX...', turn: 'X'} o {board: [...], turn: 'X'}
  const board = Array.isArray(input.board) ? input.board.slice() : boardFromString(input.board);
  const turn = (input.turn || X).toUpperCase();
  if (turn !== X && turn !== O) throw new Error(`Turno inválido: ${input.turn}`);
  return { board, turn };
}
