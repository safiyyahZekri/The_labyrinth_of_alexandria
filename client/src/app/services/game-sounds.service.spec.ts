import { TestBed } from '@angular/core/testing';
import { GameEvent } from '../models/game-event';
import { GAME_SOUND_URLS, GameSoundsService, soundOfTurn } from './game-sounds.service';
import { SOUND_KEYS, SoundSettingsService } from './sound-settings.service';

const MOVED: GameEvent = { type: 'HeroMoved', turnNumber: 1, from: { x: 1, y: 1 }, to: { x: 2, y: 1 } };
const TELEPORTED: GameEvent = { type: 'Teleported', turnNumber: 1, from: { x: 2, y: 1 }, to: { x: 5, y: 5 } };
const FELL: GameEvent = { type: 'LifeLost', turnNumber: 1, cause: 'WELL', livesLeft: 2 };
const CAUGHT: GameEvent = { type: 'LifeLost', turnNumber: 1, cause: 'ENEMY', livesLeft: 2 };
const GEM: GameEvent = { type: 'GemCollected', turnNumber: 1, position: { x: 2, y: 1 }, lives: 4 };
const WON: GameEvent = { type: 'GameEnded', turnNumber: 1, status: 'WON' };

describe('soundOfTurn', () => {
  it('is a footstep when the hero only walked, even onto the exit', () => {
    expect(soundOfTurn([MOVED])).toBe('footstep');
    expect(soundOfTurn([MOVED, WON])).toBe('footstep');
  });

  it('is the gem sound when the hero picked up a gem, also at the 5-life cap', () => {
    expect(soundOfTurn([MOVED, GEM])).toBe('gem');
    expect(soundOfTurn([MOVED, { ...GEM, lives: 5 } as GameEvent])).toBe('gem');
  });

  it('is the teleport sound when the hero teleported', () => {
    expect(soundOfTurn([MOVED, TELEPORTED])).toBe('teleport');
  });

  it('is the well sound when the hero fell into a well', () => {
    expect(soundOfTurn([MOVED, FELL, MOVED])).toBe('well');
  });

  it('is the ghost sound when an enemy caught the hero, even after a gem', () => {
    expect(soundOfTurn([MOVED, CAUGHT, MOVED])).toBe('ghost');
    expect(soundOfTurn([MOVED, GEM, CAUGHT, MOVED])).toBe('ghost');
  });

  it('is silent for pause, resume and restart', () => {
    expect(soundOfTurn([])).toBeNull();
  });
});

describe('GameSoundsService', () => {
  /** Every Audio made in a test, with its source and how often it was played or paused. */
  let audios: { src: string; loop: boolean; plays: number; pauses: number }[];

  beforeEach(() => {
    audios = [];
    vi.stubGlobal(
      'Audio',
      class {
        volume = 1;
        currentTime = 0;
        record: { src: string; loop: boolean; plays: number; pauses: number };
        constructor(src: string) {
          this.record = { src, loop: false, plays: 0, pauses: 0 };
          audios.push(this.record);
        }
        set loop(on: boolean) {
          this.record.loop = on;
        }
        play(): Promise<void> {
          this.record.plays++;
          return Promise.resolve();
        }
        pause(): void {
          this.record.pauses++;
        }
      },
    );
    for (const key of Object.values(SOUND_KEYS)) {
      localStorage.removeItem(key);
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    for (const key of Object.values(SOUND_KEYS)) {
      localStorage.removeItem(key);
    }
  });

  async function flush(): Promise<void> {
    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();
  }

  function played(src: string): number {
    return audios.filter((a) => a.src === src).reduce((n, a) => n + a.plays, 0);
  }

  it('plays the sound of each turn', async () => {
    const sounds = TestBed.inject(GameSoundsService);

    sounds.playFor([MOVED]);
    sounds.playFor([MOVED, TELEPORTED]);
    sounds.playFor([MOVED, FELL, MOVED]);
    sounds.playFor([MOVED, CAUGHT, MOVED]);
    sounds.playFor([MOVED, GEM]);
    await flush();

    expect(played(GAME_SOUND_URLS.footstep)).toBe(1);
    expect(played(GAME_SOUND_URLS.teleport)).toBe(1);
    expect(played(GAME_SOUND_URLS.well)).toBe(1);
    expect(played(GAME_SOUND_URLS.ghost)).toBe(1);
    expect(played(GAME_SOUND_URLS.gem)).toBe(1);
  });

  it('plays a single sound on request, as the intro does for steps and chat messages', async () => {
    const sounds = TestBed.inject(GameSoundsService);

    sounds.play('message');
    sounds.play('message');
    sounds.play('footstep');
    await flush();

    expect(played(GAME_SOUND_URLS.message)).toBe(2);
    expect(played(GAME_SOUND_URLS.footstep)).toBe(1);
  });

  it('plays the running recording from part-way in, and stops it', async () => {
    const sounds = TestBed.inject(GameSoundsService);

    sounds.play('running', 0.2);
    await flush();
    const running = audios.find((a) => a.src === GAME_SOUND_URLS.running)!;
    expect(running.plays).toBe(1);

    sounds.stop('running');
    expect(running.pauses).toBe(1);
  });

  it('loops the ambience while asked, and stops it', async () => {
    const sounds = TestBed.inject(GameSoundsService);

    sounds.playAmbience();
    await flush();
    const ambient = audios.find((a) => a.src === GAME_SOUND_URLS.ambient)!;
    expect(ambient.loop).toBe(true);
    expect(ambient.plays).toBeGreaterThan(0);

    sounds.stopAmbience();
    expect(ambient.pauses).toBeGreaterThan(0);
  });

  it('plays nothing at all when the player turned game sounds off', async () => {
    TestBed.inject(SoundSettingsService).set('game', false);
    const sounds = TestBed.inject(GameSoundsService);

    sounds.playAmbience();
    sounds.playFor([MOVED]);
    sounds.playFor([MOVED, TELEPORTED]);
    await flush();

    expect(audios.reduce((n, a) => n + a.plays, 0)).toBe(0);
  });

  it('stops the ambience when game sounds are turned off during a game', async () => {
    const settings = TestBed.inject(SoundSettingsService);
    const sounds = TestBed.inject(GameSoundsService);
    sounds.playAmbience();
    await flush();

    settings.set('game', false);
    await flush();

    const ambient = audios.find((a) => a.src === GAME_SOUND_URLS.ambient)!;
    expect(ambient.pauses).toBeGreaterThan(0);
  });
});
