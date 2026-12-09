import { Injectable, signal } from '@angular/core';

/** Where the player's name is kept in the browser between visits. */
export const NAME_KEY = 'labyrinth.playerName';

/** The longest name the player can type. */
export const NAME_MAX_LENGTH = 30;

/**
 * The player's name, shared by every page. The start screen asks for it on the first visit and
 * saves it here; other pages read name() (for example to send it when a game starts).
 *
 * The name is kept in the browser's localStorage, so it is remembered between visits. It never
 * goes to the server on its own: pages send it with the request that starts a game.
 */
@Injectable({ providedIn: 'root' })
export class PlayerNameService {
  private readonly current = signal(load());

  /** The saved name, or '' if the player has not given one yet. Pages showing it update when it changes. */
  readonly name = this.current.asReadonly();

  /** True once the player has given a name. */
  hasName(): boolean {
    return this.current() !== '';
  }

  /** Saves the name, trimmed, for this page and the next visits. A blank name forgets it. */
  set(name: string): void {
    const trimmed = name.trim();
    this.current.set(trimmed);
    try {
      if (trimmed === '') {
        localStorage.removeItem(NAME_KEY);
      } else {
        localStorage.setItem(NAME_KEY, trimmed);
      }
    } catch {
      // Storage may be blocked; the name then lasts only until the page is closed.
    }
  }
}

/** The name saved on an earlier visit, or '' if there is none (or storage is blocked). */
function load(): string {
  try {
    return (localStorage.getItem(NAME_KEY) ?? '').trim();
  } catch {
    return '';
  }
}
