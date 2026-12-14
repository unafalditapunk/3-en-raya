// Ejecuta los experimentos sin interfaz y guarda los CSV del informe en results/.
// Uso: node scripts/run_experiments.mjs

import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import os from 'node:os';
// Los archivos de js/ son scripts clásicos (para que index.html abra con doble
// clic) que publican sus funciones en globalThis.TTT. Se cargan en orden.
import '../js/game.js';
import '../js/evaluation.js';
import '../js/agents.js';
import '../js/search.js';
import '../js/experiments.js';

const {
  runAllCases, compareAllCases, runTournament, limitedVsFull, runSearchComparison,
  positionsCSV, testsCSV, depthComparisonCSV, compareDepths, toCSV,
  initialState, getLegalMoves, applyMove, isTerminal, chooseMove, result,
  boardFromString, isReachable, getTestCases,
} = globalThis.TTT;

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'results');
mkdirSync(outDir, { recursive: true });
const save = (name, csv) => writeFileSync(join(outDir, name), csv + '\n');

function assert(condition, message) {
  if (!condition) throw new Error(`Verificación fallida: ${message}`);
}

console.log('=== Verificación de errores comunes del motor ===');
{
  const initial = initialState();
  const before = initial.board.join('');
  const child = applyMove(initial, 0);
  assert(initial.board.join('') === before, 'applyMove no debe mutar el estado padre');
  assert(child !== initial && child.board !== initial.board, 'applyMove debe devolver un estado nuevo');
  assert(getLegalMoves(initial).length === 9, 'la posición inicial debe tener 9 acciones legales');
  assert(getLegalMoves(initial).every((mv) => initial.board[mv] === '.'), 'getLegalMoves solo debe devolver casillas vacías');
  const terminalState = { board: 'XXXOO....'.split(''), turn: 'O' };
  assert(isTerminal(terminalState) && result(terminalState.board) === 'X', 'el terminal debe detectarse');
  assert(getLegalMoves(terminalState).length === 0, 'un terminal con casillas libres no debe tener jugadas legales');
  assert(chooseMove(terminalState, 'alphabeta', { depth: 'full' }).move === null, 'el agente no debe jugar en un terminal');
  let threw = false;
  try { applyMove(initial, 0) && applyMove(applyMove(initial, 0), 0); } catch { threw = true; }
  assert(threw, 'applyMove debe rechazar una casilla ocupada');
  threw = false;
  try { boardFromString('XZ.......'); } catch { threw = true; }
  assert(threw, 'boardFromString debe rechazar caracteres inválidos');
  assert(!isReachable({ board: 'XXX.O....'.split(''), turn: 'O' }), 'XXX.O.... no es alcanzable (3 X y 1 O)');
  assert(getTestCases().every((c) => isReachable({ board: c.board.split(''), turn: c.turn })), 'todos los casos de prueba deben ser alcanzables');
  const hz = compareDepths({ board: '.X.O.X...'.split(''), turn: 'O' }, [1, 2, 3, 'full']);
  assert(hz.slice(0, 3).every((r) => !r.avoids_forced_loss) && hz[3].avoids_forced_loss, 'en .X.O.X... las búsquedas limitadas caen en derrota forzada y la completa no');
  const comparisons = compareAllCases('full');
  assert(comparisons.every((c) => c.same_value && c.same_move), 'Minimax y alfa-beta deben coincidir');
  assert(comparisons.every((c) => c.alphabeta.nodes <= c.minimax.nodes), 'alfa-beta no debe visitar más nodos que Minimax');
  console.log('OK: sin mutación del padre, acciones legales, terminal, validaciones, alcanzabilidad y poda correcta.');
}

