// Experimentos: casos de prueba, comparación Minimax vs alfa-beta,
// torneo contra el agente aleatorio y exportación CSV.
// No depende del DOM: puede ejecutarse en Node para correr "sin interfaz".

(function () {
  'use strict';
  const TTT = (globalThis.TTT = globalThis.TTT || {});
  const { X, O, result, getLegalMoves, applyMove, initialState, utility, chooseMove, playGame, bfs, dfs, dls, gameTreeNodes } = TTT;

  // Casos de prueba canónicos. Esta es la única fuente de verdad; la interfaz
  // los consume con getTestCases().
  const TEST_CASES = [
    {
      id: 'inicial',
      description: 'Posición inicial, turno X. Con juego perfecto el resultado es empate.',
      board: '.........',
      turn: 'X',
      expect: { result: 'draw' },
    },
    {
      id: 'victoria_inmediata',
      description: 'X tiene dos en fila (0,1) y la casilla 2 libre: debe ganar ya.',
      board: 'XX.OX.OO.',
      turn: 'X',
      expect: { result: 'X', move: [2] },
    },
    {
      id: 'bloqueo_amenaza',
      description: 'O amenaza ganar en la casilla 8 (diagonal 0,4,8). X debe bloquear en 8; tras bloquear, X contra-ataca y gana.',
      board: 'O.X.O.X..',
      turn: 'X',
      expect: { result: 'X', move: [8] },
    },
    {
      id: 'doble_amenaza',
      description: 'X tiene dos amenazas simultáneas (diagonales 0-4-8 y 2-4-6): gana con 6 u 8.',
      board: 'XOXOXO...',
      turn: 'X',
      expect: { result: 'X', move: [6, 8] },
    },
    {
      id: 'horizonte_limitado',
      description: 'Posición intermedia alcanzable donde la búsqueda limitada falla: con profundidad 1, 2 y 3 O cae en una derrota forzada; con búsqueda completa empata (juega 2).',
      board: '.X.O.X...',
      turn: 'O',
      expect: { result: 'draw' },
    },
    {
      id: 'empate_tablero_lleno',
      description: 'Tablero lleno sin ganador: empate.',
      board: 'XOXOOXXXO',
      turn: 'O',
      expect: { result: 'draw' },
    },
    {
      id: 'terminal_con_libres',
      description: 'X completó la fila superior en su 3.ª jugada y quedan 4 casillas libres: el juego terminó y no hay jugadas legales.',
      board: 'XXXOO....',
      turn: 'O',
      expect: { result: 'X' },
    },
  ];

  function getTestCases() {
    return TEST_CASES;
  }

  function stateFromCase(c) {
    return { board: c.board.split(''), turn: c.turn };
  }

  // Ejecuta una decisión del agente sobre un caso y devuelve el resultado observado.
  function runCase(c, agent = 'alphabeta', depth = 'full') {
    const state = stateFromCase(c);
    const terminal = result(state.board);
    const dec = decideMedian3(state, agent, depth);
    return {
      id: c.id,
      description: c.description,
      agent,
      depth,
      board: c.board,
      turn: c.turn,
      terminal,
      move: dec.move,
      value: dec.value,
      nodes: dec.nodes,
      prunes: dec.prunes,
      prunes_effective: dec.prunes_effective,
      max_depth_reached: dec.max_depth_reached,
      time_ms: dec.time_ms,
      time_ms_median3: dec.time_ms_median3,
      branching_factor: getLegalMoves(state).length,
      max_depth: depth === 'full' ? 9 : depth,
      expect: c.expect,
    };
  }

  // Verifica un caso: jugada esperada (si aplica) y resultado final de la partida
  // si el agente juega ambos bandos desde la posición.
  function checkCase(c, agent = 'alphabeta', depth = 'full') {
    const obs = runCase(c, agent, depth);
    const checks = [];
    let ok = true;

    if (obs.expect.move) {
      const allowed = Array.isArray(obs.expect.move) ? obs.expect.move : [obs.expect.move];
      const pass = obs.move !== null && allowed.includes(obs.move);
      checks.push({ name: 'jugada', expected: allowed.join('|'), observed: obs.move, pass });
      ok = ok && pass;
    }

    if (obs.expect.result) {
      let finalResult;
      if (obs.terminal !== null) {
        finalResult = obs.terminal;
      } else {
        finalResult = playGame({ type: agent, depth }, { type: agent, depth }, 999, stateFromCase(c)).winner;
      }
      const pass = finalResult === obs.expect.result;
      checks.push({ name: 'resultado', expected: obs.expect.result, observed: finalResult, pass });
      ok = ok && pass;
    }

    return { ...obs, checks, pass: ok };
  }

  // Ejecuta todos los casos de prueba con un agente/profundidad.
  function runAllCases(agent = 'alphabeta', depth = 'full') {
    return TEST_CASES.map((c) => checkCase(c, agent, depth));
  }

  // Decide 3 veces y devuelve la decisión con la mediana de los tiempos
  // (nodos, podas, valor y jugada son deterministas: iguales en las 3).
  function decideMedian3(state, agent, depth) {
    const runs = [0, 1, 2].map(() => chooseMove(state, agent, { depth }));
    const times = runs.map((r) => r.time_ms).sort((x, y) => x - y);
    return { ...runs[0], time_ms: runs[0].time_ms, time_ms_median3: times[1] };
  }

  // Comparación Minimax vs alfa-beta sobre una posición, mismas condiciones.
  function compareAgents(state, depth = 'full') {
    const mm = decideMedian3(state, 'minimax', depth);
    const ab = decideMedian3(state, 'alphabeta', depth);
    const reduction = mm.nodes > 0 ? 100 * (1 - ab.nodes / mm.nodes) : 0;
    return {
      board: state.board.join(''),
      turn: state.turn,
      depth,
      branching_factor: getLegalMoves(state).length,
      max_depth: depth === 'full' ? 9 : depth,
      minimax: mm,
      alphabeta: ab,
      reduction_pct: reduction,
      same_value: mm.value === ab.value,
      same_move: mm.move === ab.move,
    };
  }

  // Comparación sobre todos los casos de prueba.
  function compareAllCases(depth = 'full') {
    return TEST_CASES.filter((c) => result(c.board.split('')) === null).map((c) =>
      compareAgents(stateFromCase(c), depth)
    );
  }

  // Torneo: `games` partidas del agente de búsqueda contra aleatorio.
  // half = games/2 como X y half como O. Semillas registradas.
  function runTournament(agent = 'alphabeta', depth = 'full', games = 10, seedBase = 1000) {
    const rows = [];
    const half = Math.floor(games / 2);
    for (let i = 0; i < games; i++) {
      const asX = i < half;
      const seed = seedBase + i;
      const specSearch = { type: agent, depth };
      const specRand = { type: 'random', depth: 'full' };
      const g = playGame(asX ? specSearch : specRand, asX ? specRand : specSearch, seed);
      const searchWon = g.winner === (asX ? X : O);
      const draw = g.winner === 'draw';
      rows.push({
        agent,
        depth,
        side: asX ? 'X' : 'O',
        seed,
        seed_x: seed,
        seed_o: seed + 1,
        result: g.winner,
        outcome: draw ? 'draw' : searchWon ? 'win' : 'loss',
        plies: g.plies.length,
        nodes_total: g.plies.reduce((a, p) => a + (p.nodes || 0), 0),
        time_total_ms: g.plies.reduce((a, p) => a + (p.time_ms || 0), 0),
      });
    }
    // Resumen
    const summary = { agent, depth, games: rows.length, wins: 0, draws: 0, losses: 0 };
    for (const r of rows) {
      if (r.outcome === 'win') summary.wins++;
      else if (r.outcome === 'draw') summary.draws++;
      else summary.losses++;
    }
    const pct = (n) => Math.round((100 * n) / rows.length);
    Object.assign(summary, { win_pct: pct(summary.wins), draw_pct: pct(summary.draws), loss_pct: pct(summary.losses) });
    return { rows, summary };
  }

  // Búsqueda no adversaria (BFS/DFS/DLS) hasta profundidad 2 para comparar.
  function runSearchComparison(depth = 2) {
    const root = initialState();
    const mm = chooseMove(root, 'minimax', { depth });
    const ab = chooseMove(root, 'alphabeta', { depth });
    return {
      depth,
      bfs: bfs(root, depth),
      dfs: dfs(root, depth),
      dls: dls(root, depth),
      minimax: { nodes: mm.nodes, maxDepth: mm.max_depth_reached },
      alphabeta: { nodes: ab.nodes, prunes: ab.prunes, maxDepth: ab.max_depth_reached },
      gameTreeTotal: gameTreeNodes(root),
    };
  }

  // Valor exacto (búsqueda completa) de un estado, con memoria propia de los
  // experimentos de análisis. Los agentes NO la usan: Minimax y alfa-beta se
  // comparan sin caché compartida.
  const fullMemo = new Map();
  function fullValue(s) {
    const key = s.board.join('') + s.turn;
    if (!fullMemo.has(key)) fullMemo.set(key, utility(s, 0) ?? chooseMove(s, 'alphabeta', { depth: 'full' }).value);
    return fullMemo.get(key);
  }

  const outcomeLabel = (n) => (n > 0 ? 'gana' : n < 0 ? 'pierde' : 'empata');

  // Calidad de una jugada según el desenlace con juego perfecto, visto desde
  // quien mueve: best = lo mejor que podía lograr, got = lo que consigue.
  // Derrota forzada = pasar de una posición no perdida a una perdida.
  function moveQuality(state, move) {
    const sign = state.turn === X ? 1 : -1;
    const best = Math.sign(sign * fullValue(state));
    const got = Math.sign(sign * fullValue(applyMove(state, move)));
    return { best, got, forced_loss: best >= 0 && got < 0, optimal: got >= best };
  }

  // Métrica particular del enunciado: la MISMA posición con distintas
  // profundidades, registrando si el agente evita una derrota forzada.
  function compareDepths(state, depths = [1, 2, 3, 'full']) {
    if (result(state.board) !== null) return [];
    return [].concat(depths).map((depth) => {
      const dec = chooseMove(state, 'alphabeta', { depth });
      const q = moveQuality(state, dec.move);
      return {
        board: state.board.join(''),
        turn: state.turn,
        depth,
        move: dec.move,
        value: dec.value,
        nodes: dec.nodes,
        prunes: dec.prunes,
        prunes_effective: dec.prunes_effective,
        position_outcome: outcomeLabel(q.best),
        move_outcome: outcomeLabel(q.got),
        optimal: q.optimal,
        avoids_forced_loss: !q.forced_loss,
      };
    });
  }

  // Búsqueda limitada vs completa en TODAS las posiciones alcanzables no
  // terminales: ¿la jugada elegida a profundidad d conserva el desenlace
  // óptimo (gana / empata / pierde) para quien mueve? La memoria de valores
  // es solo de este experimento; los agentes no la usan.
  function limitedVsFull(depths = [1, 2, 3]) {
    const positions = [];
    const seen = new Set();
    (function visit(s) {
      const key = s.board.join('') + s.turn;
      if (seen.has(key) || result(s.board) !== null) return;
      seen.add(key);
      positions.push(s);
      for (const mv of getLegalMoves(s)) visit(applyMove(s, mv));
    })(initialState());

    return [].concat(depths).map((depth) => {
      // Categorías disjuntas: ganada->empate, ganada->perdida, empatada->perdida.
      const row = {
        depth,
        positions: positions.length,
        suboptimal: 0,
        suboptimal_pct: 0,
        win_to_draw: 0,
        win_to_loss: 0,
        draw_to_loss: 0,
        forced_losses: 0,
        example: '',
      };
      for (const s of positions) {
        const sign = s.turn === X ? 1 : -1; // valores desde quien mueve
        const best = Math.sign(sign * fullValue(s));
        const mv = chooseMove(s, 'alphabeta', { depth }).move;
        const got = Math.sign(sign * fullValue(applyMove(s, mv)));
        if (got >= best) continue;
        row.suboptimal++;
        if (best > 0 && got === 0) row.win_to_draw++;
        else if (best > 0) row.win_to_loss++;
        else row.draw_to_loss++;
        if (got < 0 && !row.example) row.example = `${s.board.join('')} turno ${s.turn}: juega ${mv} y queda perdido`;
      }
      row.forced_losses = row.win_to_loss + row.draw_to_loss;
      row.suboptimal_pct = positions.length > 0 ? +(100 * row.suboptimal / positions.length).toFixed(1) : 0;
      return row;
    });
  }

  // ---------- CSV ----------
  function csvEscape(v) {
    if (v === null || v === undefined) return '';
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function toCSV(rows, columns) {
    const header = columns.join(',');
    const body = rows.map((r) => columns.map((c) => csvEscape(r[c])).join(','));
    return [header, ...body].join('\n');
  }

  // depths: una profundidad o una lista (por defecto 1, 2 y completa).
  function positionsCSV(depths = [1, 2, 'full']) {
    const rows = [];
    for (const depth of [].concat(depths)) {
      for (const cmp of compareAllCases(depth)) {
        for (const [agent, r] of [['minimax', cmp.minimax], ['alphabeta', cmp.alphabeta]]) {
          rows.push({
            board: cmp.board, turn: cmp.turn, depth, agent,
            move: r.move, value: r.value, nodes: r.nodes, prunes: r.prunes,
            prunes_effective: r.prunes_effective, max_depth_reached: r.max_depth_reached,
            reduction_pct: agent === 'alphabeta' ? cmp.reduction_pct.toFixed(1) : '',
            branching_factor: cmp.branching_factor,
            max_depth: cmp.max_depth,
            time_ms: r.time_ms.toFixed(3),
            time_ms_median3: r.time_ms_median3.toFixed(3),
          });
        }
      }
    }
    return toCSV(rows, ['board', 'turn', 'depth', 'agent', 'move', 'value', 'nodes', 'prunes', 'prunes_effective', 'reduction_pct', 'branching_factor', 'max_depth', 'max_depth_reached', 'time_ms', 'time_ms_median3']);
  }

  function gamesCSV(agent = 'alphabeta', depth = 'full', games = 10, seedBase = 1000) {
    const { rows, summary } = runTournament(agent, depth, games, seedBase);
    const csv = toCSV(rows, ['agent', 'depth', 'side', 'seed', 'seed_x', 'seed_o', 'result', 'outcome', 'plies', 'nodes_total', 'time_total_ms']);
    return { csv, summary, rows };
  }

  function testsCSV(agent = 'alphabeta', depth = 'full') {
    const rows = runAllCases(agent, depth).map((r) => {
      const get = (name, key) => (r.checks.find((c) => c.name === name) || {})[key] ?? '';
      return {
        id: r.id, board: r.board, turn: r.turn, agent, depth,
        branching_factor: r.branching_factor,
        max_depth: r.max_depth,
        expected_move: get('jugada', 'expected'), observed_move: r.move ?? '',
        value: r.value ?? '',
        nodes: r.nodes,
        prunes: r.prunes,
        prunes_effective: r.prunes_effective,
        max_depth_reached: r.max_depth_reached,
        time_ms: r.time_ms.toFixed(3),
        time_ms_median3: r.time_ms_median3.toFixed(3),
        expected_result: get('resultado', 'expected'), observed_result: get('resultado', 'observed'),
        pass: r.pass,
      };
    });
    return toCSV(rows, [
      'id', 'board', 'turn', 'agent', 'depth', 'branching_factor', 'max_depth',
      'expected_move', 'observed_move', 'value', 'nodes', 'prunes', 'prunes_effective', 'max_depth_reached',
      'time_ms', 'time_ms_median3', 'expected_result', 'observed_result', 'pass',
    ]);
  }

  // Misma posición, varias profundidades: una fila por caso no terminal y profundidad.
  function depthComparisonCSV(depths = [1, 2, 3, 'full']) {
    const rows = [];
    for (const c of TEST_CASES) {
      for (const r of compareDepths(stateFromCase(c), depths)) rows.push({ id: c.id, ...r });
    }
    return toCSV(rows, [
      'id', 'board', 'turn', 'depth', 'move', 'value', 'nodes', 'prunes', 'prunes_effective',
      'position_outcome', 'move_outcome', 'optimal', 'avoids_forced_loss',
    ]);
  }

  function downloadCSV(filename, content) {
    if (typeof document === 'undefined') return content;
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    return content;
  }

  Object.assign(TTT, {
    TEST_CASES, getTestCases, runCase, checkCase, runAllCases, limitedVsFull, testsCSV,
    compareDepths, depthComparisonCSV, moveQuality,
    decideMedian3, compareAgents, compareAllCases, runTournament, runSearchComparison, toCSV,
    positionsCSV, gamesCSV, downloadCSV,
  });
})();
