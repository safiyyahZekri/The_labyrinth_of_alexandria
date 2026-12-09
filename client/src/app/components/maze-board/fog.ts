import { MazeLayout } from '../../models/maze';
import { Position } from '../../models/position';

/**
 * Fog of war: what the hero can see from where it stands.
 *
 * This is only a way of showing the maze; it changes no rule. The server still sends the whole
 * maze and every enemy, and the board hides what the hero cannot see.
 *
 * Cells are named by their index in row order, `y * width + x`, the order the board draws them in.
 */

/**
 * How a cell is shown: in sight now, seen earlier (its terrain is remembered, but not who stands on
 * it), or never seen.
 */
export type FogState = 'visible' | 'remembered' | 'hidden';

/** How far the hero sees by default, in cells, measured centre to centre. */
export const DEFAULT_SIGHT_RADIUS = 4.5;

/**
 * The cells the hero sees from `from`: those within `radius` that a straight line from the hero
 * reaches without passing through a wall. A wall that the line reaches is seen itself, so the hero
 * sees the walls around it but not what lies behind them. A line cannot slip between two walls
 * that touch only at a corner to reach an open cell, though it does reach a wall there, so the
 * corners of a room are not left dark.
 */
export function cellsInSight(layout: MazeLayout, from: Position, radius: number): Set<number> {
  const seen = new Set<number>();
  const reach = Math.floor(radius);
  for (let y = from.y - reach; y <= from.y + reach; y++) {
    for (let x = from.x - reach; x <= from.x + reach; x++) {
      if (!inside(layout, x, y) || Math.hypot(x - from.x, y - from.y) > radius) {
        continue;
      }
      if (lineIsClear(layout, from, { x, y })) {
        seen.add(y * layout.width + x);
      }
    }
  }
  return seen;
}

/**
 * Whether nothing blocks the line from `from` to `to`. The line is walked in small steps; each cell
 * it enters before `to` must be open, and where it moves diagonally from one cell to the next, the
 * two cells beside that corner must not both be walls.
 */
function lineIsClear(layout: MazeLayout, from: Position, to: Position): boolean {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * 4));
  let cx = from.x;
  let cy = from.y;
  for (let i = 1; i <= steps; i++) {
    const nx = Math.round(from.x + ((to.x - from.x) * i) / steps);
    const ny = Math.round(from.y + ((to.y - from.y) * i) / steps);
    if (nx === cx && ny === cy) {
      continue;
    }
    const reached = nx === to.x && ny === to.y;
    if (reached && isWall(layout, nx, ny)) {
      return true; // a wall is seen even past a closed corner: there is nothing behind it to see
    }
    if (nx !== cx && ny !== cy && isWall(layout, nx, cy) && isWall(layout, cx, ny)) {
      return false;
    }
    if (reached) {
      return true;
    }
    if (isWall(layout, nx, ny)) {
      return false;
    }
    cx = nx;
    cy = ny;
  }
  return true;
}

function inside(layout: MazeLayout, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < layout.width && y < layout.height;
}

function isWall(layout: MazeLayout, x: number, y: number): boolean {
  return !inside(layout, x, y) || layout.cells[y][x] === 'WALL';
}
