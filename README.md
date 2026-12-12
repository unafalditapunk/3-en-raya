# Tres en Raya — Agentes IA (Game AI Challenge · Equipo 01)

Agente que toma decisiones en tres en raya: **aleatorio**, **Minimax** y **Minimax con poda alfa-beta**, con evaluación heurística, búsqueda completa y por profundidad, métricas de nodos/podas/tiempo y experimentos reproducibles.

## Reglas

- Tablero 3×3, X inicia. Ambos colocan una marca en una casilla vacía por turno.
- Gana quien complete tres marcas propias consecutivas en fila, columna o diagonal.
- Si se llena el tablero sin ganador → empate. La partida termina al primer ganador.
- Un **ply** = una acción/turno individual. Una **llamada recursiva = 1 nodo** (incluye la raíz, terminales y cortes).

## Instalación y ejecución

No requiere dependencias, build ni conexión a internet. Basta un navegador moderno.

```bash
# Opción 1: abrir index.html con doble clic (funciona sin servidor ni internet)

# Opción 2: servidor local
python -m http.server 8000
# abrir http://localhost:8000

# Experimentos sin interfaz (genera los CSV del informe en results/)
npm run experiments    # o: node scripts/run_experiments.mjs
```

## Motor del juego (definición formal)

| Elemento | Función (`js/game.js`) |
|---|---|
| S₀, estado inicial | `initialState()` |
| PLAYER(s), a quién le toca | `player(state)` |
| ACTIONS(s), jugadas legales | `legalMoves(board)` |
| RESULT(s, a), estado siguiente | `applyMove(state, a)` (devuelve un estado nuevo, no modifica el anterior) |
| TERMINAL-TEST(s) | `isTerminal(board)` |
| UTILITY(s) | `terminalValue(board, ply)` en `js/evaluation.js` |

Ojo: `result(board)` no es RESULT(s, a); devuelve el desenlace (`'X'`, `'O'`, `'draw'` o `null`).

## El algoritmo de búsqueda como agente

Un agente percibe su entorno y actúa sobre él. Aquí el algoritmo de búsqueda **es** la función del agente: recibe el estado (percepción) y devuelve una jugada (acción).

- **Tipo:** agente racional basado en utilidad. Elige la acción que maximiza (X) o minimiza (O) el valor minimax.
- **PEAS:** *Rendimiento:* ganar, o empatar si no se puede ganar. *Entorno:* tablero 3×3 y un rival. *Actuadores:* colocar una marca. *Sensores:* leer el tablero y el turno.
- **Entorno:** totalmente observable, determinista, multiagente competitivo, secuencial, estático y discreto.
- **Interfaz común** (`js/agents.js`): `createAgent(spec)` devuelve un objeto con `act(estado)`. Aleatorio, Minimax y alfa-beta usan la misma interfaz.
- **Ciclo agente-entorno** (`playGame`): percibir el estado → `act()` decide → aplicar la jugada, hasta llegar a un terminal. El ciclo no sabe qué agente tiene delante.
- **Razonamiento visible:** en la interfaz, el panel *Valores por jugada* muestra el valor que el agente calculó para cada casilla antes de mover. Ejemplo con `X.O.X.O..` y turno de X: las casillas 1, 3, 5 y 7 valen 97 (gana en 3 plies) y la 8 vale 99 (gana ya), así que juega 8.
- **La calidad del agente depende de cuánto busca:** ver *Búsqueda limitada vs completa*.

## Agentes

| Agente | Descripción |
|---|---|
| `random` | Uniforme sobre acciones legales, con semilla (mulberry32) reproducible |
| `minimax` | MINIMAX MAX/MIN, perspectiva fija de MAX = X |
| `alphabeta` | Minimax con poda α-β, mismas reglas y desempate |

Decisiones comunes a todos los agentes de búsqueda:

- Verificación de **terminal antes** del corte por profundidad.
- Valores terminales **±(100 − ply) / 0**, donde *ply* es el número de jugadas desde la raíz de la decisión: el agente prefiere **ganar cuanto antes** y, si va a perder, retrasar la derrota. El menor terminal posible vale ±91, así que siempre domina a la heurística no terminal (acotada a ±9).
- Alfa y beta se actualizan también **entre los hijos de la raíz**, igual que en el resto de niveles.
- Desempate determinista: gana la primera acción (menor índice) de igual valor.
- Sin caché compartida ni podas adicionales entre Minimax y alfa-beta.
- No se usa motor externo ni LLM para decidir.

