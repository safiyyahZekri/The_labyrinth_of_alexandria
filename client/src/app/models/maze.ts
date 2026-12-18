import { CellType } from './cell-type';

/**
 * One entry of the maze list. Mirrors the server's MazeSummaryDto (GET /api/mazes), which lists
 * the mazes from the easiest path to the hardest.
 */
export interface MazeSummary {
  id: string;
  width: number;
  height: number;
  /** How hard the path is to walk, without enemies (route length + 2 per wrong turn); higher is harder. */
  pathDifficulty: number;
}

/**
 * The full layout of a maze, fetched once per game; it never changes while playing.
 * Mirrors the server's MazeLayoutDto (GET /api/mazes/{id}). `cells[y][x]` is the terrain of
 * column x in row y, with (0, 0) at the top left: `height` rows of `width` cells each.
 */
export interface MazeLayout {
  id: string;
  width: number;
  height: number;
  cells: CellType[][];
}
