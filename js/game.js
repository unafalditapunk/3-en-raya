// Reglas del juego de tres en raya.
// Estado: { board: array[9] con 'X' | 'O' | '.', turn: 'X' | 'O' }
//
// Definición formal del juego y dónde está cada función:
//   S0  (estado inicial)  -> initialState()
//   PLAYER(s)             -> player(state)
//   ACTIONS(s)            -> legalMoves(board)
//   RESULT(s, a)          -> applyMove(state, a)   (devuelve un estado nuevo)
//   TERMINAL-TEST(s)      -> isTerminal(board)
//   UTILITY(s)            -> terminalValue(board, ply) en evaluation.js
// Ojo: result(board) NO es RESULT(s, a); devuelve el desenlace ('X' | 'O' | 'draw' | null).
//
// Script clásico (sin import/export) para que index.html funcione abriéndolo
// con doble clic (file://). Todo se publica en el espacio de nombres global
// TTT. En Node se carga con `import './js/game.js'` y se lee globalThis.TTT.
// Orden de carga: game.js -> evaluation.js -> agents.js -> search.js -> experiments.js

(function () {
  'use strict';
  const TTT = (globalThis.TTT = globalThis.TTT || {});

  const EMPTY = '.';
  const X = 'X';
  const O = 'O';

  const WIN_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // filas
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // columnas
    [0, 4, 8], [2, 4, 6],            // diagonales
  ];

  function initialState() {
    return { board: Array(9).fill(EMPTY), turn: X };
  }

  // PLAYER(s): a quién le toca mover.
  function player(state) {
    return state.turn;
  }

  function other(p) {
    return p === X ? O : X;
  }

  function winner(board) {
    for (const line of WIN_LINES) {
      const a = board[line[0]];
      if (a !== EMPTY && a === board[line[1]] && a === board[line[2]]) return a;
    }
    return null;
  }

  // Resultado terminal: 'X' | 'O' | 'draw' | null (partida en curso)
  function result(board) {
    const w = winner(board);
    if (w) return w;
    if (board.every((c) => c !== EMPTY)) return 'draw';
    return null;
  }

  function isTerminal(board) {
    return result(board) !== null;
  }

  function legalMoves(board) {
    const moves = [];
    for (let i = 0; i < 9; i++) if (board[i] === EMPTY) moves.push(i);
    return moves;
  }

  // Aplica una jugada y cambia el turno. No muta el estado original.
  function applyMove(state, move) {
    const board = state.board.slice();
    board[move] = state.turn;
    return { board, turn: other(state.turn) };
  }

  // 'XOX.OX...' -> ['X','O','X','.','O','X','.','.','.']
  // Acepta minusculas y espacios.
  function boardFromString(str) {
    const clean = str.toUpperCase().replace(/[\s_]/g, '');
    if (clean.length !== 9) throw new Error(`Tablero inválido: se esperaban 9 casillas, llegaron ${clean.length}`);
    return clean.split('').map((c) => (c === '.' || c === '-' || c === '0' || c === '_' ? EMPTY : c));
  }

  function parseState(input) {
    // Acepta {board: 'XOX...', turn: 'X'} o {board: [...], turn: 'X'}
    const board = Array.isArray(input.board) ? input.board.slice() : boardFromString(input.board);
    const turn = (input.turn || X).toUpperCase();
    if (turn !== X && turn !== O) throw new Error(`Turno inválido: ${input.turn}`);
    return { board, turn };
  }

  Object.assign(TTT, {
    EMPTY, X, O, WIN_LINES,
    initialState, player, other, winner, result, isTerminal,
    legalMoves, applyMove, boardFromString, parseState,
  });
})();
