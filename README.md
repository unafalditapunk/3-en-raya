# Tres en Raya — Agentes IA (Game AI Challenge · Equipo 01)

Agente que toma decisiones en tres en raya: **aleatorio**, **Minimax** y **Minimax con poda alfa-beta**, con evaluación heurística, búsqueda completa y por profundidad, métricas de nodos/podas/tiempo y experimentos reproducibles.

## Enlaces

- **Repositorio:** https://github.com/unafalditapunk/3-en-raya
- **URL web (GitHub Pages):** https://unafalditapunk.github.io/3-en-raya/ — se activa en *Settings → Pages* (rama `main`, carpeta raíz); funciona tal cual porque todas las rutas son relativas.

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

### Entorno de medición de tiempos

El enunciado pide tiempos "en el mismo dispositivo, sin interfaz". `npm run experiments` corre sin navegador y escribe en `results/entorno.txt` el comando, la versión de Node, el sistema operativo, la CPU y la memoria. **Los nodos, podas, valores y resultados son deterministas; los tiempos (`time_ms`, `time_ms_median3`, `time_total_ms`) dependen del equipo.** Antes de entregar o defender, vuelvan a ejecutar `npm run experiments` en el equipo que usarán y conserven el `entorno.txt` que se genere. La mediana de 3 ejecuciones ya descarta la ejecución en frío (compilación JIT), por eso no hay una ejecución de calentamiento aparte.

## Motor del juego (definición formal)

| Elemento | Función |
|---|---|
| S₀, estado inicial | `initialState()` en `js/game.js` |
| PLAYER(s), a quién le toca | `getCurrentPlayer(state)` en `js/game.js` |
| ACTIONS(s), jugadas legales | `getLegalMoves(state)` en `js/game.js` |
| RESULT(s, a), estado siguiente | `applyMove(state, a)` (devuelve un estado nuevo, no modifica el anterior) |
| TERMINAL-TEST(s) | `isTerminal(state)` en `js/game.js` |
| UTILITY(s) | `utility(state, ply)` en `js/evaluation.js` |
| Evaluación no terminal | `evaluate(state)` en `js/evaluation.js` |

Los nombres siguen la lista de funciones fundamentales de la profesora. En el
código, cada declaración conserva un comentario inmediato con el nombre anterior
para trazabilidad: `getCurrentPlayer` antes era `player`, `getLegalMoves` antes era
`legalMoves`, `isTerminal` antes recibía un tablero, `utility` antes era
`terminalValue` y `evaluate` antes recibía un tablero.

Ojo: `result(board)` no es RESULT(s, a); devuelve el desenlace (`'X'`, `'O'`, `'draw'` o `null`).

### Robustez del motor (errores comunes)

- **No se modifica el estado padre:** `applyMove` copia el tablero (comprobado en `run_experiments.mjs`).
- **Terminal antes de buscar:** `minimax` y `chooseMove` comprueban el terminal primero; un agente nunca juega en una partida terminada.
- **Sin movimientos ilegales:** `getLegalMoves` devuelve `[]` en una posición terminal (aunque queden casillas libres), de modo que su factor de ramificación es 0; `applyMove` lanza un error si la casilla está ocupada o fuera de rango.
- **Entradas validadas:** `boardFromString` rechaza caracteres que no sean `X`, `O` o vacío; `parseState` exige 9 casillas y un turno válido.
- **Alcanzabilidad:** `isReachable(state)` es exacta: enumera una vez los 5 478 estados que se pueden alcanzar jugando desde el inicio. La interfaz avisa al cargar una posición imposible (por ejemplo `XXX.O....`, que tiene 3 X y 1 O). Todos los casos de prueba son alcanzables y se verifica en `run_experiments.mjs`.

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
- **Historial de jugadas en dos columnas** debajo del tablero: X a la izquierda y
  O a la derecha, con la última jugada resaltada. Se reemplazó el resaltado de una
  sola casilla porque la IA responde de inmediato y casi siempre terminaba
  mostrando solo su propia jugada.
