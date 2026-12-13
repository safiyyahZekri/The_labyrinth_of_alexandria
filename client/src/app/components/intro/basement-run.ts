import { CellType } from '../../models/cell-type';
import { MazeLayout } from '../../models/maze';
import { Position } from '../../models/position';

/**
 * The intro's last scene: a small maze in the basement that the hero runs through, from the stairs
 * (the entrance) to the green glowing door (the exit), drawn by the game's own maze board, with
 * its close-up camera, its fog and his torchlight. There is one way through; the two short dead
 * ends only make it look like a maze.
 *
 * '#' wall, '.' floor, 'E' entrance, 'X' exit.
 */
const MAP = [
  '###########',
  'E.....#####',
  '##.##.#####',
  '##.##.#####',
  '#####....##',
  '#####.##.##',
  '########.##',
  '########.##',
  '########X##',
  '###########',
] as const;

const CELL: Readonly<Record<string, CellType>> = { '#': 'WALL', '.': 'FLOOR', E: 'ENTRANCE', X: 'EXIT' };

export const RUN_LAYOUT: MazeLayout = {
  id: 'intro',
  width: MAP[0].length,
  height: MAP.length,
  cells: MAP.map((row) => [...row].map((c) => CELL[c])),
};

/** His way through, cell by cell, from the entrance to the exit. */
export const RUN_PATH: readonly Position[] = [
  ...[0, 1, 2, 3, 4, 5].map((x) => ({ x, y: 1 })),
  ...[2, 3, 4].map((y) => ({ x: 5, y })),
  ...[6, 7, 8].map((x) => ({ x, y: 4 })),
  ...[5, 6, 7, 8].map((y) => ({ x: 8, y })),
];

/**
 * How long each step of the run takes. Fast, a sprint; the same pace as the footsteps in the
 * running recording (sounds/running.mp3), which plays under it.
 */
export const RUN_STEP_MILLIS = 290;

/** How long the whole run takes, from the entrance to the exit. */
export const RUN_MILLIS = (RUN_PATH.length - 1) * RUN_STEP_MILLIS;