## Evaluación heurística

Desde la perspectiva de X (`js/evaluation.js`):

- Líneas abiertas con 1 marca propia: +1 / −1.
- Líneas abiertas con 2 marcas propias (amenazas): +3 / −3.
- **Doble amenaza** (dos líneas de 2 marcas simultáneas): +4 / −4.
- Control del centro: +1 / −1.
- Resultado acotado a [−9, 9] para que cualquier terminal (|valor| ≥ 91) domine siempre.

## Interfaz

- Tablero humano vs IA (o IA vs IA), indicador de turno y resultado.
- Selector de agente por lado y profundidad (1, 2, **Completa**).
- Panel de última decisión: jugada, valor, nodos, podas y tiempo (ms), y **valores por jugada** (lo que calculó el agente para cada casilla, con la elegida resaltada y las que empatan con `*`).
- Carga de posiciones: casos guardados (`data/test_positions.json`) o JSON libre.
- **Comparar Minimax vs alfa-beta** en la posición actual o en todos los casos.
- **Pruebas de casos** y **torneo** (10 partidas por agente vs aleatorio, 5 por lado, semillas registradas).
- Descarga de CSV de partidas y posiciones con la configuración elegida.
- Comparación BFS / DFS / DLS hasta profundidad 2 con nodos por nivel.

## Posiciones de prueba (`data/test_positions.json`)

| id | Tablero | Turno | Esperado |
|---|---|---|---|
| `inicial` | `.........` | X | empate con juego perfecto |
| `victoria_inmediata` | `XX.OX.OO.` | X | gana X, jugada 2 |
| `bloqueo_amenaza` | `O.X.O.X..` | X | debe bloquear en 8 (luego gana X) |
| `doble_amenaza` | `XOXOXO...` | X | gana X con 6 u 8 |
| `empate_tablero_lleno` | `XOXOOXXXO` | O | empate |
| `terminal_con_libres` | `XXX.O....` | O | ya ganó X (terminal con libres) |

Los 6 casos pasan con alfa-beta a profundidad completa (`npm run experiments`).

## Resultados experimentales

Todo sale de `npm run experiments`, que escribe en `results/`:

| Archivo | Contenido |
|---|---|
| `tests.csv` | Casos de prueba: tablero, turno, jugada y resultado esperados y observados |
| `positions.csv` | Minimax vs alfa-beta a profundidad 1, 2 y completa: jugada, valor, nodos, podas, reducción y tiempo (mediana de 3 ejecuciones) |
| `games.csv` | Cada partida contra el aleatorio: agente, profundidad, lado, semilla, resultado |
| `games_summary.csv` | Victorias, empates y derrotas por agente y profundidad, con porcentajes |
| `limited_vs_full.csv` | Búsqueda limitada vs completa en todas las posiciones alcanzables |
| `search.csv` | BFS / DFS / DLS: nodos por nivel |

### Minimax vs alfa-beta (profundidad completa, mismas condiciones)

| Tablero | Turno | MM jugada/valor/nodos | AB jugada/valor/nodos/podas | Reducción |
|---|---|---|---|---|
| `.........` | X | 0 / 0 / 549 946 | 0 / 0 / 20 866 / 7 692 | **96.2 %** |
| `XX.OX.OO.` | X | 2 / 99 / 7 | 2 / 99 / 6 / 1 | 14.3 % |
| `O.X.O.X..` | X | 8 / 97 / 178 | 8 / 97 / 139 / 31 | 21.9 % |
| `XOXOXO...` | X | 6 / 99 / 8 | 6 / 99 / 6 / 1 | 25.0 % |

- Mismo valor y misma jugada en todos los casos. Además se comprobó en las **4 520 posiciones alcanzables no terminales** (profundidades 1, 2, 3 y completa): Minimax y alfa-beta nunca difieren ni en valor ni en jugada, y alfa-beta nunca visita más nodos.
- Los valores se leen así: 99 = X gana en 1 ply, 97 = X gana en 3 plies, 0 = empate con juego perfecto.
- Minimax completo desde la inicial visita **549 946** nodos, exactamente el tamaño del árbol de juego que da el recorrido exhaustivo de `search.js`.

### Minimax vs alfa-beta (profundidad 1)

