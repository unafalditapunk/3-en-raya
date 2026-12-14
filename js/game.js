// Reglas del juego de tres en raya.
// Estado: { board: array[9] con 'X' | 'O' | '.', turn: 'X' | 'O' }
//
// Definición formal del juego y dónde está cada función:
//   S0  (estado inicial)  -> initialState()
//   PLAYER(s)             -> getCurrentPlayer(state)
//   ACTIONS(s)            -> getLegalMoves(state)
//   RESULT(s, a)          -> applyMove(state, a)   (devuelve un estado nuevo)
//   TERMINAL-TEST(s)      -> isTerminal(state)
//   UTILITY(s)            -> utility(state, ply) en evaluation.js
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

  // Antes era player(state). Nombre explícito pedido por la profesora.
  // PLAYER(s): a quién le toca mover.
  function getCurrentPlayer(state) {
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

  // Antes era isTerminal(board). Ahora recibe el estado completo.
  function isTerminal(state) {
    return result(state.board) !== null;
  }

  // Antes era legalMoves(board). Ahora recibe el estado completo, como
  // getLegalMoves(state) en la lista de funciones fundamentales.
  // Una posición terminal no tiene acciones legales (la partida ya terminó),
  // aunque queden casillas libres: así el factor de ramificación es 0 ahí.
  function getLegalMoves(state) {
    const moves = [];
    if (result(state.board) !== null) return moves;
    for (let i = 0; i < 9; i++) if (state.board[i] === EMPTY) moves.push(i);
    return moves;
  }

  // Aplica una jugada y cambia el turno. No muta el estado original.
  function applyMove(state, move) {
    if (!Number.isInteger(move) || move < 0 || move > 8 || state.board[move] !== EMPTY) {
      throw new Error(`Jugada ilegal: la casilla ${move} no está libre`);
    }
    const board = state.board.slice();
    board[move] = state.turn;
    return { board, turn: other(state.turn) };
  }

  // 'XOX.OX...' -> ['X','O','X','.','O','X','.','.','.']
  // Acepta minusculas y espacios.
  function boardFromString(str) {
    const clean = str.toUpperCase().replace(/[\s_]/g, '');
    if (clean.length !== 9) throw new Error(`Tablero inválido: se esperaban 9 casillas, llegaron ${clean.length}`);
    const board = clean.split('').map((c) => (c === '.' || c === '-' || c === '0' || c === '_' ? EMPTY : c));
    const bad = board.find((c) => c !== X && c !== O && c !== EMPTY);
    if (bad !== undefined) throw new Error(`Tablero inválido: carácter no permitido "${bad}" (use X, O o .)`);
    return board;
  }

  function parseState(input) {
    // Acepta {board: 'XOX...', turn: 'X'} o {board: [...], turn: 'X'}
    const board = Array.isArray(input.board) ? input.board.slice() : boardFromString(input.board);
    if (board.length !== 9 || board.some((c) => c !== X && c !== O && c !== EMPTY)) {
      throw new Error('Tablero inválido: se esperaban 9 casillas con X, O o .');
    }
    const turn = (input.turn || X).toUpperCase();
    if (turn !== X && turn !== O) throw new Error(`Turno inválido: ${input.turn}`);
    return { board, turn };
  }

  // ¿Se puede llegar a este estado jugando desde la posición inicial con las
  // reglas del juego? Se calcula de forma exacta enumerando una sola vez los
  // 5.478 estados alcanzables (los terminales no se expanden). Sirve para
  // advertir al cargar posiciones imposibles como 'XXX.O....' (3 X y 1 O).
  let reachableSet = null;
  function buildReachable() {
    const set = new Set();
    (function visit(state) {
      const key = state.board.join('') + state.turn;
      if (set.has(key)) return;
      set.add(key);
      for (const mv of getLegalMoves(state)) visit(applyMove(state, mv));
    })(initialState());
    return set;
  }

  function isReachable(state) {
    if (!reachableSet) reachableSet = buildReachable();
    return reachableSet.has(state.board.join('') + state.turn);
  }

  Object.assign(TTT, {
    EMPTY, X, O, WIN_LINES,
    initialState, getCurrentPlayer, other, winner, result, isTerminal,
    getLegalMoves, applyMove, boardFromString, parseState, isReachable,
  });
})();
