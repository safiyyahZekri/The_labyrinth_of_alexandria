import { MazeLayout } from '../../models/maze';
import { cellsInSight } from './fog';

/** Builds a layout from rows of characters: # wall, anything else floor. */
function maze(...rows: string[]): MazeLayout {
  return {
    id: 'test',
    width: rows[0].length,
    height: rows.length,
    cells: rows.map((row) => [...row].map((c) => (c === '#' ? 'WALL' : 'FLOOR'))),
  };
}

/** The cells in sight, as "x,y" strings, sorted, to compare easily. */
function sight(layout: MazeLayout, x: number, y: number, radius: number): string[] {
  return [...cellsInSight(layout, { x, y }, radius)]
    .map((i) => `${i % layout.width},${Math.floor(i / layout.width)}`)
    .sort();
}

describe('cellsInSight', () => {
  it('sees the hero cell and the open cells around it', () => {
    expect(sight(maze('...', '...', '...'), 1, 1, 2)).toHaveLength(9);
  });

  it('sees no farther than the radius', () => {
    expect(sight(maze('......'), 0, 0, 2.5)).toEqual(['0,0', '1,0', '2,0']);
  });

  it('sees a wall in the way but nothing behind it', () => {
    expect(sight(maze('..#..'), 0, 0, 10)).toEqual(['0,0', '1,0', '2,0']);
  });

  it('cannot see around a corner', () => {
    const layout = maze(
      '...#', //
      '##.#',
      '##..',
    );

    const seen = sight(layout, 0, 0, 10);

    expect(seen).toContain('2,0');
    expect(seen).not.toContain('3,2');
  });

  it('cannot see between two walls that touch at a corner', () => {
    expect(sight(maze('.#', '#.'), 0, 0, 5)).not.toContain('1,1');
  });

  it('still sees the wall in a closed corner, so room corners are not left dark', () => {
    expect(sight(maze('#.', '..'), 1, 1, 5)).toContain('0,0');
    expect(sight(maze('##', '#.'), 1, 1, 5)).toContain('0,0');
  });

  it('sees diagonally where the corner is open', () => {
    expect(sight(maze('..', '#.'), 0, 0, 5)).toContain('1,1');
  });
});
