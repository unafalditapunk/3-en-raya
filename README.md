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

# Experimentos sin interfaz (genera results/*.csv)
npm run experiments    # o: node scripts/run_experiments.mjs
```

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
- Panel de última decisión: jugada, valor, nodos, podas y tiempo (ms).
- Carga de posiciones: casos guardados (`data/test_positions.json`) o JSON libre.
- **Comparar Minimax vs alfa-beta** en la posición actual o en todos los casos.
- **Pruebas de casos** y **torneo** (10 partidas por agente vs aleatorio, 5 por lado, semillas registradas).
- Descarga de CSV: `games_*.csv` y `positions_*.csv`.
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

### Búsqueda completa vs limitada

- Búsqueda completa desde la inicial: el agente elige una jugada de valor 0 (empate) y **evita toda derrota forzada** — de hecho, una partida perfecta entre dos agentes completos termina en empate (comprobado: ambos torneos vs aleatorio y auto-juego).
- Con profundidad 1–2 la evaluación heurística puede misevaluar amenazas a 2 plyes (p. ej. en `O.X.O.X..` a profundidad 2 el valor de la jugada 8 es −2 aunque a profundidad completa vale +97, victoria en 3 plies). La búsqueda completa es la que garantiza no perder.

### Torneo contra aleatorio (10 partidas por agente, semillas 1000–1009)

| Agente | Victorias | Empates | Derrotas |
|---|---|---|---|
| Minimax (completa) | 9 | 1 | 0 |
| Alfa-beta (completa) | 9 | 1 | 0 |

Detalle por partida en `results/games_*.csv` (agente, lado, semilla, resultado).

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

**Limitación observada:** la evaluación heurística es estática y corta el horizonte a la profundidad elegida. A profundidad 2 misevalúa amenazas que solo se materializan a 3+ plyes (ej. `O.X.O.X..`: a profundidad 2 la jugada correcta vale −2 aunque gana). Además, no hay ordenamiento de movimientos (move ordering), por lo que alfa-beta poda menos de lo que podría.

**Mejoras propuestas:**

1. **Ordenamiento de movimientos** (killer moves / historial / orden por heurística de la jugada) para aumentar las podas de alfa-beta.
2. **Iterative deepening** con tabla de transposición (hash del tablero + turno) para reutilizar resultados entre profundidad y detectar estados repetidos.
3. **Heurística más fina**: penalizar amenazas del rival que exigen respuesta inmediata ("must-block") para que búsquedas cortas no regalen victorias.
4. Extender la profundidad configurable y medir el punto de rendimientos decrecientes.

## Estructura

```
index.html          Interfaz web
css/style.css       Estilos
js/game.js          Reglas: estado, ganador, acciones legales, turnos
js/evaluation.js    Heurística + valores terminales
js/agents.js        Aleatorio (semilla), Minimax, alfa-beta, playGame
js/search.js        BFS / DFS / DLS / tamaño del árbol de juego
js/experiments.js   Casos de prueba, comparación, torneo, CSV
js/ui.js            Render y paneles
scripts/run_experiments.mjs   Experimentos headless -> results/*.csv
data/test_positions.json      Posiciones de prueba
results/            CSV generados
```

Los archivos de `js/` son **scripts clásicos** (no módulos ES): cada uno publica sus funciones en el objeto global `TTT`. Así `index.html` funciona abriéndolo con doble clic (los navegadores bloquean `type="module"` sobre `file://`), y Node los carga con `import '../js/game.js'` en `scripts/run_experiments.mjs`. El orden de carga importa: `game` → `evaluation` → `agents` → `search` → `experiments` → `ui`.

## Registro de IA

Ver `AI_LOG.md`.
