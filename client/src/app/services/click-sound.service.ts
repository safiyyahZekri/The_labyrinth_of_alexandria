import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { SoundSettingsService } from './sound-settings.service';

/** The click, from public/sounds/ (the intro's laptop click too). */
export const CLICK_URL = '/sounds/click.wav';

/** Where the click starts in the recording, in seconds: it opens with a little silence. */
const CLICK_FROM = 0.4;
const VOLUME = 0.6;

/** What counts as something to click: buttons and links, unless disabled. */
const CLICKABLE = 'button:not(:disabled), a[href], [role="button"], summary, input[type="checkbox"], select';

/**
 * The click of every button and link in the game, on every page. The app frame passes it every
 * click on the page; only clicks on something clickable sound.
 *
 * It follows the player's sound choices: on the menu pages (the start screen and the maze browser)
 * the "menu" one, on the intro and the game page (the end screen included) the "game" one. Where
 * there is no audio (as in tests) nothing plays.
 */
@Injectable({ providedIn: 'root' })
export class ClickSoundService {
  private readonly router = inject(Router);
  private readonly settings = inject(SoundSettingsService);
  private audio: HTMLAudioElement | null = null;

  /** Clicks if the event was on a button or link, and the sound of the page is on. */
  onClick(event: Event): void {
    const target = event.target as Element | null;
    if (!target?.closest?.(CLICKABLE) || !this.wanted()) {
      return;
    }
    this.play();
  }

  private wanted(): boolean {
    const url = this.router.url;
    const inGame = url.startsWith('/game') || url.startsWith('/intro');
    return inGame ? this.settings.game() : this.settings.menu();
  }

  private play(): void {
    if (typeof Audio === 'undefined') {
      return;
    }
    const audio = (this.audio ??= Object.assign(new Audio(CLICK_URL), { volume: VOLUME }));
    // From the start of the click, so quick clicks each get the whole sound.
    audio.currentTime = CLICK_FROM;
    Promise.resolve()
      .then(() => audio.play())
      .catch(() => undefined);
  }
}
