import { Injectable, signal } from '@angular/core';

/** Where the browser remembers that the player has seen the intro. */
export const INTRO_KEY = 'labyrinth.intro.seen';

/**
 * Remembers whether the player has seen the intro story, so it plays only before their first game.
 * The choice is kept in the browser (localStorage); if storage is blocked, the intro is simply
 * remembered until the page is reloaded.
 */
@Injectable({ providedIn: 'root' })
export class IntroService {
  private readonly seenNow = signal(readSeen());

  /** Whether the player has already watched (or skipped) the intro. */
  readonly seen = this.seenNow.asReadonly();

  /** Records that the intro has been watched or skipped; it will not open by itself again. */
  markSeen(): void {
    this.seenNow.set(true);
    try {
      localStorage.setItem(INTRO_KEY, 'yes');
    } catch {
      // Storage may be blocked; the choice then lasts only for this page.
    }
  }
}

function readSeen(): boolean {
  try {
    return localStorage.getItem(INTRO_KEY) === 'yes';
  } catch {
    return false;
  }
}
