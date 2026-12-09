/**
 * A move the hero can make, spelled exactly as the server's Direction enum.
 * y grows downwards, so UP is y - 1.
 */
export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

/** Every direction, in the server's order (handy for buttons and tests). */
export const DIRECTIONS: readonly Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];

const DIRECTION_OF_KEY: ReadonlyMap<string, Direction> = new Map<string, Direction>([
  ['ArrowUp', 'UP'],
  ['ArrowDown', 'DOWN'],
  ['ArrowLeft', 'LEFT'],
  ['ArrowRight', 'RIGHT'],
]);

/**
 * Translates a keyboard key into a move.
 *
 * @param key the `key` of a keyboard event, such as `'ArrowUp'`
 * @returns the direction the key stands for, or `null` if the key is not an arrow key
 */
export function directionForKey(key: string): Direction | null {
  return DIRECTION_OF_KEY.get(key) ?? null;
}
