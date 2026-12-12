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

## Sesión 3 — Requisitos indicados por la profesora

Herramienta utilizada: **Claude Code** (Anthropic, modelo Claude Opus 5.5).

**Prompts:**

1. *"La profesora pidió tres cosas: que estén las funciones fundamentales del motor del juego, las métricas para el informe y demostrar que un algoritmo de búsqueda se comporta como un agente. Revisa si el proyecto las cubre y qué falta."*
2. *"Agrégalo al mismo PR, que aún no se ha revisado, con el menor código posible. (1) Motor: expón PLAYER(s) y documenta dónde está cada elemento de la definición formal, aclarando que `result()` no es RESULT(s, a). (2) Métricas: que `npm run experiments` genere todo lo del informe: profundidades 1, 2 y completa, tiempo como mediana de 3 ejecuciones, porcentajes de victorias/empates/derrotas, CSV de casos y la comparación limitada vs completa. (3) Agente: una interfaz común `act(estado)` para todos los agentes, el ciclo percibir-decidir-actuar explícito en `playGame` y que la interfaz muestre el valor de cada jugada para que se vea por qué decide. (4) Retira los restos de Godot sin romper nada."*

| # | Tarea | Propuesta de la IA | Decisión propia / verificación |
|---|---|---|---|
| 12 | Revisión de los tres puntos | Tabla de lo que había, lo parcial y lo que faltaba en cada punto | **Decidimos** añadirlo al PR abierto (aún sin revisar) en lugar de abrir otro, porque las métricas nuevas dependen de las correcciones de la sesión 2, y **pedimos el mínimo código posible**. |
| 13 | Motor del juego | Bloque que relaciona la definición formal con las funciones y nueva función `player(state)` | En la sesión 3 **decidimos no renombrar** `result()` (tocaría casi todos los archivos) y dejar documentada la diferencia con RESULT(s, a). En la sesión 4, a pedido del usuario, **sí se renombraron** las funciones fundamentales a los nombres de la profesora. Se eliminaron `cloneState` y `boardToString`, que no se usaban. Verificado: los 6 casos pasan. |
| 14 | Métricas del informe | Profundidad 1, mediana de 3 tiempos, porcentajes, `tests.csv`, `search.csv` y `limited_vs_full.csv` | **Decidimos** medir limitada vs completa sobre **las 4 520 posiciones alcanzables** y no sobre unas pocas elegidas a mano, con categorías que no se solapen (ganada→empate, ganada→perdida, empatada→perdida). La memoria de valores de ese experimento no la usan los agentes, para respetar "sin caché compartida" en la comparación Minimax vs alfa-beta. Verificado: profundidad 2 cae en 12 derrotas forzadas, la completa en ninguna. |
| 15 | Demostrar el agente | `createAgent` con `act(estado)`, `playGame` como ciclo percibir-decidir-actuar y panel de valores por jugada | **Decidimos** calcular los valores por jugada **sin poda**, porque con alfa-beta los valores de las jugadas no elegidas son cotas y no valores reales. Al unificar el ciclo se eliminó `simulateFrom`, que repetía `playGame` con otra fórmula de semilla; por eso cambian las partidas del torneo (las semillas siguen registradas). Verificado en el navegador: en `X.O.X.O..` muestra 97 en 1, 3, 5 y 7 y 99 en 8, y juega 8. |
| 16 | Resultado inesperado del torneo | Explicar por qué la búsqueda completa gana 8/10 y la limitada 10/10 contra el aleatorio | **Decidimos no cambiar** el desempate por menor índice, porque el enunciado pide desempate determinista y el comportamiento es correcto: Minimax supone un rival óptimo. Se documentó como limitación, con una mejora propuesta. |
| 17 | Restos de Godot | Borrar `project.godot`, `icon.svg` e `icon.svg.import` y limpiar `.gitignore` | Se comprobó que ningún archivo de la web los usaba. Se mantuvieron `.editorconfig` y `.gitattributes`, porque también aplican al proyecto web (UTF-8 y fin de línea LF). Verificado: la web carga sin errores. |

## Sesión 4 — Integración completa, motor formal, métricas y UI

Herramienta utilizada: **OpenCode** (modelo DeepSeek V4.1 Flash Free).

**Prompts destacados (transcripción y síntesis de directrices):**

1. *"Por favor revisa el PDF de la asignación y dime qué opinas del PR #1... La profesora indicó que deben estar algunas de las funciones fundamentales del motor (`initialState`, `getLegalMoves`, `applyMove`, etc.), tomar en cuenta las métricas para el informe y demostrar que un algoritmo de búsqueda se comporta como un agente. ¿Cumple con lo requerido?"*
2. *"Renombra las funciones del motor a los nombres de la profesora (`initialState`, `getLegalMoves`, `applyMove`, `getCurrentPlayer`, `isTerminal`, `utility`, `evaluate`) con un comentario inmediato 'Antes era...'. Elimina `data/test_positions.json` y deja `TEST_CASES` en `js/experiments.js` como fuente única. Desacopla la suite de pruebas del slider de profundidad para que siempre corra a profundidad completa. Agrega métricas completas en los CSV y en la interfaz (nodos, podas, tiempo 1 ejec. y mediana 3, factor de ramificación, victorias y derrotas forzadas). Consolida los textos explicativos, haz la interfaz responsiva en 2 columnas y usa `XXX_XXX_XXX` en las tablas."*

