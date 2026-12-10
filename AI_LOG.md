# Registro de IA — Equipo 01

Herramienta utilizada: **Devin** (agente de Cognition, modelo SWE-2 Flash) para desarrollo asistido.

| # | Tarea | Propuesta de la IA | Modificación propia / verificación |
|---|---|---|---|
| 1 | Arquitectura de módulos | Separar reglas (`game.js`), evaluación (`evaluation.js`), agentes (`agents.js`), búsqueda no adversaria (`search.js`) y experimentos (`experiments.js`) sin dependencias del DOM | Se decidió mantener los módulos agnósticos del DOM para poder correr los experimentos headless con Node (`scripts/run_experiments.mjs`) y en el navegador con el mismo código. Verificado ejecutando `node scripts/run_experiments.mjs`. |
| 2 | Valores terminales y heurística | Terminales ±10, heurística acotada a ±9 para que el terminal siempre domine | Se revisó manualmente que la suma máxima de la heurística (líneas + centro + doble amenaza) podía superar 9; se añadió `Math.max(-9, Math.min(9, score))` como garantía. Verificado en los casos `victoria_inmediata` y `doble_amenaza` (valor 10). |
| 3 | PRNG con semilla | `mulberry32` para que las partidas del torneo sean reproducibles | Decisión propia del equipo: las semillas (1000–1009) quedan registradas en `results/games_*.csv`; se verificó que dos ejecuciones producen los mismos resultados. |
| 4 | Conteo de nodos | Contar cada llamada recursiva = 1, incluidos terminales y cortes; la expansión raíz cuenta un nodo por jugada candidata | Se verificó que Minimax y alfa-beta usan exactamente la misma función de conteo, por lo que la reducción de nodos es comparable. Documentado en README. |
| 5 | Diseño de casos de prueba | 6 casos: inicial, victoria inmediata, bloqueo, doble amenaza, empate lleno, terminal con libres | **Decisión técnica propia (corrección durante verificación):** los dos primeros borradores de `bloqueo_amenaza` y `doble_amenaza` resultaron inválidos (uno ya tenía doble amenaza de O, el otro ya era terminal para X). Se rediseñaron las posiciones verificando a mano pares de marcas, paridad de turnos y amenazas, y se confirmó con el runner que los 6 casos pasan. |

## Sesión 2 — Revisión y correcciones

Herramienta utilizada: **Claude Code** (Anthropic, modelo Claude Opus 5.5).

**Prompts:**

1. *"Revisa el repositorio contra el enunciado del PDF y dime qué cumple, qué falla y qué falta."*
2. *"En una rama aparte, corrige primero los fallos que cambian el comportamiento del agente o las métricas; los experimentos que faltan (profundidad 1, mediana de tiempos, CSV de casos) van después. (1) El agente no gana en cuanto puede porque los terminales valen ±10 sin importar cuándo se llega a ellos: ajústalos por ply, pero manteniendo que cualquier terminal domine la heurística. (2) El 0 % de poda a profundidad 2 no se debe al tamaño del árbol, sino a que la raíz no propaga alfa/beta entre sus hijos: corrígelo en el código en vez de justificarlo en el README. (3) Minimax a profundidad 2 cuenta 90 nodos y BFS 82 sobre el mismo árbol: la raíz debe contar 1 y sus hijos no deben contarse dos veces. (4) `index.html` tiene que abrirse con doble clic, sin servidor ni internet, porque en la sala de la defensa la conexión es mala; no quiero añadir un paso de build. (5) Separa los botones de comparación, que quedan pegados, por lo tanto requieren gap vertical."*

| # | Tarea | Propuesta de la IA | Decisión propia / verificación |
|---|---|---|---|
| 6 | Revisión contra el enunciado | Listar cumplimientos, errores y faltantes, con pruebas ejecutadas sobre el código | Revisamos la lista y **elegimos qué corregir primero**: los errores que cambian el comportamiento o las métricas (filas 7–10). Los faltantes de experimentos (profundidad 1, mediana de 3 tiempos, CSV de casos) quedan para una entrega posterior. |
| 7 | La IA no ganaba en cuanto podía | Terminales ajustados por ply: `±(100 − ply)` | **Notamos que** con terminales fijos ±10 ganar ya y ganar 3 jugadas después valían lo mismo, y el desempate por menor índice hacía que en `X.O.X.O..` el agente jugara 1 en vez de ganar en 8. **Decidimos** restar el ply al valor terminal y subir la base a 100 para que el peor terminal (±91) siga dominando la heurística (±9). Verificado: ahora juega 8 con valor 99. |
| 8 | Alfa-beta no podaba a profundidad 2 | Propagar alfa/beta entre los hijos de la raíz | **Notamos que** la explicación del README ("árbol demasiado pequeño") no era la causa: cada jugada de la raíz se buscaba con ventana (−∞, +∞). **Decidimos** actualizar alfa/beta en la raíz como en cualquier otro nivel. Verificado: reducción de 0 % a 48,8 % a profundidad 2 desde la inicial, y Minimax y alfa-beta dan el mismo valor y jugada en las 4 520 posiciones alcanzables. |
| 9 | Conteo de nodos | Contar la raíz una vez y no duplicar sus hijos | **Notamos que** Minimax a profundidad 2 daba 90 nodos y BFS 82 sobre el mismo árbol: la raíz no se contaba y cada hijo de la raíz se contaba dos veces. **Decidimos** que la raíz cuente 1 como cualquier llamada. Verificado: profundidad 2 = 82 (igual que BFS) y búsqueda completa = 549 946 (igual que el recorrido exhaustivo). |
| 10 | Abrir `index.html` con doble clic | Pasar de módulos ES a scripts clásicos con un objeto global `TTT` | **Notamos que** con `type="module"` el navegador bloquea los scripts al abrir el archivo local, y el README decía lo contrario. **Decidimos** usar scripts clásicos (sin paso de build) para poder presentar sin servidor ni internet; Node sigue cargando los mismos archivos para los experimentos. Verificado con Chrome headless sobre `file://`: antes 0 casillas dibujadas, ahora 9. |
| 11 | Detalles de interfaz | Separar los botones de comparación y corregir pequeños fallos | Botones en un contenedor flex con `gap` (antes quedaban pegados al apilarse). Además: humano contra IA por defecto, la IA mueve al cargar una posición o cambiar de agente, se descartan jugadas pendientes de una partida anterior y se reinicia el color del resultado. Verificado en navegador. |

## Decisiones técnicas propias (mínimo dos, según enunciado)

1. **Acotación explícita de la heurística a [−9, 9]** con terminales ±10, en lugar de confiar en que la fórmula nunca supere el umbral.
2. **PRNG determinista (mulberry32) con semillas registradas** para que el torneo de 10 partidas por agente sea reproducible y auditable.
3. **Corrección de los casos de prueba** tras detectar que las posiciones iniciales propuestas no correspondían a los escenarios descritos (verificación manual + runner automático).
4. **Valores terminales ajustados por ply** (`±(100 − ply)`) para que el agente gane en cuanto puede, manteniendo que todo terminal domine a la heurística.
5. **Propagar alfa/beta en la raíz y contar la raíz como un nodo**, tras detectar que el 0 % de poda a profundidad 2 y los 90 nodos frente a 82 de BFS eran errores y no propiedades del árbol.
6. **Scripts clásicos en lugar de módulos ES** para que la web funcione abriendo `index.html` sin servidor ni internet durante la defensa.
