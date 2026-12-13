import { drawText, FONT_HEIGHT, textWidth } from './pixel-font';

describe('pixel font', () => {
  it('measures text: each glyph and a pixel between glyphs, scaled', () => {
    expect(textWidth('')).toBe(0);
    expect(textWidth('A')).toBe(3);
    expect(textWidth('AB')).toBe(7);
    expect(textWidth('A:B', 2)).toBe(2 * (3 + 1 + 1 + 1 + 3));
    expect(textWidth('ab')).toBe(textWidth('AB'));
  });

  it('draws each lit pixel of a glyph as a square, within its box', () => {
    const squares: number[][] = [];
    const ctx = { fillStyle: '', fillRect: (...r: number[]) => squares.push(r) } as unknown as CanvasRenderingContext2D;

    drawText(ctx, 'I', 10, 20, '#fff', 2);

    expect(squares.length).toBe(9); // ###, .#. x3, ###
    for (const [x, y, w, h] of squares) {
      expect([w, h]).toEqual([2, 2]);
      expect(x).toBeGreaterThanOrEqual(10);
      expect(x + w).toBeLessThanOrEqual(10 + textWidth('I', 2));
      expect(y + h).toBeLessThanOrEqual(20 + FONT_HEIGHT * 2);
    }
  });
});