- Diseño adaptable: desde 1300 px el tablero queda a la izquierda y las métricas a
  la derecha; los paneles con tablas usan todo el ancho y tienen desplazamiento
  horizontal interno cuando no caben.
- Selector de agente por lado y profundidad (1, 2, **Completa**).
- Panel de última decisión: jugador, **agente**, jugada, valor, nodos, podas,
  **podas efectivas**, **tiempo de una ejecución**, **tiempo mediana de 3**,
  factor de ramificación, profundidad máxima (límite) y profundidad alcanzada.
  Los encabezados tienen un tooltip con la definición de cada métrica.
- **Valores por jugada**: cada número es el valor de jugar esa casilla, siempre
  desde X; la elegida se resalta en verde, `*` marca las que empatan con ella y un
  borde marca las de mejor valor. Los tooltips explican cada valor. La escala y la
  explicación de podas/tiempo están en un único desplegable “¿Cómo leer estas
  métricas?” para no repetir texto.
- **Aviso de posición inalcanzable** y errores de carga (JSON o tablero inválido)
  en un mensaje bajo el cargador, sin ventanas emergentes.
- Carga de posiciones: selector de casos (`TEST_CASES` en `js/experiments.js`) o
  JSON libre. `data/test_positions.json` ya no existe: los casos tienen una sola
  fuente de verdad en el código.
- En la interfaz los tableros se muestran como `fila_fila_fila` (por ejemplo
  `XOX_OOX_XXO`); en CSV y JSON se guardan como 9 caracteres (`XOXOOXXXO`).
- **Comparar Minimax vs alfa-beta** en la posición actual o en todos los casos.
- **Pruebas de casos** con selector propio de agente. La suite se ejecuta siempre
  a **profundidad completa**, porque el caso `inicial` espera el empate perfecto;
  la profundidad del panel Experimentos no la afecta. La columna **Jugada** muestra
  el índice 0–8 y su fila/columna (base 1); el CSV conserva el índice.
- **Búsqueda limitada vs completa**: el botón *Comparar profundidades en la posición
  actual* compara profundidad 1, 2, 3 y completa en **una misma posición** y
  registra si la jugada evita una derrota forzada; el otro botón recorre las 4.520
  posiciones alcanzables.
- Accesibilidad: casillas con `aria-label`, foco visible con teclado, letra mínima
  de ~14 px y contraste reforzado para proyectar en la defensa.
- **Torneo** (10 partidas por agente vs aleatorio, 5 por lado, semillas X y O
  registradas).
- Descarga de CSV de partidas y posiciones con la configuración elegida.
- Comparación BFS / DFS / DLS hasta profundidad 2 con nodos por nivel.

## Métricas

| Métrica | Dónde se ve |
|---|---|
| Nodos visitados | `nodes` en la UI y en `positions.csv`; cada llamada cuenta 1, incluidos terminales y cortes |
| Podas | `prunes`: cada corte alfa-beta (β ≤ α) cuenta 1 |
| Podas efectivas | `prunes_effective`: solo los cortes que dejan **al menos un sucesor sin visitar** (definición de las diapositivas). Un corte en el último hijo cuenta como poda pero no como efectiva, y no ahorra nodos |
| Tiempo de ejecución | `time_ms` (una ejecución) y `time_ms_median3` (mediana de 3) |
| Profundidad máxima | `max_depth`: límite de acciones consecutivas que **permite** explorar la búsqueda (1, 2 o 9 para completa) |
| Profundidad alcanzada | `max_depth_reached`: la mayor profundidad que realmente visitó la búsqueda |
| Factor de ramificación | `branching_factor`: acciones legales desde la posición |
| Valor de evaluación | `value`, siempre desde X |
| Tasa de victorias | `games_summary.csv` y resumen del torneo |
| Reducción de nodos | `reduction_pct = 100 × (1 − N_AB / N_MM)` |
| Evita derrota forzada | `avoids_forced_loss` en `depth_comparison.csv`: la jugada de una profundidad dada no convierte una posición no perdida en perdida |

