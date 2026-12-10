import { CellType } from '../../models/cell-type';
import { MazeLayout } from '../../models/maze';

/**
 * Picks which tiles of the sprite atlas (public/sprites/maze-tiles.png) draw each maze cell.
 *
 * The atlas is baked from the artist's sheet by client/tools/sprites/bake.py; its layout is
 * described there, and this file, the atlas and the board's CSS must agree on it.
 *
 * Every cell is drawn as two layers: a floor tile, and over it the cell's own tile (a wall, a well,
 * a door...), or an empty tile when the cell is plain floor. A wall's tile depends on its
 * neighbours, so walls join up into one mass and a wall shows its brick face only where the cell
 * south of it is open, the way the sheet is drawn.
 */

/** A tile's place in the atlas, counted in tiles. */
export interface AtlasTile {
  readonly col: number;
  readonly row: number;
}

/** How one cell is drawn. */
export interface CellTiles {
  readonly type: CellType;
  /** The floor tile under the cell, a column of the atlas's first row. */
  readonly floor: number;
  /** The tile drawn over the floor. */
  readonly overlay: AtlasTile;
}

const FLOOR = 0;
const FLOOR_WORN = 1;
const EMPTY: AtlasTile = { col: 7, row: 0 };

/** The gem, drawn over the cell a gem lies on. */
export const GEM_TILE: AtlasTile = { col: 6, row: 0 };

const TILE_OF_TYPE:Readonly<Record<Exclude<CellType, 'WALL'>, AtlasTile>> = {
  FLOOR: EMPTY,
  WELL: { col: 2, row: 0 },
  LOOPHOLE: { col: 3, row: 0 },
  ENTRANCE: { col: 4, row: 0 },
  EXIT: { col: 5, row: 0 },
};

/** The tiles for every cell of the layout, in row order (the order the board draws them in). */
export function tilesOf(layout: MazeLayout): CellTiles[] {
  return layout.cells.flatMap((row, y) => row.map((type, x) => tilesAt(layout, x, y, type)));
}

function tilesAt(layout: MazeLayout, x: number, y: number, type: CellType): CellTiles {
  return {
    type,
    floor: isWorn(x, y) ? FLOOR_WORN : FLOOR,
    overlay: type === 'WALL' ? wallTile(layout, x, y) : TILE_OF_TYPE[type],
  };
}

/**
 * The wall tile for the wall at (x, y). The column says which of the north, east and west
 * neighbours are walls too. Row 1 is a wall with a wall south of it: only its top shows. Rows 2-5
 * are walls with an open cell south of them, which show their face; the face's west and east ends
 * are closed off unless the neighbour on that side shows a face the two can join into.
 */
export function wallTile(layout: MazeLayout, x: number, y: number): AtlasTile {
  const wall = (dx: number, dy: number) => isWall(layout, x + dx, y + dy);
  const col = (wall(0, -1) ? 4 : 0) + (wall(1, 0) ? 2 : 0) + (wall(-1, 0) ? 1 : 0);
  if (wall(0, 1)) {
    return { col, row: 1 };
  }
  const closedWest = !(wall(-1, 0) && !wall(-1, 1));
  const closedEast = !(wall(1, 0) && !wall(1, 1));
  return { col, row: 2 + (closedWest ? 1 : 0) + (closedEast ? 2 : 0) };
}

/** Whether (x, y) is a wall. Outside the maze counts as wall, so the outer walls show no edge. */
function isWall(layout: MazeLayout, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= layout.width || y >= layout.height) {
    return true;
  }
  return layout.cells[y][x] === 'WALL';
}

/** About one floor tile in seven is the worn variant, scattered but the same on every redraw. */
function isWorn(x: number, y: number): boolean {
  const hash = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0;
  return hash % 7 === 0;
}
