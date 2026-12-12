// Ejecuta los experimentos sin interfaz y guarda los CSV del informe en results/.
// Uso: node scripts/run_experiments.mjs

import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
// Los archivos de js/ son scripts clásicos (para que index.html abra con doble
// clic) que publican sus funciones en globalThis.TTT. Se cargan en orden.
import '../js/game.js';
import '../js/evaluation.js';
import '../js/agents.js';
import '../js/search.js';
import '../js/experiments.js';

const {
  runAllCases, compareAllCases, runTournament, limitedVsFull, runSearchComparison,
  positionsCSV, testsCSV, toCSV,
} = globalThis.TTT;

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'results');
mkdirSync(outDir, { recursive: true });
const save = (name, csv) => writeFileSync(join(outDir, name), csv + '\n');

console.log('=== Casos de prueba (alfa-beta, profundidad completa) -> tests.csv ===');
for (const c of runAllCases('alphabeta', 'full')) {
  const detail = c.checks.map((k) => `${k.name}:${k.pass ? 'OK' : 'FAIL'} (${k.observed})`).join(' ');
  console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id.padEnd(22)} jugada=${c.move} valor=${c.value} | ${detail}`);
}
save('tests.csv', testsCSV('alphabeta', 'full'));

console.log('\n=== Minimax vs alfa-beta, profundidades 1, 2 y completa -> positions.csv ===');
for (const depth of [1, 2, 'full']) {
  for (const cmp of compareAllCases(depth)) {
    console.log(`prof=${String(depth).padEnd(4)} ${cmp.board} ${cmp.turn} | MM: j=${cmp.minimax.move} v=${cmp.minimax.value} n=${cmp.minimax.nodes} | AB: j=${cmp.alphabeta.move} v=${cmp.alphabeta.value} n=${cmp.alphabeta.nodes} podas=${cmp.alphabeta.prunes} | red=${cmp.reduction_pct.toFixed(1)}% mismoValor=${cmp.same_value} mismaJugada=${cmp.same_move}`);
  }
}
save('positions.csv', positionsCSV([1, 2, 'full']));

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
save('games.csv', toCSV(games, ['agent', 'depth', 'side', 'seed', 'result', 'outcome', 'plies', 'nodes_total', 'time_total_ms']));
save('games_summary.csv', toCSV(summaries, ['agent', 'depth', 'games', 'wins', 'draws', 'losses', 'win_pct', 'draw_pct', 'loss_pct']));

console.log('\n=== Búsqueda limitada vs completa (todas las posiciones alcanzables) -> limited_vs_full.csv ===');
const lvf = limitedVsFull([1, 2, 3]);
for (const r of lvf) {
  console.log(`prof=${r.depth}: ${r.suboptimal}/${r.positions} subóptimas (ganada->empate ${r.win_to_draw}, ganada->perdida ${r.win_to_loss}, empatada->perdida ${r.draw_to_loss}). Ej: ${r.example}`);
}
save('limited_vs_full.csv', toCSV(lvf, ['depth', 'positions', 'suboptimal', 'win_to_draw', 'win_to_loss', 'draw_to_loss', 'example']));

console.log('\n=== Búsqueda no adversaria (profundidad 2, posición inicial) -> search.csv ===');
const sc = runSearchComparison(2);
const searchRows = [];
for (const [name, r] of [['BFS', sc.bfs], ['DFS', sc.dfs], ['DLS', sc.dls]]) {
  console.log(`${name}: niveles=${JSON.stringify(r.nodesPerLevel)} total=${r.totalNodes} maxDepth=${r.maxDepth}`);
  r.nodesPerLevel.forEach((nodes, level) => searchRows.push({ algorithm: name, level, nodes }));
}
console.log(`Árbol de juego completo (nodos con poda por terminal): ${sc.gameTreeTotal}`);
save('search.csv', toCSV(searchRows, ['algorithm', 'level', 'nodes']));

console.log('\nCSV escritos en results/');
