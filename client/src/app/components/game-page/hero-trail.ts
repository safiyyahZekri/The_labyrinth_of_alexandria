import { GameState } from '../../models/game-state';
import { Position } from '../../models/position';

/** How many of his last cells the end screen replays. */
export const TRAIL_LENGTH = 10;

/**
 * The hero's latest cells in the life he is on, oldest first, for the end screen's replay of how
 * the game ended: his last run into the exit, or into what took his last life.
 *
 * Given the trail so far and the new state, returns the trail after it, following the state's
 * events: each step adds the cell he stepped to; a loophole starts it again where it threw him; a
 * lost life with lives left starts it again where he comes back (the state's hero). The life that
 * ends the game keeps it, ending on the cell where he died. A new game (turn 0) starts it afresh.
 */
export function nextTrail(trail: readonly Position[], state: GameState): Position[] {
  if (state.turn === 0) {
    return [state.hero];
  }
  let next = [...trail];
  let respawned = false;
  for (const event of state.events) {
    switch (event.type) {
      case 'HeroMoved':
        if (next.length === 0) {
          next.push(event.from);
        }
        next.push(event.to);
        break;
      case 'Teleported':
        next = [event.to];
        break;
      case 'LifeLost':
        respawned = event.livesLeft > 0;
        break;
    }
  }
  if (respawned && state.status !== 'LOST') {
    next = [state.hero];
  }
  return next.slice(-TRAIL_LENGTH);
}