console.log('\n=== Casos de prueba (alfa-beta, profundidad completa) -> tests.csv ===');
for (const c of runAllCases('alphabeta', 'full')) {
  const detail = c.checks.map((k) => `${k.name}:${k.pass ? 'OK' : 'FAIL'} (${k.observed})`).join(' ');
  console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id.padEnd(22)} jugada=${c.move} valor=${c.value} | ${detail}`);
}
save('tests.csv', testsCSV('alphabeta', 'full'));

console.log('\n=== Minimax vs alfa-beta, profundidades 1, 2 y completa -> positions.csv ===');
for (const depth of [1, 2, 'full']) {
  for (const cmp of compareAllCases(depth)) {
    console.log(`prof=${String(depth).padEnd(4)} ${cmp.board} ${cmp.turn} | MM: j=${cmp.minimax.move} v=${cmp.minimax.value} n=${cmp.minimax.nodes} | AB: j=${cmp.alphabeta.move} v=${cmp.alphabeta.value} n=${cmp.alphabeta.nodes} podas=${cmp.alphabeta.prunes} (efectivas ${cmp.alphabeta.prunes_effective}) | red=${cmp.reduction_pct.toFixed(1)}% mismoValor=${cmp.same_value} mismaJugada=${cmp.same_move}`);
  }
}
save('positions.csv', positionsCSV([1, 2, 'full']));

console.log('\n=== Misma posición, distintas profundidades (¿evita derrota forzada?) -> depth_comparison.csv ===');
for (const c of getTestCases()) {
  const rows = compareDepths({ board: c.board.split(''), turn: c.turn }, [1, 2, 3, 'full']);
  if (rows.length === 0) continue;
  console.log(`${c.id.padEnd(20)} ` + rows.map((r) => `p${r.depth}:${r.move}${r.avoids_forced_loss ? '' : '(DERROTA FORZADA)'}`).join('  '));
}
save('depth_comparison.csv', depthComparisonCSV([1, 2, 3, 'full']));

console.log('\n=== Torneos vs aleatorio (10 partidas, 5 por lado) -> games.csv, games_summary.csv ===');
const games = [];
const summaries = [];
for (const agent of ['minimax', 'alphabeta']) {
  for (const depth of [1, 2, 'full']) {
    const { rows, summary } = runTournament(agent, depth, 10, 1000);
    games.push(...rows);
    summaries.push(summary);
    console.log(`${agent.padEnd(9)} prof=${String(depth).padEnd(4)} ${summary.wins}V (${summary.win_pct}%) / ${summary.draws}E (${summary.draw_pct}%) / ${summary.losses}D (${summary.loss_pct}%)`);
  }
}
save('games.csv', toCSV(games, ['agent', 'depth', 'side', 'seed', 'seed_x', 'seed_o', 'result', 'outcome', 'plies', 'nodes_total', 'time_total_ms']));
save('games_summary.csv', toCSV(summaries, ['agent', 'depth', 'games', 'wins', 'draws', 'losses', 'win_pct', 'draw_pct', 'loss_pct']));

console.log('\n=== Búsqueda limitada vs completa (todas las posiciones alcanzables) -> limited_vs_full.csv ===');
const lvf = limitedVsFull([1, 2, 3, 'full']);
for (const r of lvf) {
  console.log(`prof=${r.depth}: ${r.suboptimal}/${r.positions} subóptimas (ganada->empate ${r.win_to_draw}, ganada->perdida ${r.win_to_loss}, empatada->perdida ${r.draw_to_loss}; derrotas forzadas ${r.forced_losses}). Ej: ${r.example || '—'}`);
}
save('limited_vs_full.csv', toCSV(lvf, ['depth', 'positions', 'suboptimal', 'suboptimal_pct', 'win_to_draw', 'win_to_loss', 'draw_to_loss', 'forced_losses', 'example']));

console.log('\n=== Búsqueda no adversaria (profundidad 2, posición inicial) -> search.csv ===');
const sc = runSearchComparison(2);
const searchRows = [];
for (const [name, r] of [['BFS', sc.bfs], ['DFS', sc.dfs], ['DLS', sc.dls]]) {
  console.log(`${name}: niveles=${JSON.stringify(r.nodesPerLevel)} total=${r.totalNodes} maxDepth=${r.maxDepth}`);
  r.nodesPerLevel.forEach((nodes, level) => searchRows.push({
    algorithm: name, level, nodes, total_nodes: r.totalNodes, max_depth: r.maxDepth,
  }));
}
console.log(`Minimax prof. ${sc.depth}: ${sc.minimax.nodes} nodos | Alfa-beta: ${sc.alphabeta.nodes} nodos, ${sc.alphabeta.prunes} podas`);
console.log(`Árbol de juego completo (nodos con poda por terminal): ${sc.gameTreeTotal}`);
searchRows.push(
  { algorithm: 'Minimax', level: 'total', nodes: sc.minimax.nodes, total_nodes: sc.minimax.nodes, max_depth: sc.minimax.maxDepth },
  { algorithm: 'Alfa-beta', level: 'total', nodes: sc.alphabeta.nodes, total_nodes: sc.alphabeta.nodes, max_depth: sc.alphabeta.maxDepth },
  { algorithm: 'Arbol_juego_completo', level: 'total', nodes: sc.gameTreeTotal, total_nodes: sc.gameTreeTotal, max_depth: 9 },
);
save('search.csv', toCSV(searchRows, ['algorithm', 'level', 'nodes', 'total_nodes', 'max_depth']));

// Registro del entorno de medición ("mismo dispositivo, sin interfaz").
const cpus = os.cpus();
save('entorno.txt', [
  'Entorno de medición de tiempos (generado por scripts/run_experiments.mjs)',
  `Fecha: ${new Date().toISOString()}`,
  `Comando: node scripts/run_experiments.mjs  (npm run experiments)`,
  `Node.js: ${process.version}`,
  `Sistema: ${os.type()} ${os.release()} (${os.arch()})`,
  `CPU: ${cpus.length ? cpus[0].model : 'desconocida'} x${cpus.length}`,
  `Memoria: ${(os.totalmem() / 1024 ** 3).toFixed(1)} GB`,
  'Sin interfaz gráfica; tiempo de decisión = mediana de 3 ejecuciones.',
].join('\n'));

console.log('\nCSV escritos en results/');
