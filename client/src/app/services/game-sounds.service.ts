import { DestroyRef, effect, inject, Injectable } from '@angular/core';
import { GameEvent } from '../models/game-event';
import { SoundSettingsService } from './sound-settings.service';

/** The sounds of a game, served from public/sounds/. */
export const GAME_SOUND_URLS = {
  footstep: '/sounds/footstep-concrete-1.ogg',
  well: '/sounds/well-fall.wav',
  ghost: '/sounds/ghost-kill.wav',
  teleport: '/sounds/teleport.wav',
  gem: '/sounds/gem-collect.wav',
  message: '/sounds/message.wav',
  running: '/sounds/running.mp3',
  click: '/sounds/click.wav',
  ambient: '/sounds/dungeon-ambient.ogg',
} as const;

/** One of the short sounds a turn can make. */
export type TurnSound = 'footstep' | 'well' | 'ghost' | 'teleport' | 'gem';

/**
 * A short sound: one a turn makes, or one of the intro's: the laptop's click, the chat's pop, the
 * hero's run (sounds/running.mp3).
 */
export type GameSound = TurnSound | 'click' | 'message' | 'running';

/** How loud each sound plays, from 0 to 1. The ambience stays well under the effects. */
const VOLUME: Readonly<Record<GameSound | 'ambient', number>> = {
  footstep: 0.5,
  well: 0.7,
  ghost: 0.7,
  teleport: 0.6,
  gem: 0.6,
  message: 0.6,
  running: 0.8,
  click: 0.7,
  ambient: 0.3,
};

/**
 * The sound a turn makes, from its events, or null for a silent one. A turn makes one sound only;
 * when several things happened, the first of these wins:
 *  - falling into a well: the well sound;
 *  - being caught by a ghost (an enemy): the ghost sound;
 *  - teleporting: the teleport sound;
 *  - picking up a gem, whether or not it gave a life (at 5 lives it does not): the gem sound;
 *  - a plain walk (the hero moved, nothing else happened to them): a footstep. One turn is one
 *    step onto the next cell, so one footstep, not two.
 * Pause, resume and restart answer with no events, so they are silent.
 */
export function soundOfTurn(events: readonly GameEvent[]): TurnSound | null {
  if (events.some((e) => e.type === 'LifeLost' && e.cause === 'WELL')) {
    return 'well';
  }
  if (events.some((e) => e.type === 'LifeLost' && e.cause === 'ENEMY')) {
    return 'ghost';
  }
  if (events.some((e) => e.type === 'Teleported')) {
    return 'teleport';
  }
  if (events.some((e) => e.type === 'GemCollected')) {
    return 'gem';
  }
  if (events.some((e) => e.type === 'HeroMoved') && !events.some((e) => e.type === 'LifeLost')) {
    return 'footstep';
  }
  return null;
}

/**
 * Plays the sounds of a game: one short sound per turn (see soundOfTurn) and the dungeon ambience,
 * looped, while the game page asks for it. Everything follows the player's "game" sound choice;
 * turning it off also stops the ambience.
 *
 * Browsers only play sound after the player has clicked or pressed a key. The player always has by
 * the time a game starts (they clicked their way to it); after a reload of the game page the
 * ambience starts with their first move instead. Where there is no audio (as in tests) nothing
 * plays.
 */
@Injectable({ providedIn: 'root' })
export class GameSoundsService {
  private readonly settings = inject(SoundSettingsService);
  private readonly effects = new Map<GameSound, HTMLAudioElement>();
  private ambient: HTMLAudioElement | null = null;
  private ambienceWanted = false;

  constructor() {
    effect(() => {
      if (this.settings.game()) {
        this.startAmbience();
      } else {
        this.ambient?.pause();
      }
    });
    inject(DestroyRef).onDestroy(() => this.stopAmbience());
  }

  /** Plays the sound of the turn with these events, if it has one. */
  playFor(events: readonly GameEvent[]): void {
    const sound = soundOfTurn(events);
    if (sound) {
      this.play(sound);
    }
    // After a reload the ambience was refused until now: a move is a key press, so try again.
    this.startAmbience();
  }

  /** Starts the looping ambience (while the game is played). */
  playAmbience(): void {
    this.ambienceWanted = true;
    this.startAmbience();
  }

  /** Stops the ambience (the game is over, or the player left the page). */
  stopAmbience(): void {
    this.ambienceWanted = false;
    this.ambient?.pause();
  }

  /**
   * Plays one sound, from `from` seconds into it (the intro's message pops, and its run, which
   * starts where the recording's first step does).
   */
  play(sound: GameSound, from = 0): void {
    if (typeof Audio === 'undefined' || !this.settings.game()) {
      return;
    }
    let audio = this.effects.get(sound);
    if (!audio) {
      audio = Object.assign(new Audio(GAME_SOUND_URLS[sound]), { volume: VOLUME[sound] });
      this.effects.set(sound, audio);
    }
    // Start from the beginning, so quick moves each get the whole sound.
    audio.currentTime = from;
    start(audio);
  }

  /** Stops a sound that is playing (the intro's run, as the hero reaches the door). */
  stop(sound: GameSound): void {
    this.effects.get(sound)?.pause();
  }

  private startAmbience(): void {
    if (!this.ambienceWanted || typeof Audio === 'undefined' || !this.settings.game()) {
      return;
    }
    this.ambient ??= Object.assign(new Audio(GAME_SOUND_URLS.ambient), {
      loop: true,
      volume: VOLUME.ambient,
    });
    if (this.ambient.paused !== false) {
      start(this.ambient); // not playing yet, or refused before
    }
  }
}

/** Plays a sound; if the browser refuses (no click yet, or no support), the game goes on silently. */
function start(audio: HTMLAudioElement): void {
  Promise.resolve()
    .then(() => audio.play())
    .catch(() => undefined);
}
