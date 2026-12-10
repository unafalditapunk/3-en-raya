# Registro de IA — Equipo 01

Herramienta utilizada: **Devin** (agente de Cognition, modelo SWE-2 Flash) para desarrollo asistido.

| # | Tarea | Propuesta de la IA | Modificación propia / verificación |
|---|---|---|---|
| 1 | Arquitectura de módulos | Separar reglas (`game.js`), evaluación (`evaluation.js`), agentes (`agents.js`), búsqueda no adversaria (`search.js`) y experimentos (`experiments.js`) sin dependencias del DOM | Se decidió mantener los módulos agnósticos del DOM para poder correr los experimentos headless con Node (`scripts/run_experiments.mjs`) y en el navegador con el mismo código. Verificado ejecutando `node scripts/run_experiments.mjs`. |
| 2 | Valores terminales y heurística | Terminales ±10, heurística acotada a ±9 para que el terminal siempre domine | Se revisó manualmente que la suma máxima de la heurística (líneas + centro + doble amenaza) podía superar 9; se añadió `Math.max(-9, Math.min(9, score))` como garantía. Verificado en los casos `victoria_inmediata` y `doble_amenaza` (valor 10). |
| 3 | PRNG con semilla | `mulberry32` para que las partidas del torneo sean reproducibles | Decisión propia del equipo: las semillas (1000–1009) quedan registradas en `results/games_*.csv`; se verificó que dos ejecuciones producen los mismos resultados. |
| 4 | Conteo de nodos | Contar cada llamada recursiva = 1, incluidos terminales y cortes; la expansión raíz cuenta un nodo por jugada candidata | Se verificó que Minimax y alfa-beta usan exactamente la misma función de conteo, por lo que la reducción de nodos es comparable. Documentado en README. |
| 5 | Diseño de casos de prueba | 6 casos: inicial, victoria inmediata, bloqueo, doble amenaza, empate lleno, terminal con libres | **Decisión técnica propia (corrección durante verificación):** los dos primeros borradores de `bloqueo_amenaza` y `doble_amenaza` resultaron inválidos (uno ya tenía doble amenaza de O, el otro ya era terminal para X). Se rediseñaron las posiciones verificando a mano pares de marcas, paridad de turnos y amenazas, y se confirmó con el runner que los 6 casos pasan. |

## Decisiones técnicas propias (mínimo dos, según enunciado)

1. **Acotación explícita de la heurística a [−9, 9]** con terminales ±10, en lugar de confiar en que la fórmula nunca supere el umbral.
2. **PRNG determinista (mulberry32) con semillas registradas** para que el torneo de 10 partidas por agente sea reproducible y auditable.
3. **Corrección de los casos de prueba** tras detectar que las posiciones iniciales propuestas no correspondían a los escenarios descritos (verificación manual + runner automático).
