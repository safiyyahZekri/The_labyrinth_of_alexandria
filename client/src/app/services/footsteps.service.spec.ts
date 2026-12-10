import { TestBed } from '@angular/core/testing';
import { GameEvent } from '../models/game-event';
import { FOOTSTEP_URL, FootstepService, isPlainStep } from './footsteps.service';
import { SOUND_KEY } from './menu-music';

const MOVED: GameEvent = { type: 'HeroMoved', turnNumber: 1, from: { x: 1, y: 1 }, to: { x: 2, y: 1 } };
const TELEPORTED: GameEvent = { type: 'Teleported', turnNumber: 1, from: { x: 2, y: 1 }, to: { x: 5, y: 5 } };
const FELL: GameEvent = { type: 'LifeLost', turnNumber: 1, cause: 'WELL', livesLeft: 2 };
const CAUGHT: GameEvent = { type: 'LifeLost', turnNumber: 1, cause: 'ENEMY', livesLeft: 2 };
const GEM: GameEvent = { type: 'GemCollected', turnNumber: 1, position: { x: 2, y: 1 }, lives: 4 };
const WON: GameEvent = { type: 'GameEnded', turnNumber: 1, status: 'WON' };

describe('isPlainStep', () => {
  it('is a walk when the hero only moved, even onto a gem or the exit', () => {
    expect(isPlainStep([MOVED])).toBe(true);
    expect(isPlainStep([MOVED, GEM])).toBe(true);
    expect(isPlainStep([MOVED, WON])).toBe(true);
  });

  it('is not a walk when the hero teleported, fell into a well or was caught', () => {
    expect(isPlainStep([MOVED, TELEPORTED])).toBe(false);
    expect(isPlainStep([MOVED, FELL])).toBe(false);
    expect(isPlainStep([MOVED, CAUGHT])).toBe(false);
  });

  it('is not a walk when nothing moved (pause, resume, restart)', () => {
    expect(isPlainStep([])).toBe(false);
  });
});

describe('FootstepService', () => {
  let played: string[];

  beforeEach(() => {
    played = [];
    vi.stubGlobal(
      'Audio',
      class {
        volume = 1;
        currentTime = 0;
        constructor(private readonly src: string) {}
        play(): Promise<void> {
          played.push(this.src);
          return Promise.resolve();
        }
      },
    );
    localStorage.removeItem(SOUND_KEY);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.removeItem(SOUND_KEY);
  });

  async function flush(): Promise<void> {
    await Promise.resolve();
    await Promise.resolve();
  }

  it('plays one footstep per walk', async () => {
    const steps = TestBed.inject(FootstepService);

    steps.playFor([MOVED]);
    await flush();
    steps.playFor([MOVED]);
    await flush();

    expect(played).toEqual([FOOTSTEP_URL, FOOTSTEP_URL]);
  });

  it('stays silent for a teleport or a lost life', async () => {
    const steps = TestBed.inject(FootstepService);

    steps.playFor([MOVED, TELEPORTED]);
    steps.playFor([MOVED, CAUGHT]);
    await flush();

    expect(played).toEqual([]);
  });

  it('stays silent when the player turned the sound off', async () => {
    localStorage.setItem(SOUND_KEY, 'off');
    const steps = TestBed.inject(FootstepService);

    steps.playFor([MOVED]);
    await flush();

    expect(played).toEqual([]);
  });
});