## Posiciones de prueba (`TEST_CASES`)

| id | Tablero | Turno | Esperado |
|---|---|---|---|
| `inicial` | `.........` | X | empate con juego perfecto |
| `victoria_inmediata` | `XX.OX.OO.` | X | gana X, jugada 2 |
| `bloqueo_amenaza` | `O.X.O.X..` | X | debe bloquear en 8 (luego gana X) |
| `doble_amenaza` | `XOXOXO...` | X | gana X con 6 u 8 |
| `horizonte_limitado` | `.X.O.X...` | O | empate con juego perfecto (juega 2); con profundidad 1, 2 y 3 O pierde |
| `empate_tablero_lleno` | `XOXOOXXXO` | O | empate |
| `terminal_con_libres` | `XXXOO....` | O | ya ganó X con 4 casillas libres (terminal, 0 jugadas legales) |

`terminal_con_libres` era `XXX.O....`, que no es alcanzable (3 X y 1 O); se reemplazó por `XXXOO....` (X ganó en su 3.ª jugada, turno de O). `horizonte_limitado` es la posición intermedia donde la búsqueda limitada falla.

Los 7 casos pasan con Minimax y con alfa-beta a profundidad completa
(`npm run experiments` y la suite de la interfaz). La suite de la interfaz usa
siempre profundidad completa y su propio selector de agente.
En la interfaz los tableros se muestran con `_` cada 3 casillas; los CSV y el JSON
libre conservan el formato de 9 caracteres.

## Resultados experimentales

Todo sale de `npm run experiments`, que escribe en `results/`:

| Archivo | Contenido |
|---|---|
| `tests.csv` | Casos de prueba: tablero, turno, jugada y resultado esperados/observados, valor, nodos, podas, podas efectivas, tiempos, factor de ramificación y profundidad máxima/alcanzada |
| `positions.csv` | Minimax vs alfa-beta a profundidad 1, 2 y completa en las posiciones de prueba no terminales: jugada, valor, nodos, podas, podas efectivas, reducción, factor de ramificación, profundidad máxima/alcanzada y tiempos (una ejecución y mediana de 3) |
| `games.csv` | Cada partida contra el aleatorio: agente, profundidad, lado, semilla base, semilla X, semilla O, resultado |
| `games_summary.csv` | Victorias, empates y derrotas por agente y profundidad, con porcentajes |
| `limited_vs_full.csv` | Búsqueda limitada vs completa: subóptimas, porcentaje, transiciones y derrotas forzadas |
| `depth_comparison.csv` | **Misma posición, profundidades 1, 2, 3 y completa**: jugada, valor, nodos, podas, desenlace con juego perfecto y si evita una derrota forzada |
| `search.csv` | BFS / DFS / DLS: nodos por nivel, total y profundidad máxima; más Minimax, alfa-beta y árbol completo |
| `entorno.txt` | Comando, Node, sistema, CPU y memoria de la ejecución que generó los tiempos |

### Minimax vs alfa-beta (profundidad completa, mismas condiciones)

| Tablero | Turno | MM jugada/valor/nodos | AB jugada/valor/nodos/podas (efectivas) | Reducción |
|---|---|---|---|---|
| `.........` | X | 0 / 0 / 549 946 | 0 / 0 / 20 866 / 7 692 (4 856) | **96.2 %** |
| `XX.OX.OO.` | X | 2 / 99 / 7 | 2 / 99 / 6 / 1 (1) | 14.3 % |
| `O.X.O.X..` | X | 8 / 97 / 178 | 8 / 97 / 139 / 31 (9) | 21.9 % |
| `XOXOXO...` | X | 6 / 99 / 8 | 6 / 99 / 6 / 1 (1) | 25.0 % |
| `.X.O.X...` | O | 2 / 0 / 1 421 | 2 / 0 / 268 / 107 (58) | **81.1 %** |

