import { useMemo, useReducer } from "react";
import { Grommet, Box, Button, Heading, Text, TextInput } from "grommet";

type Cell = " " | "X" | "O";
type ShipId = "5" | "4" | "3" | "2" | "1";

type ShipsHits = {
  "5": number; // porte-avions (5)
  "4": number; // croiseur (4)
  "3": number; // contre-torpilleur1 (3)
  "2": number; // contre-torpilleur2 (3)
  "1": number; // torpilleur (2)
};

type State = {
  player: ReadonlyArray<ReadonlyArray<Cell>>;
  hidden: ReadonlyArray<ReadonlyArray<" " | ShipId>>;
  input: string;

  shots: number;
  hits: ShipsHits;
  message: string;
  finished: boolean;
};

type Action =
  | { kind: "SET_INPUT"; value: string }
  | { kind: "FIRE" }
  | { kind: "RESET" };

const GRID_SIZE = 10;

const COLS = Array.from({ length: GRID_SIZE }, (_, c) =>
  String.fromCharCode("A".charCodeAt(0) + c),
);
const ROWS = Array.from({ length: GRID_SIZE }, (_, r) => String(r + 1));

function emptyGrid<T>(value: T): ReadonlyArray<ReadonlyArray<T>> {
  return Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => value),
  );
}

function cloneGrid<T>(g: ReadonlyArray<ReadonlyArray<T>>): T[][] {
  return g.map((row) => [...row]);
}

function placeShip(grid: (" " | ShipId)[][], size: number, id: ShipId): void {
  let placed = false;

  while (!placed) {
    const row = Math.floor(Math.random() * GRID_SIZE);
    const col = Math.floor(Math.random() * GRID_SIZE);
    const orientation = Math.floor(Math.random() * 2); // 0 horiz, 1 vert

    let free = true;

    if (orientation === 0) {
      if (col + size > GRID_SIZE) continue;

      for (let i = 0; i < size; i++) {
        if (grid[row][col + i] !== " ") {
          free = false;
          break;
        }
      }
      if (!free) continue;

      for (let i = 0; i < size; i++) grid[row][col + i] = id;
      placed = true;
    } else {
      if (row + size > GRID_SIZE) continue;

      for (let i = 0; i < size; i++) {
        if (grid[row + i][col] !== " ") {
          free = false;
          break;
        }
      }
      if (!free) continue;

      for (let i = 0; i < size; i++) grid[row + i][col] = id;
      placed = true;
    }
  }
}

function makeHiddenGrid(): ReadonlyArray<ReadonlyArray<" " | ShipId>> {
  const g = emptyGrid<" " | ShipId>(" ");
  const grid = cloneGrid(g);

  placeShip(grid, 5, "5");
  placeShip(grid, 4, "4");
  placeShip(grid, 3, "3");
  placeShip(grid, 3, "2");
  placeShip(grid, 2, "1");

  return grid;
}

function initialState(): State {
  return {
    player: emptyGrid<Cell>(" "),
    hidden: makeHiddenGrid(),
    input: "",
    shots: 0,
    hits: { "5": 0, "4": 0, "3": 0, "2": 0, "1": 0 },
    message: "Entre une case (ex: A5, J10) puis clique Tirer.",
    finished: false,
  };
}

function parseCoord(inputRaw: string): { row: number; col: number } | null {
  const input = inputRaw.trim().toUpperCase();
  if (input.length < 2 || input.length > 3) return null;

  const colChar = input[0];
  const lineStr = input.slice(1);

  if (colChar < "A" || colChar > "J") return null;

  const line = Number(lineStr);
  if (!Number.isInteger(line) || line < 1 || line > 10) return null;

  const col = colChar.charCodeAt(0) - "A".charCodeAt(0);
  const row = line - 1;

  return { row, col };
}

function totalHits(h: ShipsHits): number {
  return h["5"] + h["4"] + h["3"] + h["2"] + h["1"];
}

function finalNote(shots: number): number {
  if (shots <= 17) return 100;
  if (shots >= 100) return 0;
  return Math.floor((100 * (100 - shots)) / 83);
}

function reducer(state: State, action: Action): State {
  switch (action.kind) {
    case "SET_INPUT":
      return { ...state, input: action.value };

    case "RESET":
      return initialState();

    case "FIRE": {
      if (state.finished) {
        return { ...state, message: "Partie terminée. Clique Reset pour rejouer." };
      }

      const coord = parseCoord(state.input);
      if (coord === null) {
        return { ...state, message: "Format invalide. Exemples : A5, F8, J10." };
      }

      const { row, col } = coord;

      if (state.player[row][col] !== " ") {
        return {
          ...state,
          shots: state.shots + 1,
          message: "Déjà jouée ! (tir compté)",
          input: "",
        };
      }

      const player2 = cloneGrid(state.player);
      const hiddenCell = state.hidden[row][col];

      if (hiddenCell !== " ") {
        player2[row][col] = "X";

        const hits2: ShipsHits = {
          ...state.hits,
          [hiddenCell]: state.hits[hiddenCell] + 1,
        };
        const shots2 = state.shots + 1;

        let msg = "Touché !";
        if (hiddenCell === "5" && hits2["5"] === 5) msg = "Touché ! Tu as coulé le porte-avions !!";
        if (hiddenCell === "4" && hits2["4"] === 4) msg = "Touché ! Tu as coulé le croiseur !!";
        if (hiddenCell === "3" && hits2["3"] === 3) msg = "Touché ! Tu as coulé le contre-torpilleur 1 !!";
        if (hiddenCell === "2" && hits2["2"] === 3) msg = "Touché ! Tu as coulé le contre-torpilleur 2 !!";
        if (hiddenCell === "1" && hits2["1"] === 2) msg = "Touché ! Tu as coulé le torpilleur !!";

        const done = totalHits(hits2) === 17;
        if (done) {
          const note = finalNote(shots2);
          msg = `🎉 Partie terminée ! Score 17/17. Tirs = ${shots2}. Note finale = ${note}.`;
        }

        return {
          ...state,
          player: player2,
          hits: hits2,
          shots: shots2,
          message: msg,
          input: "",
          finished: done,
        };
      }

      player2[row][col] = "O";
      return {
        ...state,
        player: player2,
        shots: state.shots + 1,
        message: "Raté !",
        input: "",
      };
    }

    default:
      return state;
  }
}

