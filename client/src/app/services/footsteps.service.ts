import { Injectable } from '@angular/core';
import { GameEvent } from '../models/game-event';
import { SOUND_KEY } from './menu-music';

/** One footstep, served from public/sounds/. */
export const FOOTSTEP_URL = '/sounds/footstep-concrete-1.ogg';

/** How loud a footstep plays, from 0 to 1. */
const VOLUME = 0.5;

/**
 * True if the turn was a plain walk: the hero moved one cell and neither teleported nor lost a
 * life (to a well or an enemy). Pause, resume and restart answer with no events, so they are not
 * walks either.
 */
export function isPlainStep(events: readonly GameEvent[]): boolean {
  return (
    events.some((e) => e.type === 'HeroMoved') &&
    !events.some((e) => e.type === 'Teleported' || e.type === 'LifeLost')
  );
}

/**
 * Plays one footstep for every turn in which the hero simply walks. One turn is one step onto the
 * next cell, so it is one footstep, not two.
 *
 * It follows the player's sound choice (the ♪ button on the menu pages): with sound off it stays
 * silent. Where there is no audio (as in tests) it does nothing.
 */
@Injectable({ providedIn: 'root' })
export class FootstepService {
  private audio: HTMLAudioElement | null = null;

  /** Plays a footstep if the turn with these events was a plain walk. */
  playFor(events: readonly GameEvent[]): void {
    if (isPlainStep(events)) {
      this.play();
    }
  }

  private play(): void {
    if (typeof Audio === 'undefined' || !soundWanted()) {
      return;
    }
    const audio = (this.audio ??= Object.assign(new Audio(FOOTSTEP_URL), { volume: VOLUME }));
    // Start from the beginning, so quick moves each get a whole step.
    audio.currentTime = 0;
    Promise.resolve()
      .then(() => audio.play())
      .catch(() => undefined); // refused or not supported: the game goes on silently
  }
}

/** Whether the player wants sound: on unless they turned it off. */
function soundWanted(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}