| Tablero | Turno | MM jugada/valor/nodos | AB jugada/valor/nodos/podas | Reducción |
|---|---|---|---|---|
| `.........` | X | 4 / 5 / 10 | 4 / 5 / 10 / 0 | 0 % |
| `XX.OX.OO.` | X | 2 / 99 / 4 | 2 / 99 / 4 / 0 | 0 % |
| `O.X.O.X..` | X | 8 / 7 / 6 | 8 / 7 / 6 / 0 | 0 % |
| `XOXOXO...` | X | 6 / 99 / 4 | 6 / 99 / 4 / 0 | 0 % |

A profundidad 1 no puede haber poda: solo se evalúan los hijos de la raíz, y la raíz siempre tiene que mirarlos todos para elegir.

### Minimax vs alfa-beta (profundidad 2)

| Tablero | Turno | MM jugada/valor/nodos | AB jugada/valor/nodos/podas | Reducción |
|---|---|---|---|---|
| `.........` | X | 4 / 2 / 82 | 4 / 2 / 42 / 7 | **48.8 %** |
| `XX.OX.OO.` | X | 2 / 99 / 6 | 2 / 99 / 5 / 1 | 16.7 % |
| `O.X.O.X..` | X | 8 / −2 / 26 | 8 / −2 / 26 / 3 | 0 % |
| `XOXOXO...` | X | 6 / 99 / 6 | 6 / 99 / 5 / 1 | 16.7 % |

- Desde la inicial, Minimax a profundidad 2 visita 82 nodos (1 + 9 + 72), los mismos que BFS/DFS/DLS hasta profundidad 2.
- Alfa-beta poda a profundidad 2 porque alfa/beta se propagan entre los hijos de la raíz: tras evaluar la primera jugada de X, en cuanto una respuesta de O deja otra jugada por debajo de ese valor, se descartan las respuestas restantes.
- En `O.X.O.X..` hay 3 podas pero 0 % de reducción: los cortes ocurren en el **último** hijo de cada nodo, así que no queda ningún hermano por descartar. Una poda solo ahorra nodos si quedan hermanos sin explorar.

### Búsqueda limitada vs completa

Para cada una de las **4 520 posiciones alcanzables no terminales** se compara la jugada que elige alfa-beta a profundidad *d* con el desenlace óptimo (búsqueda completa) para quien mueve:

| Profundidad | Jugadas subóptimas | Ganada → empate | Ganada → perdida | Empatada → perdida |
|---|---|---|---|---|
| 1 | 277 (6,1 %) | 32 | 44 | 201 |
| 2 | 155 (3,4 %) | 143 | 4 | 8 |
| 3 | 59 (1,3 %) | 4 | 4 | 51 |
| Completa | 0 | 0 | 0 | 0 |

- **¿Evita una derrota forzada?** La búsqueda completa, siempre. Las limitadas no: a profundidad 1 cae en una derrota forzada en 245 posiciones (44 + 201), a profundidad 2 en 12 y a profundidad 3 en 55. Ejemplo: en `.X.O.X...` con turno de O, a profundidad 2 juega 0 y queda perdido.
- Profundidad 3 comete menos errores en total que 2, pero cae en más derrotas forzadas (55 frente a 12). Explicación probable: con profundidad impar el último ply es del propio agente, y la heurística valora sus amenazas sin ver la respuesta del rival.
- En `O.X.O.X..` a profundidad 2 la jugada 8 vale −2 aunque a profundidad completa vale 97 (victoria en 3 plies): la heurística no ve la doble amenaza que se crea.
- Una partida entre dos agentes completos termina en **empate** (caso `inicial`).

### Torneo contra aleatorio (10 partidas por configuración, 5 por lado, semillas 1000–1009)

| Agente | Profundidad | Victorias | Empates | Derrotas |
|---|---|---|---|---|
| Minimax | 1 | 10 (100 %) | 0 | 0 |
| Minimax | 2 | 10 (100 %) | 0 | 0 |
| Minimax | completa | 8 (80 %) | 2 (20 %) | 0 |
| Alfa-beta | 1 | 10 (100 %) | 0 | 0 |
| Alfa-beta | 2 | 10 (100 %) | 0 | 0 |
| Alfa-beta | completa | 8 (80 %) | 2 (20 %) | 0 |

Ningún agente de búsqueda pierde. Que la búsqueda completa gane menos que la limitada contra el aleatorio no es un error: Minimax supone un rival **óptimo**, y contra él muchas jugadas valen 0 (empate), así que el desempate elige la de menor índice en vez de la que más complica a un rival que falla. La heurística de las búsquedas limitadas sí prefiere crear amenazas, que un rival aleatorio no sabe bloquear. Detalle por partida en `results/games.csv`.

