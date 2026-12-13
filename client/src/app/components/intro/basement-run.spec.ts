import { RUN_LAYOUT, RUN_MILLIS, RUN_PATH, RUN_STEP_MILLIS } from './basement-run';

describe('basement run', () => {
  const typeAt = ({ x, y }: { x: number; y: number }) => RUN_LAYOUT.cells[y][x];

  it('goes from the entrance to the exit, a step at a time, never through a wall', () => {
    expect(typeAt(RUN_PATH[0])).toBe('ENTRANCE');
    expect(typeAt(RUN_PATH.at(-1)!)).toBe('EXIT');
    RUN_PATH.forEach((cell, i) => {
      expect(typeAt(cell)).not.toBe('WALL');
      if (i > 0) {
        const before = RUN_PATH[i - 1];
        expect(Math.abs(cell.x - before.x) + Math.abs(cell.y - before.y)).toBe(1);
      }
    });
  });

  it('is a proper maze: one entrance, one exit, every row as wide as the first', () => {
    const all = RUN_LAYOUT.cells.flat();
    expect(all.filter((t) => t === 'ENTRANCE').length).toBe(1);
    expect(all.filter((t) => t === 'EXIT').length).toBe(1);
    expect(RUN_LAYOUT.cells.every((row) => row.length === RUN_LAYOUT.width)).toBe(true);
    expect(RUN_LAYOUT.cells.length).toBe(RUN_LAYOUT.height);
  });

  it('takes a sprint: a few seconds for the whole way', () => {
    expect(RUN_MILLIS).toBe((RUN_PATH.length - 1) * RUN_STEP_MILLIS);
    expect(RUN_MILLIS).toBeLessThan(5_000);
  });
});
