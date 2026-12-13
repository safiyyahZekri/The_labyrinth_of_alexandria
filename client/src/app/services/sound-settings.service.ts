import { Injectable, Signal, signal, WritableSignal } from '@angular/core';
import { SOUND_KEY } from './menu-music';

/** The groups of sounds the player can turn on or off on their own. */
export type SoundGroup = 'menu' | 'game' | 'end';

/**
 * Where each choice is kept between visits. The menu music keeps the key the ♪ button has always
 * used, so a choice made before the settings existed still counts.
 */
export const SOUND_KEYS: Readonly<Record<SoundGroup, string>> = {
  menu: SOUND_KEY,
  game: 'labyrinth.sound.game',
  end: 'labyrinth.sound.end',
};

/**
 * The player's sound choices, one per group, all on unless turned off, and remembered in the
 * browser:
 *  - menu: the music and clicks of the start screen and the maze browser;
 *  - game: footsteps, teleport, falling into a well and the background ambience while playing,
 *    and the clicks of the intro and the game page;
 *  - end: the win and loss sounds of the end screen.
 *
 * The settings panel on the start screen changes all three; the ♪ button changes the menu one
 * (through MenuMusicService) and the end screen's mute button changes the end one.
 */
@Injectable({ providedIn: 'root' })
export class SoundSettingsService {
  private readonly choices: Record<SoundGroup, WritableSignal<boolean>> = {
    menu: signal(read('menu')),
    game: signal(read('game')),
    end: signal(read('end')),
  };

  readonly menu: Signal<boolean> = this.choices.menu.asReadonly();
  readonly game: Signal<boolean> = this.choices.game.asReadonly();
  readonly end: Signal<boolean> = this.choices.end.asReadonly();

  /** Turns one group on or off, and remembers the choice. */
  set(group: SoundGroup, on: boolean): void {
    this.choices[group].set(on);
    try {
      localStorage.setItem(SOUND_KEYS[group], on ? 'on' : 'off');
    } catch {
      // Storage may be blocked; the choice then lasts only for this page.
    }
  }
}

function read(group: SoundGroup): boolean {
  try {
    return localStorage.getItem(SOUND_KEYS[group]) !== 'off';
  } catch {
    return true;
  }
}
