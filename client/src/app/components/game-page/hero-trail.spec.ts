import { GameEvent } from '../../models/game-event';
import { GameState } from '../../models/game-state';
import { nextTrail, TRAIL_LENGTH } from './hero-trail';

function state(events: GameEvent[], hero = { x: 0, y: 0 }, turn = 5, status: GameState['status'] = 'IN_PROGRESS'): GameState {
  return {
    gameId: 'g', mazeId: 'm', playerName: 'p', level: 'EASY', status, turn, hero, lives: 3,
    enemies: [], gems: [], events, gemsCollected: 0, elapsedMillis: 0,
  };
}

const moved = (from: [number, number], to: [number, number]): GameEvent => ({
  type: 'HeroMoved', turnNumber: 1, from: { x: from[0], y: from[1] }, to: { x: to[0], y: to[1] },
});

describe('nextTrail', () => {
  it('starts where he stands in a new game, and adds each cell he steps to', () => {
    let trail = nextTrail([], state([], { x: 1, y: 1 }, 0));
    expect(trail).toEqual([{ x: 1, y: 1 }]);

    trail = nextTrail(trail, state([moved([1, 1], [2, 1])]));
    trail = nextTrail(trail, state([moved([2, 1], [2, 2])]));
    expect(trail).toEqual([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 2, y: 2 }]);
  });

  it('keeps only his last cells', () => {
    let trail = nextTrail([], state([], { x: 0, y: 0 }, 0));
    for (let x = 0; x < 20; x++) {
      trail = nextTrail(trail, state([moved([x, 0], [x + 1, 0])]));
    }
    expect(trail.length).toBe(TRAIL_LENGTH);
    expect(trail.at(-1)).toEqual({ x: 20, y: 0 });
  });

  it('starts again where a loophole throws him', () => {
    const trail = nextTrail([{ x: 1, y: 1 }], state([
      moved([1, 1], [2, 1]),
      { type: 'Teleported', turnNumber: 1, from: { x: 2, y: 1 }, to: { x: 7, y: 7 } },
    ]));
    expect(trail).toEqual([{ x: 7, y: 7 }]);
  });

  it('starts again at the entrance after a lost life, but keeps the last one, ending where he died', () => {
    const fall = moved([3, 3], [4, 3]);
    const respawn = nextTrail([{ x: 3, y: 3 }], state(
      [fall, { type: 'LifeLost', turnNumber: 1, cause: 'WELL', livesLeft: 2 }],
      { x: 0, y: 1 },
    ));
    expect(respawn).toEqual([{ x: 0, y: 1 }]);

    const last = nextTrail([{ x: 3, y: 3 }], state(
      [fall, { type: 'LifeLost', turnNumber: 1, cause: 'WELL', livesLeft: 0 }, { type: 'GameEnded', turnNumber: 1, status: 'LOST' }],
      { x: 0, y: 1 }, 9, 'LOST',
    ));
    expect(last).toEqual([{ x: 3, y: 3 }, { x: 4, y: 3 }]);
  });
});
