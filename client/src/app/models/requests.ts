import { Direction } from './direction';

/** Body of POST /api/games. Mirrors the server's StartGameRequest. */
export interface StartGameRequest {
  playerName: string;
  mazeId: string;
  /** 'EASY', 'MEDIUM' or 'HARD'. */
  level: string;
  /** Optional: the same seed gives the same game, which is useful for tests and demos. */
  seed?: number;
}

/** Body of POST /api/games/{id}/move. Mirrors the server's MoveRequest. */
export interface MoveRequest {
  direction: Direction;
}
