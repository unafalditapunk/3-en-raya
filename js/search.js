// Algoritmos de búsqueda no adversarios (BFS, DFS, DLS) sobre el árbol del juego.
// Sirven para comparar exploración por niveles/profundidad con la recursión de Minimax.
// No modelan al adversario: no alternan MAX/MIN ni usan valores terminales.

(function () {
  'use strict';
  const TTT = (globalThis.TTT = globalThis.TTT || {});
  const { legalMoves, applyMove, isTerminal } = TTT;

  // Genera los estados hijos de un estado (sin mutar el padre).
  function successors(state) {
    if (isTerminal(state.board)) return [];
    return legalMoves(state.board).map((mv) => applyMove(state, mv));
  }

  // Devuelve { nodesPerLevel: [n0, n1, ...], totalNodes, maxDepth }.
  // nodesPerLevel[d] = estados visitados (extraídos de la frontera) a profundidad d.
  function bfs(root, maxDepth = Infinity) {
    const nodesPerLevel = [];
    const queue = [{ state: root, depth: 0 }];
    let total = 0;
    let maxDepthSeen = 0;
    while (queue.length) {
      const { state, depth } = queue.shift();
      if (depth > maxDepth) continue;
      nodesPerLevel[depth] = (nodesPerLevel[depth] || 0) + 1;
      total++;
      if (depth > maxDepthSeen) maxDepthSeen = depth;
      if (depth >= maxDepth) continue;
      for (const child of successors(state)) queue.push({ state: child, depth: depth + 1 });
    }
    return { nodesPerLevel, totalNodes: total, maxDepth: maxDepthSeen };
  }

  // DFS recursivo con profundidad máxima de seguridad.
  function dfs(root, maxDepth = Infinity) {
    const nodesPerLevel = [];
    let total = 0;
    let maxDepthSeen = 0;

    function visit(state, depth) {
      nodesPerLevel[depth] = (nodesPerLevel[depth] || 0) + 1;
      total++;
      if (depth > maxDepthSeen) maxDepthSeen = depth;
      if (depth >= maxDepth || isTerminal(state.board)) return;
      for (const child of successors(state)) visit(child, depth + 1);
    }

    visit(root, 0);
    return { nodesPerLevel, totalNodes: total, maxDepth: maxDepthSeen };
  }

  // DFS con límite de profundidad (Depth-Limited Search).
  function dls(root, limit) {
    return dfs(root, limit);
  }

  // Explora el árbol de juego completo con poda por terminal y devuelve
  // el total de llamadas recursivas, para comparar con Minimax.
  function gameTreeNodes(root) {
    const m = { nodes: 0 };
    (function rec(board, turn) {
      m.nodes++;
      if (isTerminal(board)) return;
      for (const mv of legalMoves(board)) {
        const child = applyMove({ board, turn }, mv);
        rec(child.board, child.turn);
      }
    })(root.board, root.turn);
    return m.nodes;
  }

  Object.assign(TTT, { bfs, dfs, dls, gameTreeNodes });
})();