- Entre paréntesis, las **podas efectivas** (cortes que dejan algún hermano sin visitar). La columna *Podas* cuenta todos los cortes β ≤ α, como pide el enunciado; la efectiva sigue la definición de las diapositivas.
- Mismo valor y misma jugada en todos los casos. Además se comprobó en las **4 520 posiciones alcanzables no terminales** (profundidades 1, 2, 3 y completa): Minimax y alfa-beta nunca difieren ni en valor ni en jugada, y alfa-beta nunca visita más nodos.
- Los valores se leen así: 99 = X gana en 1 ply, 97 = X gana en 3 plies, 0 = empate con juego perfecto.
- Minimax completo desde la inicial visita **549 946** nodos, exactamente el tamaño del árbol de juego que da el recorrido exhaustivo de `search.js`.

### Minimax vs alfa-beta (profundidad 1)

| Tablero | Turno | MM jugada/valor/nodos | AB jugada/valor/nodos/podas (efectivas) | Reducción |
|---|---|---|---|---|
| `.........` | X | 4 / 5 / 10 | 4 / 5 / 10 / 0 (0) | 0 % |
| `XX.OX.OO.` | X | 2 / 99 / 4 | 2 / 99 / 4 / 0 (0) | 0 % |
| `O.X.O.X..` | X | 8 / 7 / 6 | 8 / 7 / 6 / 0 (0) | 0 % |
| `XOXOXO...` | X | 6 / 99 / 4 | 6 / 99 / 4 / 0 (0) | 0 % |
| `.X.O.X...` | O | 0 / −2 / 7 | 0 / −2 / 7 / 0 (0) | 0 % |

A profundidad 1 no puede haber poda: solo se evalúan los hijos de la raíz, y la raíz siempre tiene que mirarlos todos para elegir.

### Minimax vs alfa-beta (profundidad 2)

| Tablero | Turno | MM jugada/valor/nodos | AB jugada/valor/nodos/podas (efectivas) | Reducción |
|---|---|---|---|---|
| `.........` | X | 4 / 2 / 82 | 4 / 2 / 42 / 7 (7) | **48.8 %** |
| `XX.OX.OO.` | X | 2 / 99 / 6 | 2 / 99 / 5 / 1 (1) | 16.7 % |
| `O.X.O.X..` | X | 8 / −2 / 26 | 8 / −2 / 26 / 3 (0) | 0 % |
| `XOXOXO...` | X | 6 / 99 / 6 | 6 / 99 / 5 / 1 (1) | 16.7 % |
| `.X.O.X...` | O | 0 / 3 / 37 | 0 / 3 / 19 / 5 (5) | **48.6 %** |

- Desde la inicial, Minimax a profundidad 2 visita 82 nodos (1 + 9 + 72), los mismos que BFS/DFS/DLS hasta profundidad 2.
- Alfa-beta poda a profundidad 2 porque alfa/beta se propagan entre los hijos de la raíz: tras evaluar la primera jugada de X, en cuanto una respuesta de O deja otra jugada por debajo de ese valor, se descartan las respuestas restantes.
- En `O.X.O.X..` hay 3 podas pero **0 podas efectivas** y 0 % de reducción: los cortes ocurren en el **último** hijo de cada nodo, así que no queda ningún hermano por descartar. Una poda solo ahorra nodos si quedan hermanos sin explorar.

### Empates entre jugadas óptimas

Cuando varias jugadas tienen el mismo valor minimax, el agente elige la de **menor índice**: recorre las casillas de 0 a 8 y solo cambia de jugada si encuentra un valor estrictamente mejor. Minimax y alfa-beta recorren las jugadas en el mismo orden y alfa-beta calcula exacto el valor de la primera jugada óptima, así que **los dos eligen siempre la misma**. Valores con búsqueda completa (perspectiva de X; X elige el mayor y O el menor):

