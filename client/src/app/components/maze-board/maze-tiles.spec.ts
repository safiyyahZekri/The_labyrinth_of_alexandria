import { CellType } from '../../models/cell-type';
import { MazeLayout } from '../../models/maze';
import { tilesOf, wallTile } from './maze-tiles';

/** Builds a layout from rows of characters: # wall, . floor, S entrance, E exit, W well, L loophole. */
function maze(...rows: string[]): MazeLayout {
  const types: Record<string, CellType> = {
    '#': 'WALL',
    '.': 'FLOOR',
    S: 'ENTRANCE',
    E: 'EXIT',
    W: 'WELL',
    L: 'LOOPHOLE',
  };
  return {
    id: 'test',
    width: rows[0].length,
    height: rows.length,
    cells: rows.map((row) => [...row].map((c) => types[c])),
  };
}

describe('maze tiles', () => {
  describe('tilesOf', () => {
    it('gives one entry per cell, in row order, with its terrain', () => {
      const layout = maze('#S', 'E.');

      expect(tilesOf(layout).map((t) => t.type)).toEqual(['WALL', 'ENTRANCE', 'EXIT', 'FLOOR']);
    });

    it('draws each special cell with its own tile and plain floor with the empty tile', () => {
      const overlays = tilesOf(maze('.SEWL')).map((t) => t.overlay);

      expect(overlays).toEqual([
        { col: 7, row: 0 },
        { col: 4, row: 0 },
        { col: 5, row: 0 },
        { col: 2, row: 0 },
        { col: 3, row: 0 },
      ]);
    });

    it('puts a floor tile under every cell, walls included', () => {
      const floors = tilesOf(maze('#####', '#...#', '#####')).map((t) => t.floor);

      expect(floors.every((f) => f === 0 || f === 1)).toBe(true);
    });

    it('scatters the worn floor the same way every time', () => {
      const layout = maze(...Array.from({ length: 20 }, () => '.'.repeat(20)));
      const floors = tilesOf(layout).map((t) => t.floor);

      expect(tilesOf(layout).map((t) => t.floor)).toEqual(floors);
      expect(floors).toContain(0);
      expect(floors).toContain(1);
    });
  });

  describe('wallTile', () => {
    it('shows only the top of a wall that has a wall south of it', () => {
      expect(wallTile(maze('#', '#', '#'), 0, 1).row).toBe(1);
    });

    it('shows the face of a wall with an open cell south of it', () => {
      expect(wallTile(maze('#', '#', '.'), 0, 1).row).toBeGreaterThanOrEqual(2);
    });

    it('treats the outside of the maze as wall', () => {
      // A lone wall in a one-cell maze is surrounded by "walls" on every side.
      expect(wallTile(maze('#'), 0, 0)).toEqual({ col: 7, row: 1 });
    });

    it('encodes the north, east and west neighbours in the column', () => {
      const layout = maze('.#.', '.#.', '###');

      expect(wallTile(layout, 1, 1).col).toBe(4); // north only
      expect(wallTile(layout, 0, 2).col).toBe(2 + 1); // east and the outside to the west
      expect(wallTile(layout, 1, 2).col).toBe(4 + 2 + 1);
    });

    it('closes both ends of a face that stands alone', () => {
      expect(wallTile(maze('.#.', '...'), 1, 0)).toEqual({ col: 4, row: 5 });
    });

    it('joins the faces of a wall run that faces south together', () => {
      const layout = maze('.###.', '.....');

      expect(wallTile(layout, 1, 0).row).toBe(3); // west end closed
      expect(wallTile(layout, 2, 0).row).toBe(2); // both ends open
      expect(wallTile(layout, 3, 0).row).toBe(4); // east end closed
    });

    it('closes the end of a face whose neighbour shows only its top', () => {
      // The wall at (2, 0) has a wall south of it, so it shows no face for (1, 0) to join.
      const layout = maze('###', '..#');

      expect(wallTile(layout, 1, 0).row).toBe(2 + 2);
    });
  });
});