| # | Tarea | Propuesta de la IA | Decisión propia / verificación |
|---|---|---|---|
| 18 | Nombres formales del motor | Renombrar la API a `initialState`, `getLegalMoves`, `applyMove`, `getCurrentPlayer`, `isTerminal`, `utility` y `evaluate` | **Decisión propia:** adaptar todas las firmas en los módulos (`game.js`, `evaluation.js`, `agents.js`, `search.js`, `experiments.js`, `ui.js`) manteniendo comentarios de trazabilidad. Verificado: `npm run experiments` ejecuta sin errores. |
| 19 | Fuente única de casos de prueba | Eliminar el archivo duplicado `data/test_positions.json` | **Decisión propia:** usar `TEST_CASES` como único origen de verdad en la aplicación y en el generador de pruebas. Verificado: 6/6 casos PASS. |
| 20 | Desacoplamiento de la suite de pruebas | Separar las pruebas de casos del selector global de profundidad | **Decisión propia:** fijar la suite siempre a profundidad completa con selector propio de agente, ya que el caso `inicial` espera empate perfecto. |
| 21 | Expansión de métricas y CSV | Añadir nodos, podas, tiempos, factor de ramificación y derrotas forzadas | **Decisión propia:** incluir la mediana de 3 ejecuciones junto a 1 ejecución única; documentar que una poda alfa-beta omitida no siempre reduce nodos respecto al caso promedio. |
| 22 | Diseño responsivo y tabla de métricas | Reorganizar el panel principal en 2 columnas (Tablero a la izquierda, Métricas a la derecha) | **Decisión propia:** establecer un layout adaptable con `grid-column: 2` desde 1300 px y fijar `#metrics-table` al `100%` con contenedor de desbordamiento horizontal. |
| 23 | Consolidación de explicaciones y ayuda | Reducir redundancias sobre los valores del juego y la escala | **Decisión propia:** agrupar las aclaraciones en un desplegable `<details>` (“¿Cómo leer estas métricas?”) con elementos de lista (`<ul>`/`<li>`) ordenados por **Valor**, **Podas**, **Tiempo** y **Profundidad máxima**. |
| 24 | Formato del tablero en las tablas | Mostrar la matriz en la UI como `XXX_XXX_XXX` | **Decisión propia:** formatear la lectura con guiones bajos para filas en las tablas y selectores visuales (`..._..._...`), conservando la cadena plana de 9 caracteres en el motor e intercambio JSON/CSV. |
| 25 | Historial y notación de jugadas | Mejorar la visibilidad de los movimientos anteriores y de los casos de prueba | **Decisión propia:** construir un historial en tabla de 2 columnas (X / O) con la última jugada destacada, y mostrar coordenadas de casilla `índice (fila, col)` en la suite de pruebas. |

## Decisiones técnicas propias (mínimo dos, según enunciado)

1. **Acotación explícita de la heurística a [−9, 9]** con terminales ±10, en lugar de confiar en que la fórmula nunca supere el umbral.
2. **PRNG determinista (mulberry32) con semillas registradas** para que el torneo de 10 partidas por agente sea reproducible y auditable.
3. **Corrección de los casos de prueba** tras detectar que las posiciones iniciales propuestas no correspondían a los escenarios descritos (verificación manual + runner automático).
4. **Valores terminales ajustados por ply** (`±(100 − ply)`) para que el agente gane en cuanto puede, manteniendo que todo terminal domine a la heurística.
5. **Propagar alfa/beta en la raíz y contar la raíz como un nodo**, tras detectar que el 0 % de poda a profundidad 2 y los 90 nodos frente a 82 de BFS eran errores y no propiedades del árbol.
6. **Scripts clásicos en lugar de módulos ES** para que la web funcione abriendo `index.html` sin servidor ni internet durante la defensa.
7. **Comparar búsqueda limitada y completa en todas las posiciones alcanzables**, no en ejemplos elegidos a mano, para que la cifra de derrotas forzadas sea representativa.
8. **Valores por jugada calculados sin poda**, porque los de alfa-beta para jugadas no elegidas son cotas y no se podrían mostrar como el razonamiento del agente.
9. **Mantener el desempate por menor índice** aunque la búsqueda completa gane menos contra el aleatorio, porque lo exige el enunciado; se documenta como limitación.
10. **Renombrar las funciones del motor** a los nombres de la profesora, con comentarios de trazabilidad del nombre anterior, para que la defensa no dependa de traducciones mentales.
11. **Eliminar `data/test_positions.json`** y dejar `TEST_CASES` como única fuente, porque un espejo que la UI no lee puede desincronizarse sin avisar.
12. **Fijar la suite de pruebas en profundidad completa**, porque el empate de `inicial` solo es válido con juego perfecto; la profundidad limitada se estudia en Experimentos.
13. **Mostrar una ejecución y la mediana de 3** en la UI, aunque la métrica oficial del enunciado sea la mediana, para que se vea la diferencia entre una decisión real y el protocolo de medición.