| Caso | Turno | Valor de cada jugada | Jugadas óptimas | Elige |
|---|---|---|---|---|
| `inicial` | X | las 9 valen 0 | 0, 1, 2, 3, 4, 5, 6, 7, 8 | 0 |
| `victoria_inmediata` | X | 2: 99 · 5: −98 · 8: 99 | 2 y 8 (las dos ganan ya) | 2 |
| `doble_amenaza` | X | 6: 99 · 7: 97 · 8: 99 | 6 y 8 (las dos ganan ya) | 6 |
| `horizonte_limitado` | O | 0: 94 · 2: 0 · 4: 96 · 6: 94 · 7: 96 · 8: 0 | 2 y 8 (las dos empatan) | 2 |
| `bloqueo_amenaza` | X | 1, 3, 5, 7: −98 · 8: 97 | solo 8 | 8 |

Elegir otra jugada óptima no cambia el desenlace con juego perfecto, pero sí el torneo contra el aleatorio (ver *Torneo contra aleatorio*). En la interfaz, el panel *Valores por jugada* marca con `*` las jugadas que empatan con la elegida.

### Misma posición, distintas profundidades (`depth_comparison.csv`)

Es la métrica particular del enunciado: comparar búsqueda completa y limitada **en una misma posición** y registrar si el agente evita una derrota forzada. En `horizonte_limitado` (`.X.O.X...`, turno de O) la posición es un empate con juego perfecto:

| Profundidad | Jugada | Valor | Nodos | Desenlace tras la jugada | ¿Evita derrota forzada? |
|---|---|---|---|---|---|
| 1 | 0 | −2 | 7 | **pierde** | no |
| 2 | 0 | 3 | 19 | **pierde** | no |
| 3 | 4 | −3 | 67 | **pierde** | no |
| Completa | 2 | 0 | 268 | empata | **sí** |

La heurística de las profundidades 1 a 3 sobrevalora una jugada que ya está perdida; solo la búsqueda completa ve la amenaza. En los otros cuatro casos no terminales (`inicial`, `victoria_inmediata`, `bloqueo_amenaza`, `doble_amenaza`) todas las profundidades eligen jugadas óptimas, así que ahí la comparación no distingue a las búsquedas limitadas; por eso se añadió este caso. En la interfaz: cargar el caso y pulsar *Comparar profundidades en la posición actual*.

### Búsqueda limitada vs completa

Para cada una de las **4 520 posiciones alcanzables no terminales** se compara la jugada que elige alfa-beta a profundidad *d* con el desenlace óptimo (búsqueda completa) para quien mueve:

| Profundidad | Jugadas subóptimas | Ganada → empate | Ganada → perdida | Empatada → perdida | Derrotas forzadas |
|---|---|---|---|---|---|
| 1 | 277 (6,1 %) | 32 | 44 | 201 | 245 |
| 2 | 155 (3,4 %) | 143 | 4 | 8 | 12 |
| 3 | 59 (1,3 %) | 4 | 4 | 51 | 55 |
| Completa | 0 | 0 | 0 | 0 | 0 |

- **¿Evita una derrota forzada?** La búsqueda completa, siempre (arriba se ve en una sola posición; aquí, en las 4 520). Las limitadas no: a profundidad 1 cae en una derrota forzada en 245 posiciones (44 + 201), a profundidad 2 en 12 y a profundidad 3 en 55. Ejemplo: en `.X.O.X...` con turno de O, a profundidad 2 juega 0 y queda perdido.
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

**Empate por límite de reglas:** no aplica. Cada jugada ocupa una casilla, así que una partida termina como mucho en 9 jugadas; no hace falta un tope de turnos y ninguna de las 60 partidas de `games.csv` terminó por límite.

### Búsqueda no adversaria: BFS / DFS / DLS (profundidad 2, posición inicial)

