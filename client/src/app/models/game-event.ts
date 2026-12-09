import { GameStatus, LifeLossCause, Position } from '../models/position';

/**
 * The events of one turn, as the server sends them in GameState.events. They mirror the Java
 * subclasses of GameEvent (HeroMoved, LifeLost, ...), so the fields are the getters of those
 * classes.
 *
 * `type` is the simple class name and tells the events apart. Because every member of the union
 * has a different `type`, TypeScript narrows the type inside `switch (event.type)`, for example
 * `case 'LifeLost': event.cause` compiles, but `event.from` does not.
 *
 * PENDING (A): the server adds `type` with GameEvent.getType() in week 3. Until then the field
 * is missing at runtime.
 */
export type GameEvent = HeroMoved | LifeLost | GemCollected | Teleported | GameEnded;

/** What every event has. */
interface BaseEvent {
  type: string;
  /** The turn the event happened in, counted from 1. */
  turnNumber: number;
}

/** The hero moved one cell, or was sent back to the entrance after losing a life. */
export interface HeroMoved extends BaseEvent {
  type: 'HeroMoved';
  from: Position;
  to: Position;
}

/** The hero lost a life. */
export interface LifeLost extends BaseEvent {
  type: 'LifeLost';
  cause: LifeLossCause;
  livesLeft: number;
}

/** The hero picked up a gem, which gives one life. */
export interface GemCollected extends BaseEvent {
  type: 'GemCollected';
  position: Position;
  /** Lives after collecting the gem. */
  lives: number;
}

/** The hero stepped onto a loophole and came out at its partner. */
export interface Teleported extends BaseEvent {
  type: 'Teleported';
  from: Position;
  to: Position;
}

/** The game is over. */
export interface GameEnded extends BaseEvent {
  type: 'GameEnded';
  status: Extract<GameStatus, 'WON' | 'LOST'>;
}
