# Tres en Raya — Agentes IA (Game AI Challenge · Equipo 01)

Agente que toma decisiones en tres en raya: **aleatorio**, **Minimax** y **Minimax con poda alfa-beta**, con evaluación heurística, búsqueda completa y por profundidad, métricas de nodos/podas/tiempo y experimentos reproducibles.

## Reglas

- Tablero 3×3, X inicia. Ambos colocan una marca en una casilla vacía por turno.
- Gana quien complete tres marcas propias consecutivas en fila, columna o diagonal.
- Si se llena el tablero sin ganador → empate. La partida termina al primer ganador.
- Un **ply** = una acción/turno individual. Una **llamada recursiva = 1 nodo** (incluye terminales y cortes).

## Instalación y ejecución

No requiere dependencias ni build. Basta un navegador moderno.

```bash
# Opción 1: servidor local (recomendado)
python -m http.server 8000
# abrir http://localhost:8000

# Opción 2: abrir index.html directamente (las métricas funcionan igual;
# solo la carga de data/test_positions.json por fetch requiere servidor)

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
- Valores terminales **±10 / 0** que dominan la heurística no terminal (acotada a ±9).
- Desempate determinista: gana la primera acción (menor índice) de igual valor.
- Sin caché compartida ni podas adicionales entre Minimax y alfa-beta.
- No se usa motor externo ni LLM para decidir.

## Evaluación heurística

Desde la perspectiva de X (`js/evaluation.js`):

- Líneas abiertas con 1 marca propia: +1 / −1.
- Líneas abiertas con 2 marcas propias (amenazas): +3 / −3.
- **Doble amenaza** (dos líneas de 2 marcas simultáneas): +4 / −4.
- Control del centro: +1 / −1.
- Resultado acotado a [−9, 9] para que el terminal ±10 domine siempre.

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
| `.........` | X | 0 / 0 / 549 954 | 0 / 0 / 30 718 / 13 640 | **94.4 %** |
| `XX.OX.OO.` | X | 2 / 10 / 9 | 2 / 10 / 9 / 0 | 0 % |
| `O.X.O.X..` | X | 8 / 10 / 182 | 8 / 10 / 143 / 35 | 21.4 % |
| `XOXOXO...` | X | 6 / 10 / 10 | 6 / 10 / 10 / 1 | 0 % |

- Mismo valor y misma jugada en todos los casos (salvo empates de acciones óptimas, que se resuelven por menor índice).
- En posiciones terminales o de victoria inmediata el árbol es tan pequeño que no hay poda posible.
- Con **profundidad 2** la reducción es 0 %: el árbol de 2 plyes (90 nodos) es demasiado pequeño para que α-β encuentre cortes; la poda necesita profundidad suficiente para exponer subárboles dominados.

### Búsqueda completa vs limitada

- Búsqueda completa desde la inicial: el agente elige una jugada de valor 0 (empate) y **evita toda derrota forzada** — de hecho, una partida perfecta entre dos agentes completos termina en empate (comprobado: ambos torneos vs aleatorio y auto-juego).
- Con profundidad 1–2 la evaluación heurística puede misevaluar amenazas a 2 plyes (p. ej. en `O.X.O.X..` a profundidad 2 el valor de la jugada 8 es −2 aunque a profundidad completa vale +10). La búsqueda completa es la que garantiza no perder.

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

A profundidad 2 los tres exploran el mismo número de nodos; difieren en el **orden** (BFS por niveles, DFS en profundidad). Minimax recorre el mismo árbol pero alternando MAX/MIN y cortando en terminales.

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

## Registro de IA

Ver `AI_LOG.md`.