| Algoritmo | Nodos por nivel | Total | Profundidad máxima |
|---|---|---|---|
| BFS | 1, 9, 72 | 82 | 2 |
| DFS | 1, 9, 72 | 82 | 2 |
| DLS | 1, 9, 72 | 82 | 2 |
| Minimax (prof. 2) | — | 82 | 2 |
| Alfa-beta (prof. 2) | — | 42 (7 podas) | 2 |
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
- En la posición `.X.O.X...` (caso `horizonte_limitado`) las profundidades 1, 2 y 3 eligen una jugada perdedora; solo la búsqueda completa empata.
- Minimax completo supone un rival óptimo: contra el aleatorio empata 2 de 10 partidas que un agente que aprovechara los errores del rival podría ganar.
- No hay ordenamiento de movimientos (move ordering), por lo que alfa-beta poda menos de lo que podría.

**Mejoras propuestas:**

1. **Ordenamiento de movimientos** (killer moves / historial / orden por heurística de la jugada) para aumentar las podas de alfa-beta.
2. **Iterative deepening** con tabla de transposición (hash del tablero + turno) para reutilizar resultados entre profundidad y detectar estados repetidos.
3. **Heurística más fina**: penalizar amenazas del rival que exigen respuesta inmediata ("must-block") para que búsquedas cortas no regalen victorias.
4. **Desempate por heurística** entre jugadas de igual valor minimax (en vez de menor índice), para aprovechar a rivales no óptimos.
5. Extender la profundidad configurable y medir el punto de rendimientos decrecientes.

## Conclusiones

- **La búsqueda completa juega perfecto en tres en raya:** nunca cae en una derrota forzada (0 de 4 520 posiciones), gana en cuanto puede y dos agentes completos empatan, que es el valor teórico del juego.
- **Alfa-beta da exactamente las mismas decisiones que Minimax** (mismo valor y jugada en las 4 520 posiciones) visitando muchos menos nodos: 20 866 frente a 549 946 desde la posición inicial (96,2 % menos).
- **La profundidad limitada es más barata pero comete errores:** a profundidad 2 elige una jugada subóptima en 155 posiciones y cae en una derrota forzada en 12. El horizonte importa más que la heurística: `horizonte_limitado` se pierde a profundidad 1, 2 y 3 y solo la búsqueda completa lo salva.
- **Jugar óptimo no es lo mismo que ganar más:** contra el aleatorio la búsqueda completa gana 8 de 10 y la limitada 10 de 10, porque Minimax supone un rival perfecto y desempata por menor índice. Ningún agente de búsqueda pierde una partida.
- **BFS, DFS y DLS recorren el mismo árbol que Minimax** (82 nodos a profundidad 2), pero no deciden jugadas: les falta alternar MAX/MIN y propagar valores, que es lo que convierte la búsqueda en un agente.

## Estructura

```
index.html          Interfaz web
css/style.css       Estilos
js/game.js          Motor: S0, PLAYER, ACTIONS, RESULT, TERMINAL-TEST, validaciones, isReachable
js/evaluation.js    Heurística + valores terminales
js/agents.js        Aleatorio, Minimax, alfa-beta, createAgent, playGame, moveValues
js/search.js        BFS / DFS / DLS / tamaño del árbol de juego
js/experiments.js   Casos (TEST_CASES), comparación, comparación de profundidades, torneo, limitada vs completa, CSV
js/ui.js            Render y paneles
scripts/run_experiments.mjs   Experimentos headless -> results/*.csv
results/            CSV del informe (ver Resultados experimentales)
```

Los archivos de `js/` son **scripts clásicos** (no módulos ES): cada uno publica sus funciones en el objeto global `TTT`. Así `index.html` funciona abriéndolo con doble clic (los navegadores bloquean `type="module"` sobre `file://`), y Node los carga con `import '../js/game.js'` en `scripts/run_experiments.mjs`. El orden de carga importa: `game` → `evaluation` → `agents` → `search` → `experiments` → `ui`.

## Registro de IA

Ver `AI_LOG.md`.