function coordLabel(row: number, col: number): string {
  const letter = String.fromCharCode("A".charCodeAt(0) + col);
  return `${letter}${row + 1}`;
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);

  const score = useMemo(() => totalHits(state.hits), [state.hits]);
  const note = useMemo(() => finalNote(state.shots), [state.shots]);

  return (
    <Grommet full>
      <Box fill align="center" justify="center" pad="medium">
        {/* ✅ Carte plus petite (~30% de moins) */}
        <Box
          width="medium"
          gap="small"
          pad="small"
          border={{ color: "light-4" }}
          round="small"
          align="center"
        >
          {/* ✅ Titre plus petit */}
          <Heading level={3} margin="none">
            Bataille Navale
          </Heading>

          <Text>
            Score : <strong>{score}</strong>/17 — Tirs : <strong>{state.shots}</strong>
            {state.shots > 0 && !state.finished ? ` — Note (provisoire) : ${note}` : ""}
          </Text>

          <Box width="medium">
            <TextInput
              placeholder="Case (A5, J10...)"
              value={state.input}
              onChange={(e) => dispatch({ kind: "SET_INPUT", value: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter") dispatch({ kind: "FIRE" });
              }}
            />
          </Box>

          {/* ✅ Boutons parfaitement centrés */}
          <Box direction="row" gap="small" justify="center" align="center">
            <Button label="Tirer" primary onClick={() => dispatch({ kind: "FIRE" })} />
            <Button label="Reset" onClick={() => dispatch({ kind: "RESET" })} />
          </Box>

          <Text color={state.finished ? "status-ok" : "status-warning"}>{state.message}</Text>

          {/* ✅ Grille + liste bateaux à droite */}
          <Box direction="row" gap="medium" align="start" justify="center">
            {/* GRILLE */}
            <Box gap="xsmall">
              <Box direction="row" gap="xsmall" align="center" justify="center">
                <Box width="30px" height="30px" />
                {COLS.map((letter) => (
                  <Box key={letter} width="30px" height="30px" align="center" justify="center">
                    <Text size="small">{letter}</Text>
                  </Box>
                ))}
              </Box>

              {Array.from({ length: GRID_SIZE }, (_, r) => (
                <Box key={r} direction="row" gap="xsmall" align="center" justify="center">
                  <Box width="30px" height="30px" align="center" justify="center">
                    <Text size="small">{ROWS[r]}</Text>
                  </Box>

                  {Array.from({ length: GRID_SIZE }, (_, c) => {
                    const v = state.player[r][c];
                    const label = coordLabel(r, c);

                    return (
                      <Box
                        key={c}
                        width="30px"
                        height="30px"
                        align="center"
                        justify="center"
                        border={{ color: "light-4" }}
                        background={v === "X" ? "status-critical" : v === "O" ? "light-2" : "white"}
                        title={label}
                        onClick={() => {
                          dispatch({ kind: "SET_INPUT", value: label });
                          dispatch({ kind: "FIRE" });
                        }}
                        style={{ cursor: "pointer", userSelect: "none" }}
                      >
                        <Text size="small" color={v === "X" ? "white" : "black"}>
                          {v}
                        </Text>
                      </Box>
                    );
                  })}
                </Box>
              ))}
            </Box>

            {/* LISTE DES BATEAUX (à droite, hors grille) */}
            <Box pad="small" border={{ color: "light-4" }} round="xsmall" width="small" gap="xsmall">
              <Text weight="bold">Bateaux</Text>
              <Text size="small">• Porte-avions (5)</Text>
              <Text size="small">• Croiseur (4)</Text>
              <Text size="small">• Contre-torpilleur 1 (3)</Text>
              <Text size="small">• Contre-torpilleur 2 (3)</Text>
              <Text size="small">• Torpilleur (2)</Text>
            </Box>
          </Box>

          {/* ✅ Astuce : ne bloque jamais les clics */}
          <Text size="small" color="dark-5" style={{ pointerEvents: "none" }}>
            Astuce : clique sur une case pour tirer directement.
          </Text>
        </Box>
      </Box>
    </Grommet>
  );
}

