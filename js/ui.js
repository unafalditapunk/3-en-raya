// UI: render del tablero, controles y paneles de métricas/experimentos.

(function () {
  'use strict';
  const {
    X, O, EMPTY, result, winner, WIN_LINES, legalMoves, isTerminal, initialState, parseState,
    chooseMove, moveValues, mulberry32,
    getTestCases, runAllCases, compareAgents, compareAllCases,
    runTournament, gamesCSV, positionsCSV, downloadCSV, runSearchComparison,
  } = globalThis.TTT;

  const state = {
    board: initialState().board,
    turn: X,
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

  function agentFor(turn) {
    return turn === X ? $('agent-x').value : $('agent-o').value;
  }

  function currentState() {
    return { board: state.board.slice(), turn: state.turn };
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
    const terminal = isTerminal(state.board);
    const moves = legalMoves(state.board);

    for (let i = 0; i < 9; i++) {
      const btn = document.createElement('button');
      btn.className = `cell ${state.board[i] === X ? 'x' : state.board[i] === O ? 'o' : ''}`;
      if (winningCells.has(i)) btn.classList.add('win');
      btn.textContent = state.board[i] === EMPTY ? '' : state.board[i];
      const canClick = !terminal && moves.includes(i) && agentFor(state.turn) === 'human';
      btn.disabled = !canClick;
      btn.dataset.index = i;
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
      `Tablero: ${state.board.join('')}\nTurno: ${state.turn}\nTerminal: ${terminal}\n` +
      `Agente X: ${agentFor(X)} · Agente O: ${agentFor(O)} · Profundidad: ${$('depth').value}`;
  }

  // ---------- Juego ----------
  function onCellClick(i) {
    if (isTerminal(state.board) || agentFor(state.turn) !== 'human') return;
    if (!legalMoves(state.board).includes(i)) return;
    doHumanMove(i);
  }

  function doHumanMove(i) {
    const dec = { move: i, value: null, nodes: 0, prunes: 0, time_ms: 0 };
    applyDecision(dec);
  }

  function applyDecision(dec) {
    state.board[dec.move] = state.turn;
    state.turn = state.turn === X ? O : X;
    addMetricsRow(state.turn === X ? O : X, dec); // jugador que acaba de mover
    render();
    maybeAgentMove();
  }

  function maybeAgentMove() {
    if (isTerminal(state.board) || pendingAgentMove) return;
    const agent = agentFor(state.turn);
    if (agent === 'human') return;
    pendingAgentMove = true;
    const gen = generation;
    // pequeño retardo para que la UI no se sienta instantánea en agentes rápidos
    setTimeout(() => {
      if (gen !== generation) return; // la partida cambió mientras esperaba
      const st = currentState();
      const dec = chooseMove(st, agent, { depth: depthValue(), rng });
      pendingAgentMove = false;
      if (dec.move === null) { render(); return; }
      // Razonamiento del agente: valor de cada jugada que consideró.
      renderMoveValues(st.board, agent === 'random' ? null : moveValues(st, depthValue()), dec.move);
      const mover = st.turn;
      state.board[dec.move] = st.turn;
      state.turn = st.turn === X ? O : X;
      addMetricsRow(mover, dec);
      render();
      maybeAgentMove();
    }, 30);
  }

  function addMetricsRow(player, dec) {
    metricsBody.innerHTML = '';
    const tr = document.createElement('tr');
    const cells = [
      player,
      dec.move === null ? '—' : dec.move,
      dec.value === null ? '—' : dec.value,
      dec.nodes,
      dec.prunes,
      dec.time_ms.toFixed(2),
    ];
    cells.forEach((c) => {
      const td = document.createElement('td');
      td.textContent = c;
      tr.appendChild(td);
    });
    metricsBody.appendChild(tr);
  }

  // Tablero pequeño con el valor (perspectiva de X) de cada jugada candidata.
  // Resalta la elegida y marca con * las que empatan con ella.
  function renderMoveValues(board, values, chosen) {
    const el = $('move-values');
    el.innerHTML = '';
    if (!values) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    const byMove = new Map(values.map((v) => [v.move, v.value]));
    const best = byMove.get(chosen);
    for (let i = 0; i < 9; i++) {
      const cell = document.createElement('div');
      cell.className = 'mv-cell';
      if (board[i] !== EMPTY) {
        cell.textContent = board[i];
        cell.classList.add('taken');
      } else {
        const v = byMove.get(i);
        cell.textContent = v === best && i !== chosen ? `${v}*` : v;
        if (i === chosen) cell.classList.add('chosen');
      }
      el.appendChild(cell);
    }
  }

  // ---------- Controles ----------
  // Pone un tablero nuevo (inicial o cargado), descarta jugadas de IA
  // pendientes y deja que mueva la IA si le toca.
  function startFrom(board, turn) {
    generation++;
    pendingAgentMove = false;
    state.board = board;
    state.turn = turn;
    rng = mulberry32(parseInt($('seed').value, 10) || 1);
    metricsBody.innerHTML = '<tr><td colspan="6" class="muted">—</td></tr>';
    renderMoveValues(null, null);
    render();
    maybeAgentMove();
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
      alert('JSON inválido: ' + e.message);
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
    let html = '<table><tr><th>Tablero</th><th>Turno</th><th>Prof.</th><th>Agente</th><th>Jugada</th><th>Valor</th><th>Nodos</th><th>Podas</th><th>Tiempo ms</th><th>Reducción</th></tr>';
    for (const cmp of list) {
      for (const [agent, r] of [['minimax', cmp.minimax], ['alphabeta', cmp.alphabeta]]) {
        html += `<tr><td>${cmp.board}</td><td>${cmp.turn}</td><td>${cmp.depth}</td><td>${agent}</td>` +
          `<td>${r.move}</td><td>${r.value}</td><td>${r.nodes}</td><td>${r.prunes}</td>` +
          `<td>${r.time_ms.toFixed(2)}</td><td>${agent === 'alphabeta' ? cmp.reduction_pct.toFixed(1) + '%' : '—'}</td></tr>`;
      }
      html += `<tr><td colspan="10" class="muted">Mismo valor: ${cmp.same_value} · Misma jugada: ${cmp.same_move}</td></tr>`;
    }
    html += '</table>';
    block.innerHTML = html;
    el.appendChild(block);
  }

  function compareCurrent() {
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
    let html = '<table><tr><th>Caso</th><th>Tablero</th><th>Agente</th><th>Prof.</th><th>Jugada</th><th>Valor</th><th>Nodos</th><th>Podas</th><th>ms</th><th>Resultado</th></tr>';
    for (const r of results) {
      const cls = r.pass ? 'ok' : 'fail';
      const detail = r.checks.map((c) => `${c.name}: esperado ${c.expected}, observado ${c.observed} ${c.pass ? '✓' : '✗'}`).join('; ');
      html += `<tr class="${cls}"><td>${r.id}</td><td>${r.board}</td><td>${r.agent}</td><td>${r.depth}</td>` +
        `<td>${r.move}</td><td>${r.value}</td><td>${r.nodes}</td><td>${r.prunes}</td><td>${r.time_ms.toFixed(2)}</td>` +
        `<td>${r.pass ? 'PASS' : 'FAIL'} — ${detail}</td></tr>`;
    }
    html += '</table>';
    block.innerHTML = html;
    el.appendChild(block);
  }

  function runTests() {
    const d = $('exp-depth').value;
    const agent = $('exp-agent').value;
    renderTestResults(runAllCases(agent, d === 'full' ? 'full' : parseInt(d, 10)));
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
    let html = `<p><strong>${summary.agent}</strong> prof=${summary.depth}: ` +
      `${summary.wins}V (${summary.win_pct}%) / ${summary.draws}E (${summary.draw_pct}%) / ${summary.losses}D (${summary.loss_pct}%) en ${summary.games} partidas</p>` +
      '<table><tr><th>Agente</th><th>Lado</th><th>Semilla</th><th>Resultado</th><th>Outcome</th><th>Plyes</th><th>Nodos</th><th>ms</th></tr>';
    for (const r of rows) {
      html += `<tr><td>${r.agent}</td><td>${r.side}</td><td>${r.seed}</td><td>${r.result}</td><td>${r.outcome}</td>` +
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
    let html = `<p>Nodos totales en el árbol de juego completo (con podas por terminal): <strong>${res.gameTreeTotal}</strong></p>`;
    for (const [name, r] of [['BFS', res.bfs], ['DFS', res.dfs], ['DLS', res.dls]]) {
      html += `<h3>${name}</h3><table><tr><th>Nivel</th><th>Nodos</th></tr>`;
      r.nodesPerLevel.forEach((n, i) => { html += `<tr><td>${i}</td><td>${n}</td></tr>`; });
      html += `<tr><td><strong>Total</strong></td><td><strong>${r.totalNodes}</strong></td></tr>`;
      html += `<tr><td>Profundidad máx.</td><td>${r.maxDepth}</td></tr></table>`;
    }
    block.innerHTML = html;
    el.appendChild(block);
  }

  // ---------- Init ----------
  function init() {
    const sel = $('case-select');
    for (const c of getTestCases()) {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = `${c.id} — ${c.board} (${c.turn})`;
      sel.appendChild(opt);
    }

    $('btn-new').addEventListener('click', newGame);
    $('btn-load-json').addEventListener('click', loadJSON);
    $('case-select').addEventListener('change', (e) => loadCase(e.target.value));
    $('btn-compare').addEventListener('click', compareCurrent);
    $('btn-compare-cases').addEventListener('click', compareCases);
    $('btn-run-tests').addEventListener('click', runTests);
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
