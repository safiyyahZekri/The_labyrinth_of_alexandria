/**
 * Small value types shared by the other models. Each one mirrors a Java type on the server
 * (Position record, Direction / GameStatus / LifeLossCause enums). Jackson sends an enum as its
 * name, so in TypeScript an enum becomes a union of string literals.
 */

/** A cell of the maze: x = column (0 at the left), y = row (0 at the top). */
export interface Position {
  x: number;
  y: number;
}

/** The four moves. y grows downwards, so UP is y - 1. */
export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

/** Every direction, in the server's order (handy for buttons and tests). */
export const DIRECTIONS: readonly Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];

/** IN_PROGRESS accepts moves; PAUSED does not until resumed; WON and LOST are final. */
export type GameStatus = 'IN_PROGRESS' | 'PAUSED' | 'WON' | 'LOST';

/** Why a life was lost. */
export type LifeLossCause = 'WELL' | 'ENEMY';
