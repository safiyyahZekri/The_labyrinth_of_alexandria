import { CLICK_AT, CLICK_MILLIS, CURSOR_MOVE_FROM, CURSOR_MOVE_MILLIS, DEADLINE_AT, deadlineFrame, dormFrame, drawDorm } from './dorm-scene';

describe('dorm scene', () => {
  it('rests the cursor, then takes it to Submit, presses, and shows the upload trying', () => {
    const rest = dormFrame(0, 1_000, 0);
    expect(rest.pressed || rest.loading || rest.popup).toBe(false);

    const start = dormFrame(1, 0, 0);
    expect(start.cursor).toEqual(rest.cursor);

    const arrived = dormFrame(1, CURSOR_MOVE_FROM + CURSOR_MOVE_MILLIS, 0);
    expect(arrived.cursor).toEqual(dormFrame(2, 0, 0).cursor);
    expect(arrived.cursor).not.toEqual(rest.cursor);

    expect(dormFrame(1, CLICK_AT + 10, 0).pressed).toBe(true);
    const after = dormFrame(1, CLICK_AT + CLICK_MILLIS + 10, 0);
    expect([after.pressed, after.loading, after.popup]).toEqual([false, true, false]);
  });

  it('shows the popup on the last beat, the clock blinking all along', () => {
    expect(dormFrame(2, 0, 0).popup).toBe(true);
    expect(dormFrame(2, 0, 0).colon).toBe(true);
    expect(dormFrame(2, 0, 600).colon).toBe(false);
  });

  it('draws every moment without failing', () => {
    // A stand-in 2D context that accepts any drawing call.
    const fake = (): CanvasRenderingContext2D =>
      new Proxy({ canvas: {} } as Record<string | symbol, unknown>, {
        get: (target, key) => (key in target ? target[key] : () => undefined),
        set: (target, key, value) => {
          target[key] = value;
          return true;
        },
      }) as unknown as CanvasRenderingContext2D;

    for (const step of [0, 1, 2]) {
      for (const millis of [0, 1_000, 2_000, 2_900]) {
        expect(() => drawDorm(fake(), fake(), dormFrame(step, millis, millis))).not.toThrow();
      }
    }
  });
});

describe('the deadline at the desk', () => {
  it('shows 23:59, then midnight and the project past due', () => {
    const before = deadlineFrame(DEADLINE_AT - 1, 0);
    expect(before.clock).toBe('23:59');
    expect(before.pastDue).toBe(false);
    expect(before.cursor).toBeNull();

    const after = deadlineFrame(DEADLINE_AT, 0);
    expect(after.clock).toBe('00:00');
    expect(after.pastDue).toBe(true);
  });

  it('blinks the colon until midnight, then holds it', () => {
    expect(deadlineFrame(0, 0).colon).toBe(true);
    expect(deadlineFrame(0, 500).colon).toBe(false);
    expect(deadlineFrame(DEADLINE_AT, 500).colon).toBe(true);
  });
});
