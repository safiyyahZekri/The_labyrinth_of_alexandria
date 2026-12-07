import { Position } from './position';

/** The heads-up display values. Mirrors the server's HudDto (GET /api/games/{id}/hud). */
export interface Hud {
  lives: number;
  position: Position;
  turn: number;
  /** Direction to the nearest exit in degrees: 0 = up, 90 = right, 180 = down, 270 = left. */
  bearingDegrees: number;
  gemsCollected: number;
  level: string;
}
