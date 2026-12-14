// UI: render del tablero, controles y paneles de métricas/experimentos.

(function () {
  'use strict';
  const {
    X, O, EMPTY, result, winner, WIN_LINES, getLegalMoves, isTerminal,
    initialState, parseState, isReachable,
    chooseMove, moveValues, mulberry32, decideMedian3,
    getTestCases, runAllCases, compareAgents, compareAllCases, compareDepths, limitedVsFull,
    runTournament, gamesCSV, positionsCSV, downloadCSV, runSearchComparison,
  } = globalThis.TTT;

  const state = {
    board: initialState().board,
    turn: X,
    history: [],
  };
  let rng = mulberry32(1);
  let pendingAgentMove = false;
  // Se incrementa al reiniciar o cargar una posición: una jugada de IA que
  // estaba programada para la partida anterior se descarta.
  let generation = 0;

  const $ = (id) => document.getElementById(id);
  const boardEl = $('board');
  const turnEl = $('turn-indicator');
  const resultEl = $('game-result');
  const metricsBody = $('metrics-body');

  function depthValue() {
    const v = $('depth').value;
    return v === 'full' ? 'full' : parseInt(v, 10);
  }

  function depthLabel(d) {
    return d === 'full' ? 'Completa' : d;
  }

  // En la interfaz el tablero se lee por filas; en CSV/JSON se guarda sin "_".
  function formatBoard(board) {
    const s = Array.isArray(board) ? board.join('') : String(board);
    return s.length === 9 ? `${s.slice(0, 3)}_${s.slice(3, 6)}_${s.slice(6, 9)}` : s;
  }

  // Índice 0-8 -> "2 (fila 1, col 3)". Acepta listas separadas por "|".
  function moveLabel(value) {
    if (value === null || value === undefined || value === '' || value === 'null') return '—';
    return String(value).split('|').map((part) => {
      const n = parseInt(part, 10);
      if (Number.isNaN(n)) return part;
      return `${n} (fila ${Math.floor(n / 3) + 1}, col ${(n % 3) + 1})`;
    }).join(' o ');
  }

  function agentFor(turn) {
    return turn === X ? $('agent-x').value : $('agent-o').value;
  }

  function currentState() {
    return { board: state.board.slice(), turn: state.turn };
  }

  // Secuencia de jugadas en dos columnas: X a la izquierda, O a la derecha.
  // La última jugada se resalta dentro de la tabla.
  function renderHistory() {
    const el = $('move-history');
    el.innerHTML = '';
    if (state.history.length === 0) {
      const p = document.createElement('p');
      p.textContent = state.board.some((c) => c !== EMPTY)
        ? 'Sin jugadas registradas desde esta posición'
        : 'Jugadas: —';
      el.appendChild(p);
      return;
    }
    const xMoves = state.history.filter((h) => h.player === X);
    const oMoves = state.history.filter((h) => h.player === O);
    const last = state.history[state.history.length - 1];
    const table = document.createElement('table');
    table.className = 'history-table';
    const caption = document.createElement('caption');
    caption.textContent = 'Jugadas (índice 0–8)';
    table.appendChild(caption);
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    for (const player of [X, O]) {
      const th = document.createElement('th');
      th.textContent = player;
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);
    const tbody = document.createElement('tbody');
    for (let i = 0; i < Math.max(xMoves.length, oMoves.length); i++) {
      const tr = document.createElement('tr');
      for (const [player, moves] of [[X, xMoves], [O, oMoves]]) {
        const td = document.createElement('td');
        td.className = player === X ? 'x' : 'o';
        const h = moves[i];
        td.textContent = h ? h.move : '—';
        if (h && h === last) td.classList.add('last-move');
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    el.appendChild(table);
  }

  // ---------- Render ----------
  function render() {
    boardEl.innerHTML = '';
    const w = winner(state.board);
    const winningCells = new Set();
    if (w) {
      for (const line of WIN_LINES) {
        if (line.every((i) => state.board[i] === w)) line.forEach((i) => winningCells.add(i));
      }
    }
    const terminal = isTerminal(state);
    const moves = getLegalMoves(state);

    for (let i = 0; i < 9; i++) {
      const btn = document.createElement('button');
      btn.className = `cell ${state.board[i] === X ? 'x' : state.board[i] === O ? 'o' : ''}`;
      if (winningCells.has(i)) btn.classList.add('win');
      btn.textContent = state.board[i] === EMPTY ? '' : state.board[i];
      const canClick = !terminal && moves.includes(i) && agentFor(state.turn) === 'human';
      btn.disabled = !canClick;
      btn.dataset.index = i;
      const content = state.board[i] === EMPTY ? 'vacía' : state.board[i];
      btn.setAttribute('aria-label', `Casilla ${i}, fila ${Math.floor(i / 3) + 1}, columna ${(i % 3) + 1}, ${content}`);
      btn.addEventListener('click', () => onCellClick(i));
      boardEl.appendChild(btn);
    }

    const res = result(state.board);
    if (res === 'draw') {
      turnEl.textContent = 'Partida terminada';
      turnEl.className = 'turn-indicator';
      resultEl.textContent = '🤝 Empate';
      resultEl.className = 'game-result';
      resultEl.style.color = '';
    } else if (res) {
      turnEl.textContent = 'Partida terminada';
      turnEl.className = 'turn-indicator';
      resultEl.textContent = `🏆 Gana ${res}`;
      resultEl.className = 'game-result';
      resultEl.style.color = res === X ? '#89b4fa' : '#f38ba8';
    } else {
      const agent = agentFor(state.turn);
      turnEl.textContent = agent === 'human' ? `Turno: ${state.turn} (humano)` : `Turno: ${state.turn} (${agent})`;
      turnEl.className = `turn-indicator ${state.turn === X ? 'x' : 'o'}`;
      resultEl.textContent = '';
      resultEl.style.color = '';
    }

    $('position-info').textContent =
      `Tablero: ${formatBoard(state.board)}\nTurno: ${state.turn}\nTerminal: ${terminal}\n` +
      `Acciones legales: ${moves.length} · Factor de ramificación: ${moves.length}\n` +
      `Agente X: ${agentFor(X)} · Agente O: ${agentFor(O)} · Profundidad: ${depthLabel(depthValue())}`;

    renderHistory();
  }

  // ---------- Juego ----------
  function agentLabel(agent) {
    if (agent === 'human') return 'Humano';
    if (agent === 'random') return 'Aleatorio';
    if (agent === 'minimax') return 'Minimax';
    if (agent === 'alphabeta') return 'Alfa-beta';
    return agent;
  }

  function onCellClick(i) {
    if (isTerminal(state) || agentFor(state.turn) !== 'human') return;
    if (!getLegalMoves(state).includes(i)) return;
    doHumanMove(i);
  }

  function doHumanMove(i) {
    const mover = state.turn;
    const branchingFactor = getLegalMoves(state).length;
    applyDecision(
      { move: i, value: null, nodes: null, prunes: null, prunes_effective: null, max_depth_reached: null, time_ms: null, time_ms_median3: null },
      mover,
      'human',
      { branchingFactor, maxDepth: null },
    );
  }

  function applyDecision(dec, mover, agent, context) {
    state.board[dec.move] = mover;
    state.history.push({ player: mover, move: dec.move });
    state.turn = mover === X ? O : X;
    addMetricsRow(mover, agent, dec, context);
    render();
    maybeAgentMove();
  }

  function maybeAgentMove() {
    if (isTerminal(state) || pendingAgentMove) return;
    const agent = agentFor(state.turn);
    if (agent === 'human') return;
    pendingAgentMove = true;
    const gen = generation;
    // pequeño retardo para que la UI no se sienta instantánea en agentes rápidos
    setTimeout(() => {
      if (gen !== generation) return; // la partida cambió mientras esperaba
      // Si el usuario cambió el agente de este lado mientras esperaba, no se
      // juega con el agente anterior: se vuelve a decidir con el actual.
      if (agentFor(state.turn) !== agent) { pendingAgentMove = false; maybeAgentMove(); return; }
      const st = currentState();
      const depth = depthValue();
      const branchingFactor = getLegalMoves(st).length;
      const maxDepth = depth === 'full' ? 9 : depth;
      const dec = agent === 'random'
        ? chooseMove(st, agent, { depth, rng })
        : decideMedian3(st, agent, depth);
      pendingAgentMove = false;
      if (dec.move === null) { render(); return; }
      // Razonamiento del agente: valor de cada jugada que consideró.
      renderMoveValues(st.board, agent === 'random' ? null : moveValues(st, depth), dec.move, st.turn);
      applyDecision(dec, st.turn, agent, { branchingFactor, maxDepth });
    }, 30);
  }

  function valueMeaning(v) {
    if (v === 0) return 'empate';
    if (v >= 91) return `X gana en ${100 - v} jugada(s)`;
    if (v <= -91) return `O gana en ${100 + v} jugada(s)`;
    return v > 0 ? 'posición favorable a X' : 'posición favorable a O';
  }

  function addMetricsRow(player, agent, dec, context) {
    metricsBody.innerHTML = '';
    const tr = document.createElement('tr');
    const dash = (v) => (v === null || v === undefined ? '—' : v);
    const cells = [
      player,
      agentLabel(agent),
      dash(dec.move),
      dash(dec.value),
      dash(dec.nodes),
      dash(dec.prunes),
      dash(dec.prunes_effective),
      dec.time_ms === null || dec.time_ms === undefined ? '—' : dec.time_ms.toFixed(2),
      dec.time_ms_median3 === null || dec.time_ms_median3 === undefined ? '—' : dec.time_ms_median3.toFixed(2),
    ];
    cells.forEach((c) => {
      const td = document.createElement('td');
      td.textContent = c;
      tr.appendChild(td);
    });
    metricsBody.appendChild(tr);
    const depthText = context.maxDepth === null || context.maxDepth === undefined
      ? '—'
      : context.maxDepth === 9 ? '9 (completa)' : context.maxDepth;
    const reached = dec.max_depth_reached === null || dec.max_depth_reached === undefined ? '—' : dec.max_depth_reached;
    $('decision-context').textContent =
      `Factor de ramificación: ${context.branchingFactor} · Profundidad máxima (límite): ${depthText} · Profundidad alcanzada: ${reached}`;
  }

  // Tablero pequeño con el valor (perspectiva de X) de cada jugada candidata.
  // Resalta la elegida, marca con * las que empatan con ella y con un borde
  // las que tienen el mejor valor para el jugador que mueve.
  function renderMoveValues(board, values, chosen, turn) {
    const el = $('move-values');
    const summary = $('move-values-summary');
    el.innerHTML = '';
    if (!values) {
      el.classList.add('hidden');
      summary.textContent = '';
      return;
    }
    el.classList.remove('hidden');
    const byMove = new Map(values.map((v) => [v.move, v.value]));
    const chosenValue = byMove.get(chosen);
    const allValues = values.map((v) => v.value);
    const bestValue = turn === X ? Math.max(...allValues) : Math.min(...allValues);
    for (let i = 0; i < 9; i++) {
      const cell = document.createElement('div');
      cell.className = 'mv-cell';
      if (board[i] !== EMPTY) {
        cell.textContent = board[i];
        cell.classList.add('taken');
      } else {
        const v = byMove.get(i);
        cell.textContent = v === chosenValue && i !== chosen ? `${v}*` : v;
        cell.title = `Jugar ${i}: valor ${v} (${valueMeaning(v)})`;
        if (v === bestValue) cell.classList.add('best');
        if (i === chosen) cell.classList.add('chosen');
      }
      el.appendChild(cell);
    }
    const target = turn === X ? 'X elige el máximo' : 'O elige el mínimo';
    summary.textContent =
      `Jugada elegida: ${chosen} (valor ${chosenValue}). Mejor valor: ${bestValue} ` +
      `(${valueMeaning(bestValue)}). ${target}; * = empata con la elegida.`;
  }

  // ---------- Controles ----------
  // Pone un tablero nuevo (inicial o cargado), descarta jugadas de IA
  // pendientes y deja que mueva la IA si le toca.
  function startFrom(board, turn) {
    generation++;
    pendingAgentMove = false;
    state.board = board;
    state.turn = turn;
    state.history = [];
    rng = mulberry32(parseInt($('seed').value, 10) || 1);
    metricsBody.innerHTML = '<tr><td colspan="9" class="muted">—</td></tr>';
    $('decision-context').textContent = '';
    showPositionWarning(board, turn);
    renderMoveValues(null, null, null, X);
    render();
    maybeAgentMove();
  }

  // Avisa si la posición cargada no puede darse en una partida real.
  function showPositionWarning(board, turn, error) {
    const el = $('position-warning');
    el.className = 'position-warning';
    if (error) {
      el.textContent = `No se pudo cargar la posición: ${error}`;
      el.classList.add('fail');
    } else if (!isReachable({ board, turn })) {
      el.textContent = 'Aviso: esta posición no es alcanzable jugando desde el inicio (revisa la cantidad de X y O, el turno o si hay dos ganadores). Las métricas y pruebas sobre ella pueden no ser representativas.';
    } else {
      el.textContent = '';
    }
  }

  function newGame() {
    startFrom(initialState().board, X);
  }

  function loadCase(caseId) {
    const c = getTestCases().find((x) => x.id === caseId);
    if (!c) return;
    startFrom(c.board.split(''), c.turn);
  }

  function loadJSON() {
    let st;
    try {
      st = parseState(JSON.parse($('json-input').value));
    } catch (e) {
      showPositionWarning(null, null, e.message);
      return;
    }
    startFrom(st.board, st.turn);
  }

  // Cambiar de agente a mitad de partida: si ahora le toca a una IA, que mueva.
  function onAgentChange() {
    render();
    maybeAgentMove();
  }

  // ---------- Paneles ----------
  function renderCompareResults(list) {
    const el = $('compare-results');
    el.innerHTML = '';
    const block = document.createElement('div');
    block.className = 'result-block';
    let html = '<table><tr><th>Tablero</th><th>Turno</th><th>Profundidad</th><th>Ramificación</th><th>Agente</th><th>Jugada</th><th>Valor</th><th>Nodos</th><th>Podas</th><th>Podas efect.</th><th>Tiempo mediana 3 (ms)</th><th>Reducción</th></tr>';
    for (const cmp of list) {
      for (const [agent, r] of [['minimax', cmp.minimax], ['alphabeta', cmp.alphabeta]]) {
        html += `<tr><td>${formatBoard(cmp.board)}</td><td>${cmp.turn}</td><td>${depthLabel(cmp.depth)}</td><td>${cmp.branching_factor}</td><td>${agent}</td>` +
          `<td>${r.move}</td><td>${r.value}</td><td>${r.nodes}</td><td>${r.prunes}</td><td>${r.prunes_effective}</td>` +
          `<td>${r.time_ms_median3.toFixed(2)}</td><td>${agent === 'alphabeta' ? cmp.reduction_pct.toFixed(1) + '%' : '—'}</td></tr>`;
      }
      html += `<tr><td colspan="12" class="muted">Mismo valor: ${cmp.same_value} · Misma jugada: ${cmp.same_move} · Profundidad máxima (límite): ${cmp.max_depth}</td></tr>`;
    }
    html += '</table>';
    block.innerHTML = html;
    el.appendChild(block);
  }

  function terminalNotice(targetId) {
    const el = $(targetId);
    el.innerHTML = '<p class="panel-status">La posición actual es terminal: no hay jugadas legales (factor de ramificación 0), así que no hay nada que comparar. Carga otra posición.</p>';
  }

  function compareCurrent() {
    if (isTerminal(state)) { terminalNotice('compare-results'); return; }
    const d = depthValue();
    renderCompareResults([compareAgents(currentState(), d === 'full' ? 'full' : d)]);
  }

  function compareCases() {
    const d = depthValue();
    renderCompareResults(compareAllCases(d === 'full' ? 'full' : d));
  }

  function renderTestResults(results) {
    const el = $('test-results');
    el.innerHTML = '';
    const block = document.createElement('div');
    block.className = 'result-block';
    let html = '<table><tr><th>Caso</th><th>Tablero</th><th>Agente</th><th>Profundidad</th><th>Ramificación</th><th>Jugada</th><th>Valor</th><th>Nodos</th><th>Podas</th><th>Podas efect.</th><th>Tiempo mediana 3 (ms)</th><th>Resultado</th></tr>';
    for (const r of results) {
      const cls = r.pass ? 'ok' : 'fail';
      const detail = r.checks.map((c) => {
        const expected = c.name === 'jugada' ? moveLabel(c.expected) : c.expected;
        const observed = c.name === 'jugada' ? moveLabel(c.observed) : c.observed;
        return `${c.name}: esperado ${expected}, observado ${observed} ${c.pass ? '✓' : '✗'}`;
      }).join('; ');
      html += `<tr class="${cls}"><td>${r.id}</td><td>${formatBoard(r.board)}</td><td>${r.agent}</td><td>${depthLabel(r.depth)}</td>` +
        `<td>${r.branching_factor}</td><td>${moveLabel(r.move)}</td><td>${r.value}</td><td>${r.nodes}</td><td>${r.prunes}</td><td>${r.prunes_effective}</td>` +
        `<td>${r.time_ms_median3.toFixed(2)}</td><td>${r.pass ? 'PASS' : 'FAIL'} — ${detail}</td></tr>`;
    }
    html += '</table>';
    block.innerHTML = html;
    el.appendChild(block);
  }

  function runTests() {
    const agent = $('test-agent').value;
    renderTestResults(runAllCases(agent, 'full'));
  }

  function renderLimitedVsFull() {
    const el = $('limited-results');
    el.innerHTML = '<p class="panel-status">Calculando las 4.520 posiciones…</p>';
    setTimeout(() => {
      const rows = limitedVsFull([1, 2, 3, 'full']);
      const block = document.createElement('div');
      block.className = 'result-block';
      let html = '<table><tr><th>Profundidad</th><th>Posiciones</th><th>Subóptimas</th><th>% subóptimas</th>' +
        '<th>Gana→empate</th><th>Gana→pierde</th><th>Empata→pierde</th><th>Derrotas forzadas</th><th>Ejemplo</th></tr>';
      for (const r of rows) {
        html += `<tr><td>${depthLabel(r.depth)}</td><td>${r.positions}</td><td>${r.suboptimal}</td>` +
          `<td>${r.suboptimal_pct.toFixed(1)}%</td><td>${r.win_to_draw}</td><td>${r.win_to_loss}</td>` +
          `<td>${r.draw_to_loss}</td><td>${r.forced_losses}</td><td>${r.example || '—'}</td></tr>`;
      }
      html += '</table>';
      const byDepth = Object.fromEntries(rows.map((r) => [String(r.depth), r]));
      const forced = rows.map((r) => `profundidad ${depthLabel(r.depth).toString().toLowerCase()}: ${r.forced_losses}`).join(' · ');
      html += `<p class="metric-note">Derrotas forzadas — ${forced}.</p>`;
      if (byDepth['1'] && byDepth['2'] && byDepth['3'] && byDepth['full'] && byDepth['full'].forced_losses === 0 &&
          byDepth['3'].suboptimal < byDepth['2'].suboptimal && byDepth['3'].forced_losses > byDepth['2'].forced_losses) {
        html += `<p class="metric-note">Profundidad 3 comete menos errores totales que 2 (${byDepth['3'].suboptimal} frente a ${byDepth['2'].suboptimal}), ` +
          `pero cae en más derrotas forzadas (${byDepth['3'].forced_losses} frente a ${byDepth['2'].forced_losses}): ` +
          'con profundidad impar el último ply es del propio agente y la heurística no ve la respuesta del rival.</p>';
      }
      block.innerHTML = html;
      el.innerHTML = '';
      el.appendChild(block);
    }, 20);
  }

  function renderDepthComparison() {
    const el = $('depth-results');
    if (isTerminal(state)) { terminalNotice('depth-results'); return; }
    const rows = compareDepths(currentState(), [1, 2, 3, 'full']);
    const block = document.createElement('div');
    block.className = 'result-block';
    const first = rows[0];
    let html = `<p>Posición <strong>${formatBoard(first.board)}</strong>, turno <strong>${first.turn}</strong>. ` +
      `Con juego perfecto, quien mueve <strong>${first.position_outcome}</strong>.</p>` +
      '<table><tr><th title="Límite de acciones consecutivas que explora la búsqueda.">Profundidad</th><th>Jugada</th><th>Valor</th><th>Nodos</th><th>Podas</th><th>Podas efect.</th>' +
      '<th title="Desenlace con juego perfecto después de esa jugada.">Desenlace tras la jugada</th><th>¿Óptima?</th><th title="Una derrota forzada es jugar algo que convierte una posición no perdida en perdida.">¿Evita derrota forzada?</th></tr>';
    for (const r of rows) {
      const cls = r.avoids_forced_loss ? '' : ' class="fail"';
      html += `<tr${cls}><td>${depthLabel(r.depth)}</td><td>${moveLabel(r.move)}</td><td>${r.value}</td><td>${r.nodes}</td>` +
        `<td>${r.prunes}</td><td>${r.prunes_effective}</td><td>${r.move_outcome}</td>` +
        `<td>${r.optimal ? 'sí' : 'no'}</td><td>${r.avoids_forced_loss ? 'sí' : 'NO'}</td></tr>`;
    }
    html += '</table>';
    block.innerHTML = html;
    el.innerHTML = '';
    el.appendChild(block);
  }

  function runTournamentUI() {
    const agent = $('exp-agent').value;
    const d = $('exp-depth').value;
    const games = parseInt($('exp-games').value, 10) || 10;
    const { rows, summary } = runTournament(agent, d === 'full' ? 'full' : parseInt(d, 10), games, 1000);
    const el = $('tournament-results');
    el.innerHTML = '';
    const block = document.createElement('div');
    block.className = 'result-block';
    let html = `<p><strong>${summary.agent}</strong> · profundidad ${depthLabel(summary.depth)}: ` +
      `${summary.wins}V (${summary.win_pct}%) / ${summary.draws}E (${summary.draw_pct}%) / ${summary.losses}D (${summary.loss_pct}%) en ${summary.games} partidas</p>` +
      '<table><tr><th>Agente</th><th>Lado</th><th>Semilla X</th><th>Semilla O</th><th>Resultado</th><th>Outcome</th><th>Plyes</th><th>Nodos</th><th>ms</th></tr>';
    for (const r of rows) {
      html += `<tr><td>${r.agent}</td><td>${r.side}</td><td>${r.seed_x}</td><td>${r.seed_o}</td><td>${r.result}</td><td>${r.outcome}</td>` +
        `<td>${r.plies}</td><td>${r.nodes_total}</td><td>${r.time_total_ms.toFixed(1)}</td></tr>`;
    }
    html += '</table>';
    block.innerHTML = html;
    el.appendChild(block);
  }

  function renderSearchResults(res) {
    const el = $('search-results');
    el.innerHTML = '';
    const block = document.createElement('div');
    block.className = 'result-block';
    let html = `<table><tr><th>Algoritmo</th><th>Nodos por nivel</th><th>Total de nodos</th><th>Profundidad máxima</th></tr>`;
    for (const [name, r] of [['BFS', res.bfs], ['DFS', res.dfs], ['DLS', res.dls]]) {
      html += `<tr><td>${name}</td><td>${r.nodesPerLevel.join(', ')}</td><td>${r.totalNodes}</td><td>${r.maxDepth}</td></tr>`;
    }
    html += `<tr><td>Minimax (prof. ${res.depth})</td><td>—</td><td>${res.minimax.nodes}</td><td>${res.minimax.maxDepth}</td></tr>`;
    html += `<tr><td>Alfa-beta (prof. ${res.depth})</td><td>—</td><td>${res.alphabeta.nodes} (${res.alphabeta.prunes} podas)</td><td>${res.alphabeta.maxDepth}</td></tr>`;
    html += `<tr><td>Árbol de juego completo (con corte por terminal)</td><td>—</td><td>${res.gameTreeTotal}</td><td>9</td></tr></table>`;
    html += `<p class="metric-note">A profundidad ${res.depth} BFS, DFS, DLS y Minimax visitan los mismos ${res.bfs.totalNodes} nodos ` +
      '(1 + 9 + 72); difieren en el orden y en que Minimax alterna MAX/MIN y propaga valores. Alfa-beta visita menos porque descarta ramas que no pueden cambiar la decisión.</p>';
    block.innerHTML = html;
    el.appendChild(block);
  }

  // ---------- Init ----------
  function init() {
    const sel = $('case-select');
    for (const c of getTestCases()) {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = `${c.id} — ${formatBoard(c.board)} (${c.turn})`;
      sel.appendChild(opt);
    }

    $('btn-new').addEventListener('click', newGame);
    $('btn-load-json').addEventListener('click', loadJSON);
    $('case-select').addEventListener('change', (e) => loadCase(e.target.value));
    $('btn-compare').addEventListener('click', compareCurrent);
    $('btn-compare-cases').addEventListener('click', compareCases);
    $('btn-run-tests').addEventListener('click', runTests);
    $('btn-run-limited').addEventListener('click', renderLimitedVsFull);
    $('btn-compare-depths').addEventListener('click', renderDepthComparison);
    $('btn-run-tournament').addEventListener('click', runTournamentUI);
    $('btn-export-games').addEventListener('click', () => {
      const agent = $('exp-agent').value;
      const d = $('exp-depth').value;
      const games = parseInt($('exp-games').value, 10) || 10;
      downloadCSV(`games_${agent}_${d}_${games}.csv`, gamesCSV(agent, d === 'full' ? 'full' : parseInt(d, 10), games).csv);
    });
    $('btn-export-positions').addEventListener('click', () => {
      const d = $('exp-depth').value;
      downloadCSV(`positions_${d}.csv`, positionsCSV(d === 'full' ? 'full' : parseInt(d, 10)));
    });
    $('btn-run-search').addEventListener('click', () => renderSearchResults(runSearchComparison(2)));
    $('agent-x').addEventListener('change', onAgentChange);
    $('agent-o').addEventListener('change', onAgentChange);
    $('depth').addEventListener('change', render);

    render();
    maybeAgentMove();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
