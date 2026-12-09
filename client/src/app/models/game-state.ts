import { GameEvent } from './game-event';
import { GameStatus, Position } from './position';

/**
 * Everything the client needs to draw a game after a request. Mirrors the server's
 * GameStateDto, which POST /api/games, GET /api/games/{id}, POST .../move, .../restart,
 * .../pause and .../resume all return.
 */
export interface GameState {
  gameId: string;
  /** The maze the game is played on, so its layout can be fetched with GET /api/mazes/{id}. */
  mazeId: string;
  /** May be null if the server has no record of it. */
  playerName: string | null;
  level: string;
  status: GameStatus;
  /** Turns played so far (0 before the first move). */
  turn: number;
  hero: Position;
  lives: number;
  enemies: Position[];
  gems: Position[];
  /** Only the events of the last turn (empty after start, restart, pause and resume). */
  events: GameEvent[];
  /** Gems the hero has picked up in this game; part of the end score. */
  gemsCollected: number;
  /**
   * Time spent playing, in milliseconds; part of the end score. It stops while the game is
   * paused and once it is won or lost, and it is 0 for a new or restarted game.
   */
  elapsedMillis: number;
}
