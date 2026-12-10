// Ejecuta los experimentos sin interfaz y guarda los CSV en results/.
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
  runAllCases, compareAllCases, runTournament,
  positionsCSV, gamesCSV, runSearchComparison,
} = globalThis.TTT;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'results');
mkdirSync(outDir, { recursive: true });

console.log('=== Casos de prueba (alfa-beta, profundidad completa) ===');
const cases = runAllCases('alphabeta', 'full');
for (const c of cases) {
  const detail = c.checks.map((k) => `${k.name}:${k.pass ? 'OK' : 'FAIL'} (${k.observed})`).join(' ');
  console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id.padEnd(22)} jugada=${c.move} valor=${c.value} nodos=${c.nodes} podas=${c.prunes} ms=${c.time_ms.toFixed(2)} | ${detail}`);
}

console.log('\n=== Comparación Minimax vs Alfa-beta (profundidad completa) ===');
for (const cmp of compareAllCases('full')) {
  const red = 100 * (1 - cmp.alphabeta.nodes / cmp.minimax.nodes);
  console.log(`${cmp.board} turno=${cmp.turn} | MM: j=${cmp.minimax.move} v=${cmp.minimax.value} n=${cmp.minimax.nodes} | AB: j=${cmp.alphabeta.move} v=${cmp.alphabeta.value} n=${cmp.alphabeta.nodes} podas=${cmp.alphabeta.prunes} | reducción=${red.toFixed(1)}% mismoValor=${cmp.same_value} mismaJugada=${cmp.same_move}`);
}

console.log('\n=== Comparación con profundidad 2 ===');
for (const cmp of compareAllCases(2)) {
  const red = 100 * (1 - cmp.alphabeta.nodes / cmp.minimax.nodes);
  console.log(`${cmp.board} turno=${cmp.turn} | MM: j=${cmp.minimax.move} v=${cmp.minimax.value} n=${cmp.minimax.nodes} | AB: j=${cmp.alphabeta.move} v=${cmp.alphabeta.value} n=${cmp.alphabeta.nodes} podas=${cmp.alphabeta.prunes} | reducción=${red.toFixed(1)}%`);
}

console.log('\n=== Torneos vs aleatorio (10 partidas por agente) ===');
const summaries = [];
for (const agent of ['minimax', 'alphabeta']) {
  const { rows, summary } = runTournament(agent, 'full', 10, 1000);
  summaries.push(summary);
  console.log(`${agent}: ${summary.wins}V / ${summary.draws}E / ${summary.losses}D`);
  writeFileSync(join(outDir, `games_${agent}_full.csv`), gamesCSV(agent, 'full', 10).csv);
}

console.log('\n=== Búsqueda no adversaria (profundidad 2) ===');
const sc = runSearchComparison(2);
for (const [name, r] of [['BFS', sc.bfs], ['DFS', sc.dfs], ['DLS', sc.dls]]) {
  console.log(`${name}: niveles=${JSON.stringify(r.nodesPerLevel)} total=${r.totalNodes} maxDepth=${r.maxDepth}`);
}
console.log(`Árbol de juego completo (nodos con poda por terminal): ${sc.gameTreeTotal}`);

writeFileSync(join(outDir, 'positions_full.csv'), positionsCSV('full'));
writeFileSync(join(outDir, 'positions_depth2.csv'), positionsCSV(2));

console.log('\nCSV escritos en results/');