### Búsqueda no adversaria: BFS / DFS / DLS (profundidad 2, posición inicial)

| Algoritmo | Nodos por nivel | Total | Profundidad máx. |
|---|---|---|---|
| BFS | 1, 9, 72 | 82 | 2 |
| DFS | 1, 9, 72 | 82 | 2 |
| DLS | 1, 9, 72 | 82 | 2 |
| Árbol de juego completo (con poda por terminal) | — | 549 946 | — |

A profundidad 2 los tres exploran el mismo número de nodos; difieren en el **orden** (BFS por niveles, DFS en profundidad). Minimax recorre el mismo árbol pero alternando MAX/MIN y cortando en terminales: a profundidad 2 también visita 82 nodos y en búsqueda completa 549 946, las mismas cifras.

## ¿Por qué BFS, UCS, Greedy y A* no modelan solas las decisiones del adversario?

Estos algoritmos resuelven **búsqueda de caminos** sobre un grafo con una función de costo/heurística: exploran estados y devuelven el mejor camino hacia una meta. El juego de tres en raya es un **árbol de juego con dos agentes con objetivos opuestos**: cada jugada del adversario responde de forma óptima a la tuya. Hacen falta:

- **Alternancia MAX/MIN** sobre el valor de la posición (no un costo acumulado).
- **Utilidad terminal** (gana/pierde/empate) en lugar de una distancia a meta.
- **Criterio del peor caso** para el nivel MIN: lo que le conviene al adversario es lo peor para ti.

BFS/UCS solo minimizan profundidad/costo y visitan el mismo árbol sin distinguir quién mueve; Greedy y A* guían la exploración con una heurística pero siguen sin anticipar la respuesta racional del rival ni propagar valores minimax. Podrían usarse como *generadores de sucesores* dentro de un algoritmo de juego, pero por sí solos no deciden jugadas competitivas.

## Análisis de una limitación y mejoras propuestas

**Limitaciones observadas:**

- La evaluación heurística es estática y corta el horizonte a la profundidad elegida. A profundidad 2 misevalúa amenazas que solo se materializan a 3+ plyes (ej. `O.X.O.X..`: a profundidad 2 la jugada correcta vale −2 aunque gana), y en 12 posiciones cae en una derrota forzada.
- Minimax completo supone un rival óptimo: contra el aleatorio empata 2 de 10 partidas que un agente que aprovechara los errores del rival podría ganar.
- No hay ordenamiento de movimientos (move ordering), por lo que alfa-beta poda menos de lo que podría.

**Mejoras propuestas:**

1. **Ordenamiento de movimientos** (killer moves / historial / orden por heurística de la jugada) para aumentar las podas de alfa-beta.
2. **Iterative deepening** con tabla de transposición (hash del tablero + turno) para reutilizar resultados entre profundidad y detectar estados repetidos.
3. **Heurística más fina**: penalizar amenazas del rival que exigen respuesta inmediata ("must-block") para que búsquedas cortas no regalen victorias.
4. **Desempate por heurística** entre jugadas de igual valor minimax (en vez de menor índice), para aprovechar a rivales no óptimos.
5. Extender la profundidad configurable y medir el punto de rendimientos decrecientes.

## Estructura

```
index.html          Interfaz web
css/style.css       Estilos
js/game.js          Motor: S0, PLAYER, ACTIONS, RESULT, TERMINAL-TEST
js/evaluation.js    Heurística + valores terminales
js/agents.js        Aleatorio, Minimax, alfa-beta, createAgent, playGame, moveValues
js/search.js        BFS / DFS / DLS / tamaño del árbol de juego
js/experiments.js   Casos, comparación, torneo, limitada vs completa, CSV
js/ui.js            Render y paneles
scripts/run_experiments.mjs   Experimentos headless -> results/*.csv
data/test_positions.json      Posiciones de prueba
results/            CSV del informe (ver Resultados experimentales)
```

Los archivos de `js/` son **scripts clásicos** (no módulos ES): cada uno publica sus funciones en el objeto global `TTT`. Así `index.html` funciona abriéndolo con doble clic (los navegadores bloquean `type="module"` sobre `file://`), y Node los carga con `import '../js/game.js'` en `scripts/run_experiments.mjs`. El orden de carga importa: `game` → `evaluation` → `agents` → `search` → `experiments` → `ui`.

## Registro de IA

Ver `AI_LOG.md`.
