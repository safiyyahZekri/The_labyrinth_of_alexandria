/** One entry of the maze list. Mirrors the server's MazeSummaryDto (GET /api/mazes). */
export interface MazeSummary {
  id: string;
  width: number;
  height: number;
}

/**
 * The full layout of a maze, fetched once per game; it never changes while playing.
 * Each string in `rows` is one row, using the same legend as the maze files:
 * '#' wall, '.' floor, 'S' entrance, 'E' exit, 'W' well, '1'-'9' loophole pairs.
 *
 * PENDING (A): served by GET /api/mazes/{id} (MazeDto) from week 3; that endpoint does not exist yet.
 */
export interface MazeLayout {
  id: string;
  width: number;
  height: number;
  rows: string[];
}
